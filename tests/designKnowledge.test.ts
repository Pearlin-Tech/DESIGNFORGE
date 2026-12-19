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

function makeTempDir(prefix = "designforge-dk-test-"): string {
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

interface CliRun {
  status: number;
  stdout: string;
  stderr: string;
}

function runCli(args: string[]): CliRun {
  try {
    const stdout = execFileSync(process.execPath, [CLI_PATH, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return {
      status: e.status ?? 1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? "",
    };
  }
}

function writeJson(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

describe("DESIGNFORGE CLI — design knowledge bridge", () => {
  it("runs design search against Python catalog and returns traceable IDs", () => {
    const root = makeTempDir();
    writeJson(path.join(root, "package.json"), {
      name: "hotel-site",
      dependencies: { next: "15.0.0", react: "19.0.0" },
    });

    const res = runCli([
      "design",
      "search",
      "--root",
      root,
      "--query",
      "boutique hotel editorial warm",
      "--domains",
      "typography,motion",
      "--limit",
      "2",
    ]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.schemaVersion, 1);
    assert.deepEqual(Object.keys(out.results), ["typography", "motion"]);
    assert.equal(out.results.typography[0].id, "type-editorial-serif-sans");
    assert.ok(out.results.motion.length >= 1);
    assert.ok(out.results.motion[0].source.url.startsWith("https://"));
  });

  it("runs design recommend reading BRIEF.json and REFERENCES.json from project root", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-dk-work-");
    fs.writeFileSync(path.join(root, "index.html"), "<!doctype html><title>Hotel</title>");

    const refsFile = path.join(work, "refs.json");
    writeJson(refsFile, {
      schemaVersion: 1,
      references: [
        {
          id: "ref-nav",
          sourceType: "screenshot",
          locator: "refs/nav.png",
          governs: ["navigation"],
          accessStatus: "inspected",
          inspectionMethod: "image-read",
          attribution: {
            title: "Editorial nav screenshot",
            creator: null,
            sourceUrl: null,
            usageNote: "User-supplied reference",
          },
          observations: [
            { aspect: "navigation", detail: "Minimal sticky editorial header", confidence: "high" },
          ],
          assumptions: [],
          unavailable: ["Hover/scroll timing not visible"],
          recordedAt: "2026-12-19T16:30:00.000Z",
        },
        {
          id: "ref-motion",
          sourceType: "video",
          locator: "refs/hero.mp4",
          governs: ["motion"],
          accessStatus: "unavailable",
          inspectionMethod: "none",
          attribution: {
            title: "Hero motion clip",
            creator: null,
            sourceUrl: null,
            usageNote: "User-supplied clip; tool unavailable",
          },
          observations: [],
          assumptions: [],
          unavailable: ["No video frame tool available"],
          recordedAt: "2026-12-19T16:30:00.000Z",
        },
      ],
      conflicts: [],
      createdAt: "2026-12-19T16:30:00.000Z",
      updatedAt: "2026-12-19T16:30:00.000Z",
    });
    assert.equal(runCli(["reference", "update", "--root", root, "--file", refsFile]).status, 0);

    const briefFile = path.join(work, "brief.json");
    writeJson(briefFile, {
      schemaVersion: 1,
      status: "confirmed",
      project: {
        goal: "Launch a boutique coastal hotel booking site",
        audience: "Weekend travelers",
        primaryAction: "Check room availability",
        constraints: ["Keep mobile load fast"],
        existingBrand: { preserveColors: false, preserveFonts: false, notes: "" },
      },
      scope: { mode: "phased", pages: ["home", "rooms"] },
      voiceAndTone: ["warm", "editorial", "calm"],
      motionPreference: "subtle",
      densityPreference: "spacious",
      directionsOffered: [
        {
          id: "dir-editorial",
          name: "Coastal Editorial",
          summary: "Calm image-led hospitality site",
          layout: "Asymmetric hero",
          typography: "Serif + humanist sans",
          palette: "Limestone + slate",
          motion: "Restrained fade",
          tradeoffs: "Needs real photography",
        },
      ],
      chosenDirection: {
        id: "dir-editorial",
        summary: "Coastal Editorial",
        rationale: "Matches audience",
        selectedBy: "user",
      },
      references: [
        { id: "ref-nav", governs: ["navigation"] },
        { id: "ref-motion", governs: ["motion"] },
      ],
      missingAssets: [
        {
          id: "asset-rooms",
          item: "High-resolution room photos",
          impact: "Blocks final hero visual check",
          blocking: true,
        },
      ],
      assumptions: [],
      decisions: [
        {
          id: "d1",
          question: "Primary CTA?",
          answer: "Check room availability",
          source: "user",
          recordedAt: "2026-12-19T16:30:00.000Z",
        },
      ],
      createdAt: "2026-12-19T16:30:00.000Z",
      updatedAt: "2026-12-19T16:30:00.000Z",
    });
    assert.equal(runCli(["brief", "update", "--root", root, "--file", briefFile]).status, 0);

    const recRes = runCli(["design", "recommend", "--root", root, "--budget", "low"]);
    assert.equal(recRes.status, 0, recRes.stderr);
    const out = JSON.parse(recRes.stdout);
    assert.equal(out.context.framework, "html");
    assert.equal(out.recommendations.typography[0].id, "type-editorial-serif-sans");
    assert.equal(out.recommendations.layouts[0].id, "layout-editorial-image-led");
    assert.equal(out.recommendations.palettes[0].id, "palette-coastal-limestone");
    assert.equal(out.missingAssets[0].id, "asset-rooms");
    assert.equal(out.unobservedMotion[0].referenceId, "ref-motion");
    assert.equal(out.unobservedMotion[0].status, "unavailable");
    assert.ok(out.recommendations.motion.every((m: { requiresGpu: boolean }) => !m.requiresGpu));
  });

  it("defers paid and heavy WebGL candidates when allowPaid is false and budget is low", () => {
    const root = makeTempDir();
    const res = runCli([
      "design",
      "recommend",
      "--root",
      root,
      "--query",
      "animmaster text pack webgl shader background expressive react",
      "--budget",
      "low",
    ]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    const deferredIds = out.deferredMotion.map((d: { id: string }) => d.id);
    assert.ok(deferredIds.includes("motion-animmaster-text-pack"));
    assert.ok(deferredIds.includes("motion-reactbits-webgl-background"));
  });

  it("reports a clear error when Python is missing and leaves existing commands working", () => {
    const root = makeTempDir();
    const missingPy = runCli([
      "design",
      "search",
      "--root",
      root,
      "--query",
      "hotel",
      "--python",
      "/nonexistent/definitely-not-a-real-python-binary",
    ]);
    assert.notEqual(missingPy.status, 0);
    assert.match(missingPy.stderr, /was not found|Failed to invoke Python/);
    assert.match(missingPy.stderr, /still work without Python/);

    // Existing inspect still succeeds
    assert.equal(runCli(["inspect", "--root", root]).status, 0);
  });

  it("fails cleanly on corrupt BRIEF.json and returns exit code 2 for usage errors", () => {
    const root = makeTempDir();
    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    fs.writeFileSync(path.join(root, ".designforge", "BRIEF.json"), "{corrupt");

    const rCorrupt = runCli(["design", "recommend", "--root", root, "--query", "hotel"]);
    assert.notEqual(rCorrupt.status, 0);
    assert.match(rCorrupt.stderr, /Invalid brief file/);

    const emptyRoot = makeTempDir();
    assert.equal(runCli(["design"]).status, 2);
    assert.equal(runCli(["design", "unknown"]).status, 2);
    assert.equal(runCli(["design", "search", "--root", emptyRoot]).status, 2);
    assert.equal(runCli(["design", "recommend", "--root", emptyRoot]).status, 2);
    assert.equal(runCli(["design", "search", "--query", "hotel", "--budget", "huge"]).status, 2);
    assert.equal(runCli(["design", "search", "--query", "hotel", "--limit", "0"]).status, 2);
  });
});
