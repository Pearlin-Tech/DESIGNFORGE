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

function makeTempDir(prefix = "designforge-brief-test-"): string {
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

function briefPath(root: string): string {
  return path.join(root, ".designforge", "BRIEF.json");
}

function refsPath(root: string): string {
  return path.join(root, ".designforge", "REFERENCES.json");
}

function makeDraftBrief(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    status: "draft",
    project: {
      goal: "Launch a boutique coffee roaster website",
      audience: null,
      primaryAction: null,
      constraints: ["Keep mobile load fast"],
      existingBrand: {
        preserveColors: false,
        preserveFonts: false,
        notes: "No prior design tokens",
      },
    },
    scope: {
      mode: "phased",
      pages: ["home", "beans"],
    },
    voiceAndTone: ["warm", "direct"],
    motionPreference: "subtle",
    densityPreference: "spacious",
    directionsOffered: [],
    chosenDirection: null,
    references: [],
    missingAssets: [
      {
        id: "asset-bags",
        item: "Bag product photos",
        impact: "Needed before finalizing product showcase",
        blocking: false,
      },
    ],
    assumptions: [
      {
        id: "a1",
        statement: "Local pickup is available alongside shipping",
        revisable: true,
      },
    ],
    decisions: [],
    createdAt: "2026-12-19T16:00:00.000Z",
    updatedAt: "2026-12-19T16:00:00.000Z",
    ...overrides,
  };
}

function makeConfirmedBrief(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return makeDraftBrief({
    status: "confirmed",
    project: {
      goal: "Launch a boutique coffee roaster website",
      audience: "Specialty coffee buyers ordering beans online",
      primaryAction: "Browse seasonal roasts and order a bag",
      constraints: ["Keep mobile load fast", "No fabricated reviews"],
      existingBrand: {
        preserveColors: true,
        preserveFonts: false,
        notes: "Preserve existing dark roast brown logo mark",
      },
    },
    directionsOffered: [
      {
        id: "dir-editorial",
        name: "Warm Editorial Roastery",
        summary: "Calm photography paired with crisp serif headlines",
        layout: "Asymmetric hero with generous spacing",
        typography: "Serif display with humanist sans body",
        palette: "Warm paper ground, espresso ink, copper accent",
        motion: "Subtle scroll reveals respecting reduced motion",
        tradeoffs: "Requires strong photography",
      },
      {
        id: "dir-spec",
        name: "Origin Spec Sheet",
        summary: "Clean tabular tasting notes and roast cards",
        layout: "Structured grid with compact metadata bars",
        typography: "Grotesque sans with tabular monospace accents",
        palette: "Off-white ground, charcoal ink, olive accent",
        motion: "Minimal crisp hover feedback",
        tradeoffs: "Less atmospheric for storytelling",
      },
    ],
    chosenDirection: {
      id: "dir-editorial",
      summary: "Warm Editorial Roastery for brand storytelling and direct orders",
      rationale: "Chosen by developer to highlight photography and seasonal drops",
      selectedBy: "user",
    },
    decisions: [
      {
        id: "d1",
        question: "Which aesthetic direction fits best?",
        answer: "Warm Editorial Roastery",
        source: "user",
        recordedAt: "2026-12-19T16:05:00.000Z",
      },
    ],
    updatedAt: "2026-12-19T16:05:00.000Z",
    ...overrides,
  });
}

describe("DESIGNFORGE CLI — brief", () => {
  it("fails cleanly on brief get when BRIEF.json is missing", () => {
    const root = makeTempDir();
    const res = runCli(["brief", "get", "--root", root]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /not found/);
  });

  it("creates a draft brief on first write, emits human-readable summary, and allows repeated updates to confirmed", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-brief-work-");

    const draftFile = path.join(work, "draft.json");
    writeJson(draftFile, makeDraftBrief());
    const first = runCli(["brief", "update", "--root", root, "--file", draftFile]);
    assert.equal(first.status, 0, first.stderr);
    const firstOut = JSON.parse(first.stdout);
    assert.equal(firstOut.created, true);
    assert.equal(firstOut.updated, false);
    assert.equal(firstOut.brief.status, "draft");
    assert.equal(firstOut.brief.chosenDirection, null);
    assert.match(firstOut.summary, /Status: draft/);
    assert.deepEqual(firstOut.warnings, []);
    assert.deepEqual(fs.readdirSync(path.join(root, ".designforge")), ["BRIEF.json"]);

    // Repeated update promoting draft -> confirmed with direction, decision, and later correction
    const confirmedFile = path.join(work, "confirmed.json");
    writeJson(confirmedFile, makeConfirmedBrief());
    const second = runCli(["brief", "update", "--root", root, "--file", confirmedFile]);
    assert.equal(second.status, 0, second.stderr);
    const secondOut = JSON.parse(second.stdout);
    assert.equal(secondOut.created, false);
    assert.equal(secondOut.updated, true);
    assert.equal(secondOut.brief.status, "confirmed");
    assert.equal(secondOut.brief.chosenDirection.id, "dir-editorial");
    assert.match(secondOut.summary, /Warm Editorial Roastery/);

    // Subsequent correction updates direction while preserving createdAt
    const revised = makeConfirmedBrief({
      chosenDirection: {
        id: "dir-spec",
        summary: "Switched to Origin Spec Sheet after reviewing roast data",
        rationale: "Highlights tasting notes clearly",
        selectedBy: "user",
      },
      updatedAt: "2026-12-19T16:10:00.000Z",
    });
    const revisedFile = path.join(work, "revised.json");
    writeJson(revisedFile, revised);
    const third = runCli(["brief", "update", "--root", root, "--file", revisedFile]);
    assert.equal(third.status, 0, third.stderr);

    const fetched = runCli(["brief", "get", "--root", root]);
    assert.equal(fetched.status, 0, fetched.stderr);
    const fetchedOut = JSON.parse(fetched.stdout);
    assert.equal(fetchedOut.brief.chosenDirection.id, "dir-spec");
    assert.equal(fetchedOut.brief.createdAt, "2026-12-19T16:00:00.000Z");
    assert.equal(fetchedOut.brief.updatedAt, "2026-12-19T16:10:00.000Z");
    assert.deepEqual(fs.readdirSync(path.join(root, ".designforge")), ["BRIEF.json"]);
  });

  it("rejects invalid confirmed briefs, unknown keys, and mismatched chosenDirection.id", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-brief-work-");

    // Draft with unknown key & invalid direction reference on first write must NOT create BRIEF.json
    const badDraft = makeDraftBrief({
      extraField: true,
      directionsOffered: [],
      chosenDirection: {
        id: "nonexistent",
        summary: "Ghost direction",
        rationale: "Invalid",
        selectedBy: "user",
      },
    });
    const badDraftFile = path.join(work, "bad-draft.json");
    writeJson(badDraftFile, badDraft);
    const r1 = runCli(["brief", "update", "--root", root, "--file", badDraftFile]);
    assert.notEqual(r1.status, 0);
    assert.match(r1.stderr, /unknown property "extraField"/);
    assert.match(r1.stderr, /does not match any entry in directionsOffered/);
    assert.equal(fs.existsSync(briefPath(root)), false);

    // Confirmed brief missing audience, primaryAction, and chosenDirection must fail
    const badConfirmed = makeDraftBrief({ status: "confirmed" });
    const badConfirmedFile = path.join(work, "bad-confirmed.json");
    writeJson(badConfirmedFile, badConfirmed);
    const r2 = runCli(["brief", "update", "--root", root, "--file", badConfirmedFile]);
    assert.notEqual(r2.status, 0);
    assert.match(r2.stderr, /audience is required/);
    assert.match(r2.stderr, /primaryAction is required/);
    assert.match(r2.stderr, /chosenDirection is required/);
    assert.equal(fs.existsSync(briefPath(root)), false);
  });

  it("preserves existing BRIEF.json when update violates timestamps, schema, or JSON syntax", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-brief-work-");

    const draftFile = path.join(work, "draft.json");
    writeJson(draftFile, makeDraftBrief());
    assert.equal(runCli(["brief", "update", "--root", root, "--file", draftFile]).status, 0);
    const before = fs.readFileSync(briefPath(root), "utf8");

    const changedCreatedAt = makeDraftBrief({
      createdAt: "2026-12-19T15:00:00.000Z",
      updatedAt: "2026-12-19T16:05:00.000Z",
    });
    const f1 = path.join(work, "changed-created.json");
    writeJson(f1, changedCreatedAt);
    const r1 = runCli(["brief", "update", "--root", root, "--file", f1]);
    assert.notEqual(r1.status, 0);
    assert.match(r1.stderr, /Cannot modify brief\.createdAt/);
    assert.equal(fs.readFileSync(briefPath(root), "utf8"), before);

    const backwardUpdated = makeDraftBrief({
      updatedAt: "2026-12-19T15:59:59.000Z",
    });
    const f2 = path.join(work, "backward.json");
    writeJson(f2, backwardUpdated);
    const r2 = runCli(["brief", "update", "--root", root, "--file", f2]);
    assert.notEqual(r2.status, 0);
    assert.match(r2.stderr, /must not be earlier than brief\.createdAt/);
    assert.equal(fs.readFileSync(briefPath(root), "utf8"), before);

    // Move updatedAt forward once, then try moving backward relative to previous updatedAt
    const forward = makeDraftBrief({ updatedAt: "2026-12-19T16:30:00.000Z" });
    const fForward = path.join(work, "forward.json");
    writeJson(fForward, forward);
    assert.equal(runCli(["brief", "update", "--root", root, "--file", fForward]).status, 0);
    const afterForward = fs.readFileSync(briefPath(root), "utf8");

    const stepBack = makeDraftBrief({ updatedAt: "2026-12-19T16:20:00.000Z" });
    const fBack = path.join(work, "step-back.json");
    writeJson(fBack, stepBack);
    const rBack = runCli(["brief", "update", "--root", root, "--file", fBack]);
    assert.notEqual(rBack.status, 0);
    assert.match(rBack.stderr, /must not move backward/);
    assert.equal(fs.readFileSync(briefPath(root), "utf8"), afterForward);

    const brokenJson = path.join(work, "broken.json");
    fs.writeFileSync(brokenJson, "{not json");
    const rBroken = runCli(["brief", "update", "--root", root, "--file", brokenJson]);
    assert.notEqual(rBroken.status, 0);
    assert.match(rBroken.stderr, /invalid JSON/);
    assert.equal(fs.readFileSync(briefPath(root), "utf8"), afterForward);
  });

  it("refuses to overwrite corrupt BRIEF.json on update and rejects corrupt brief on get", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-brief-work-");
    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    fs.writeFileSync(briefPath(root), "{corrupt");

    const rGet = runCli(["brief", "get", "--root", root]);
    assert.notEqual(rGet.status, 0);
    assert.match(rGet.stderr, /Invalid JSON/);

    const draftFile = path.join(work, "draft.json");
    writeJson(draftFile, makeDraftBrief());
    const rUpdate = runCli(["brief", "update", "--root", root, "--file", draftFile]);
    assert.notEqual(rUpdate.status, 0);
    assert.match(rUpdate.stderr, /Existing brief file.*is invalid/);
    assert.equal(fs.readFileSync(briefPath(root), "utf8"), "{corrupt");
  });

  it("warns on unresolved references for draft briefs and rejects them on confirmed briefs", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-brief-work-");

    // 1. Draft brief referencing ref-nav before REFERENCES.json exists is allowed with warning
    const draftWithRef = makeDraftBrief({
      references: [{ id: "ref-nav", governs: ["navigation", "spacing"] }],
    });
    const draftFile = path.join(work, "draft-ref.json");
    writeJson(draftFile, draftWithRef);
    const rDraft = runCli(["brief", "update", "--root", root, "--file", draftFile]);
    assert.equal(rDraft.status, 0, rDraft.stderr);
    const outDraft = JSON.parse(rDraft.stdout);
    assert.equal(outDraft.warnings.length, 1);
    assert.equal(outDraft.warnings[0].code, "references_missing");
    assert.match(outDraft.summary, /Cross-file issues \(1\)/);

    // 2. Confirmed brief referencing ref-nav without REFERENCES.json is rejected
    const savedBefore = fs.readFileSync(briefPath(root), "utf8");
    const confirmedWithRef = makeConfirmedBrief({
      references: [{ id: "ref-nav", governs: ["navigation", "spacing"] }],
    });
    const confFile = path.join(work, "conf-ref.json");
    writeJson(confFile, confirmedWithRef);
    const rConfMissing = runCli(["brief", "update", "--root", root, "--file", confFile]);
    assert.notEqual(rConfMissing.status, 0);
    assert.match(rConfMissing.stderr, /does not exist yet/);
    assert.equal(fs.readFileSync(briefPath(root), "utf8"), savedBefore);

    // 3. Add valid REFERENCES.json with governed-aspect mismatch and pending conflict
    writeJson(refsPath(root), {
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
            title: "Nav screenshot",
            creator: null,
            sourceUrl: null,
            usageNote: "User-supplied layout reference",
          },
          observations: [
            { aspect: "navigation", detail: "Sticky single-row header", confidence: "high" },
          ],
          assumptions: [],
          unavailable: ["Animation timing not visible in static image"],
          recordedAt: "2026-12-19T16:00:00.000Z",
        },
        {
          id: "ref-alt",
          sourceType: "screenshot",
          locator: "refs/alt-nav.png",
          governs: ["navigation"],
          accessStatus: "inspected",
          inspectionMethod: "image-read",
          attribution: {
            title: "Alt nav screenshot",
            creator: null,
            sourceUrl: null,
            usageNote: "User-supplied alternative nav reference",
          },
          observations: [
            { aspect: "navigation", detail: "Centered split nav header", confidence: "high" },
          ],
          assumptions: [],
          unavailable: [],
          recordedAt: "2026-12-19T16:00:00.000Z",
        },
      ],
      conflicts: [
        {
          id: "conf-1",
          aspect: "navigation",
          referenceIds: ["ref-nav", "ref-alt"],
          resolution: "",
          resolvedBy: "pending",
        },
      ],
      createdAt: "2026-12-19T16:00:00.000Z",
      updatedAt: "2026-12-19T16:00:00.000Z",
    });

    const rGetWarnings = runCli(["brief", "get", "--root", root]);
    assert.equal(rGetWarnings.status, 0, rGetWarnings.stderr);
    const getOut = JSON.parse(rGetWarnings.stdout);
    assert.deepEqual(
      getOut.warnings.map((w: { code: string }) => w.code),
      ["governs_mismatch", "pending_conflict"],
    );

    const rConfMismatch = runCli(["brief", "update", "--root", root, "--file", confFile]);
    assert.notEqual(rConfMismatch.status, 0);
    assert.match(rConfMismatch.stderr, /governs/);
    assert.match(rConfMismatch.stderr, /Pending reference conflict/);

    // 4. Fix mismatch & resolve conflict -> confirmed brief passes cleanly
    writeJson(refsPath(root), {
      schemaVersion: 1,
      references: [
        {
          id: "ref-nav",
          sourceType: "screenshot",
          locator: "refs/nav.png",
          governs: ["navigation", "spacing"],
          accessStatus: "inspected",
          inspectionMethod: "image-read",
          attribution: {
            title: "Nav screenshot",
            creator: null,
            sourceUrl: null,
            usageNote: "User-supplied layout reference",
          },
          observations: [
            { aspect: "navigation", detail: "Sticky single-row header", confidence: "high" },
            { aspect: "spacing", detail: "Wide horizontal gutter", confidence: "medium" },
          ],
          assumptions: [],
          unavailable: ["Animation timing not visible in static image"],
          recordedAt: "2026-12-19T16:00:00.000Z",
        },
        {
          id: "ref-alt",
          sourceType: "screenshot",
          locator: "refs/alt-nav.png",
          governs: ["navigation"],
          accessStatus: "inspected",
          inspectionMethod: "image-read",
          attribution: {
            title: "Alt nav screenshot",
            creator: null,
            sourceUrl: null,
            usageNote: "User-supplied alternative nav reference",
          },
          observations: [
            { aspect: "navigation", detail: "Centered split nav header", confidence: "high" },
          ],
          assumptions: [],
          unavailable: [],
          recordedAt: "2026-12-19T16:00:00.000Z",
        },
      ],
      conflicts: [
        {
          id: "conf-1",
          aspect: "navigation",
          referenceIds: ["ref-nav", "ref-alt"],
          resolution: "Use ref-nav for header layout",
          resolvedBy: "user",
        },
      ],
      createdAt: "2026-12-19T16:00:00.000Z",
      updatedAt: "2026-12-19T16:05:00.000Z",
    });

    const rConfOk = runCli(["brief", "update", "--root", root, "--file", confFile]);
    assert.equal(rConfOk.status, 0, rConfOk.stderr);
    const confOut = JSON.parse(rConfOk.stdout);
    assert.equal(confOut.brief.status, "confirmed");
    assert.deepEqual(confOut.warnings, []);
  });

  it("returns exit code 2 for brief usage errors", () => {
    assert.equal(runCli(["brief"]).status, 2);
    assert.equal(runCli(["brief", "unknown"]).status, 2);
    assert.equal(runCli(["brief", "update"]).status, 2);
    assert.equal(runCli(["brief", "get", "--bogus", "1"]).status, 2);
  });
});
