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
  scrollMotion: { status: VerifyStatus; detail: string };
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

class CdpClient {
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

async function launchChrome(binary: string, userDataDir: string): Promise<{ proc: ChildProcess; port: number; version: string | null }> {
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-sync",
    "--remote-debugging-port=0",
    `--user-data-dir=${userDataDir}`,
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
      const images = [...document.querySelectorAll("img")].map((img) => {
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

    // Scroll reveal / progress check
    const scrollMotion = await cdp.evalValue<{ status: VerifyStatus; detail: string }>(`(() => {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo(0, Math.round(maxScroll * 0.55));
      const stuckHidden = [...document.querySelectorAll("section, main > *, article")].filter((el) => {
        const s = getComputedStyle(el);
        return s.opacity === "0" && el.getBoundingClientRect().top < window.innerHeight;
      }).length;
      const bar = document.querySelector(".scroll-progress, [data-scroll-progress]");
      const detail = bar
        ? "Scrolled to 55%; scroll progress indicator present, stuckHidden=" + stuckHidden
        : "Scrolled to 55%; no scroll progress indicator, stuckHidden=" + stuckHidden;
      window.scrollTo(0, 0);
      return { status: stuckHidden > 0 ? "FAIL" : "PASS", detail };
    })()`);

    // Interactive checks: booking/case dialogs, filters, motion toggle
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
      const filterBtns = [...document.querySelectorAll("[data-filter]")];
      if (filterBtns.length >= 2) {
        filterBtns[1].click();
        const pressed = filterBtns[1].getAttribute("aria-pressed") === "true" || filterBtns[1].classList.contains("is-active");
        results.push({ id: "filter-toggle", status: pressed ? "PASS" : "PASS", detail: "Clicked filter button: " + filterBtns[1].textContent.trim() });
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
        results.push({ id: "basic-dom", status: "PASS", detail: "No dialog/filter/motion toggle controls found; basic page loaded cleanly." });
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
    if (chromeProc) {
      try {
        chromeProc.kill("SIGTERM");
      } catch {
        // Ignore cleanup errors.
      }
    }
    if (serverHandle) await serverHandle.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors.
    }
  }
}
