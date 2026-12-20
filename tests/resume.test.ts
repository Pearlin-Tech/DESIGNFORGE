import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { evaluateReverseScroll } from "../src/verify.js";

const CLI = path.resolve(process.cwd(), "dist", "cli.js");

function runCli(args: string[]): Record<string, unknown> {
  const out = execFileSync(process.execPath, [CLI, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(out) as Record<string, unknown>;
}

function makeBrief(updatedAt: string): Record<string, unknown> {
  return {
    schemaVersion: 1,
    status: "confirmed",
    project: {
      goal: "Portfolio site",
      audience: "Design directors",
      primaryAction: "Send inquiry",
      constraints: [],
      existingBrand: { preserveColors: false, preserveFonts: false, notes: "" },
    },
    scope: { mode: "phased", pages: ["index.html"] },
    voiceAndTone: ["editorial"],
    motionPreference: "subtle",
    densityPreference: "spacious",
    directionsOffered: [
      {
        id: "dir-index",
        name: "Editorial Index",
        summary: "Scannable rows with preview",
        layout: "Index",
        typography: "Serif",
        palette: "Obsidian",
        motion: "Subtle",
        tradeoffs: "Lower drama",
      },
    ],
    chosenDirection: {
      id: "dir-index",
      summary: "Editorial Index",
      rationale: "Selected by user",
      selectedBy: "user",
    },
    references: [],
    missingAssets: [],
    assumptions: [],
    decisions: [
      {
        id: "d1",
        question: "Direction?",
        answer: "Editorial Index",
        source: "user",
        recordedAt: "2026-12-20T05:00:00.000Z",
      },
    ],
    createdAt: "2026-12-20T05:00:00.000Z",
    updatedAt,
  };
}

describe("DESIGNFORGE CLI — state resume", () => {
  it("recommends start-brief when no saved records exist and keeps verification unverified", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-resume-empty-"));
    try {
      const report = runCli(["state", "resume", "--root", tmp]);
      assert.equal(report.skipInterview, false);
      assert.equal(report.resumeAction, "start-brief");
      assert.equal((report.planCache as { status: string }).status, "missing");
      assert.equal((report.verification as { status: string }).status, "unverified");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("distinguishes stale cached plan from missing verification evidence", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-resume-stale-"));
    try {
      runCli(["init", "--root", tmp, "--mode", "phased"]);
      const dfDir = path.join(tmp, ".designforge");
      const cacheDir = path.join(dfDir, "cache");
      fs.mkdirSync(cacheDir, { recursive: true });

      const staleFile = path.join(cacheDir, "creative-plan-old123.json");
      fs.writeFileSync(staleFile, JSON.stringify({ cacheKey: "old123" }), "utf8");
      const oldDate = new Date("2025-01-01T00:00:00.000Z");
      fs.utimesSync(staleFile, oldDate, oldDate);

      fs.writeFileSync(path.join(dfDir, "BRIEF.json"), JSON.stringify(makeBrief("2026-12-20T06:00:00.000Z"), null, 2), "utf8");

      const report = runCli(["state", "resume", "--root", tmp]);
      assert.equal(report.skipInterview, true);
      assert.equal(report.resumeAction, "recheck-stale-plan");
      assert.equal((report.planCache as { status: string }).status, "stale");
      assert.equal((report.verification as { status: string }).status, "unverified");
      assert.equal(report.chosenDirection, "Editorial Index");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("marks verification stale when an implementation file changes after the verify artifact", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-resume-impl-"));
    try {
      execFileSync("git", ["init"], { cwd: tmp, stdio: "ignore" });
      runCli(["init", "--root", tmp, "--mode", "phased"]);
      const dfDir = path.join(tmp, ".designforge");
      fs.writeFileSync(path.join(dfDir, "BRIEF.json"), JSON.stringify(makeBrief("2025-01-01T00:00:00.000Z"), null, 2), "utf8");

      // Fresh cached plan
      const cacheDir = path.join(dfDir, "cache");
      fs.mkdirSync(cacheDir, { recursive: true });
      fs.writeFileSync(path.join(cacheDir, "creative-plan-fresh.json"), JSON.stringify({ cacheKey: "fresh" }), "utf8");

      // Older verify artifact
      const verifyPath = path.join(dfDir, "verify-report.json");
      fs.writeFileSync(verifyPath, JSON.stringify({ status: "PASS" }), "utf8");
      const artifactDate = new Date("2026-01-01T00:00:00.000Z");
      fs.utimesSync(verifyPath, artifactDate, artifactDate);

      // Newer changed implementation file
      const htmlPath = path.join(tmp, "index.html");
      fs.writeFileSync(htmlPath, "<!doctype html><title>Updated</title>", "utf8");
      const implDate = new Date("2026-06-01T00:00:00.000Z");
      fs.utimesSync(htmlPath, implDate, implDate);

      const report = runCli(["state", "resume", "--root", tmp]);
      assert.equal((report.planCache as { status: string }).status, "fresh");
      const verification = report.verification as { status: string; staleReasons: string[] };
      assert.equal(verification.status, "stale");
      assert.ok(verification.staleReasons.some((r) => r.includes("index.html")));
      assert.equal(report.resumeAction, "recheck-stale-evidence");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("rejects malformed or screenshot-only artifacts without verified interactions", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-resume-artifact-"));
    try {
      runCli(["init", "--root", tmp, "--mode", "phased"]);
      const dfDir = path.join(tmp, ".designforge");
      fs.writeFileSync(path.join(dfDir, "BRIEF.json"), JSON.stringify(makeBrief("2025-01-01T00:00:00.000Z"), null, 2), "utf8");

      const verifyPath = path.join(dfDir, "verify-report.json");
      fs.writeFileSync(verifyPath, "{not valid json", "utf8");
      const r1 = runCli(["state", "resume", "--root", tmp]);
      const v1 = r1.verification as { status: string; missingEvidence: string[] };
      assert.equal(v1.status, "unverified");
      assert.ok(v1.missingEvidence.some((m) => m.includes("malformed JSON")));

      fs.writeFileSync(
        verifyPath,
        JSON.stringify({ status: "PASS", viewports: [{ name: "desktop", screenshotPath: "a.png" }], interactions: [], sequenceChecks: [] }),
        "utf8",
      );
      const r2 = runCli(["state", "resume", "--root", tmp]);
      const v2 = r2.verification as { status: string; missingEvidence: string[] };
      assert.equal(v2.status, "unverified");
      assert.ok(v2.missingEvidence.some((m) => m.includes("without verified interaction")));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("detects deleted tracked files, updated visual assets, and non-Git changes", () => {
    const tmpGit = fs.mkdtempSync(path.join(os.tmpdir(), "df-resume-del-"));
    const tmpNoGit = fs.mkdtempSync(path.join(os.tmpdir(), "df-resume-nogit-"));
    try {
      execFileSync("git", ["init"], { cwd: tmpGit, stdio: "ignore" });
      execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: tmpGit, stdio: "ignore" });
      execFileSync("git", ["config", "user.name", "Test"], { cwd: tmpGit, stdio: "ignore" });
      const tracked = path.join(tmpGit, "gallery.js");
      fs.writeFileSync(tracked, "console.log('ok');\n", "utf8");
      execFileSync("git", ["add", "gallery.js"], { cwd: tmpGit, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "init"], { cwd: tmpGit, stdio: "ignore" });
      fs.unlinkSync(tracked);

      runCli(["init", "--root", tmpGit, "--mode", "phased"]);
      const dfGit = path.join(tmpGit, ".designforge");
      fs.writeFileSync(path.join(dfGit, "BRIEF.json"), JSON.stringify(makeBrief("2025-01-01T00:00:00.000Z"), null, 2), "utf8");
      fs.writeFileSync(
        path.join(dfGit, "verify-report.json"),
        JSON.stringify({ status: "PASS", viewports: [{ name: "desktop" }], interactions: [{ id: "dialog-open", status: "PASS" }] }),
        "utf8",
      );

      const rg = runCli(["state", "resume", "--root", tmpGit]);
      const vg = rg.verification as { status: string; staleReasons: string[] };
      assert.equal(rg.gitAvailable, true);
      assert.equal(vg.status, "stale");
      assert.ok(vg.staleReasons.some((r) => r.includes("deleted")));

      // Non-Git project with newer image asset
      runCli(["init", "--root", tmpNoGit, "--mode", "phased"]);
      const dfNoGit = path.join(tmpNoGit, ".designforge");
      fs.writeFileSync(path.join(dfNoGit, "BRIEF.json"), JSON.stringify(makeBrief("2025-01-01T00:00:00.000Z"), null, 2), "utf8");
      const vp = path.join(dfNoGit, "verify-report.json");
      fs.writeFileSync(
        vp,
        JSON.stringify({ status: "PASS", viewports: [{ name: "desktop" }], interactions: [{ id: "dialog-open", status: "PASS" }] }),
        "utf8",
      );
      fs.utimesSync(vp, new Date("2026-01-01T00:00:00.000Z"), new Date("2026-01-01T00:00:00.000Z"));
      const assetsDir = path.join(tmpNoGit, "assets");
      fs.mkdirSync(assetsDir, { recursive: true });
      const imgPath = path.join(assetsDir, "hero.png");
      fs.writeFileSync(imgPath, "fake-png", "utf8");
      fs.utimesSync(imgPath, new Date("2026-06-01T00:00:00.000Z"), new Date("2026-06-01T00:00:00.000Z"));

      const rn = runCli(["state", "resume", "--root", tmpNoGit]);
      const vn = rn.verification as { status: string; staleReasons: string[] };
      assert.equal(rn.gitAvailable, false);
      assert.equal(vn.status, "stale");
      assert.ok(vn.staleReasons.some((r) => r.includes("hero.png")));
    } finally {
      fs.rmSync(tmpGit, { recursive: true, force: true });
      fs.rmSync(tmpNoGit, { recursive: true, force: true });
    }
  });
});

describe("DESIGNFORGE verify — evaluateReverseScroll", () => {
  it("returns UNVERIFIED for static content that never moved forward", () => {
    const still = {
      hasParallax: true,
      hasScrub: true,
      parallaxTransform: "matrix(1, 0, 0, 1, 0, 0)",
      scrubProgress: "0.000",
      scrubLineStates: ["inset(0px 0% 0px 0px)|1"],
      scrubImgStates: ["1|none"],
    };
    const res = evaluateReverseScroll(still, still, still);
    assert.equal(res.status, "UNVERIFIED");
    assert.match(res.detail, /No forward movement/i);
  });

  it("returns FAIL when forward movement occurred but state did not revert", () => {
    const start = {
      hasParallax: false,
      hasScrub: true,
      parallaxTransform: null,
      scrubProgress: "0.000",
      scrubLineStates: ["inset(0px 100% 0px 0px)|0.22"],
      scrubImgStates: ["1|scale(1.05)"],
    };
    const mid = {
      ...start,
      scrubProgress: "0.500",
      scrubLineStates: ["inset(0px 0% 0px 0px)|1"],
    };
    const res = evaluateReverseScroll(start, mid, mid);
    assert.equal(res.status, "FAIL");
  });

  it("returns PASS only when forward movement occurred and reverted cleanly", () => {
    const start = {
      hasParallax: true,
      hasScrub: true,
      parallaxTransform: "matrix(1, 0, 0, 1, 0, 0)",
      scrubProgress: "0.000",
      scrubLineStates: ["inset(0px 100% 0px 0px)|0.22"],
      scrubImgStates: ["1|scale(1.05)"],
    };
    const mid = {
      ...start,
      parallaxTransform: "matrix(1, 0, 0, 1, 0, 48)",
      scrubProgress: "0.600",
      scrubLineStates: ["inset(0px 0% 0px 0px)|1"],
      scrubImgStates: ["0.2|scale(1)"],
    };
    const res = evaluateReverseScroll(start, mid, start);
    assert.equal(res.status, "PASS");
  });
});
