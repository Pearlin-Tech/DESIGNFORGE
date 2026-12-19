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

function makeTempDir(prefix = "designforge-test-"): string {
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

function runCli(args: string[], cwd?: string): CliRun {
  try {
    const stdout = execFileSync(process.execPath, [CLI_PATH, ...args], {
      cwd,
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

function statePath(root: string): string {
  return path.join(root, ".designforge", "STATE.json");
}

describe("DESIGNFORGE CLI — inspect", () => {
  it("inspects an empty directory", () => {
    const root = makeTempDir();
    const res = runCli(["inspect", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(res.stdout);
    assert.equal(data.isEmpty, true);
    assert.equal(data.framework, "unknown");
    assert.equal(data.packageManager, null);
    assert.equal(data.packageJson.exists, false);
    assert.equal(data.packageJson.valid, null);
    assert.deepEqual(data.scripts, {});
    assert.deepEqual(data.designFiles, []);
    assert.equal(data.state.exists, false);
  });

  it("detects a plain HTML project and top-level stylesheet", () => {
    const root = makeTempDir();
    fs.writeFileSync(path.join(root, "index.html"), "<!doctype html><title>Hi</title>");
    fs.writeFileSync(path.join(root, "styles.css"), "body {}");

    const res = runCli(["inspect", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(res.stdout);
    assert.equal(data.isEmpty, false);
    assert.equal(data.framework, "html");
    assert.deepEqual(data.designFiles, ["styles.css"]);
    assert.equal(data.packageJson.exists, false);
  });

  it("detects a Vite + React project with scripts and lockfile", () => {
    const root = makeTempDir();
    writeJson(path.join(root, "package.json"), {
      name: "demo-vite",
      scripts: { dev: "vite", build: "vite build", test: "vitest" },
      dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" },
      devDependencies: { vite: "^6.0.0" },
    });
    fs.writeFileSync(path.join(root, "vite.config.ts"), "export default {};");
    fs.writeFileSync(path.join(root, "pnpm-lock.yaml"), "");
    fs.writeFileSync(path.join(root, "tailwind.config.ts"), "");

    const res = runCli(["inspect", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(res.stdout);
    assert.equal(data.projectName, "demo-vite");
    assert.equal(data.framework, "vite-react");
    assert.equal(data.frameworkConfidence, "high");
    assert.equal(data.packageManager, "pnpm");
    assert.deepEqual(data.scripts, { dev: "vite", build: "vite build", test: "vitest" });
    assert.deepEqual(data.designFiles, ["tailwind.config.ts"]);
  });

  it("detects a Next.js project with components.json", () => {
    const root = makeTempDir();
    writeJson(path.join(root, "package.json"), {
      name: "demo-next",
      scripts: { dev: "next dev", build: "next build" },
      dependencies: { next: "15.0.0", react: "19.0.0" },
    });
    fs.writeFileSync(path.join(root, "next.config.mjs"), "export default {};");
    fs.writeFileSync(path.join(root, "package-lock.json"), "{}");
    fs.writeFileSync(path.join(root, "components.json"), "{}");

    const res = runCli(["inspect", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(res.stdout);
    assert.equal(data.framework, "nextjs");
    assert.equal(data.frameworkConfidence, "high");
    assert.equal(data.packageManager, "npm");
    assert.deepEqual(data.designFiles, ["components.json"]);
  });

  it("handles malformed package.json without crashing", () => {
    const root = makeTempDir();
    fs.writeFileSync(path.join(root, "package.json"), "{ not valid json");
    fs.writeFileSync(path.join(root, "index.html"), "<!doctype html>");
    fs.writeFileSync(path.join(root, "tokens.json"), "{}");

    const res = runCli(["inspect", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(res.stdout);
    assert.equal(data.packageJson.exists, true);
    assert.equal(data.packageJson.valid, false);
    assert.match(data.packageJson.error, /Malformed package\.json/);
    assert.equal(data.framework, "html");
    assert.deepEqual(data.designFiles, ["tokens.json"]);
  });

  it("does not recursively scan nested directories", () => {
    const root = makeTempDir();
    const nested = path.join(root, "packages", "web");
    fs.mkdirSync(nested, { recursive: true });
    writeJson(path.join(nested, "package.json"), {
      name: "nested-next",
      dependencies: { next: "15.0.0" },
    });
    fs.writeFileSync(path.join(nested, "globals.css"), "");

    const res = runCli(["inspect", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(res.stdout);
    assert.equal(data.isEmpty, false);
    assert.equal(data.packageJson.exists, false);
    assert.equal(data.framework, "unknown");
    assert.deepEqual(data.designFiles, []);
  });

  it("reports invalid existing state without crashing inspect", () => {
    const root = makeTempDir();
    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    fs.writeFileSync(statePath(root), "{broken");

    const res = runCli(["inspect", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(res.stdout);
    assert.equal(data.state.exists, true);
    assert.equal(data.state.valid, false);
    assert.match(data.state.error, /Invalid JSON/);
  });

  it("fails on a missing root directory", () => {
    const missing = path.join(os.tmpdir(), `df-missing-${Date.now()}`);
    const res = runCli(["inspect", "--root", missing]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /does not exist/);
  });
});

describe("DESIGNFORGE CLI — init", () => {
  it("initializes STATE.json in an empty project", () => {
    const root = makeTempDir();
    const res = runCli(["init", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.created, true);
    assert.equal(out.state.schemaVersion, 1);
    assert.equal(out.state.mode, "phased");
    assert.equal(out.state.activePhase, null);
    assert.deepEqual(out.state.phases, []);
    assert.equal(fs.existsSync(statePath(root)), true);
  });

  it("preserves existing state on repeated initialization", () => {
    const root = makeTempDir();
    const first = runCli(["init", "--root", root, "--mode", "compact"]);
    assert.equal(first.status, 0, first.stderr);
    const before = fs.readFileSync(statePath(root), "utf8");

    const second = runCli(["init", "--root", root, "--mode", "phased"]);
    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /already exists/);
    const after = fs.readFileSync(statePath(root), "utf8");
    assert.equal(after, before);
  });

  it("refuses to overwrite corrupt existing state on init", () => {
    const root = makeTempDir();
    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    const raw = "corrupted content\n";
    fs.writeFileSync(statePath(root), raw);

    const res = runCli(["init", "--root", root]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /already exists/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), raw);
  });
});

describe("DESIGNFORGE CLI — state get", () => {
  it("fails when STATE.json is missing", () => {
    const root = makeTempDir();
    const res = runCli(["state", "get", "--root", root]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /not found/);
  });

  it("reads and validates initialized state", () => {
    const root = makeTempDir();
    runCli(["init", "--root", root]);
    const res = runCli(["state", "get", "--root", root]);
    assert.equal(res.status, 0, res.stderr);
    const state = JSON.parse(res.stdout);
    assert.equal(state.schemaVersion, 1);
    assert.equal(state.mode, "phased");
  });

  it("rejects malformed JSON in STATE.json", () => {
    const root = makeTempDir();
    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    fs.writeFileSync(statePath(root), "{not json");

    const res = runCli(["state", "get", "--root", root]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /Invalid JSON/);
  });

  it("rejects schema-invalid state in STATE.json", () => {
    const root = makeTempDir();
    writeJson(statePath(root), {
      schemaVersion: 2,
      unknownKey: true,
    });

    const res = runCli(["state", "get", "--root", root]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /schemaVersion/);
    assert.match(res.stderr, /unknown property/);
  });
});

describe("DESIGNFORGE CLI — state update", () => {
  it("applies valid phase lifecycle updates atomically without leftover temp files", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-update-");
    const initRes = runCli(["init", "--root", root]);
    const initial = JSON.parse(initRes.stdout).state;

    const t1 = new Date(Date.parse(initial.updatedAt) + 1000).toISOString();
    const step1 = {
      ...initial,
      activePhase: "p1",
      phases: [
        {
          id: "p1",
          title: "Foundation",
          scope: ["src/cli.ts"],
          status: "in_progress",
          acceptanceCriteria: [
            { id: "c1", description: "Unit tests pass", status: "PENDING" },
            { id: "c2", description: "Mobile visual check", status: "PENDING" },
          ],
          evidence: [],
        },
      ],
      decisions: [
        {
          id: "d1",
          summary: "Zero runtime dependencies",
          reason: "Keep CLI portable and fast",
          recordedAt: t1,
        },
      ],
      updatedAt: t1,
    };

    const file1 = path.join(work, "step1.json");
    writeJson(file1, step1);
    const res1 = runCli(["state", "update", "--root", root, "--file", file1]);
    assert.equal(res1.status, 0, res1.stderr);

    const t2 = new Date(Date.parse(t1) + 1000).toISOString();
    const step2 = {
      ...step1,
      phases: [
        {
          ...step1.phases[0],
          status: "completed",
          acceptanceCriteria: [
            { id: "c1", description: "Unit tests pass", status: "PASS", evidence: "npm test exited 0" },
            {
              id: "c2",
              description: "CLI help output verified",
              status: "PASS",
              evidence: "node dist/cli.js --help exited 0",
            },
          ],
          evidence: ["npm test exited 0"],
        },
      ],
      outstandingChecks: [
        {
          id: "k1",
          description: "Mobile visual check",
          reason: "Browser tooling not yet integrated",
          phaseId: "p1",
        },
      ],
      updatedAt: t2,
    };

    const file2 = path.join(work, "step2.json");
    writeJson(file2, step2);
    const res2 = runCli(["state", "update", "--root", root, "--file", file2]);
    assert.equal(res2.status, 0, res2.stderr);

    const filesInStateDir = fs.readdirSync(path.join(root, ".designforge"));
    assert.deepEqual(filesInStateDir, ["STATE.json"]);

    const finalState = JSON.parse(runCli(["state", "get", "--root", root]).stdout);
    assert.equal(finalState.phases[0].status, "completed");
    assert.equal(finalState.decisions.length, 1);
    assert.equal(finalState.outstandingChecks.length, 1);
  });

  it("rejects disallowed pending -> completed transition without changing saved state", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-update-");
    const initial = JSON.parse(runCli(["init", "--root", root]).stdout).state;

    const t1 = new Date(Date.parse(initial.updatedAt) + 1000).toISOString();
    const pendingState = {
      ...initial,
      phases: [
        {
          id: "p1",
          title: "Setup",
          scope: ["package.json"],
          status: "pending",
          acceptanceCriteria: [{ id: "c1", description: "Builds", status: "PENDING" }],
          evidence: [],
        },
      ],
      updatedAt: t1,
    };
    const file1 = path.join(work, "pending.json");
    writeJson(file1, pendingState);
    assert.equal(runCli(["state", "update", "--root", root, "--file", file1]).status, 0);
    const savedBefore = fs.readFileSync(statePath(root), "utf8");

    const t2 = new Date(Date.parse(t1) + 1000).toISOString();
    const illegalState = {
      ...pendingState,
      phases: [
        {
          ...pendingState.phases[0],
          status: "completed",
          acceptanceCriteria: [
            { id: "c1", description: "Builds", status: "PASS", evidence: "npm run build exited 0" },
          ],
        },
      ],
      updatedAt: t2,
    };
    const file2 = path.join(work, "illegal.json");
    writeJson(file2, illegalState);
    const res = runCli(["state", "update", "--root", root, "--file", file2]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /pending -> completed/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);
  });

  it("rejects completed phase with FAIL, PENDING, or UNVERIFIED criteria and preserves previous state", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-update-");
    const initial = JSON.parse(runCli(["init", "--root", root]).stdout).state;
    const savedBefore = fs.readFileSync(statePath(root), "utf8");

    const t1 = new Date(Date.parse(initial.updatedAt) + 1000).toISOString();
    const inProgress = {
      ...initial,
      activePhase: "p1",
      phases: [
        {
          id: "p1",
          title: "Build",
          scope: ["src/"],
          status: "in_progress",
          acceptanceCriteria: [
            { id: "c1", description: "Tests pass", status: "PENDING" },
            { id: "c2", description: "Manual check", status: "UNVERIFIED", evidence: "No browser tool" },
            { id: "c3", description: "Lint check", status: "PENDING" },
          ],
          evidence: [],
        },
      ],
      updatedAt: t1,
    };
    const inProgressFile = path.join(work, "in-progress.json");
    writeJson(inProgressFile, inProgress);
    assert.equal(runCli(["state", "update", "--root", root, "--file", inProgressFile]).status, 0);
    const savedAfterStart = fs.readFileSync(statePath(root), "utf8");

    const t2 = new Date(Date.parse(t1) + 1000).toISOString();
    const bad = {
      ...inProgress,
      phases: [
        {
          ...inProgress.phases[0],
          status: "completed",
          acceptanceCriteria: [
            { id: "c1", description: "Tests pass", status: "FAIL", evidence: "1 test failed" },
            { id: "c2", description: "Manual check", status: "UNVERIFIED", evidence: "No browser tool" },
            { id: "c3", description: "Lint check", status: "PENDING" },
          ],
        },
      ],
      updatedAt: t2,
    };
    const badFile = path.join(work, "bad.json");
    writeJson(badFile, bad);
    const res = runCli(["state", "update", "--root", root, "--file", badFile]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /must have status PASS when phase "p1" is completed \(got FAIL\)/);
    assert.match(res.stderr, /must have status PASS when phase "p1" is completed \(got UNVERIFIED\)/);
    assert.match(res.stderr, /must have status PASS when phase "p1" is completed \(got PENDING\)/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedAfterStart);

    // Also verify UNVERIFIED without evidence is still rejected on non-completed phases.
    const t3 = new Date(Date.parse(t1) + 2000).toISOString();
    const unverifiedNoEvidence = {
      ...inProgress,
      phases: [
        {
          ...inProgress.phases[0],
          acceptanceCriteria: [
            { id: "c1", description: "Tests pass", status: "UNVERIFIED" },
          ],
        },
      ],
      updatedAt: t3,
    };
    const noEvFile = path.join(work, "unverified-no-ev.json");
    writeJson(noEvFile, unverifiedNoEvidence);
    const rNoEv = runCli(["state", "update", "--root", root, "--file", noEvFile]);
    assert.notEqual(rNoEv.status, 0);
    assert.match(rNoEv.stderr, /evidence is required when status is UNVERIFIED/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedAfterStart);
    assert.notEqual(savedAfterStart, savedBefore);
  });

  it("rejects completed phase with zero acceptance criteria", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-update-");
    const initial = JSON.parse(runCli(["init", "--root", root]).stdout).state;

    const t1 = new Date(Date.parse(initial.updatedAt) + 1000).toISOString();
    const started = {
      ...initial,
      activePhase: "p1",
      phases: [
        {
          id: "p1",
          title: "Empty Criteria Phase",
          scope: ["src/"],
          status: "in_progress",
          acceptanceCriteria: [],
          evidence: [],
        },
      ],
      updatedAt: t1,
    };
    const startFile = path.join(work, "start.json");
    writeJson(startFile, started);
    assert.equal(runCli(["state", "update", "--root", root, "--file", startFile]).status, 0);
    const savedBefore = fs.readFileSync(statePath(root), "utf8");

    const t2 = new Date(Date.parse(t1) + 1000).toISOString();
    const completedEmpty = {
      ...started,
      phases: [{ ...started.phases[0], status: "completed" }],
      updatedAt: t2,
    };
    const file = path.join(work, "completed-empty.json");
    writeJson(file, completedEmpty);
    const res = runCli(["state", "update", "--root", root, "--file", file]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /at least one acceptance criterion when completed/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);
  });

  it("rejects completed phase when a PASS criterion lacks evidence", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-update-");
    const initial = JSON.parse(runCli(["init", "--root", root]).stdout).state;

    const t1 = new Date(Date.parse(initial.updatedAt) + 1000).toISOString();
    const started = {
      ...initial,
      activePhase: "p1",
      phases: [
        {
          id: "p1",
          title: "Missing Evidence",
          scope: ["src/"],
          status: "in_progress",
          acceptanceCriteria: [{ id: "c1", description: "Tests pass", status: "PENDING" }],
          evidence: [],
        },
      ],
      updatedAt: t1,
    };
    const startFile = path.join(work, "start.json");
    writeJson(startFile, started);
    assert.equal(runCli(["state", "update", "--root", root, "--file", startFile]).status, 0);
    const savedBefore = fs.readFileSync(statePath(root), "utf8");

    const t2 = new Date(Date.parse(t1) + 1000).toISOString();
    const missingEvidence = {
      ...started,
      phases: [
        {
          ...started.phases[0],
          status: "completed",
          acceptanceCriteria: [{ id: "c1", description: "Tests pass", status: "PASS" }],
        },
      ],
      updatedAt: t2,
    };
    const fileMissing = path.join(work, "missing-ev.json");
    writeJson(fileMissing, missingEvidence);
    const rMissing = runCli(["state", "update", "--root", root, "--file", fileMissing]);
    assert.notEqual(rMissing.status, 0);
    assert.match(rMissing.stderr, /evidence is required when phase "p1" is completed/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);

    const blankEvidence = {
      ...started,
      phases: [
        {
          ...started.phases[0],
          status: "completed",
          acceptanceCriteria: [
            { id: "c1", description: "Tests pass", status: "PASS", evidence: "   " },
          ],
        },
      ],
      updatedAt: t2,
    };
    const fileBlank = path.join(work, "blank-ev.json");
    writeJson(fileBlank, blankEvidence);
    const rBlank = runCli(["state", "update", "--root", root, "--file", fileBlank]);
    assert.notEqual(rBlank.status, 0);
    assert.match(rBlank.stderr, /evidence must be a non-empty string/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);
  });

  it("rejects newly added phases starting as completed or blocked", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-update-");
    const initial = JSON.parse(runCli(["init", "--root", root]).stdout).state;
    const savedBefore = fs.readFileSync(statePath(root), "utf8");

    const t1 = new Date(Date.parse(initial.updatedAt) + 1000).toISOString();
    const newCompleted = {
      ...initial,
      phases: [
        {
          id: "p-skip",
          title: "Skipped Lifecycle",
          scope: ["src/"],
          status: "completed",
          acceptanceCriteria: [
            { id: "c1", description: "Tests pass", status: "PASS", evidence: "npm test exited 0" },
          ],
          evidence: ["npm test exited 0"],
        },
      ],
      updatedAt: t1,
    };
    const completedFile = path.join(work, "new-completed.json");
    writeJson(completedFile, newCompleted);
    const rCompleted = runCli(["state", "update", "--root", root, "--file", completedFile]);
    assert.notEqual(rCompleted.status, 0);
    assert.match(rCompleted.stderr, /New phase "p-skip" must start with status pending or in_progress \(got completed\)/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);

    const newBlocked = {
      ...initial,
      phases: [
        {
          id: "p-blocked",
          title: "Born Blocked",
          scope: ["src/"],
          status: "blocked",
          acceptanceCriteria: [{ id: "c1", description: "Check", status: "PENDING" }],
          evidence: [],
        },
      ],
      updatedAt: t1,
    };
    const blockedFile = path.join(work, "new-blocked.json");
    writeJson(blockedFile, newBlocked);
    const rBlocked = runCli(["state", "update", "--root", root, "--file", blockedFile]);
    assert.notEqual(rBlocked.status, 0);
    assert.match(rBlocked.stderr, /New phase "p-blocked" must start with status pending or in_progress \(got blocked\)/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);
  });

  it("rejects invalid JSON, modified createdAt, backward updatedAt, and unknown phase refs", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-update-");
    const initial = JSON.parse(runCli(["init", "--root", root]).stdout).state;
    const savedBefore = fs.readFileSync(statePath(root), "utf8");

    const brokenFile = path.join(work, "broken.json");
    fs.writeFileSync(brokenFile, "{bad");
    const rBroken = runCli(["state", "update", "--root", root, "--file", brokenFile]);
    assert.notEqual(rBroken.status, 0);
    assert.match(rBroken.stderr, /invalid JSON/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);

    const earlier = new Date(Date.parse(initial.createdAt) - 5000).toISOString();
    const badMeta = {
      ...initial,
      createdAt: earlier,
      updatedAt: earlier,
      activePhase: "ghost",
      outstandingChecks: [
        { id: "k1", description: "Check", reason: "Pending", phaseId: "ghost" },
      ],
    };
    const badMetaFile = path.join(work, "bad-meta.json");
    writeJson(badMetaFile, badMeta);
    const rMeta = runCli(["state", "update", "--root", root, "--file", badMetaFile]);
    assert.notEqual(rMeta.status, 0);
    assert.match(rMeta.stderr, /does not match any phase id/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);

    const badTime = {
      ...initial,
      createdAt: earlier,
      updatedAt: initial.updatedAt,
    };
    const badTimeFile = path.join(work, "bad-time.json");
    writeJson(badTimeFile, badTime);
    const rTime = runCli(["state", "update", "--root", root, "--file", badTimeFile]);
    assert.notEqual(rTime.status, 0);
    assert.match(rTime.stderr, /Cannot modify state\.createdAt/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), savedBefore);
  });

  it("refuses to update when existing STATE.json is corrupt", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-update-");
    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    fs.writeFileSync(statePath(root), "{corrupt");

    const file = path.join(work, "next.json");
    writeJson(file, {
      schemaVersion: 1,
      project: { name: null, framework: "unknown", packageManager: null, summary: "" },
      mode: "phased",
      activePhase: null,
      phases: [],
      decisions: [],
      outstandingChecks: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const res = runCli(["state", "update", "--root", root, "--file", file]);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /Existing state file.*is invalid/);
    assert.equal(fs.readFileSync(statePath(root), "utf8"), "{corrupt");
  });
});

describe("DESIGNFORGE CLI — usage errors", () => {
  it("prints help with exit code 0", () => {
    const res = runCli(["--help"]);
    assert.equal(res.status, 0);
    assert.match(res.stdout, /Usage:/);
  });

  it("returns exit code 2 for missing or unknown commands and flags", () => {
    assert.equal(runCli([]).status, 2);
    assert.equal(runCli(["nope"]).status, 2);
    assert.equal(runCli(["inspect", "--bogus", "1"]).status, 2);
    assert.equal(runCli(["state", "update"]).status, 2);
  });
});
