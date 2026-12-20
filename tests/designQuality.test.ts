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

function makeTempDir(prefix = "designforge-designq-test-"): string {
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

describe("DESIGNFORGE CLI — design audit & motion-plan", () => {
  it("runs design audit returning contextual prompts with renderedReview UNVERIFIED", () => {
    const root = makeTempDir();
    fs.writeFileSync(
      path.join(root, "index.html"),
      "<!doctype html><html><body><h1>Supercharge your launch 🚀</h1></body></html>",
      "utf8",
    );
    fs.writeFileSync(
      path.join(root, "styles.css"),
      ".grid { display: grid; grid-template-columns: repeat(3, 1fr); transition: all 200ms; }",
      "utf8",
    );
    const res = runCli(["design", "audit", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.renderedReview, "UNVERIFIED");
    const kinds = new Set(out.findings.map((f: { kind: string }) => f.kind));
    assert.ok(kinds.has("decorative-symbols"));
    assert.ok(kinds.has("marketing-cliche"));
    assert.ok(kinds.has("grid"));
    assert.ok(kinds.has("motion-properties"));
  });

  it("runs design motion-plan returning choreography specs and budget-gated 3D", () => {
    const root = makeTempDir();
    const res = runCli([
      "design",
      "motion-plan",
      "--root",
      root,
      "--types",
      "portfolio",
      "--budget",
      "low",
    ]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.deepEqual(out.projectTypes, ["portfolio"]);
    assert.equal(out.timingSource, "inferred-default");
    assert.ok(out.sequences.some((s: { category: string }) => s.category === "circular-orbital-gallery"));
    assert.ok(!out.sequences.some((s: { category: string }) => s.category === "selective-3d-scene"));
  });
});
