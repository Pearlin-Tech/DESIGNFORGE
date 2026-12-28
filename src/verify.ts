import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

export type VerifyStatus = "PASS" | "FAIL" | "UNVERIFIED";

export interface ViewportMetrics {
  name: "desktop" | "tablet" | "mobile";
  width: number;
  height: number;
  scrollWidth: number;
  clientWidth: number;
  overflow: boolean;
  h1Text: string | null;
  h1FontFamily: string | null;
  h1FontSize: string | null;
  bodyFontFamily: string | null;
  bodyFontSize: string | null;
  bodyLineHeight: string | null;
  smallTapTargets: number;
  screenshotPath: string | null;
}

export interface ImageCheck {
  src: string;
  alt: string;
  loaded: boolean;
  naturalWidth: number;
  naturalHeight: number;
  renderedWidth: number;
  renderedHeight: number;
  aspectDrift: number | null;
}

export interface InteractionCheck {
  id: string;
  status: VerifyStatus;
  detail: string;
}

export interface SequenceCheck {
  id: string;
  target: string;
  status: VerifyStatus;
  before: string | null;
  after: string | null;
  detail: string;
}

export interface ReverseScrollSnapshot {
  hasParallax: boolean;
  hasScrub: boolean;
  parallaxTransform: string | null;
  scrubProgress?: string | null;
  scrubLineStates: string[];
  scrubImgStates: string[];
}

export function evaluateReverseScroll(
  snapStart: ReverseScrollSnapshot,
  snapMid: ReverseScrollSnapshot,
  snapBack: ReverseScrollSnapshot,
): SequenceCheck {
  const parallaxMoved = snapStart.hasParallax && snapMid.parallaxTransform !== snapStart.parallaxTransform;
  const scrubLineMoved =
    snapStart.hasScrub &&
    JSON.stringify(snapMid.scrubLineStates) !== JSON.stringify(snapStart.scrubLineStates);
  const scrubImgMoved =
    snapStart.hasScrub &&
    JSON.stringify(snapMid.scrubImgStates) !== JSON.stringify(snapStart.scrubImgStates);
  const scrubMoved = scrubLineMoved || scrubImgMoved;
  const movedForward = parallaxMoved || scrubMoved;

  const target = snapStart.hasScrub ? "[data-scrub-line] / [data-scrub-img]" : "[data-parallax]";
  const before = `midProgress=${snapMid.scrubProgress ?? "mid"}`;
  const after = `backProgress=${snapBack.scrubProgress ?? "0"}`;

  if (!movedForward) {
    return {
      id: "reverse-scroll",
      target,
      status: "UNVERIFIED",
      before,
      after,
      detail: "No forward movement observed; static content cannot verify reverse scroll.",
    };
  }

  const parallaxReverted = !parallaxMoved || snapBack.parallaxTransform === snapStart.parallaxTransform;
  const scrubReverted =
    !scrubMoved ||
    ((!scrubLineMoved || JSON.stringify(snapBack.scrubLineStates) === JSON.stringify(snapStart.scrubLineStates)) &&
      (!scrubImgMoved || JSON.stringify(snapBack.scrubImgStates) === JSON.stringify(snapStart.scrubImgStates)));
  const reversedOk = parallaxReverted && scrubReverted;

  return {
    id: "reverse-scroll",
    target,
    status: reversedOk ? "PASS" : "FAIL",
    before,
    after,
    detail: reversedOk
      ? "Forward movement detected and continuous scroll states reversed cleanly when scrolling back to top."
      : `Forward movement occurred but reverse scroll did not reset cleanly (parallaxReverted=${parallaxReverted}, scrubReverted=${scrubReverted}).`,
  };
}

export interface BrowserVerifyReport {
  schemaVersion: 1;
  root: string;
  entry: string;
  status: VerifyStatus;
  browser: {
    found: boolean;
    binary: string | null;
    version: string | null;
  };
  viewports: ViewportMetrics[];
  images: ImageCheck[];
  brokenAnchors: string[];
  consoleErrors: string[];
  interactions: InteractionCheck[];
  scrollMotion: {
    status: VerifyStatus;
    detail: string;
    observedChanges?: string[];
    midScreenshotPath?: string | null;
    endScreenshotPath?: string | null;
  };
  sequenceChecks: SequenceCheck[];
  reducedMotion: { status: VerifyStatus; detail: string; screenshotPath: string | null };
  limitations: string[];
  error?: string;
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

const CHROME_CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

export function findChromeBinary(explicit?: string): string | null {
  const candidates = [explicit, process.env.DESIGNFORGE_CHROME, ...CHROME_CANDIDATES].filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

export async function startStaticServer(
  root: string,
): Promise<{ server: http.Server; url: string; close: () => Promise<void> }> {
  const absRoot = path.resolve(root);
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === "/") relPath = "/index.html";
    const resolved = path.resolve(absRoot, `.${relPath}`);
    if (!resolved.startsWith(absRoot + path.sep) && resolved !== absRoot) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    try {
      const stat = fs.statSync(resolved);
      if (!stat.isFile()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(resolved).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream" });
      fs.createReadStream(resolved).pipe(res);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Failed to bind local preview server");
  }
  const url = `http://127.0.0.1:${addr.port}`;
  return {
    server,
    url,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

export class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>();
  private eventListeners = new Map<string, Array<(params: Record<string, unknown>) => void>>();

  constructor(ws: WebSocket) {
    this.ws = ws;
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data)) as {
        id?: number;
        result?: Record<string, unknown>;
        error?: { message?: string };
        method?: string;
        params?: Record<string, unknown>;
      };
      if (typeof msg.id === "number") {
        const slot = this.pending.get(msg.id);
        if (!slot) return;
        this.pending.delete(msg.id);
        if (msg.error) slot.reject(new Error(msg.error.message ?? "CDP error"));
        else slot.resolve(msg.result ?? {});
      } else if (msg.method) {
        const listeners = this.eventListeners.get(msg.method) ?? [];
        for (const fn of listeners) fn(msg.params ?? {});
      }
    });
  }

  static async connect(wsUrl: string): Promise<CdpClient> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out connecting to Chrome CDP")), 8000);
      ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      });
      ws.addEventListener("error", () => {
        clearTimeout(timer);
        reject(new Error("WebSocket connection to Chrome CDP failed"));
      });
    });
    return new CdpClient(ws);
  }

  on(method: string, fn: (params: Record<string, unknown>) => void): void {
    const list = this.eventListeners.get(method) ?? [];
    list.push(fn);
    this.eventListeners.set(method, list);
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, 15000);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalValue<T>(expression: string): Promise<T> {
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    const ex = res.exceptionDetails as { text?: string } | undefined;
    if (ex) throw new Error(ex.text ?? "Runtime evaluation failed");
    const result = res.result as { value?: T } | undefined;
    return result?.value as T;
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      // Ignore close errors.
    }
  }
}

export async function launchChrome(
  binary: string,
  userDataDir: string,
  extraArgs: string[] = ["--disable-gpu"],
): Promise<{ proc: ChildProcess; port: number; version: string | null }> {
  const args = [
    "--headless=new",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-sync",
    "--remote-debugging-port=0",
    `--user-data-dir=${userDataDir}`,
    ...extraArgs,
    "about:blank",
  ];
  if (process.env.DESIGNFORGE_CHROME_NO_SANDBOX === "1") {
    args.push("--no-sandbox");
  }

  const proc = spawn(binary, args, { stdio: ["ignore", "ignore", "pipe"] });
  let stderrBuf = "";
  const port = await new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Chrome failed to expose DevTools port in time. ${stderrBuf.trim().slice(0, 300)}`));
    }, 10000);
    proc.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (code ${code}). ${stderrBuf.trim().slice(0, 300)}`));
    });
    proc.stderr?.on("data", (chunk: Buffer) => {
      stderrBuf += chunk.toString("utf8");
      const m = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) {
        clearTimeout(timer);
        resolve(Number(m[1]));
      }
    });
  });

  let version: string | null = null;
  try {
    const verRes = await fetch(`http://127.0.0.1:${port}/json/version`);
    if (verRes.ok) {
      const json = (await verRes.json()) as { Browser?: string };
      version = json.Browser ?? null;
    }
  } catch {
    // Optional metadata.
  }

  return { proc, port, version };
}

/** Chrome's crash and update helpers inherit its stderr and can outlive it, which would keep this process running. */
export async function stopChrome(proc: ChildProcess): Promise<void> {
  if (proc.exitCode === null && proc.signalCode === null) {
    const gone = new Promise<void>((resolve) => proc.once("exit", () => resolve()));
    proc.kill("SIGTERM");
    const timer = setTimeout(() => proc.kill("SIGKILL"), 3000);
    await gone;
    clearTimeout(timer);
  }
  proc.stderr?.destroy();
}

async function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export interface BrowserVerifyOptions {
  entry?: string;
  outDir?: string;
  chromePath?: string;
  skipBrowser?: boolean;
}

export async function runBrowserVerify(
  root: string,
  options: BrowserVerifyOptions = {},
): Promise<BrowserVerifyReport> {
  const entry = options.entry ?? "index.html";
  const entryPath = path.join(root, entry);
  if (!fs.existsSync(entryPath)) {
    throw new Error(`Entry file not found: ${entryPath}`);
  }

  if (options.skipBrowser) {
    return {
      schemaVersion: 1,
      root,
      entry,
      status: "UNVERIFIED",
      browser: { found: false, binary: null, version: null },
      viewports: [],
      images: [],
      brokenAnchors: [],
      consoleErrors: [],
      interactions: [],
      scrollMotion: { status: "UNVERIFIED", detail: "Browser run skipped (--skip-browser)." },
      sequenceChecks: [],
      reducedMotion: {
        status: "UNVERIFIED",
        detail: "Browser run skipped (--skip-browser).",
        screenshotPath: null,
      },
      limitations: ["Browser verification was explicitly skipped via --skip-browser."],
    };
  }

  const chrome = findChromeBinary(options.chromePath);
  if (!chrome) {
    return {
      schemaVersion: 1,
      root,
      entry,
      status: "UNVERIFIED",
      browser: { found: false, binary: null, version: null },
      viewports: [],
      images: [],
      brokenAnchors: [],
      consoleErrors: [],
      interactions: [],
      scrollMotion: { status: "UNVERIFIED", detail: "No local Chrome/Chromium binary found." },
      sequenceChecks: [],
      reducedMotion: {
        status: "UNVERIFIED",
        detail: "No local Chrome/Chromium binary found.",
        screenshotPath: null,
      },
      limitations: [
        "Install Google Chrome/Chromium or pass --chrome <path> / set DESIGNFORGE_CHROME.",
      ],
    };
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "df-chrome-"));
  let serverHandle: { url: string; close: () => Promise<void> } | null = null;
  let chromeProc: ChildProcess | null = null;
  let cdp: CdpClient | null = null;

  try {
    if (options.outDir) fs.mkdirSync(options.outDir, { recursive: true });
    serverHandle = await startStaticServer(root);
    const launched = await launchChrome(chrome, userDataDir);
    chromeProc = launched.proc;

    const targetsRes = await fetch(`http://127.0.0.1:${launched.port}/json/list`);
    const targets = (await targetsRes.json()) as Array<{ type: string; webSocketDebuggerUrl?: string }>;
    const pageTarget = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error("No inspectable Chrome page target available");
    }

    cdp = await CdpClient.connect(pageTarget.webSocketDebuggerUrl);
    const consoleErrors: string[] = [];
    cdp.on("Runtime.consoleAPICalled", (params) => {
      if (params.type === "error") {
        const args = (params.args as Array<{ value?: unknown; description?: string }>) ?? [];
        consoleErrors.push(args.map((a) => String(a.value ?? a.description ?? "")).join(" "));
      }
    });
    cdp.on("Runtime.exceptionThrown", (params) => {
      const detail = (params.exceptionDetails as { text?: string })?.text ?? "Uncaught exception";
      consoleErrors.push(detail);
    });

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    const loadDone = new Promise<void>((resolve) => {
      cdp!.on("Page.loadEventFired", () => resolve());
    });
    await cdp.send("Page.navigate", { url: `${serverHandle.url}/${entry}` });
    await Promise.race([loadDone, wait(8000)]);
    await wait(500);

    const viewportsSpec: Array<{ name: "desktop" | "tablet" | "mobile"; width: number; height: number; mobile: boolean }> = [
      { name: "desktop", width: 1440, height: 900, mobile: false },
      { name: "tablet", width: 768, height: 1024, mobile: true },
      { name: "mobile", width: 390, height: 844, mobile: true },
    ];

    const viewports: ViewportMetrics[] = [];
    for (const vp of viewportsSpec) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.mobile,
      });
      await wait(250);
      const metrics = await cdp.evalValue<Omit<ViewportMetrics, "name" | "width" | "height" | "screenshotPath">>(`(() => {
        const h1 = document.querySelector("h1");
        const h1Style = h1 ? getComputedStyle(h1) : null;
        const bodyStyle = getComputedStyle(document.body);
        const controls = [...document.querySelectorAll("a, button, input, select, summary")];
        const small = controls.filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return false;
          const isInlineLink = el.tagName === "A" && !el.classList.contains("btn") && el.closest("p, li, figcaption");
          if (isInlineLink) return false;
          return r.height < 40;
        }).length;
        return {
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
          h1Text: h1 ? h1.textContent.trim().slice(0, 80) : null,
          h1FontFamily: h1Style ? h1Style.fontFamily : null,
          h1FontSize: h1Style ? h1Style.fontSize : null,
          bodyFontFamily: bodyStyle.fontFamily,
          bodyFontSize: bodyStyle.fontSize,
          bodyLineHeight: bodyStyle.lineHeight,
          smallTapTargets: small
        };
      })()`);

      let screenshotPath: string | null = null;
      if (options.outDir) {
        const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
        const data = shot.data as string | undefined;
        if (data) {
          screenshotPath = path.join(options.outDir, `${vp.name}.png`);
          fs.writeFileSync(screenshotPath, Buffer.from(data, "base64"));
        }
      }

      viewports.push({
        name: vp.name,
        width: vp.width,
        height: vp.height,
        ...metrics,
        screenshotPath,
      });
    }

    // Back to desktop for image, anchor, scroll, interaction, reduced-motion checks.
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await wait(200);

    const domChecks = await cdp.evalValue<{ images: ImageCheck[]; brokenAnchors: string[] }>(`(() => {
      const images = [...document.querySelectorAll("img")]
        .filter((img) => {
          const rawSrc = (img.getAttribute("src") || "").trim();
          return rawSrc.length > 0 || !img.closest("[hidden]");
        })
        .map((img) => {
          const r = img.getBoundingClientRect();
          const natRatio = img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : null;
          const renRatio = r.height > 0 ? r.width / r.height : null;
          const aspectDrift = natRatio && renRatio ? Number(Math.abs(natRatio - renRatio).toFixed(2)) : null;
          return {
            src: img.getAttribute("src") || "",
            alt: img.getAttribute("alt") || "",
            loaded: img.complete && img.naturalWidth > 0,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            renderedWidth: Math.round(r.width),
            renderedHeight: Math.round(r.height),
            aspectDrift
          };
        });
      const brokenAnchors = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href")).filter((href) => {
        if (!href || href === "#") return false;
        return !document.getElementById(href.slice(1));
      });
      return { images, brokenAnchors: [...new Set(brokenAnchors)] };
    })()`);

    // Per-sequence verification: evaluate each declared sequence against its own targets and states.
    // A header class change alone NEVER proves that text, parallax, or chapter animations work.
    const sequenceChecks: SequenceCheck[] = [];

    const heroSeq = await cdp.evalValue<SequenceCheck | null>(`(() => {
      const el = document.querySelector(".hero-enter, [data-animate-headline]");
      if (!el) return null;
      const s = getComputedStyle(el);
      const active = s.animationName && s.animationName !== "none";
      return {
        id: "hero-entrance",
        target: el.className || el.tagName.toLowerCase(),
        status: active ? "PASS" : "UNVERIFIED",
        before: "opacity: 0 / translateY (declared keyframe)",
        after: "animationName=" + s.animationName + ", duration=" + s.animationDuration,
        detail: active
          ? "Hero entrance keyframe animation registered and computed on load."
          : "No active CSS animationName detected on hero target."
      };
    })()`);
    if (heroSeq) sequenceChecks.push(heroSeq);

    const scrollSnapshotExpr = `(() => {
      const parallax = document.querySelector("[data-parallax]");
      const bar = document.querySelector(".scroll-progress, [data-scroll-progress]");
      const header = document.querySelector("header");
      const activePlate = document.querySelector(".chapter-plate.is-active, [data-plate].is-active");
      const activeChapter = document.querySelector(".chapter-block.is-active, [data-chapter].is-active");
      const scrubLines = [...document.querySelectorAll("[data-scrub-line]")];
      const scrubImgs = [...document.querySelectorAll("[data-scrub-img]")];
      return {
        scrollY: Math.round(window.scrollY),
        parallaxTransform: parallax ? getComputedStyle(parallax).transform : null,
        barTransform: bar ? getComputedStyle(bar).transform : null,
        headerClass: header ? header.className : "",
        activePlate: activePlate ? (activePlate.getAttribute("data-plate") || activePlate.getAttribute("src")) : null,
        activeChapter: activeChapter ? activeChapter.getAttribute("data-chapter") : null,
        hasParallax: Boolean(parallax),
        hasBar: Boolean(bar),
        hasChapters: Boolean(document.querySelector(".chapter-plate, [data-plate]")),
        hasScrub: scrubLines.length > 0 && scrubImgs.length > 0,
        scrubProgress: document.documentElement.dataset.scrubProgress ?? null,
        scrubLineStates: scrubLines.map((el) => getComputedStyle(el).clipPath + "|" + getComputedStyle(el).opacity),
        scrubImgStates: scrubImgs.map((el) => getComputedStyle(el).opacity + "|" + getComputedStyle(el).transform)
      };
    })()`;

    await cdp.evalValue<void>("window.scrollTo(0, 0)");
    await wait(150);
    const maxScroll = await cdp.evalValue<number>("Math.max(0, document.documentElement.scrollHeight - window.innerHeight)");
    const snapStart = await cdp.evalValue<{
      scrollY: number;
      parallaxTransform: string | null;
      barTransform: string | null;
      headerClass: string;
      activePlate: string | null;
      activeChapter: string | null;
      hasParallax: boolean;
      hasBar: boolean;
      hasChapters: boolean;
      hasScrub: boolean;
      scrubProgress: string | null;
      scrubLineStates: string[];
      scrubImgStates: string[];
    }>(scrollSnapshotExpr);

    const observedChanges: string[] = [];
    let midShotPath: string | null = null;
    let endShotPath: string | null = null;
    let stuckHidden = 0;

    if (maxScroll > 20) {
      // Sample the actual scrub section midpoint when present so tall pages do not miss it.
      const midTargetY = snapStart.hasScrub
        ? await cdp.evalValue<number>(`(() => {
            const el = document.querySelector("[data-scrub-line]")?.closest("section");
            if (!el) return ${Math.round(maxScroll * 0.5)};
            const top = el.getBoundingClientRect().top + window.scrollY;
            const span = Math.max(0, el.offsetHeight - window.innerHeight);
            return Math.max(0, Math.min(${maxScroll}, Math.round(top + span * 0.5)));
          })()`)
        : Math.round(maxScroll * 0.5);
      await cdp.evalValue<void>(`window.scrollTo(0, ${midTargetY})`);
      await wait(500);
      const snapMid = await cdp.evalValue<typeof snapStart>(scrollSnapshotExpr);
      stuckHidden = await cdp.evalValue<number>(`(() => {
        return [...document.querySelectorAll("section, main > *, article")].filter((el) => {
          const s = getComputedStyle(el);
          return s.opacity === "0" && el.getBoundingClientRect().top < window.innerHeight;
        }).length;
      })()`);

      if (snapStart.hasParallax) {
        const changed = snapMid.parallaxTransform !== snapStart.parallaxTransform;
        if (changed) observedChanges.push("parallax-transform");
        sequenceChecks.push({
          id: "scroll-parallax",
          target: "[data-parallax]",
          status: changed ? "PASS" : "FAIL",
          before: snapStart.parallaxTransform,
          after: snapMid.parallaxTransform,
          detail: changed
            ? "Hero background transform moved independently on scroll."
            : "Parallax target declared but computed transform did not change at 50% scroll.",
        });
      }

      if (snapStart.hasBar) {
        const changed = snapMid.barTransform !== snapStart.barTransform;
        if (changed) observedChanges.push("scroll-progress-bar");
        sequenceChecks.push({
          id: "scroll-progress",
          target: ".scroll-progress",
          status: changed ? "PASS" : "FAIL",
          before: snapStart.barTransform,
          after: snapMid.barTransform,
          detail: changed
            ? "Scroll progress bar transform updated across scroll range."
            : "Scroll progress bar did not update transform at 50% scroll.",
        });
      }

      if (snapStart.hasChapters) {
        const plateChanged = snapMid.activePlate !== snapStart.activePlate;
        const chapterChanged = snapMid.activeChapter !== snapStart.activeChapter;
        if (plateChanged) observedChanges.push("chapter-plate-switch");
        if (chapterChanged) observedChanges.push("chapter-text-switch");
        const bothChanged = plateChanged && chapterChanged;
        sequenceChecks.push({
          id: "pinned-chapters",
          target: ".chapter-plate / .chapter-block",
          status: bothChanged ? "PASS" : "FAIL",
          before: `plate=${snapStart.activePlate}, chapter=${snapStart.activeChapter}`,
          after: `plate=${snapMid.activePlate}, chapter=${snapMid.activeChapter}`,
          detail: bothChanged
            ? `Pinned plate switched to "${snapMid.activePlate}" and active chapter text switched to "${snapMid.activeChapter}".`
            : `Pinned storytelling requires both image and text state changes (plateChanged=${plateChanged}, chapterChanged=${chapterChanged}).`,
        });
      }

      if (snapStart.hasScrub) {
        const lineChanged = JSON.stringify(snapMid.scrubLineStates) !== JSON.stringify(snapStart.scrubLineStates);
        const imgChanged = JSON.stringify(snapMid.scrubImgStates) !== JSON.stringify(snapStart.scrubImgStates);
        if (lineChanged) observedChanges.push("scrub-text-mask");
        if (imgChanged) observedChanges.push("scrub-image-crossfade");
        sequenceChecks.push({
          id: "continuous-scrub",
          target: "[data-scrub-line] / [data-scrub-img]",
          status: lineChanged && imgChanged ? "PASS" : "FAIL",
          before: `progress=${snapStart.scrubProgress ?? "0"}`,
          after: `progress=${snapMid.scrubProgress ?? "unknown"}`,
          detail:
            lineChanged && imgChanged
              ? "Continuous scroll-scrubbed text mask and sticky image cross-fade progressed with scroll."
              : `Scroll scrub incomplete (lineChanged=${lineChanged}, imgChanged=${imgChanged}).`,
        });
      }

      if (snapMid.headerClass !== snapStart.headerClass) {
        observedChanges.push("header-scroll-state");
      }

      if (options.outDir) {
        const midShot = await cdp.send("Page.captureScreenshot", { format: "png" });
        if (typeof midShot.data === "string") {
          midShotPath = path.join(options.outDir, "scroll-mid.png");
          fs.writeFileSync(midShotPath, Buffer.from(midShot.data, "base64"));
        }
      }

      await cdp.evalValue<void>(`window.scrollTo(0, ${maxScroll})`);
      await wait(350);
      const snapEnd = await cdp.evalValue<typeof snapStart>(scrollSnapshotExpr);
      if (snapEnd.headerClass !== snapStart.headerClass && !observedChanges.includes("header-scroll-state")) {
        observedChanges.push("header-scroll-state");
      }
      if (options.outDir) {
        const endShot = await cdp.send("Page.captureScreenshot", { format: "png" });
        if (typeof endShot.data === "string") {
          endShotPath = path.join(options.outDir, "scroll-end.png");
          fs.writeFileSync(endShotPath, Buffer.from(endShot.data, "base64"));
        }
      }
      await cdp.evalValue<void>("window.scrollTo(0, 0)");
      await wait(300);
      if (snapStart.hasScrub || snapStart.hasParallax) {
        const snapBack = await cdp.evalValue<typeof snapStart>(scrollSnapshotExpr);
        const revCheck = evaluateReverseScroll(snapStart, snapMid, snapBack);
        if (revCheck.status === "PASS") observedChanges.push("reverse-scroll-reset");
        sequenceChecks.push(revCheck);
      }
    }

    // Check real orbital sequence (both transform and active title)
    const orbitalSeq = await cdp.evalValue<SequenceCheck | null>(`(() => {
      const nextBtn = document.getElementById("next-btn");
      const titleEl = document.getElementById("active-title");
      const firstCard = document.querySelector(".orbit-card");
      if (!nextBtn || !titleEl || !firstCard) return null;
      const beforeTitle = titleEl.textContent;
      const beforeTransform = firstCard.style.transform || getComputedStyle(firstCard).transform;
      nextBtn.click();
      const afterTitle = titleEl.textContent;
      const afterTransform = firstCard.style.transform || getComputedStyle(firstCard).transform;
      const prevBtn = document.getElementById("prev-btn");
      if (prevBtn) prevBtn.click();
      const ok = beforeTitle !== afterTitle && beforeTransform !== afterTransform;
      return {
        id: "orbital-rotation",
        target: "#orbit-ring .orbit-card / #active-title",
        status: ok ? "PASS" : "FAIL",
        before: beforeTitle + " (" + beforeTransform + ")",
        after: afterTitle + " (" + afterTransform + ")",
        detail: ok
          ? "Orbital card target transform and central readout updated in sync."
          : "Orbital interaction failed to update both transform and active title."
      };
    })()`);
    if (orbitalSeq) sequenceChecks.push(orbitalSeq);

    // Header class change alone NEVER counts as passing declared content/scroll motion.
    const contentScrollChanges = observedChanges.filter((c) => c !== "header-scroll-state");
    const declaredScrollFailed = sequenceChecks.some(
      (s) =>
        (s.id === "scroll-parallax" || s.id === "scroll-progress" || s.id === "pinned-chapters") &&
        s.status === "FAIL",
    );
    const scrollMotionStatus: VerifyStatus =
      stuckHidden > 0 || declaredScrollFailed
        ? "FAIL"
        : contentScrollChanges.length > 0
          ? "PASS"
          : "UNVERIFIED";
    const scrollMotion = {
      status: scrollMotionStatus,
      detail:
        stuckHidden > 0
          ? `Visible content trapped at opacity: 0 (${stuckHidden} elements)`
          : declaredScrollFailed
            ? "One or more declared scroll sequences failed to mutate computed properties."
            : contentScrollChanges.length > 0
              ? `Observed content scroll-driven changes: ${observedChanges.join(", ")} (maxScroll=${maxScroll}px)`
              : maxScroll <= 20
                ? "Single-viewport page (no vertical scroll range to evaluate scroll-linked motion)."
                : `No content scroll-linked motion observed (changes=${observedChanges.join(", ") || "none"}; header class alone does not pass).`,
      observedChanges,
      midScreenshotPath: midShotPath,
      endScreenshotPath: endShotPath,
    };

    // Interactive checks: booking/case dialogs, filters, orbital rotation, motion toggle
    const interactions = await cdp.evalValue<InteractionCheck[]>(`(() => {
      const results = [];
      const bookingBtn = document.querySelector("[data-open-booking]");
      const dialog = document.querySelector("dialog");
      if (bookingBtn && dialog) {
        bookingBtn.click();
        const opened = Boolean(dialog.open || dialog.hasAttribute("open"));
        results.push({ id: "dialog-open", status: opened ? "PASS" : "FAIL", detail: opened ? "Dialog opened via [data-open-booking]" : "Dialog did not open" });
        if (opened && typeof dialog.close === "function") dialog.close();
      }
      const nextBtn = document.getElementById("next-btn");
      const activeTitle = document.getElementById("active-title");
      if (nextBtn && activeTitle) {
        const beforeTitle = activeTitle.textContent;
        nextBtn.click();
        const afterTitle = activeTitle.textContent;
        const changed = beforeTitle !== afterTitle;
        results.push({ id: "orbital-rotate", status: changed ? "PASS" : "FAIL", detail: changed ? beforeTitle + " -> " + afterTitle : "Active title did not change after clicking #next-btn" });
        const prevBtn = document.getElementById("prev-btn");
        if (prevBtn) prevBtn.click();
      }
      const filterBtns = [...document.querySelectorAll("[data-filter]")];
      if (filterBtns.length >= 2) {
        filterBtns[1].click();
        const pressed = filterBtns[1].getAttribute("aria-pressed") === "true" || filterBtns[1].classList.contains("is-active");
        results.push({ id: "filter-toggle", status: pressed ? "PASS" : "FAIL", detail: "Clicked filter button: " + filterBtns[1].textContent.trim() + " (pressed=" + pressed + ")" });
        filterBtns[0].click();
      }
      const motionBtn = document.querySelector("[data-motion-toggle], #motion-toggle");
      if (motionBtn) {
        motionBtn.click();
        const reduced = document.documentElement.dataset.reduceMotion === "true" || motionBtn.getAttribute("aria-pressed") === "true";
        results.push({ id: "motion-toggle", status: reduced ? "PASS" : "FAIL", detail: reduced ? "Motion toggle activated reduced state" : "Motion toggle did not set reduced state" });
        motionBtn.click();
      }
      if (results.length === 0) {
        results.push({ id: "basic-dom", status: "PASS", detail: "No dialog/filter/orbital/motion toggle controls found; basic page loaded cleanly." });
      }
      return results;
    })()`);

    // Reduced-motion emulation check
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await wait(200);
    const reducedCheck = await cdp.evalValue<{ status: VerifyStatus; detail: string }>(`(() => {
      const matches = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const bodyScroll = getComputedStyle(document.documentElement).scrollBehavior;
      return {
        status: matches ? "PASS" : "FAIL",
        detail: "prefers-reduced-motion emulated=" + matches + ", scrollBehavior=" + bodyScroll
      };
    })()`);

    let rmShotPath: string | null = null;
    if (options.outDir) {
      const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
      const data = shot.data as string | undefined;
      if (data) {
        rmShotPath = path.join(options.outDir, "reduced-motion.png");
        fs.writeFileSync(rmShotPath, Buffer.from(data, "base64"));
      }
    }

    const hasFail =
      viewports.some((v) => v.overflow) ||
      domChecks.images.some((i) => !i.loaded) ||
      domChecks.brokenAnchors.length > 0 ||
      consoleErrors.length > 0 ||
      scrollMotion.status === "FAIL" ||
      interactions.some((i) => i.status === "FAIL") ||
      reducedCheck.status === "FAIL";

    return {
      schemaVersion: 1,
      root,
      entry,
      status: hasFail ? "FAIL" : "PASS",
      browser: { found: true, binary: chrome, version: launched.version },
      viewports,
      images: domChecks.images,
      brokenAnchors: domChecks.brokenAnchors,
      consoleErrors,
      interactions,
      scrollMotion,
      sequenceChecks,
      reducedMotion: { ...reducedCheck, screenshotPath: rmShotPath },
      limitations: [
        "Automated headless check verifies DOM, computed styles, overflow, images, interactions, and screenshots; human/agent visual review of PNG screenshots is still required for aesthetic fidelity.",
      ],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      schemaVersion: 1,
      root,
      entry,
      status: "UNVERIFIED",
      browser: { found: true, binary: chrome, version: null },
      viewports: [],
      images: [],
      brokenAnchors: [],
      consoleErrors: [],
      interactions: [],
      scrollMotion: { status: "UNVERIFIED", detail: "Browser launch/session failed." },
      sequenceChecks: [],
      reducedMotion: {
        status: "UNVERIFIED",
        detail: "Browser launch/session failed.",
        screenshotPath: null,
      },
      limitations: [
        "Chrome binary was found, but launching headless CDP failed in this environment.",
      ],
      error: message,
    };
  } finally {
    if (cdp) cdp.close();
    if (chromeProc) await stopChrome(chromeProc);
    if (serverHandle) await serverHandle.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors.
    }
  }
}
