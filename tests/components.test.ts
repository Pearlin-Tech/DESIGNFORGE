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

function makeTempDir(prefix = "designforge-comp-test-"): string {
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

describe("DESIGNFORGE CLI — components select", () => {
  it("reads installedDependencies from package.json and selects compatible Next.js components", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-comp-next-");
    writeJson(path.join(root, "package.json"), {
      name: "portfolio-next",
      dependencies: {
        next: "15.0.0",
        react: "19.0.0",
        motion: "^12.0.0",
        clsx: "^2.1.0",
        "tailwind-merge": "^3.0.0",
      },
    });
    fs.writeFileSync(path.join(root, "next.config.mjs"), "export default {};");

    const briefFile = path.join(work, "brief.json");
    writeJson(briefFile, {
      schemaVersion: 1,
      status: "draft",
      project: {
        goal: "Expressive design portfolio with smooth transitions",
        audience: "Hiring managers and creative directors",
        primaryAction: "Explore case studies",
        constraints: ["Respect reduced motion"],
        existingBrand: { preserveColors: false, preserveFonts: false, notes: "" },
      },
      scope: { mode: "phased", pages: ["home", "work"] },
      voiceAndTone: ["confident", "editorial"],
      motionPreference: "standard",
      densityPreference: "spacious",
      directionsOffered: [],
      chosenDirection: null,
      references: [],
      missingAssets: [],
      assumptions: [],
      decisions: [],
      createdAt: "2026-12-19T17:00:00.000Z",
      updatedAt: "2026-12-19T17:00:00.000Z",
    });
    assert.equal(runCli(["brief", "update", "--root", root, "--file", briefFile]).status, 0);

    const inspected = JSON.parse(runCli(["inspect", "--root", root]).stdout);
    assert.deepEqual(inspected.installedDependencies, [
      "clsx",
      "motion",
      "next",
      "react",
      "tailwind-merge",
    ]);

    const res = runCli([
      "components",
      "select",
      "--root",
      root,
      "--query",
      "expressive portfolio headline scroll reveal transition",
      "--limit",
      "2",
    ]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.context.framework, "nextjs");
    assert.equal(out.context.motionLevel, "standard");
    assert.ok(out.context.installedDependencies.includes("motion"));
    assert.equal(out.selections["page-transition"][0].id, "comp-motion-config-presence");
    assert.equal(out.selections["page-transition"][0].reusesExistingDep, true);
    assert.ok(
      out.deferred.some((d: { id: string }) => d.id === "comp-animmaster-kinetic-text"),
    );
  });

  it("defers heavy WebGL and paid sources on low budget plain HTML project and preserves reference linkage", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-comp-work-");
    fs.writeFileSync(path.join(root, "index.html"), "<!doctype html><title>Hotel</title>");

    const refsFile = path.join(work, "refs.json");
    writeJson(refsFile, {
      schemaVersion: 1,
      references: [
        {
          id: "ref-nav",
          sourceType: "screenshot",
          locator: "refs/nav.png",
          governs: ["navigation", "motion"],
          accessStatus: "inspected",
          inspectionMethod: "image-read",
          attribution: {
            title: "Header mockup",
            creator: null,
            sourceUrl: null,
            usageNote: "User-supplied reference",
          },
          observations: [{ aspect: "navigation", detail: "Sticky single-row nav", confidence: "high" }],
          assumptions: [],
          unavailable: ["Timing not visible in PNG"],
          recordedAt: "2026-12-19T17:00:00.000Z",
        },
      ],
      conflicts: [],
      createdAt: "2026-12-19T17:00:00.000Z",
      updatedAt: "2026-12-19T17:00:00.000Z",
    });
    assert.equal(runCli(["reference", "update", "--root", root, "--file", refsFile]).status, 0);

    const briefFile = path.join(work, "brief.json");
    writeJson(briefFile, {
      schemaVersion: 1,
      status: "draft",
      project: {
        goal: "Coastal hotel booking site",
        audience: "Weekend travelers",
        primaryAction: "Check dates",
        constraints: ["Fast mobile load"],
        existingBrand: { preserveColors: true, preserveFonts: false, notes: "Keep navy accent" },
      },
      scope: { mode: "phased", pages: ["home"] },
      voiceAndTone: ["calm"],
      motionPreference: "subtle",
      densityPreference: "spacious",
      directionsOffered: [],
      chosenDirection: null,
      references: [{ id: "ref-nav", governs: ["navigation", "motion"] }],
      missingAssets: [],
      assumptions: [],
      decisions: [],
      createdAt: "2026-12-19T17:00:00.000Z",
      updatedAt: "2026-12-19T17:00:00.000Z",
    });
    assert.equal(runCli(["brief", "update", "--root", root, "--file", briefFile]).status, 0);

    const res = runCli([
      "components",
      "select",
      "--root",
      root,
      "--budget",
      "low",
      "--category",
      "navigation-transition",
    ]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.selections["navigation-transition"][0].id, "comp-css-nav-transition");
    assert.deepEqual(out.selections["navigation-transition"][0].referenceIds, ["ref-nav"]);
    assert.equal(out.unobservedMotion[0].status, "static_reference");
    assert.ok(out.warnings.some((w: string) => w.includes("brand colors/fonts are locked")));
  });

  it("reports missing Python clearly, rejects corrupt records, and returns exit 2 on usage errors", () => {
    const root = makeTempDir();
    const missingPy = runCli([
      "components",
      "select",
      "--root",
      root,
      "--query",
      "button",
      "--python",
      "/nonexistent/python-missing",
    ]);
    assert.notEqual(missingPy.status, 0);
    assert.match(missingPy.stderr, /still work without Python/);

    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    fs.writeFileSync(path.join(root, ".designforge", "DESIGN_SYSTEM.json"), "{corrupt");
    const rCorrupt = runCli(["components", "select", "--root", root, "--query", "button"]);
    assert.notEqual(rCorrupt.status, 0);
    assert.match(rCorrupt.stderr, /Invalid design system file/);

    const cleanRoot = makeTempDir();
    assert.equal(runCli(["components"]).status, 2);
    assert.equal(runCli(["components", "bogus"]).status, 2);
    assert.equal(runCli(["components", "select", "--root", cleanRoot]).status, 2);
  });
});
