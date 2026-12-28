import type { ChildProcess } from "node:child_process";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { COLLECT_TEXT, HIDE_TEXT, judgeCaptures, SHOW_TEXT, type Capture, type ReadabilityReport, type TextBox } from "./readability.js";
import { CdpClient, findChromeBinary, launchChrome, startStaticServer, stopChrome } from "./verify.js";

export interface LookOptions {
  /** Static project folder, or omit and pass url. */
  root?: string;
  entry?: string;
  url?: string;
  /** Script whose last expression is the measurement object. */
  script: string;
  /** Where the single contact-sheet image is written. */
  sheet: string;
  chromePath?: string;
  /** Extra time for loaders and entrance animations. */
  settleMs?: number;
  /** Also measure with prefers-reduced-motion. */
  reducedMotion?: boolean;
  /** Also check text contrast over the real background, and empty screens. */
  readability?: boolean;
}

export interface LookResult {
  desktop: Record<string, unknown>;
  mobile: Record<string, unknown>;
  reduced: Record<string, unknown> | null;
  consoleErrors: string[];
  readability: ReadabilityReport | null;
  sheet: string;
}

const SIZES = [
  { name: "desktop", width: 1440, height: 900, mobile: false, stops: [0, 0.12, 0.26, 0.4, 0.55, 0.7, 0.85, 1] },
  { name: "mobile", width: 390, height: 844, mobile: true, stops: [0, 0.2, 0.4, 0.6, 0.8, 1] },
] as const;

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Open a page at desktop and phone size, run a measuring script, and put scroll positions
 * from both on ONE image, so an agent sees the whole site for the price of one screenshot.
 */
export async function lookAtPage(options: LookOptions): Promise<LookResult> {
  const chrome = findChromeBinary(options.chromePath);
  if (!chrome) {
    throw new Error("Chrome or Chromium was not found. Install it, pass --chrome <path>, or measure with your own browser tool.");
  }
  if (options.url && !/^https?:\/\//.test(options.url)) throw new Error("--url must start with http:// or https://");

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "df-look-"));
  let server: { url: string; close: () => Promise<void> } | null = null;
  let proc: ChildProcess | null = null;
  const clients: CdpClient[] = [];
  try {
    if (!options.url) {
      const root = options.root ?? process.cwd();
      const entry = options.entry ?? "index.html";
      if (!fs.existsSync(path.join(root, entry))) throw new Error(`Entry file not found: ${path.join(root, entry)}`);
      server = await startStaticServer(root);
    }
    const url = options.url ?? `${server!.url}/${options.entry ?? "index.html"}`;
    // Software WebGL lets 3D scenes render on machines without a usable GPU.
    const launched = await launchChrome(chrome, profile, [
      "--enable-unsafe-swiftshader",
      "--hide-scrollbars",
      "--mute-audio",
      // Views run side by side in their own windows; keep every one of them animating.
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
    ]);
    proc = launched.proc;
    const { port } = launched;
    const consoleErrors = new Set<string>();
    const newPage = async (): Promise<CdpClient> => {
      const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
      const target = (await res.json()) as { webSocketDebuggerUrl?: string };
      if (!target.webSocketDebuggerUrl) throw new Error("No inspectable Chrome page target available");
      const page = await CdpClient.connect(target.webSocketDebuggerUrl);
      clients.push(page);
      page.on("Runtime.exceptionThrown", (p) => {
        const d = p.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
        consoleErrors.add((d?.exception?.description ?? d?.text ?? "Uncaught exception").split("\n")[0]!.slice(0, 200));
      });
      await page.send("Page.enable");
      await page.send("Runtime.enable");
      await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
      return page;
    };

    const open = async (size: (typeof SIZES)[number], reduced: boolean): Promise<CdpClient> => {
      const page = await newPage();
      await page.send("Emulation.setDeviceMetricsOverride", {
        width: size.width,
        height: size.height,
        deviceScaleFactor: 1,
        mobile: size.mobile,
      });
      await page.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }],
      });
      const loaded = new Promise<void>((resolve) => page.on("Page.loadEventFired", () => resolve()));
      const nav = await page.send("Page.navigate", { url });
      if (typeof nav.errorText === "string" && nav.errorText) throw new Error(`Could not open ${url}: ${nav.errorText}`);
      await Promise.race([loaded, wait(15_000)]);
      await wait(options.settleMs ?? 1200);
      return page;
    };

    const measure = async (page: CdpClient): Promise<Record<string, unknown>> =>
      (await page.evalValue<Record<string, unknown>>(options.script)) ?? {};
    const view = async (size: (typeof SIZES)[number]) => {
      const page = await open(size, false);
      const seen = await measure(page);
      const shots: string[] = [];
      const captures: Capture[] = [];
      for (const stop of size.stops) {
        await page.evalValue(`scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*${stop},behavior:"instant"})`);
        // Sites with their own scroll engine ignore scrollTo; give them a real wheel turn.
        if (await page.evalValue<boolean>("document.documentElement.scrollHeight <= innerHeight + 10")) {
          await page.send("Input.dispatchMouseEvent", {
            type: "mouseWheel",
            x: size.width / 2,
            y: size.height / 2,
            deltaX: 0,
            deltaY: stop === 0 ? 0 : size.height,
          });
        }
        await wait(650);
        shots.push(String((await page.send("Page.captureScreenshot", { format: "jpeg", quality: 70 })).data));
        if (options.readability) {
          const boxes = (await page.evalValue<TextBox[]>(COLLECT_TEXT)) ?? [];
          await page.evalValue(HIDE_TEXT);
          await wait(80);
          const bare = String((await page.send("Page.captureScreenshot", { format: "jpeg", quality: 60 })).data);
          await page.evalValue(SHOW_TEXT);
          captures.push({ view: size.mobile ? "phone" : "desktop", at: stop, width: size.width, bare, boxes });
        }
      }
      return { seen, shots, captures };
    };
    const [desktop, mobile, reduced] = await Promise.all([
      view(SIZES[0]),
      view(SIZES[1]),
      options.reducedMotion ? open(SIZES[0], true).then(measure) : null,
    ]);
    const shots = [...desktop.shots, ...mobile.shots];
    const page = await newPage();
    const readability = options.readability
      ? await page.evalValue<ReadabilityReport>(judgeCaptures([...desktop.captures, ...mobile.captures]))
      : null;

    // Lay the captures out in a blank page: desktop in two rows of four, phones underneath.
    const width = 1440;
    const deskW = width / 4;
    const deskH = (deskW * 900) / 1440;
    const phoneW = width / 6;
    const phoneH = (phoneW * 844) / 390;
    const height = Math.ceil(deskH * 2 + phoneH);
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    const cells = shots.map((data, i) => {
      const phone = i >= 8;
      const col = phone ? i - 8 : i % 4;
      return {
        src: `data:image/jpeg;base64,${data}`,
        x: col * (phone ? phoneW : deskW),
        y: phone ? deskH * 2 : Math.floor(i / 4) * deskH,
        w: phone ? phoneW : deskW,
        h: phone ? phoneH : deskH,
      };
    });
    await page.evalValue(`(async () => {
      document.body.style.margin = "0";
      await Promise.all(${JSON.stringify(cells)}.map((c) => {
        const i = new Image();
        i.src = c.src;
        i.style.cssText = \`position:absolute;left:\${c.x}px;top:\${c.y}px;width:\${c.w}px;height:\${c.h}px;outline:2px solid #888\`;
        document.body.append(i);
        return i.decode();
      }));
    })()`);
    const sheet = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 80 });
    fs.mkdirSync(path.dirname(options.sheet), { recursive: true });
    fs.writeFileSync(options.sheet, Buffer.from(String(sheet.data), "base64"));
    return { desktop: desktop.seen, mobile: mobile.seen, reduced, consoleErrors: [...consoleErrors].slice(0, 5), readability, sheet: options.sheet };
  } finally {
    for (const client of clients) client.close();
    if (proc) await stopChrome(proc);
    if (server) await server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

export interface RenderOptions {
  root: string;
  /** A page of your own that draws the picture (Three.js, canvas, SVG or CSS). */
  entry: string;
  out: string;
  width: number;
  height: number;
  chromePath?: string;
  /** When set, render a video: the page's window.renderFrame(seconds, length) draws each frame. */
  seconds?: number;
  fps?: number;
}

/**
 * Turn a scene written in code into a real image file, for projects with no photos and no image
 * generator. The page may set `window.renderReady = false` and flip it to true when it has drawn.
 */
export async function renderImage(options: RenderOptions): Promise<{ out: string; errors: string[] }> {
  const chrome = findChromeBinary(options.chromePath);
  if (!chrome) throw new Error("Chrome or Chromium was not found. Install it or pass --chrome <path>.");
  if (!fs.existsSync(path.join(options.root, options.entry))) throw new Error(`Scene page not found: ${options.entry}`);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "df-render-"));
  let server: { url: string; close: () => Promise<void> } | null = null;
  let proc: ChildProcess | null = null;
  let page: CdpClient | null = null;
  try {
    server = await startStaticServer(options.root);
    const launched = await launchChrome(chrome, profile, ["--enable-unsafe-swiftshader", "--hide-scrollbars", "--mute-audio"]);
    proc = launched.proc;
    const res = await fetch(`http://127.0.0.1:${launched.port}/json/new?about:blank`, { method: "PUT" });
    const target = (await res.json()) as { webSocketDebuggerUrl?: string };
    if (!target.webSocketDebuggerUrl) throw new Error("No inspectable Chrome page target available");
    page = await CdpClient.connect(target.webSocketDebuggerUrl);
    const errors: string[] = [];
    page.on("Runtime.exceptionThrown", (p) => {
      const d = p.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
      errors.push((d?.exception?.description ?? d?.text ?? "Uncaught exception").split("\n")[0]!.slice(0, 200));
    });
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: options.width,
      height: options.height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const loaded = new Promise<void>((resolve) => page!.on("Page.loadEventFired", () => resolve()));
    await page.send("Page.navigate", { url: `${server.url}/${options.entry}` });
    await Promise.race([loaded, wait(15_000)]);
    for (let i = 0; i < 40; i++) {
      await wait(250);
      if (await page.evalValue<boolean>("window.renderReady !== false")) break;
    }
    await wait(400);
    if (options.seconds) {
      if (!(await page.evalValue<boolean>("typeof window.renderFrame === 'function'"))) {
        throw new Error("For video the scene page must define window.renderFrame(seconds, length). See data/media/film.html.");
      }
      const fps = options.fps ?? 30;
      const frames = path.join(profile, "frames");
      fs.mkdirSync(frames);
      const total = Math.round(options.seconds * fps);
      for (let i = 0; i < total; i++) {
        await page.evalValue(`window.renderTime=${i / fps};window.renderFrame(${i / fps},${options.seconds});new Promise(r=>requestAnimationFrame(()=>r(true)))`);
        const frame = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 92 });
        fs.writeFileSync(path.join(frames, `${String(i).padStart(5, "0")}.jpg`), Buffer.from(String(frame.data), "base64"));
      }
      fs.mkdirSync(path.dirname(options.out), { recursive: true });
      // Every frame is a keyframe so a page can seek it smoothly while scrolling.
      const encode = spawnSync("ffmpeg", ["-y", "-framerate", String(fps), "-i", path.join(frames, "%05d.jpg"), "-c:v", "libx264",
        "-g", "1", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", options.out], { encoding: "utf8" });
      if (encode.error) throw new Error("ffmpeg was not found. Install it to render video, or render still images.");
      if (encode.status !== 0) throw new Error(`ffmpeg failed: ${encode.stderr.trim().split("\n").pop()}`);
      // A poster from the first frame, for the moment before the video loads.
      fs.copyFileSync(path.join(frames, "00000.jpg"), options.out.replace(/\.\w+$/, ".jpg"));
      return { out: options.out, errors: errors.slice(0, 5) };
    }
    const shot = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
    fs.mkdirSync(path.dirname(options.out), { recursive: true });
    fs.writeFileSync(options.out, Buffer.from(String(shot.data), "base64"));
    return { out: options.out, errors: errors.slice(0, 5) };
  } finally {
    page?.close();
    if (proc) await stopChrome(proc);
    if (server) await server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}
