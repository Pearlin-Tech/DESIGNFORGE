import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(TEST_DIR, "..", "..", "dist", "cli.js");

const tempDirs: string[] = [];

function makeTempDir(prefix = "designforge-quality-test-"): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

function runCli(args: string[]) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_PATH, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

function writeJson(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

describe("DESIGNFORGE CLI — review, seo, fidelity, verify & metrics", () => {
  it("flags code review defects cleanly and passes on clean token-based output", () => {
    const bad = makeTempDir();
    fs.writeFileSync(path.join(bad, "tokens.css"), ":root { --df-color-bg: #fff; }\n", "utf8");
    fs.writeFileSync(
      path.join(bad, "styles.css"),
      ".a { transition: all 200ms; color: var(--df-missing); }\n",
      "utf8",
    );
    fs.writeFileSync(path.join(bad, "script.js"), 'console.log("debug");\n', "utf8");
    fs.writeFileSync(
      path.join(bad, "index.html"),
      '<!doctype html><html lang="en"><body><div id="dup"></div><div id="dup"></div><dialog></dialog></body></html>',
      "utf8",
    );
    const badRep = JSON.parse(runCli(["review", "code", "--root", bad]).stdout);
    assert.equal(badRep.summary.passed, false);
    const ids = new Set(badRep.findings.map((f: { id: string }) => f.id));
    assert.ok(ids.has("rev-missing-tokens"));
    assert.ok(ids.has("rev-transition-all"));
    assert.ok(ids.has("rev-console-log"));
    assert.ok(ids.has("rev-duplicate-id"));
    assert.ok(ids.has("rev-dialog-label"));

    const good = makeTempDir();
    fs.writeFileSync(path.join(good, "tokens.css"), ":root { --df-color-bg: #fff; }\n", "utf8");
    fs.writeFileSync(
      path.join(good, "styles.css"),
      ".a { background: var(--df-color-bg); transition: opacity 150ms; }\n@media (prefers-reduced-motion: reduce) { .a { transition: none; } }\n",
      "utf8",
    );
    const goodRep = JSON.parse(runCli(["review", "code", "--root", good]).stdout);
    assert.equal(goodRep.summary.passed, true);
    assert.equal(goodRep.summary.error, 0);
  });

  it("audits SEO titles, headings, links, alt text, JSON-LD, and warns honestly instead of fabricating", () => {
    const root = makeTempDir();
    fs.writeFileSync(
      path.join(root, "index.html"),
      `<!doctype html>
<html lang="en">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Clean Product Page With Ideal Length</title>
  <meta name="description" content="A factual concise description explaining the real purpose of this test product page without placeholder text.">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","name":"Test"}</script>
</head>
<body>
  <header><a href="#missing">Broken</a></header>
  <main><h1>Hello</h1><h3>Skipped level</h3><img src="x.png" alt=""></main>
  <footer>Done</footer>
</body>
</html>`,
      "utf8",
    );
    const rep = JSON.parse(runCli(["seo", "check", "--root", root]).stdout);
    assert.equal(rep.summary.pagesChecked, 1);
    const page = rep.pages[0];
    assert.deepEqual(page.brokenInternalLinks, ["#missing"]);
    assert.equal(page.imagesMissingAlt, 1);
    assert.ok(page.findings.some((f: { id: string; severity: string }) => f.id === "seo-canonical" && f.severity === "warn"));
    assert.ok(page.findings.some((f: { id: string; severity: string }) => f.id === "seo-heading-order" && f.severity === "warn"));
    assert.ok(page.findings.some((f: { id: string; severity: string }) => f.id === "seo-json-ld" && f.severity === "pass"));
  });

  it("compares only assigned reference aspects and keeps unavailable/static motion UNVERIFIED", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-fid-work-");
    writeJson(path.join(work, "refs.json"), {
      schemaVersion: 1,
      references: [
        {
          id: "ref-down",
          sourceType: "url",
          locator: "https://example.com/unavailable",
          governs: ["layout"],
          accessStatus: "unavailable",
          inspectionMethod: "none",
          attribution: { title: "Unavailable URL", creator: "N/A", sourceUrl: "https://example.com/unavailable", usageNote: "Uninspected" },
          observations: [],
          assumptions: [],
          unavailable: ["Blocked"],
          recordedAt: "2026-12-19T18:00:00.000Z",
        },
        {
          id: "ref-shot",
          sourceType: "screenshot",
          locator: "refs/shot.png",
          governs: ["typography", "motion"],
          accessStatus: "inspected",
          inspectionMethod: "image-read",
          attribution: { title: "Shot", creator: "Dev", sourceUrl: null, usageNote: "Principles only" },
          observations: [{ aspect: "typography", detail: "Crisp sans", confidence: "high" }],
          assumptions: [],
          unavailable: [],
          recordedAt: "2026-12-19T18:00:00.000Z",
        },
      ],
      conflicts: [],
      createdAt: "2026-12-19T18:00:00.000Z",
      updatedAt: "2026-12-19T18:00:00.000Z",
    });
    assert.equal(runCli(["reference", "update", "--root", root, "--file", path.join(work, "refs.json")]).status, 0);

    const cmp = JSON.parse(runCli(["reference", "compare", "--root", root]).stdout);
    assert.equal(cmp.summary.referencesReviewed, 2);
    assert.equal(cmp.summary.aspectsTotal, 3);
    const down = cmp.references.find((r: { referenceId: string }) => r.referenceId === "ref-down");
    assert.equal(down.items[0].status, "UNVERIFIED");
    const shot = cmp.references.find((r: { referenceId: string }) => r.referenceId === "ref-shot");
    const motionItem = shot.items.find((i: { aspect: string }) => i.aspect === "motion");
    assert.equal(motionItem.status, "UNVERIFIED");
    assert.match(motionItem.whyItMatters, /static screenshot/i);
  });

  it("supports verify browser --skip-browser, verify lighthouse payload reporting, and metrics summary", () => {
    const root = makeTempDir();
    fs.writeFileSync(path.join(root, "index.html"), "<!doctype html><html><body><h1>Hi</h1></body></html>", "utf8");
    fs.writeFileSync(path.join(root, "app.js"), "const x = 1;\n", "utf8");

    const br = JSON.parse(runCli(["verify", "browser", "--root", root, "--skip-browser"]).stdout);
    assert.equal(br.status, "UNVERIFIED");
    assert.deepEqual(br.sequenceChecks, []);

    const lh = JSON.parse(
      runCli(["verify", "lighthouse", "--root", root, "--chrome", "/nonexistent/chrome"]).stdout,
    );
    assert.equal(lh.status, "UNVERIFIED");
    assert.equal(lh.scores, null);
    assert.ok(lh.payload.htmlBytes > 0);
    assert.ok(lh.payload.jsBytes > 0);

    assert.equal(runCli(["init", "--root", root, "--mode", "phased"]).status, 0);
    const met = JSON.parse(runCli(["metrics", "summary", "--root", root]).stdout);
    assert.equal(met.stateRecords.totalFiles, 1);
    assert.ok(met.stateRecords.totalBytes > 0);
    assert.equal(met.hostTelemetry.status, "UNAVAILABLE");

    assert.equal(runCli(["verify"]).status, 2);
    assert.equal(runCli(["review"]).status, 2);
    assert.equal(runCli(["seo"]).status, 2);
    assert.equal(runCli(["metrics"]).status, 2);
  });
});
