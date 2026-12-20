import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { readAssets } from "./assets.js";
import { readBrief } from "./brief.js";
import { readDesignSystem } from "./designSystem.js";
import { readReferences } from "./reference.js";
import { readState } from "./state.js";

export interface ResumeSummary {
  schemaVersion: 1;
  root: string;
  skipInterview: boolean;
  resumeAction:
    | "start-brief"
    | "recheck-stale-plan"
    | "recheck-stale-evidence"
    | "resolve-outstanding-checks"
    | "resume-phase"
    | "verify-implementation"
    | "ready-for-visual-review";
  gitAvailable: boolean;
  records: {
    state: string;
    brief: string;
    references: string;
    assets: string;
    designSystem: string;
  };
  planCache: {
    status: "fresh" | "stale" | "missing";
    stalePlans: string[];
    newestRecordAt: string | null;
  };
  verification: {
    status: "fresh" | "stale" | "unverified";
    artifacts: string[];
    latestArtifactAt: string | null;
    staleReasons: string[];
    missingEvidence: string[];
  };
  briefStatus: string | null;
  chosenDirection: string | null;
  activePhase: { id: string; title: string; status: string; scope: string[] } | null;
  pendingPhases: Array<{ id: string; title: string; status: string }>;
  outstandingChecks: Array<{ id: string; description: string; reason: string }>;
  approvedDecisions: string[];
  changedFiles: string[];
  staleEvidence: string[];
  nextStep: string;
}

const VERIFY_ARTIFACT_RE = /^(?:verify|verification|browser-verify|fidelity)(?:[-_.].*)?\.json$/i;
const IMPL_OR_ASSET_EXT_RE = /\.(?:html|css|js|mjs|cjs|ts|tsx|jsx|svg|png|jpe?g|webp|avif|gif)$/i;
const SKIP_SCAN_DIRS = new Set(["node_modules", ".git", ".designforge", "dist", "dist-test", "__pycache__"]);

function getFileMtimeMs(filePath: string): number | null {
  try {
    return fs.statSync(filePath).mtimeMs;
  } catch {
    return null;
  }
}

function readGitStatus(root: string): { available: boolean; entries: string[] } {
  try {
    const out = execFileSync("git", ["status", "--short"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 3000,
    });
    return {
      available: true,
      entries: out
        .split(/\r?\n/)
        .map((line) => line.replace(/\r$/, ""))
        .filter((line) => line.trim().length > 0)
        .slice(0, 40),
    };
  } catch {
    return { available: false, entries: [] };
  }
}

function parseGitStatusLine(entry: string): { status: string; relPath: string } | null {
  const m = entry.match(/^([ MADRCU?!]{2})\s+(.+)$/);
  if (!m) return null;
  const status = m[1]!;
  let rel = m[2]!.trim();
  if (rel.includes(" -> ")) rel = rel.split(" -> ").pop()!.trim();
  if (rel.startsWith('"') && rel.endsWith('"')) rel = rel.slice(1, -1);
  return rel ? { status, relPath: rel } : null;
}

function scanProjectImplFiles(root: string, maxDepth = 2): Array<{ relPath: string; mtimeMs: number }> {
  const found: Array<{ relPath: string; mtimeMs: number }> = [];
  const walk = (dir: string, depth: number) => {
    if (depth > maxDepth || found.length >= 200) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (SKIP_SCAN_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.isFile() && IMPL_OR_ASSET_EXT_RE.test(entry.name)) {
        const mtimeMs = getFileMtimeMs(full);
        if (mtimeMs !== null) {
          found.push({ relPath: path.relative(root, full), mtimeMs });
        }
      }
    }
  };
  walk(root, 0);
  return found;
}

function listVerificationArtifacts(dfDir: string): Array<{ relPath: string; absPath: string; mtimeMs: number }> {
  const found: Array<{ relPath: string; absPath: string; mtimeMs: number }> = [];
  if (!fs.existsSync(dfDir)) return found;
  for (const entry of fs.readdirSync(dfDir, { withFileTypes: true })) {
    if (entry.isFile() && VERIFY_ARTIFACT_RE.test(entry.name)) {
      const absPath = path.join(dfDir, entry.name);
      const mtimeMs = getFileMtimeMs(absPath);
      if (mtimeMs !== null) {
        found.push({ relPath: `.designforge/${entry.name}`, absPath, mtimeMs });
      }
    }
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return found;
}

function inspectVerifyArtifact(absPath: string, relPath: string): { valid: boolean; issues: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(absPath, "utf8"));
  } catch {
    return { valid: false, issues: [`Verification artifact "${relPath}" is malformed JSON.`] };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { valid: false, issues: [`Verification artifact "${relPath}" must be a JSON object.`] };
  }
  const obj = parsed as Record<string, unknown>;
  const issues: string[] = [];

  if (obj.status !== "PASS") {
    issues.push(`Verification artifact "${relPath}" has status="${String(obj.status ?? "missing")}" (not PASS).`);
  }

  const hasViewports = Array.isArray(obj.viewports) && obj.viewports.length > 0;
  const interactions = Array.isArray(obj.interactions) ? obj.interactions : [];
  const sequenceChecks = Array.isArray(obj.sequenceChecks) ? obj.sequenceChecks : [];
  const scrollMotion = obj.scrollMotion && typeof obj.scrollMotion === "object"
    ? (obj.scrollMotion as Record<string, unknown>)
    : null;

  // Reject screenshot-only or empty artifacts lacking verified interaction/motion evidence.
  if (!hasViewports && interactions.length === 0 && sequenceChecks.length === 0) {
    issues.push(`Verification artifact "${relPath}" contains no viewport, interaction, or sequence evidence.`);
  }
  if (hasViewports && interactions.length === 0 && sequenceChecks.length === 0) {
    issues.push(`Verification artifact "${relPath}" has screenshots/viewports without verified interaction or motion evidence.`);
  }
  if (
    interactions.length === 1 &&
    typeof interactions[0] === "object" &&
    interactions[0] !== null &&
    (interactions[0] as Record<string, unknown>).id === "basic-dom" &&
    sequenceChecks.length === 0 &&
    scrollMotion?.status !== "PASS"
  ) {
    issues.push(`Verification artifact "${relPath}" contains only basic-dom load evidence with no verified interaction or scroll motion.`);
  }

  if (scrollMotion && scrollMotion.status === "UNVERIFIED") {
    issues.push(`Scroll motion in "${relPath}" is UNVERIFIED.`);
  }

  return { valid: issues.length === 0, issues };
}

export function buildResumeSummary(root: string): ResumeSummary {
  const resolvedRoot = path.resolve(root);
  const dfDir = path.join(resolvedRoot, ".designforge");
  const stateRes = readState(resolvedRoot);
  const briefRes = readBrief(resolvedRoot);
  const refsRes = readReferences(resolvedRoot);
  const assetsRes = readAssets(resolvedRoot);
  const dsRes = readDesignSystem(resolvedRoot);

  const brief = briefRes.status === "ok" ? briefRes.brief : null;
  const state = stateRes.status === "ok" ? stateRes.state : null;
  const refs = refsRes.status === "ok" ? refsRes.references : null;
  const assets = assetsRes.status === "ok" ? assetsRes.assets : null;
  const ds = dsRes.status === "ok" ? dsRes.designSystem : null;

  const approvedDecisions: string[] = [];
  if (brief) {
    for (const d of brief.decisions.slice(-4)) {
      approvedDecisions.push(`[brief:${d.id}] ${d.answer}`);
    }
  }
  if (state) {
    for (const d of state.decisions.slice(-4)) {
      approvedDecisions.push(`[state:${d.id}] ${d.summary}`);
    }
  }

  // 1. Cached planning freshness (distinct from verification evidence freshness).
  const stalePlans: string[] = [];
  const newestRecordMs = Math.max(
    brief ? Date.parse(brief.updatedAt) || 0 : 0,
    refs ? Date.parse(refs.updatedAt) || 0 : 0,
    assets ? Date.parse(assets.updatedAt) || 0 : 0,
    ds ? Date.parse(ds.updatedAt) || 0 : 0,
  );
  const cacheDir = path.join(dfDir, "cache");
  let cachePlanCount = 0;
  if (fs.existsSync(cacheDir)) {
    for (const entry of fs.readdirSync(cacheDir)) {
      if (!entry.startsWith("creative-plan-") || !entry.endsWith(".json")) continue;
      cachePlanCount += 1;
      const mtime = getFileMtimeMs(path.join(cacheDir, entry));
      if (newestRecordMs > 0 && mtime !== null && mtime + 500 < newestRecordMs) {
        stalePlans.push(`Cached plan "${entry}" is older than latest BRIEF/REFERENCES/ASSETS/DESIGN_SYSTEM update.`);
      }
    }
  }
  const planCacheStatus: ResumeSummary["planCache"]["status"] =
    cachePlanCount === 0 ? "missing" : stalePlans.length > 0 ? "stale" : "fresh";

  // 2. Changed implementation & asset files + actual verification evidence freshness.
  const git = readGitStatus(resolvedRoot);
  const changedFiles = git.entries.map((e) => e.trim()).slice(0, 20);
  const artifacts = listVerificationArtifacts(dfDir);
  const staleReasons: string[] = [];
  const missingEvidence: string[] = [];
  const latestArtifact = artifacts[0] ?? null;

  if (state) {
    for (const phase of state.phases) {
      if (phase.status === "completed" && phase.evidence.length === 0) {
        missingEvidence.push(`Completed phase "${phase.id}" has no recorded evidence.`);
      }
      for (const crit of phase.acceptanceCriteria) {
        if (crit.status === "UNVERIFIED" || crit.status === "PENDING") {
          missingEvidence.push(`Phase "${phase.id}" criterion "${crit.id}" is ${crit.status}.`);
        }
      }
    }
  }

  let verificationStatus: ResumeSummary["verification"]["status"];
  if (!latestArtifact) {
    verificationStatus = "unverified";
    missingEvidence.push("No browser/verification artifact found under .designforge/ (e.g., verify-report.json).");
  } else {
    const artifactCheck = inspectVerifyArtifact(latestArtifact.absPath, latestArtifact.relPath);
    if (!artifactCheck.valid) {
      missingEvidence.push(...artifactCheck.issues);
    }

    if (newestRecordMs > 0 && latestArtifact.mtimeMs + 500 < newestRecordMs) {
      staleReasons.push(
        `Verification artifact "${latestArtifact.relPath}" is older than latest BRIEF/REFERENCES/ASSETS/DESIGN_SYSTEM update.`,
      );
    }

    if (git.available) {
      for (const rawLine of git.entries) {
        const parsed = parseGitStatusLine(rawLine);
        if (!parsed || parsed.relPath.startsWith(".designforge/")) continue;
        if (!IMPL_OR_ASSET_EXT_RE.test(parsed.relPath)) continue;

        const isDeleted = parsed.status.includes("D");
        if (isDeleted) {
          staleReasons.push(`Tracked file "${parsed.relPath}" was deleted; re-verify affected views.`);
          continue;
        }
        const abs = path.join(resolvedRoot, parsed.relPath);
        const mtime = getFileMtimeMs(abs);
        if (mtime !== null && mtime > latestArtifact.mtimeMs + 500) {
          staleReasons.push(`File "${parsed.relPath}" changed after "${latestArtifact.relPath}".`);
        }
      }
    } else {
      // Non-Git fallback: bounded shallow scan of implementation & asset files.
      for (const file of scanProjectImplFiles(resolvedRoot, 2)) {
        if (file.mtimeMs > latestArtifact.mtimeMs + 500) {
          staleReasons.push(`File "${file.relPath}" modified after "${latestArtifact.relPath}" (non-Git scan).`);
        }
      }
      if (staleReasons.length === 0) {
        missingEvidence.push("Git unavailable — deleted files cannot be detected automatically; verify manually.");
      }
    }

    verificationStatus =
      staleReasons.length > 0 ? "stale" : missingEvidence.length > 0 ? "unverified" : "fresh";
  }

  const activePhaseObj =
    state && state.activePhase
      ? state.phases.find((p) => p.id === state.activePhase) ?? null
      : state?.phases.find((p) => p.status === "in_progress") ?? null;

  const pendingPhases = state
    ? state.phases
        .filter((p) => p.status === "pending" || p.status === "in_progress" || p.status === "blocked")
        .map((p) => ({ id: p.id, title: p.title, status: p.status }))
    : [];

  const outstandingChecks = state
    ? state.outstandingChecks.map((c) => ({
        id: c.id,
        description: c.description,
        reason: c.reason,
      }))
    : [];

  const skipInterview = brief?.status === "confirmed";
  const staleEvidence = [...stalePlans, ...staleReasons];

  let resumeAction: ResumeSummary["resumeAction"];
  let nextStep: string;
  if (!brief && !state) {
    resumeAction = "start-brief";
    nextStep = "No saved brief or state found. Run `inspect` and start selective briefing.";
  } else if (stalePlans.length > 0) {
    resumeAction = "recheck-stale-plan";
    nextStep = "Re-run `design creative-plan --compact` to refresh stale cached plan before continuing edits.";
  } else if (verificationStatus === "stale") {
    resumeAction = "recheck-stale-evidence";
    nextStep = "Re-run `verify browser` for changed/deleted files or updated records.";
  } else if (outstandingChecks.length > 0) {
    resumeAction = "resolve-outstanding-checks";
    nextStep = `Resolve ${outstandingChecks.length} outstanding check(s) without repeating the interview.`;
  } else if (activePhaseObj || pendingPhases.length > 0) {
    const target = activePhaseObj ?? pendingPhases[0]!;
    resumeAction = "resume-phase";
    nextStep = `Continue phase "${target.id}" (${target.title}) using approved decisions.`;
  } else if (verificationStatus === "unverified") {
    resumeAction = "verify-implementation";
    nextStep = "Verification evidence is missing, malformed, or incomplete; run `verify browser` before claiming completion.";
  } else {
    resumeAction = "ready-for-visual-review";
    nextStep = "All recorded phases and verification artifacts appear fresh; complete human visual inspection before finishing.";
  }

  return {
    schemaVersion: 1,
    root: resolvedRoot,
    skipInterview,
    resumeAction,
    gitAvailable: git.available,
    records: {
      state: stateRes.status,
      brief: briefRes.status,
      references: refsRes.status,
      assets: assetsRes.status,
      designSystem: dsRes.status,
    },
    planCache: {
      status: planCacheStatus,
      stalePlans,
      newestRecordAt: newestRecordMs > 0 ? new Date(newestRecordMs).toISOString() : null,
    },
    verification: {
      status: verificationStatus,
      artifacts: artifacts.map((a) => a.relPath),
      latestArtifactAt: latestArtifact ? new Date(latestArtifact.mtimeMs).toISOString() : null,
      staleReasons,
      missingEvidence,
    },
    briefStatus: brief?.status ?? null,
    chosenDirection: brief?.chosenDirection?.summary ?? brief?.chosenDirection?.id ?? null,
    activePhase: activePhaseObj
      ? {
          id: activePhaseObj.id,
          title: activePhaseObj.title,
          status: activePhaseObj.status,
          scope: activePhaseObj.scope,
        }
      : null,
    pendingPhases,
    outstandingChecks,
    approvedDecisions,
    changedFiles,
    staleEvidence,
    nextStep,
  };
}
