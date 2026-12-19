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

function makeTempDir(prefix = "designforge-assets-test-"): string {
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

function assetsPath(root: string): string {
  return path.join(root, ".designforge", "ASSETS.json");
}

function makeAsset(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "asset-hero",
    slot: "hero-visual",
    purpose: "Establish obsidian studio mood without fabricated real photography",
    subject: "Abstract sculptural glass and matte aluminum waves",
    composition: "Asymmetric framing with calm dark negative space left",
    lighting: "Soft diffused directional rim lighting",
    aspectRatio: "16:10",
    crop: "object-fit: cover; object-position: center",
    placement: "index.html hero section",
    altText: "Abstract sculptural glass and anodized aluminum waves in dark studio space",
    status: "ai-generated",
    sourceType: "ai-generated",
    locator: "assets/hero-study.png",
    license: "Generated for demo project; verify platform generation terms before commercial use",
    attributionNote: "Clearly labeled AI-generated abstract study; depicts no real property or product",
    prompt: "Abstract sculptural glass and brushed aluminum waves on deep charcoal #101214 background",
    provenance: "image-generator subagent",
    depictsRealSubject: false,
    referenceIds: [],
    ...overrides,
  };
}

function makeAssetsDoc(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    assets: [makeAsset()],
    createdAt: "2026-12-19T18:00:00.000Z",
    updatedAt: "2026-12-19T18:00:00.000Z",
    ...overrides,
  };
}

describe("DESIGNFORGE CLI — assets & reference discover", () => {
  it("runs reference discover returning uninspected curated links with terms and fallbacks", () => {
    const res = runCli([
      "reference",
      "discover",
      "--industry",
      "portfolio studio",
      "--style",
      "expressive dark",
      "--aspects",
      "motion,scroll,photography",
      "--limit",
      "3",
    ]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.inspected, false);
    assert.equal(out.sources.length, 3);
    assert.ok(out.sources.every((s: { inspected: boolean }) => s.inspected === false));
    assert.ok(out.sources.every((s: { manualFallback: string }) => s.manualFallback.length > 0));
    assert.equal(runCli(["reference", "discover"]).status, 2);
  });

  it("supports extended whole-experience reference aspects", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ext-ref-");
    const refsFile = path.join(work, "refs.json");
    writeJson(refsFile, {
      schemaVersion: 1,
      references: [
        {
          id: "ref-full",
          sourceType: "description",
          locator: "user-notes/art-direction",
          governs: ["photography", "art-direction", "scroll", "responsive", "reduced-motion"],
          accessStatus: "partial",
          inspectionMethod: "user-notes",
          attribution: {
            title: "Art direction brief",
            creator: "Project developer",
            sourceUrl: null,
            usageNote: "User-supplied whole-experience notes",
          },
          observations: [
            { aspect: "photography", detail: "Moody architectural studies", confidence: "medium" },
            { aspect: "reduced-motion", detail: "Instant reveal fallback", confidence: "high" },
          ],
          assumptions: [],
          unavailable: ["No video frames inspected"],
          recordedAt: "2026-12-19T18:00:00.000Z",
        },
      ],
      conflicts: [],
      createdAt: "2026-12-19T18:00:00.000Z",
      updatedAt: "2026-12-19T18:00:00.000Z",
    });
    const res = runCli(["reference", "update", "--root", root, "--file", refsFile]);
    assert.equal(res.status, 0, res.stderr);
  });

  it("saves valid ASSETS.json, tracks missing & ai-generated counts in inspect, and warns on unresolved refs", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-assets-work-");

    const doc = makeAssetsDoc({
      assets: [
        makeAsset({ referenceIds: ["ref-missing"] }),
        makeAsset({
          id: "asset-room",
          slot: "room-photo",
          status: "missing",
          sourceType: "pending",
          locator: null,
          prompt: "Daylight coastal hotel suite photograph brief (real photography required)",
          provenance: "Awaiting real property photoshoot",
          depictsRealSubject: true,
        }),
      ],
    });
    const file = path.join(work, "assets.json");
    writeJson(file, doc);
    const res = runCli(["assets", "update", "--root", root, "--file", file]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.created, true);
    assert.equal(out.warnings[0].code, "references_missing");
    assert.match(out.summary, /1 ai-generated, 1 missing/);

    const inspected = JSON.parse(runCli(["inspect", "--root", root]).stdout);
    assert.equal(inspected.assets.exists, true);
    assert.equal(inspected.assets.valid, true);
    assert.equal(inspected.assets.totalCount, 2);
    assert.equal(inspected.assets.missingCount, 1);
    assert.equal(inspected.assets.aiGeneratedCount, 1);
  });

  it("rejects deceptive AI photos of real subjects and invalid missing assets without overwriting", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-assets-work-");

    const validFile = path.join(work, "valid.json");
    writeJson(validFile, makeAssetsDoc());
    assert.equal(runCli(["assets", "update", "--root", root, "--file", validFile]).status, 0);
    const before = fs.readFileSync(assetsPath(root), "utf8");

    const deceptive = makeAssetsDoc({
      assets: [
        makeAsset({
          id: "asset-fake-hotel",
          depictsRealSubject: true,
        }),
        makeAsset({
          id: "asset-bad-missing",
          status: "missing",
          sourceType: "pending",
          locator: "assets/should-be-null.png",
          prompt: null,
        }),
      ],
      updatedAt: "2026-12-19T18:05:00.000Z",
    });
    const badFile = path.join(work, "bad.json");
    writeJson(badFile, deceptive);
    const rBad = runCli(["assets", "update", "--root", root, "--file", badFile]);
    assert.notEqual(rBad.status, 0);
    assert.match(rBad.stderr, /depictsRealSubject must be false/);
    assert.match(rBad.stderr, /locator must be null when status is "missing"/);
    assert.match(rBad.stderr, /prompt must provide a ready-to-use prompt/);
    assert.equal(fs.readFileSync(assetsPath(root), "utf8"), before);

    // Corrupt file protection & usage errors
    assert.equal(runCli(["assets"]).status, 2);
    assert.equal(runCli(["assets", "update"]).status, 2);
    fs.writeFileSync(assetsPath(root), "{corrupt");
    assert.notEqual(runCli(["assets", "get", "--root", root]).status, 0);
    assert.notEqual(runCli(["assets", "update", "--root", root, "--file", validFile]).status, 0);
  });
});
