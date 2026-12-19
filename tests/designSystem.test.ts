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

function makeTempDir(prefix = "designforge-ds-test-"): string {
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

function dsPath(root: string): string {
  return path.join(root, ".designforge", "DESIGN_SYSTEM.json");
}

function makeSystem(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    status: "draft",
    catalogIds: {
      typography: "type-editorial-serif-sans",
      layout: "layout-editorial-image-led",
      palette: "palette-coastal-limestone",
      motion: "motion-css-hover-feedback",
    },
    brandPreservation: {
      colorsPreserved: false,
      fontsPreserved: false,
      existingStyleFiles: [],
      notes: "Greenfield project",
    },
    colors: {
      background: "#f7f4ef",
      surface: "#efeae1",
      foreground: "#1e272e",
      muted: "#556068",
      accent: "#2d5f6b",
      accentForeground: "#ffffff",
      border: "#d6cfc3",
      focus: "#1e4b56",
    },
    typography: {
      display: {
        family: "Georgia, 'Iowan Old Style', serif",
        size: "clamp(2.25rem, 5vw, 3.75rem)",
        lineHeight: "1.08",
        weight: "600",
        letterSpacing: "-0.02em",
      },
      heading: {
        family: "Georgia, 'Iowan Old Style', serif",
        size: "clamp(1.5rem, 3vw, 2.25rem)",
        lineHeight: "1.18",
        weight: "600",
        letterSpacing: "-0.015em",
      },
      body: {
        family: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        size: "1rem",
        lineHeight: "1.6",
        weight: "400",
        letterSpacing: "0",
        measure: "62ch",
      },
      label: {
        family: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        size: "0.875rem",
        lineHeight: "1.4",
        weight: "500",
        letterSpacing: "0.01em",
      },
    },
    spacing: {
      baseUnit: "0.25rem",
      scale: {
        xs: "0.5rem",
        sm: "0.75rem",
        md: "1rem",
        lg: "1.5rem",
        xl: "2.5rem",
        "2xl": "4rem",
      },
    },
    layout: {
      containerMaxWidth: "72rem",
      gutter: "clamp(1rem, 4vw, 3rem)",
      columns: 12,
      sectionGap: "clamp(3rem, 7vw, 5.5rem)",
    },
    radii: {
      none: "0",
      sm: "0.25rem",
      md: "0.5rem",
    },
    borders: {
      hairline: "1px solid #d6cfc3",
      width: "1px",
      style: "solid",
    },
    shadows: {
      none: "none",
      subtle: "0 1px 2px rgba(30, 39, 46, 0.08)",
    },
    components: {
      button: {
        paddingY: "0.75rem",
        paddingX: "1.5rem",
        radius: "0.25rem",
        minHeight: "2.75rem",
        fontWeight: "600",
        background: "#2d5f6b",
        color: "#ffffff",
        border: "1px solid transparent",
      },
      card: {
        padding: "1.5rem",
        radius: "0.25rem",
        background: "#efeae1",
        border: "1px solid #d6cfc3",
        shadow: "none",
      },
    },
    breakpoints: {
      mobile: "390px",
      tablet: "768px",
      desktop: "1024px",
      wide: "1280px",
    },
    motion: {
      level: "subtle",
      durationFast: "120ms",
      durationBase: "180ms",
      durationSlow: "280ms",
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      reducedMotion: {
        disableMovement: true,
        disableTransitions: true,
        note: "Disable movement and clamp transitions to instant state swaps under prefers-reduced-motion",
      },
      touchAlternative: "Instant :active background shift; no hover-only content",
      timingSource: "inferred-default",
    },
    decisions: [
      {
        id: "ds-d1",
        tokenGroup: "navigation-layout",
        summary: "Use single-row desktop header with hairline divider and asymmetric hero",
        basis: "reference",
        rationale: "Matches ref-header governing navigation, layout, and spacing",
        referenceIds: ["ref-header"],
        observedTraits: ["Brand left, 4 centered links, 1 CTA right", "Hairline divider below nav"],
        inferredChoices: ["System serif/sans font stack", "Exact rem padding and mobile breakpoint"],
      },
    ],
    pageOverrides: [
      {
        id: "po-rooms",
        page: "rooms",
        description: "Denser spacing on room comparison page",
        colorOverrides: { surface: "#f2ede4" },
        spacingOverrides: { lg: "1.25rem" },
        layoutNotes: "Keep room photography at 4:3 aspect ratio with aligned CTAs",
      },
    ],
    createdAt: "2026-12-19T17:00:00.000Z",
    updatedAt: "2026-12-19T17:00:00.000Z",
    ...overrides,
  };
}

function seedBriefAndRefs(
  root: string,
  work: string,
  opts: {
    preserveColors?: boolean;
    preserveFonts?: boolean;
    missingBlockingAsset?: boolean;
    sourceType?: "screenshot" | "video";
    inspectionMethod?: "image-read" | "video-frames";
  } = {},
): void {
  const refsFile = path.join(work, "refs.json");
  writeJson(refsFile, {
    schemaVersion: 1,
    references: [
      {
        id: "ref-header",
        sourceType: opts.sourceType ?? "screenshot",
        locator: "refs/header.png",
        governs: ["navigation", "layout", "spacing"],
        accessStatus: "inspected",
        inspectionMethod: opts.inspectionMethod ?? "image-read",
        attribution: {
          title: "Header mockup",
          creator: null,
          sourceUrl: null,
          usageNote: "User-supplied reference",
        },
        observations: [
          { aspect: "navigation", detail: "Single-row header with 4 links", confidence: "high" },
        ],
        assumptions: ["Exact font family unverified"],
        unavailable: ["Hover/scroll timing not visible"],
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
    status: "confirmed",
    project: {
      goal: "Boutique coastal hotel site",
      audience: "Weekend travelers",
      primaryAction: "Check room availability",
      constraints: ["Fast mobile load"],
      existingBrand: {
        preserveColors: opts.preserveColors ?? false,
        preserveFonts: opts.preserveFonts ?? false,
        notes: "",
      },
    },
    scope: { mode: "phased", pages: ["home", "rooms"] },
    voiceAndTone: ["warm", "calm"],
    motionPreference: "subtle",
    densityPreference: "spacious",
    directionsOffered: [
      {
        id: "dir-1",
        name: "Coastal Editorial",
        summary: "Calm image-led layout",
        layout: "Asymmetric hero",
        typography: "Serif + sans",
        palette: "Limestone + slate",
        motion: "Subtle CSS feedback",
        tradeoffs: "Needs real photography",
      },
    ],
    chosenDirection: {
      id: "dir-1",
      summary: "Coastal Editorial",
      rationale: "Matches brief",
      selectedBy: "user",
    },
    references: [{ id: "ref-header", governs: ["navigation", "layout", "spacing"] }],
    missingAssets: opts.missingBlockingAsset
      ? [
          {
            id: "asset-rooms",
            item: "High-res photos for 3 rooms",
            impact: "Blocks final hero and gallery visual verification",
            blocking: true,
          },
        ]
      : [],
    assumptions: [],
    decisions: [
      {
        id: "d1",
        question: "Primary CTA?",
        answer: "Check room availability",
        source: "user",
        recordedAt: "2026-12-19T17:00:00.000Z",
      },
    ],
    createdAt: "2026-12-19T17:00:00.000Z",
    updatedAt: "2026-12-19T17:00:00.000Z",
  });
  assert.equal(runCli(["brief", "update", "--root", root, "--file", briefFile]).status, 0);
}

describe("DESIGNFORGE CLI — design system", () => {
  it("saves confirmed system, checks contrast, surfaces missing assets, and exports CSS safely", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ds-work-");
    seedBriefAndRefs(root, work, { missingBlockingAsset: true });

    const sysFile = path.join(work, "system.json");
    writeJson(sysFile, makeSystem({ status: "confirmed" }));
    const res = runCli(["system", "update", "--root", root, "--file", sysFile]);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.created, true);
    assert.equal(out.missingAssets.length, 1);
    assert.equal(out.warnings[0].code, "missing_asset");
    assert.ok(out.contrast.every((c: { status: string }) => c.status === "PASS"));

    // inspect reports designSystem status accurately
    const inspected = JSON.parse(runCli(["inspect", "--root", root]).stdout);
    assert.equal(inspected.designSystem.exists, true);
    assert.equal(inspected.designSystem.valid, true);
    assert.equal(inspected.designSystem.status, "confirmed");
    assert.equal(inspected.designSystem.overrideCount, 1);

    // Export CSS with mobile breakpoints, page overrides, and reduced motion
    const cssOutPath = path.join(root, "tokens.css");
    const cssRes = runCli(["system", "css", "--root", root, "--out", cssOutPath]);
    assert.equal(cssRes.status, 0, cssRes.stderr);
    const css = fs.readFileSync(cssOutPath, "utf8");
    assert.match(css, /--df-color-background: #f7f4ef;/);
    assert.match(css, /--df-btn-min-height: 2\.75rem;/);
    assert.match(css, /--df-bp-mobile: 390px;/);
    assert.match(css, /\[data-page="rooms"\]/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(css, /transition-duration: 0\.01ms !important;/);
    assert.match(css, /References: ref-header/);

    // Refuse to overwrite existing tokens.css without --force
    const noForce = runCli(["system", "css", "--root", root, "--out", cssOutPath]);
    assert.notEqual(noForce.status, 0);
    assert.match(noForce.stderr, /already exists/);
  });

  it("enforces brand preservation and blocks unverified observed-video timing on confirmed systems", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ds-work-");
    seedBriefAndRefs(root, work, { preserveColors: true, preserveFonts: true });

    const badBrandFile = path.join(work, "bad-brand.json");
    writeJson(
      badBrandFile,
      makeSystem({
        status: "confirmed",
        motion: {
          ...(makeSystem().motion as Record<string, unknown>),
          timingSource: "observed-video",
        },
      }),
    );
    const rBad = runCli(["system", "update", "--root", root, "--file", badBrandFile]);
    assert.notEqual(rBad.status, 0);
    assert.match(rBad.stderr, /preserveColors=true/);
    assert.match(rBad.stderr, /preserveFonts=true/);
    assert.match(rBad.stderr, /observed-video/);
    assert.equal(fs.existsSync(dsPath(root)), false);

    // Draft allows warning without crashing
    const draftFile = path.join(work, "draft.json");
    writeJson(draftFile, makeSystem({ status: "draft" }));
    const rDraft = runCli(["system", "update", "--root", root, "--file", draftFile]);
    assert.equal(rDraft.status, 0, rDraft.stderr);
    const draftOut = JSON.parse(rDraft.stdout);
    assert.ok(draftOut.warnings.some((w: { code: string }) => w.code === "brand_mismatch"));
  });

  it("validates token schemas, reference linkage, and preserves existing records on invalid updates", () => {
    const root = makeTempDir();
    const work = makeTempDir("df-ds-work-");
    seedBriefAndRefs(root, work);

    const validFile = path.join(work, "valid.json");
    writeJson(validFile, makeSystem());
    assert.equal(runCli(["system", "update", "--root", root, "--file", validFile]).status, 0);
    const before = fs.readFileSync(dsPath(root), "utf8");

    const invalid = makeSystem({
      extraKey: true,
      colors: { ...(makeSystem().colors as Record<string, unknown>), accent: "not-a-color" },
      motion: { ...(makeSystem().motion as Record<string, unknown>), durationFast: "fast" },
      decisions: [
        {
          id: "d-bad",
          tokenGroup: "nav",
          summary: "No refs",
          basis: "reference",
          rationale: "Missing ID",
          referenceIds: [],
          observedTraits: [],
          inferredChoices: [],
        },
      ],
      updatedAt: "2026-12-19T17:05:00.000Z",
    });
    const badFile = path.join(work, "bad.json");
    writeJson(badFile, invalid);
    const rBad = runCli(["system", "update", "--root", root, "--file", badFile]);
    assert.notEqual(rBad.status, 0);
    assert.match(rBad.stderr, /unknown property "extraKey"/);
    assert.match(rBad.stderr, /valid CSS color/);
    assert.match(rBad.stderr, /CSS time value/);
    assert.match(rBad.stderr, /at least one ID when basis is "reference"/);
    assert.equal(fs.readFileSync(dsPath(root), "utf8"), before);

    // Unresolved reference ID on confirmed system rejected
    const badRef = makeSystem({
      status: "confirmed",
      decisions: [
        {
          id: "ds-d1",
          tokenGroup: "nav",
          summary: "Ghost ref",
          basis: "reference",
          rationale: "Missing",
          referenceIds: ["ref-missing"],
          observedTraits: [],
          inferredChoices: [],
        },
      ],
      updatedAt: "2026-12-19T17:05:00.000Z",
    });
    const badRefFile = path.join(work, "bad-ref.json");
    writeJson(badRefFile, badRef);
    const rBadRef = runCli(["system", "update", "--root", root, "--file", badRefFile]);
    assert.notEqual(rBadRef.status, 0);
    assert.match(rBadRef.stderr, /was not found in \.designforge\/REFERENCES\.json/);
    assert.equal(fs.readFileSync(dsPath(root), "utf8"), before);

    // Backward updatedAt rejected
    const backTime = makeSystem({ updatedAt: "2026-12-19T16:59:00.000Z" });
    const backFile = path.join(work, "back.json");
    writeJson(backFile, backTime);
    const rBack = runCli(["system", "update", "--root", root, "--file", backFile]);
    assert.notEqual(rBack.status, 0);
    assert.match(rBack.stderr, /earlier than designSystem\.createdAt/);
    assert.equal(fs.readFileSync(dsPath(root), "utf8"), before);
  });

  it("handles missing/corrupt files and exit code 2 usage errors cleanly", () => {
    const root = makeTempDir();
    assert.notEqual(runCli(["system", "get", "--root", root]).status, 0);
    assert.notEqual(runCli(["system", "css", "--root", root]).status, 0);

    fs.mkdirSync(path.join(root, ".designforge"), { recursive: true });
    fs.writeFileSync(dsPath(root), "{corrupt");
    assert.notEqual(runCli(["system", "get", "--root", root]).status, 0);
    const inspected = JSON.parse(runCli(["inspect", "--root", root]).stdout);
    assert.equal(inspected.designSystem.exists, true);
    assert.equal(inspected.designSystem.valid, false);

    assert.equal(runCli(["system"]).status, 2);
    assert.equal(runCli(["system", "bogus"]).status, 2);
    assert.equal(runCli(["system", "update"]).status, 2);
  });
});
