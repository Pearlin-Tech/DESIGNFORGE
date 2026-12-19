import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { findChromeBinary, startStaticServer } from "./verify.js";

export interface PayloadBreakdown {
  htmlBytes: number;
  cssBytes: number;
  jsBytes: number;
  imageBytes: number;
  fontBytes: number;
  imageFiles: Array<{ file: string; bytes: number }>;
  jsFiles: Array<{ file: string; bytes: number }>;
}

export interface LighthouseScores {
  performance: number | null;
  accessibility: number | null;
  bestPractices: number | null;
  seo: number | null;
}

export interface LighthouseReport {
  schemaVersion: 1;
  root: string;
  testedUrl: string | null;
  status: "PASS" | "UNVERIFIED";
  scores: LighthouseScores | null;
  vitals: {
    fcpMs: number | null;
    lcpMs: number | null;
    cls: number | null;
    tbtMs: number | null;
    speedIndexMs: number | null;
  } | null;
  payload: PayloadBreakdown;
  baselineDelta: Record<string, number | null> | null;
  environment: {
    lighthouseBinary: string | null;
    chromeBinary: string | null;
    nodeVersion: string;
    platform: string;
  };
  limitations: string[];
  reason?: string;
}

function walkBytes(dir: string, root: string, out: PayloadBreakdown): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const d of entries) {
    if (d.name.startsWith(".") || d.name === "node_modules") continue;
    const full = path.join(dir, d.name);
    if (d.isDirectory()) {
      walkBytes(full, root, out);
      continue;
    }
    const size = fs.statSync(full).size;
    const ext = path.extname(d.name).toLowerCase();
    const rel = path.relative(root, full);
    if (ext === ".html") out.htmlBytes += size;
    else if (ext === ".css") out.cssBytes += size;
    else if (ext === ".js" || ext === ".mjs") {
      out.jsBytes += size;
      out.jsFiles.push({ file: rel, bytes: size });
    } else if ([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".svg"].includes(ext)) {
      out.imageBytes += size;
      out.imageFiles.push({ file: rel, bytes: size });
    } else if ([".woff2", ".woff", ".ttf", ".otf"].includes(ext)) {
      out.fontBytes += size;
    }
  }
}

export function measureLocalPayload(root: string): PayloadBreakdown {
  const out: PayloadBreakdown = {
    htmlBytes: 0,
    cssBytes: 0,
    jsBytes: 0,
    imageBytes: 0,
    fontBytes: 0,
    imageFiles: [],
    jsFiles: [],
  };
  walkBytes(root, root, out);
  out.imageFiles.sort((a, b) => a.file.localeCompare(b.file));
  out.jsFiles.sort((a, b) => a.file.localeCompare(b.file));
  return out;
}

function findLighthouseBinary(): string | null {
  const probe = spawnSync("which", ["lighthouse"], { encoding: "utf8" });
  if (probe.status === 0 && probe.stdout.trim()) {
    return probe.stdout.trim();
  }
  return null;
}

export async function runLighthouseCheck(
  root: string,
  options: { entry?: string; outPath?: string; baselinePath?: string; chromePath?: string } = {},
): Promise<LighthouseReport> {
  const entry = options.entry ?? "index.html";
  const payload = measureLocalPayload(root);
  const chromeBinary = findChromeBinary(options.chromePath);
  const lighthouseBinary = findLighthouseBinary();
  const environment = {
    lighthouseBinary,
    chromeBinary,
    nodeVersion: process.version,
    platform: process.platform,
  };

  if (!lighthouseBinary || !chromeBinary) {
    const missing = [!lighthouseBinary ? "lighthouse CLI" : "", !chromeBinary ? "Chrome/Chromium" : ""]
      .filter(Boolean)
      .join(" and ");
    return {
      schemaVersion: 1,
      root,
      testedUrl: null,
      status: "UNVERIFIED",
      scores: null,
      vitals: null,
      payload,
      baselineDelta: null,
      environment,
      reason: `Unavailable in environment: missing ${missing}. Local disk payload bytes were measured directly.`,
      limitations: [
        "No Lighthouse scores fabricated — install `lighthouse` globally (or run with network/npx) to capture real Lighthouse metrics.",
        "Local payload figures reflect uncompressed files on disk (not gzip/brotli transfer sizes).",
      ],
    };
  }

  const serverHandle = await startStaticServer(root);
  const testedUrl = `${serverHandle.url}/${entry}`;
  try {
    const args = [
      testedUrl,
      "--output=json",
      "--quiet",
      "--only-categories=performance,accessibility,best-practices,seo",
      '--chrome-flags=--headless=new --disable-gpu --no-first-run',
    ];
    const res = spawnSync(lighthouseBinary, args, {
      encoding: "utf8",
      timeout: 60_000,
      maxBuffer: 20 * 1024 * 1024,
      env: { ...process.env, CHROME_PATH: chromeBinary },
    });
    if (res.status !== 0 || !res.stdout.trim()) {
      return {
        schemaVersion: 1,
        root,
        testedUrl,
        status: "UNVERIFIED",
        scores: null,
        vitals: null,
        payload,
        baselineDelta: null,
        environment,
        reason: `Lighthouse exited with code ${res.status}: ${(res.stderr || "").trim().slice(0, 300)}`,
        limitations: ["Lighthouse failed to complete; local payload bytes were still measured."],
      };
    }

    const raw = JSON.parse(res.stdout) as {
      categories?: Record<string, { score?: number | null }>;
      audits?: Record<string, { numericValue?: number }>;
    };
    const toPct = (v: number | null | undefined): number | null =>
      typeof v === "number" ? Math.round(v * 100) : null;

    const scores: LighthouseScores = {
      performance: toPct(raw.categories?.performance?.score),
      accessibility: toPct(raw.categories?.accessibility?.score),
      bestPractices: toPct(raw.categories?.["best-practices"]?.score),
      seo: toPct(raw.categories?.seo?.score),
    };
    const vitals = {
      fcpMs: raw.audits?.["first-contentful-paint"]?.numericValue ?? null,
      lcpMs: raw.audits?.["largest-contentful-paint"]?.numericValue ?? null,
      cls: raw.audits?.["cumulative-layout-shift"]?.numericValue ?? null,
      tbtMs: raw.audits?.["total-blocking-time"]?.numericValue ?? null,
      speedIndexMs: raw.audits?.["speed-index"]?.numericValue ?? null,
    };

    let baselineDelta: Record<string, number | null> | null = null;
    if (options.baselinePath && fs.existsSync(options.baselinePath)) {
      const prev = JSON.parse(fs.readFileSync(options.baselinePath, "utf8")) as {
        scores?: LighthouseScores | null;
      };
      if (prev.scores) {
        baselineDelta = {
          performance:
            scores.performance !== null && prev.scores.performance !== null
              ? scores.performance - prev.scores.performance
              : null,
          accessibility:
            scores.accessibility !== null && prev.scores.accessibility !== null
              ? scores.accessibility - prev.scores.accessibility
              : null,
          bestPractices:
            scores.bestPractices !== null && prev.scores.bestPractices !== null
              ? scores.bestPractices - prev.scores.bestPractices
              : null,
          seo: scores.seo !== null && prev.scores.seo !== null ? scores.seo - prev.scores.seo : null,
        };
      }
    }

    const report: LighthouseReport = {
      schemaVersion: 1,
      root,
      testedUrl,
      status: "PASS",
      scores,
      vitals,
      payload,
      baselineDelta,
      environment,
      limitations: [
        "Single-run local preview measurement; scores vary slightly across CPU load and network throttling.",
      ],
    };

    if (options.outPath) {
      fs.mkdirSync(path.dirname(options.outPath), { recursive: true });
      fs.writeFileSync(options.outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    }
    return report;
  } finally {
    await serverHandle.close();
  }
}
