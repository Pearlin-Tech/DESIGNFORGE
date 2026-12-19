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

function makeTempDir(prefix = "designforge-profile-test-"): string {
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

describe("DESIGNFORGE CLI — project profiles, precedence & art direction", () => {
  it("classifies distinct project types, mixed types, and custom fallback via design profile", () => {
    const hotel = JSON.parse(
      runCli(["design", "profile", "--query", "boutique coastal hotel room booking"]).stdout,
    );
    assert.ok(hotel.projectTypes.includes("hospitality"));
    assert.equal(hotel.guidance.motion.defaultLevel, "subtle");

    const dash = JSON.parse(
      runCli(["design", "profile", "--query", "internal SaaS analytics dashboard console"]).stdout,
    );
    assert.ok(dash.projectTypes.includes("dashboard") || dash.projectTypes.includes("saas"));
    assert.notEqual(dash.guidance.visualHierarchy, hotel.guidance.visualHierarchy);

    const mixed = JSON.parse(
      runCli(["design", "profile", "--types", "editorial,portfolio"]).stdout,
    );
    assert.equal(mixed.isMixed, true);
    assert.deepEqual(mixed.projectTypes, ["editorial", "portfolio"]);

    const custom = JSON.parse(
      runCli(["design", "profile", "--query", "make something cool"]).stdout,
    );
    assert.equal(custom.isCustom, true);
    assert.equal(custom.ambiguous, true);
    assert.ok(custom.clarifyingQuestions.length >= 3);

    assert.equal(runCli(["design", "profile"]).status, 2);
  });

  it("includes projectProfile, 5-tier decisionPrecedence, and existingDesignFiles in design recommend", () => {
    const root = makeTempDir();
    fs.writeFileSync(path.join(root, "styles.css"), ":root { --brand: #111; }\n", "utf8");
    const work = makeTempDir("df-rec-work-");

    const refsFile = path.join(work, "refs.json");
    writeJson(refsFile, {
      schemaVersion: 1,
      references: [
        {
          id: "ref-nav",
          sourceType: "screenshot",
          locator: "refs/nav.png",
          governs: ["layout", "navigation"],
          accessStatus: "inspected",
          inspectionMethod: "image-read",
          attribution: {
            title: "Nav screenshot",
            creator: "Developer",
            sourceUrl: null,
            usageNote: "Layout principle only",
          },
          observations: [{ aspect: "layout", detail: "Spacious single-row header", confidence: "high" }],
          assumptions: [],
          unavailable: [],
          recordedAt: "2026-12-19T18:00:00.000Z",
        },
      ],
      conflicts: [],
      createdAt: "2026-12-19T18:00:00.000Z",
      updatedAt: "2026-12-19T18:00:00.000Z",
    });
    assert.equal(runCli(["reference", "update", "--root", root, "--file", refsFile]).status, 0);

    const briefFile = path.join(work, "brief.json");
    writeJson(briefFile, {
      schemaVersion: 1,
      status: "draft",
      project: {
        goal: "Boutique coastal hotel booking experience",
        audience: "Independent travelers",
        primaryAction: "Check availability",
        constraints: ["Calm restrained motion"],
        existingBrand: { preserveColors: true, preserveFonts: false, notes: "Keep #111 brand ink" },
      },
      scope: { mode: "phased", pages: ["index.html"] },
      voiceAndTone: ["warm", "calm"],
      motionPreference: "subtle",
      densityPreference: "spacious",
      directionsOffered: [],
      chosenDirection: null,
      references: [{ id: "ref-nav", governs: ["layout", "navigation"] }],
      missingAssets: [],
      assumptions: [],
      decisions: [],
      createdAt: "2026-12-19T18:00:00.000Z",
      updatedAt: "2026-12-19T18:00:00.000Z",
    });
    assert.equal(runCli(["brief", "update", "--root", root, "--file", briefFile]).status, 0);

    const rec = JSON.parse(runCli(["design", "recommend", "--root", root]).stdout);
    assert.ok(rec.projectProfile.projectTypes.includes("hospitality"));
    assert.equal(rec.decisionPrecedence.length, 5);
    assert.equal(rec.decisionPrecedence[0].active, true);
    assert.equal(rec.decisionPrecedence[1].active, true);
    assert.equal(rec.decisionPrecedence[2].active, true);
    assert.deepEqual(rec.context.existingDesignFiles, ["styles.css"]);
    assert.equal(rec.recommendations.layouts[0].overridesGeneric, true);
    assert.equal(rec.recommendations.layouts[0].precedenceTier, 2);
    assert.equal(rec.recommendations.palettes.length, 0);
  });

  it("validates structured artDirection brief extensions and supports session resumption", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-art-work-");

    const assetsFile = path.join(work, "assets.json");
    writeJson(assetsFile, {
      schemaVersion: 1,
      artDirection: {
        summary: "Warm limestone and sea-sage coastal editorial still lifes",
        mood: "calm morning daylight, matte natural textures",
        avoid: ["fake hotel room photos", "embedded text"],
        providerStrategy: "nano-banana for abstract material mood only; real photography for rooms",
      },
      assets: [
        {
          id: "asset-mood",
          slot: "atmosphere-visual",
          purpose: "Establish coastal material warmth without faking property rooms",
          subject: "Limestone plinth, raw linen, sea-glass vessel",
          visualConcept: "Still-life abstraction representing coastal calm",
          composition: "Asymmetric with left negative space",
          framing: "Wide 16:10 horizontal anchor",
          lighting: "Soft morning side daylight",
          materials: "Honed limestone, raw linen, matte glass",
          colorPalette: ["#f4efe7", "#e6ddd0", "#5f746f"],
          aspectRatio: "16:10",
          crop: "object-fit: cover; object-position: center",
          responsiveCrop: "desktop 16:10 center; mobile 4:3 right two-thirds",
          placement: "index.html atmosphere band",
          altText: "Minimalist still life of limestone, raw linen, and sea-glass vessel in soft daylight",
          status: "ai-generated",
          sourceType: "ai-generated",
          locator: "assets/mood-study.jpg",
          license: "Generated for demo; verify provider terms before commercial use",
          attributionNote: "Non-deceptive editorial mood study; depicts no real hotel property",
          prompt: "Honed limestone plinth, folded raw linen, matte sea-glass vessel in coastal daylight",
          provenance: "nano-banana image-generator",
          provider: "nano-banana",
          depictsRealSubject: false,
          referenceIds: [],
        },
        {
          id: "asset-suite",
          slot: "room-card",
          purpose: "Showcase real guest suite once photographed",
          subject: "Sunlit ocean-facing guest suite",
          composition: "Eye-level architectural interior",
          lighting: "Natural afternoon coastal light",
          aspectRatio: "4:3",
          crop: "object-fit: cover; object-position: center",
          placement: "index.html rooms grid",
          altText: "Coastal hotel suite interior (placeholder awaiting real photography)",
          status: "missing",
          sourceType: "pending",
          locator: null,
          license: "Requires real commissioned property photography",
          attributionNote: "Never substitute AI imagery for real bookable rooms",
          prompt: "Photography brief: shoot real ocean-facing suite at eye level in soft coastal daylight, 4:3 ratio",
          provenance: "Awaiting real photoshoot",
          provider: "photography",
          depictsRealSubject: true,
          referenceIds: [],
        },
      ],
      createdAt: "2026-12-19T18:00:00.000Z",
      updatedAt: "2026-12-19T18:00:00.000Z",
    });

    const res = runCli(["assets", "update", "--root", root, "--file", assetsFile]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.match(out.summary, /Art direction: Warm limestone/);
    assert.equal(out.assets.assets[0].provider, "nano-banana");

    // Malformed optional field is rejected
    const badFile = path.join(work, "bad-assets.json");
    writeJson(badFile, {
      ...JSON.parse(fs.readFileSync(assetsFile, "utf8")),
      artDirection: { summary: "", mood: "calm", avoid: [], providerStrategy: "manual" },
      updatedAt: "2026-12-19T18:05:00.000Z",
    });
    assert.notEqual(runCli(["assets", "update", "--root", root, "--file", badFile]).status, 0);

    // Session resumption check: init + inspect reports everything intact
    assert.equal(runCli(["init", "--root", root, "--mode", "phased"]).status, 0);
    const inspected = JSON.parse(runCli(["inspect", "--root", root]).stdout);
    assert.equal(inspected.state.exists, true);
    assert.equal(inspected.state.valid, true);
    assert.equal(inspected.assets.exists, true);
    assert.equal(inspected.assets.aiGeneratedCount, 1);
    assert.equal(inspected.assets.missingCount, 1);
  });
});
