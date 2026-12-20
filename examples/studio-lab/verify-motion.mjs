import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, "dist");
const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      const filePath = path.join(DIST_DIR, reqPath === "/" ? "index.html" : reqPath);
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function waitForJson(url, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async open() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || "Evaluation error");
    }
    return res.result?.value;
  }
  close() {
    this.ws.close();
  }
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
    throw new Error("Missing dist/index.html — run npm --prefix examples/studio-lab run build first.");
  }
  const { server, url } = await startServer();
  const port = 9222 + Math.floor(Math.random() * 500);
  const chrome = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu-sandbox",
      `--remote-debugging-port=${port}`,
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  try {
    const targets = await waitForJson(`http://127.0.0.1:${port}/json/list`);
    const page = targets.find((t) => t.type === "page") || targets[0];
    const cdp = new CDPClient(page.webSocketDebuggerUrl);
    await cdp.open();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    await cdp.send("Page.navigate", { url });
    await new Promise((r) => setTimeout(r, 80));
    const textEarly = await cdp.eval(`(() => {
      const span = document.querySelector(".hero-title span span");
      if (!span) return null;
      const cs = getComputedStyle(span);
      return { opacity: cs.opacity, filter: cs.filter, transform: cs.transform };
    })()`);

    await new Promise((r) => setTimeout(r, 900));
    const textSettled = await cdp.eval(`(() => {
      const span = document.querySelector(".hero-title span span");
      if (!span) return null;
      const cs = getComputedStyle(span);
      return { opacity: cs.opacity, filter: cs.filter, transform: cs.transform };
    })()`);

    const initialScene = await cdp.eval(`(() => {
      const frame = document.querySelector(".stage-frame");
      const cap = document.getElementById("scene-caption-status");
      return {
        mode: frame?.getAttribute("data-scene-mode"),
        inView: frame?.getAttribute("data-scene-in-view"),
        caption: cap?.textContent,
      };
    })()`);

    const parallaxStart = await cdp.eval(`(() => {
      const imgs = [...document.querySelectorAll(".plate-window img")];
      return imgs.map((img) => getComputedStyle(img).transform);
    })()`);

    // Native anchor scroll / Lenis check
    await cdp.eval(`(() => {
      const link = document.querySelector('a[href="#studies"]');
      if (link) link.click();
    })()`);
    await new Promise((r) => setTimeout(r, 250));
    await cdp.eval(`window.scrollTo(0, 820)`);
    await new Promise((r) => setTimeout(r, 450));
    const parallaxMid = await cdp.eval(`(() => {
      const imgs = [...document.querySelectorAll(".plate-window img")];
      const frame = document.querySelector(".stage-frame");
      return {
        scrollY: window.scrollY,
        transforms: imgs.map((img) => getComputedStyle(img).transform),
        heroInView: frame?.getAttribute("data-scene-in-view"),
        hasLenisClass: document.documentElement.classList.contains("lenis"),
      };
    })()`);

    await cdp.eval(`window.scrollTo(0, 1450)`);
    await new Promise((r) => setTimeout(r, 350));
    const parallaxEnd = await cdp.eval(`(() => {
      const imgs = [...document.querySelectorAll(".plate-window img")];
      return imgs.map((img) => getComputedStyle(img).transform);
    })()`);

    // Back to top and toggle Static view
    await cdp.eval(`window.scrollTo(0, 0)`);
    await new Promise((r) => setTimeout(r, 200));
    await cdp.eval(`document.getElementById("fallback-toggle")?.click()`);
    await new Promise((r) => setTimeout(r, 200));
    const afterToggle = await cdp.eval(`(() => {
      const frame = document.querySelector(".stage-frame");
      const cap = document.getElementById("scene-caption-status");
      const btn = document.getElementById("fallback-toggle");
      return {
        mode: frame?.getAttribute("data-scene-mode"),
        caption: cap?.textContent,
        ariaPressed: btn?.getAttribute("aria-pressed"),
        buttonLabel: btn?.textContent,
      };
    })()`);

    // Reset toggle and test prefers-reduced-motion: reduce
    await cdp.eval(`document.getElementById("fallback-toggle")?.click()`);
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await new Promise((r) => setTimeout(r, 250));
    const reducedState = await cdp.eval(`(() => {
      const frame = document.querySelector(".stage-frame");
      const cap = document.getElementById("scene-caption-status");
      return {
        mode: frame?.getAttribute("data-scene-mode"),
        caption: cap?.textContent,
        lenisActive: document.documentElement.classList.contains("lenis"),
      };
    })()`);

    const parallaxChanged =
      JSON.stringify(parallaxStart) !== JSON.stringify(parallaxMid) ||
      JSON.stringify(parallaxMid) !== JSON.stringify(parallaxEnd);

    const textRevealChanged =
      textEarly && textSettled
        ? textEarly.opacity !== textSettled.opacity ||
          textEarly.filter !== textSettled.filter ||
          textEarly.transform !== textSettled.transform
        : false;

    const report = {
      url,
      checks: {
        blurTextReveal: {
          status: textRevealChanged ? "PASS" : "FAIL",
          observedChange: textRevealChanged,
          early: textEarly,
          settled: textSettled,
        },
        imageParallaxScroll: {
          status: parallaxChanged ? "PASS" : "FAIL",
          start: parallaxStart,
          mid: parallaxMid.transforms,
          end: parallaxEnd,
        },
        offScreenScenePause: {
          status: parallaxMid.heroInView === "false" ? "PASS" : "WARN",
          initialInView: initialScene.inView,
          scrolledInView: parallaxMid.heroInView,
          scrollY: parallaxMid.scrollY,
        },
        lenisActiveOnDefault: {
          status: parallaxMid.hasLenisClass ? "PASS" : "UNVERIFIED",
          hasLenisClass: parallaxMid.hasLenisClass,
        },
        staticToggle: {
          status:
            afterToggle.mode === "static-user" && afterToggle.ariaPressed === "true"
              ? "PASS"
              : "FAIL",
          before: initialScene,
          after: afterToggle,
        },
        reducedMotionFallback: {
          status: reducedState.mode === "static-reduced-motion" ? "PASS" : "FAIL",
          state: reducedState,
        },
        liveWebGL2: {
          status: initialScene.mode === "live" ? "PASS" : "UNVERIFIED",
          reason:
            initialScene.mode === "live"
              ? "WebGL 2 live canvas active"
              : `Headless Chrome mode=${initialScene.mode}; hardware WebGL 2 requires GPU-capable browser verification.`,
        },
      },
    };

    console.log(JSON.stringify(report, null, 2));
    cdp.close();
  } finally {
    chrome.kill("SIGTERM");
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
