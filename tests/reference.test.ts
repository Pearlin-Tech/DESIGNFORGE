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

function makeTempDir(prefix = "designforge-ref-test-"): string {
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

function refsPath(root: string): string {
  return path.join(root, ".designforge", "REFERENCES.json");
}

function makeScreenshotRef(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "ref-nav",
    sourceType: "screenshot",
    locator: "refs/header-desktop.png",
    governs: ["navigation", "spacing"],
    accessStatus: "inspected",
    inspectionMethod: "image-read",
    attribution: {
      title: "Desktop header screenshot",
      creator: null,
      sourceUrl: null,
      usageNote: "User-supplied reference; extract principles only",
    },
    observations: [
      { aspect: "navigation", detail: "Sticky single-row header with 4 links", confidence: "high" },
    ],
    assumptions: ["Likely a geometric sans; font family not verifiable from PNG"],
    unavailable: ["Scroll/hover transition timing not visible in static screenshot"],
    recordedAt: "2026-12-19T16:30:00.000Z",
    ...overrides,
  };
}

function makeDocs(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    references: [makeScreenshotRef()],
    conflicts: [],
    createdAt: "2026-12-19T16:30:00.000Z",
    updatedAt: "2026-12-19T16:30:00.000Z",
    ...overrides,
  };
}

function makeConfirmedBriefWithRef(governs: string[] = ["navigation", "spacing"]): Record<string, unknown> {
  return {
    schemaVersion: 1,
    status: "confirmed",
    project: {
      goal: "Launch coastal hotel booking site",
      audience: "Weekend travelers",
      primaryAction: "Check room availability",
      constraints: ["Fast mobile load"],
      existingBrand: { preserveColors: false, preserveFonts: false, notes: "" },
    },
    scope: { mode: "phased", pages: ["home", "rooms"] },
    voiceAndTone: ["calm"],
    motionPreference: "subtle",
    densityPreference: "spacious",
    directionsOffered: [
      {
        id: "dir-1",
        name: "Coastal Editorial",
        summary: "Airy image-led layout",
        layout: "Asymmetric hero",
        typography: "Serif + sans",
        palette: "Limestone + slate",
        motion: "Gentle reveal",
        tradeoffs: "Needs real photography",
      },
    ],
    chosenDirection: {
      id: "dir-1",
      summary: "Coastal Editorial",
      rationale: "Matches audience",
      selectedBy: "user",
    },
    references: [{ id: "ref-nav", governs }],
    missingAssets: [],
    assumptions: [],
    decisions: [
      {
        id: "d1",
        question: "Primary CTA?",
        answer: "Direct availability check",
        source: "user",
        recordedAt: "2026-12-19T16:30:00.000Z",
      },
    ],
    createdAt: "2026-12-19T16:30:00.000Z",
    updatedAt: "2026-12-19T16:30:00.000Z",
  };
}

describe("DESIGNFORGE CLI — reference", () => {
  it("fails cleanly on reference get when REFERENCES.json is missing", () => {
    const root = makeTempDir();
    const res = runCli(["reference", "get", "--root", root]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /not found/);
  });

  it("creates REFERENCES.json on first write, supports unavailable video/URL entries, and updates atomically", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ref-work-");

    const doc = makeDocs({
      references: [
        makeScreenshotRef(),
        {
          id: "ref-url",
          sourceType: "url",
          locator: "https://example.invalid/editorial",
          governs: ["typography"],
          accessStatus: "unavailable",
          inspectionMethod: "none",
          attribution: {
            title: "Blocked editorial URL",
            creator: null,
            sourceUrl: "https://example.invalid/editorial",
            usageNote: "User-supplied URL; inaccessible in sandbox",
          },
          observations: [],
          assumptions: [],
          unavailable: ["URL unreachable; requested screenshot fallback"],
          recordedAt: "2026-12-19T16:30:00.000Z",
        },
        {
          id: "ref-video",
          sourceType: "video",
          locator: "refs/hero.mp4",
          governs: ["motion"],
          accessStatus: "unavailable",
          inspectionMethod: "none",
          attribution: {
            title: "Hero animation clip",
            creator: null,
            sourceUrl: null,
            usageNote: "User-supplied motion clip",
          },
          observations: [],
          assumptions: [],
          unavailable: ["No video/frame inspection tool available"],
          recordedAt: "2026-12-19T16:30:00.000Z",
        },
      ],
    });

    const f1 = path.join(work, "refs1.json");
    writeJson(f1, doc);
    const r1 = runCli(["reference", "update", "--root", root, "--file", f1]);
    assert.equal(r1.status, 0, r1.stderr);
    const out1 = JSON.parse(r1.stdout);
    assert.equal(out1.created, true);
    assert.equal(out1.updated, false);
    assert.match(out1.summary, /1 inspected, 0 partial, 2 unavailable/);
    assert.deepEqual(fs.readdirSync(path.join(root, ".designforge")), ["REFERENCES.json"]);

    const updated = makeDocs({
      references: doc.references,
      updatedAt: "2026-12-19T16:35:00.000Z",
    });
    const f2 = path.join(work, "refs2.json");
    writeJson(f2, updated);
    const r2 = runCli(["reference", "update", "--root", root, "--file", f2]);
    assert.equal(r2.status, 0, r2.stderr);
    const out2 = JSON.parse(r2.stdout);
    assert.equal(out2.created, false);
    assert.equal(out2.updated, true);

    const fetched = JSON.parse(runCli(["reference", "get", "--root", root]).stdout);
    assert.equal(fetched.references.createdAt, "2026-12-19T16:30:00.000Z");
    assert.equal(fetched.references.updatedAt, "2026-12-19T16:35:00.000Z");
  });

  it("rejects invented observations on unavailable sources and invalid source/method pairings", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ref-work-");

    // 1. Unavailable URL pretending to have observations and inspectionMethod=browser
    const badUnavailable = makeDocs({
      references: [
        makeScreenshotRef({
          id: "ref-bad-url",
          sourceType: "url",
          accessStatus: "unavailable",
          inspectionMethod: "browser",
          observations: [{ aspect: "color", detail: "Warm beige", confidence: "low" }],
          unavailable: [],
        }),
      ],
    });
    const f1 = path.join(work, "bad-unavail.json");
    writeJson(f1, badUnavailable);
    const r1 = runCli(["reference", "update", "--root", root, "--file", f1]);
    assert.notEqual(r1.status, 0);
    assert.match(r1.stderr, /inspectionMethod must be "none" when accessStatus is "unavailable"/);
    assert.match(r1.stderr, /observations must be empty when accessStatus is "unavailable"/);
    assert.match(r1.stderr, /unavailable must contain at least one reason/);
    assert.equal(fs.existsSync(refsPath(root)), false);

    // 2. Screenshot claiming video-frames (animation timing from screenshot)
    const badScreenshot = makeDocs({
      references: [
        makeScreenshotRef({
          id: "ref-shot-video",
          sourceType: "screenshot",
          inspectionMethod: "video-frames",
        }),
      ],
    });
    const f2 = path.join(work, "bad-shot.json");
    writeJson(f2, badScreenshot);
    const r2 = runCli(["reference", "update", "--root", root, "--file", f2]);
    assert.notEqual(r2.status, 0);
    assert.match(r2.stderr, /not valid for sourceType "screenshot"/);
    assert.equal(fs.existsSync(refsPath(root)), false);

    // 3. Video claiming image-read
    const badVideo = makeDocs({
      references: [
        makeScreenshotRef({
          id: "ref-vid-img",
          sourceType: "video",
          inspectionMethod: "image-read",
        }),
      ],
    });
    const f3 = path.join(work, "bad-vid.json");
    writeJson(f3, badVideo);
    const r3 = runCli(["reference", "update", "--root", root, "--file", f3]);
    assert.notEqual(r3.status, 0);
    assert.match(r3.stderr, /not valid for sourceType "video"/);

    // 4. Inspected source with zero observations & partial source missing unavailable reason
    const badInspected = makeDocs({
      references: [
        makeScreenshotRef({ id: "ref-empty-obs", observations: [] }),
        makeScreenshotRef({ id: "ref-partial-no-gap", accessStatus: "partial", unavailable: [] }),
      ],
    });
    const f4 = path.join(work, "bad-inspected.json");
    writeJson(f4, badInspected);
    const r4 = runCli(["reference", "update", "--root", root, "--file", f4]);
    assert.notEqual(r4.status, 0);
    assert.match(r4.stderr, /observations must contain at least one observation when accessStatus is "inspected"/);
    assert.match(r4.stderr, /unavailable must contain at least one reason when accessStatus is "partial"/);
    assert.equal(fs.existsSync(refsPath(root)), false);
  });

  it("validates conflict rules and preserves existing REFERENCES.json on invalid update", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ref-work-");

    const f1 = path.join(work, "valid.json");
    writeJson(f1, makeDocs());
    assert.equal(runCli(["reference", "update", "--root", root, "--file", f1]).status, 0);
    const before = fs.readFileSync(refsPath(root), "utf8");

    const badConflict = makeDocs({
      conflicts: [
        {
          id: "c1",
          aspect: "navigation",
          referenceIds: ["ref-nav", "ghost"],
          resolution: "",
          resolvedBy: "user",
        },
      ],
      updatedAt: "2026-12-19T16:40:00.000Z",
    });
    const fBad = path.join(work, "bad-conflict.json");
    writeJson(fBad, badConflict);
    const rBad = runCli(["reference", "update", "--root", root, "--file", fBad]);
    assert.notEqual(rBad.status, 0);
    assert.match(rBad.stderr, /does not match any reference id/);
    assert.match(rBad.stderr, /resolution must be a non-empty string when resolvedBy is "user"/);
    assert.equal(fs.readFileSync(refsPath(root), "utf8"), before);

    // Corrupt file protection
    const backward = makeDocs({ updatedAt: "2026-12-19T16:00:00.000Z" });
    const fBack = path.join(work, "back.json");
    writeJson(fBack, backward);
    const rBack = runCli(["reference", "update", "--root", root, "--file", fBack]);
    assert.notEqual(rBack.status, 0);
    assert.match(rBack.stderr, /earlier than references\.createdAt/);
    assert.equal(fs.readFileSync(refsPath(root), "utf8"), before);
  });

  it("enforces bidirectional consistency with BRIEF.json (draft warns, confirmed rejects)", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ref-work-");

    // Seed matching REFERENCES.json + confirmed BRIEF.json
    const fRefs = path.join(work, "refs.json");
    writeJson(
      fRefs,
      makeDocs({
        references: [
          makeScreenshotRef({ id: "ref-nav", governs: ["navigation", "spacing"] }),
          makeScreenshotRef({ id: "ref-alt", governs: ["navigation"] }),
        ],
      }),
    );
    assert.equal(runCli(["reference", "update", "--root", root, "--file", fRefs]).status, 0);

    const fBrief = path.join(work, "brief.json");
    writeJson(fBrief, makeConfirmedBriefWithRef(["navigation", "spacing"]));
    assert.equal(runCli(["brief", "update", "--root", root, "--file", fBrief]).status, 0);
    const savedRefs = fs.readFileSync(refsPath(root), "utf8");

    // 1. Removing ref-nav breaks confirmed brief -> rejected
    const fRemove = path.join(work, "remove.json");
    writeJson(
      fRemove,
      makeDocs({
        references: [makeScreenshotRef({ id: "ref-alt", governs: ["navigation"] })],
        updatedAt: "2026-12-19T16:40:00.000Z",
      }),
    );
    const rRemove = runCli(["reference", "update", "--root", root, "--file", fRemove]);
    assert.notEqual(rRemove.status, 0);
    assert.match(rRemove.stderr, /was not found in \.designforge\/REFERENCES\.json/);
    assert.equal(fs.readFileSync(refsPath(root), "utf8"), savedRefs);

    // 2. Changing governs[] breaks confirmed brief -> rejected
    const fMismatch = path.join(work, "mismatch.json");
    writeJson(
      fMismatch,
      makeDocs({
        references: [
          makeScreenshotRef({ id: "ref-nav", governs: ["navigation"] }),
          makeScreenshotRef({ id: "ref-alt", governs: ["navigation"] }),
        ],
        updatedAt: "2026-12-19T16:40:00.000Z",
      }),
    );
    const rMismatch = runCli(["reference", "update", "--root", root, "--file", fMismatch]);
    assert.notEqual(rMismatch.status, 0);
    assert.match(rMismatch.stderr, /governs/);
    assert.equal(fs.readFileSync(refsPath(root), "utf8"), savedRefs);

    // 3. Introducing a pending conflict on ref-nav breaks confirmed brief -> rejected
    const fPending = path.join(work, "pending.json");
    writeJson(
      fPending,
      makeDocs({
        references: [
          makeScreenshotRef({ id: "ref-nav", governs: ["navigation", "spacing"] }),
          makeScreenshotRef({ id: "ref-alt", governs: ["navigation"] }),
        ],
        conflicts: [
          {
            id: "c1",
            aspect: "navigation",
            referenceIds: ["ref-nav", "ref-alt"],
            resolution: "",
            resolvedBy: "pending",
          },
        ],
        updatedAt: "2026-12-19T16:40:00.000Z",
      }),
    );
    const rPending = runCli(["reference", "update", "--root", root, "--file", fPending]);
    assert.notEqual(rPending.status, 0);
    assert.match(rPending.stderr, /Pending reference conflict/);
    assert.equal(fs.readFileSync(refsPath(root), "utf8"), savedRefs);

    // 4. Downgrading BRIEF.json to draft allows pending conflict with warning
    const fDraftBrief = path.join(work, "draft-brief.json");
    writeJson(fDraftBrief, {
      ...makeConfirmedBriefWithRef(["navigation", "spacing"]),
      status: "draft",
      updatedAt: "2026-12-19T16:35:00.000Z",
    });
    assert.equal(runCli(["brief", "update", "--root", root, "--file", fDraftBrief]).status, 0);

    const rDraftOk = runCli(["reference", "update", "--root", root, "--file", fPending]);
    assert.equal(rDraftOk.status, 0, rDraftOk.stderr);
    const draftOut = JSON.parse(rDraftOk.stdout);
    assert.deepEqual(
      draftOut.warnings.map((w: { code: string }) => w.code),
      ["pending_conflict"],
    );

    const rGet = JSON.parse(runCli(["reference", "get", "--root", root]).stdout);
    assert.equal(rGet.warnings[0].code, "pending_conflict");
  });

  it("extends inspect to report brief and reference status accurately", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ref-work-");

    // Initially missing
    const emptyInspect = JSON.parse(runCli(["inspect", "--root", root]).stdout);
    assert.equal(emptyInspect.brief.exists, false);
    assert.equal(emptyInspect.references.exists, false);

    // Add valid references with 1 pending conflict + valid draft brief
    const fRefs = path.join(work, "refs.json");
    writeJson(
      fRefs,
      makeDocs({
        references: [
          makeScreenshotRef({ id: "ref-nav", governs: ["navigation", "spacing"] }),
          makeScreenshotRef({ id: "ref-alt", governs: ["navigation"] }),
        ],
        conflicts: [
          {
            id: "c1",
            aspect: "navigation",
            referenceIds: ["ref-nav", "ref-alt"],
            resolution: "",
            resolvedBy: "pending",
          },
        ],
      }),
    );
    assert.equal(runCli(["reference", "update", "--root", root, "--file", fRefs]).status, 0);

    const fBrief = path.join(work, "brief.json");
    writeJson(fBrief, {
      ...makeConfirmedBriefWithRef(["navigation", "spacing"]),
      status: "draft",
    });
    assert.equal(runCli(["brief", "update", "--root", root, "--file", fBrief]).status, 0);

    const afterInspect = JSON.parse(runCli(["inspect", "--root", root]).stdout);
    assert.equal(afterInspect.brief.exists, true);
    assert.equal(afterInspect.brief.valid, true);
    assert.equal(afterInspect.brief.status, "draft");
    assert.equal(afterInspect.brief.referenceCount, 1);
    assert.equal(afterInspect.references.exists, true);
    assert.equal(afterInspect.references.valid, true);
    assert.equal(afterInspect.references.referenceCount, 2);
    assert.equal(afterInspect.references.pendingConflictCount, 1);

    // Corrupt REFERENCES.json reported cleanly by inspect without crashing
    fs.writeFileSync(refsPath(root), "{broken");
    const corruptInspect = JSON.parse(runCli(["inspect", "--root", root]).stdout);
    assert.equal(corruptInspect.references.exists, true);
    assert.equal(corruptInspect.references.valid, false);
    assert.match(corruptInspect.references.error, /Invalid JSON/);
  });

  it("refuses to overwrite corrupt REFERENCES.json and returns exit code 2 on usage errors", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ref-work-");
    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    fs.writeFileSync(refsPath(root), "{corrupt");

    const f1 = path.join(work, "valid.json");
    writeJson(f1, makeDocs());
    const rUpdate = runCli(["reference", "update", "--root", root, "--file", f1]);
    assert.notEqual(rUpdate.status, 0);
    assert.match(rUpdate.stderr, /Existing references file.*is invalid/);
    assert.equal(fs.readFileSync(refsPath(root), "utf8"), "{corrupt");

    assert.equal(runCli(["reference"]).status, 2);
    assert.equal(runCli(["reference", "bogus"]).status, 2);
    assert.equal(runCli(["reference", "update"]).status, 2);
    assert.equal(runCli(["reference", "get", "--bogus", "1"]).status, 2);
  });
});
