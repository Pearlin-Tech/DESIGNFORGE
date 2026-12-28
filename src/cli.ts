#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  ASSETS_RELATIVE_PATH,
  checkAssetsReferenceLinks,
  formatAssetsSummary,
  readAssets,
  validateAssets,
  validateAssetsUpdate,
  writeAssetsAtomic,
} from "./assets.js";
import {
  BRIEF_RELATIVE_PATH,
  checkBriefReferenceLinks,
  checkReferencesBriefLinks,
  formatBriefSummary,
  readBrief,
  validateBrief,
  validateBriefUpdate,
  writeBriefAtomic,
} from "./brief.js";
import { installedVersion, liveSiteFrom, runBackground, startBackground, updateNotice } from "./background.js";
import { invokeDesignKnowledge, REPO_ROOT } from "./designKnowledge.js";
import {
  checkDesignSystemContrast,
  checkDesignSystemLinks,
  DESIGN_SYSTEM_RELATIVE_PATH,
  formatDesignSystemSummary,
  generateDesignSystemCss,
  readDesignSystem,
  validateDesignSystem,
  validateDesignSystemUpdate,
  writeDesignSystemAtomic,
} from "./designSystem.js";
import { inspectProject, toProjectSummary } from "./inspect.js";
import {
  formatReferencesSummary,
  readReferences,
  REFERENCES_RELATIVE_PATH,
  validateReferences,
  validateReferencesUpdate,
  writeReferencesAtomic,
} from "./reference.js";
import { runReferenceCompare } from "./fidelity.js";
import { installDesignforge, SUPPORTED_HOSTS, type SupportedHost } from "./install.js";
import { buildResumeSummary } from "./resume.js";
import { createInterface } from "node:readline/promises";
import { lookAtPage, renderImage } from "./look.js";
import { crawlSite } from "./site.js";
import { runLighthouseCheck } from "./lighthouse.js";
import { measureEfficiency } from "./metrics.js";
import { runCodeReview } from "./review.js";
import { runSeoCheck } from "./seo.js";
import { runBrowserVerify } from "./verify.js";
import {
  createInitialState,
  PLANNING_MODES,
  readState,
  STATE_RELATIVE_PATH,
  validateState,
  validateStateTransition,
  writeStateAtomic,
  writeStateExclusive,
  type PlanningMode,
} from "./state.js";

const EXIT_OK = 0;
const EXIT_ERROR = 1;
const EXIT_USAGE = 2;

const USAGE = `DESIGNFORGE CLI (v${installedVersion()})

Usage:
  designforge direct --query <request> [--look <name>] [--technique <name>] [--root <project-path>] [--python <bin>]
  designforge plan <new|check|show> [--query <request>] [--root <project-path>] [--python <bin>]
  designforge palette [--seed <#hex>] [--mood <name>] [--scheme <name>] [--mode <light|dark|flood>]
  designforge scaffold --query <request> [--showpiece prism] [--seed <#hex>] [--look <name>] [--pages <"Menu, Story"|1>] [--root <project-path>] [--python <bin>]
  designforge proof [--root <project-path>] [--entry <file>] [--url <http-url>] [--level <showcase|quiet>] [--out <sheet.jpg>] [--chrome <path>] [--python <bin>]
  designforge render --entry <scene.html> --out <image.jpg|film.mp4> [--seconds <n>] [--fps <n>] [--width <px>] [--height <px>] [--root <project-path>] [--chrome <path>]
  designforge research visit --url <live-site> [--root <project-path>] [--out <sheet.jpg>] [--chrome <path>] [--python <bin>]
  designforge learn <add|list|feedback|reference> [--text <words>] [--url <link>] [--types <csv>] [--root <project-path>] [--python <bin>]
  designforge update <check|refresh> [--root <project-path>]
  designforge inspect [--root <project-path>]
  designforge init [--root <project-path>] [--mode <direct|compact|phased>]
  designforge state get [--root <project-path>]
  designforge state update --file <path> [--root <project-path>]
  designforge state resume [--root <project-path>]
  designforge brief get [--root <project-path>]
  designforge brief update --file <path> [--root <project-path>]
  designforge reference get [--root <project-path>]
  designforge reference update --file <path> [--root <project-path>]
  designforge reference discover --industry <text> [--audience <text>] [--style <text>] [--aspects <csv>] [--limit <n>] [--python <bin>]
  designforge reference compare [--root <project-path>] [--verify-report <path>]
  designforge reference analyze-video --file <video> [--out-dir <dir>] [--max-frames <n>] [--scene-threshold <f>] [--python <bin>]
  designforge assets get [--root <project-path>]
  designforge assets update --file <path> [--root <project-path>]
  designforge design search --query <text> [--root <project-path>] [--domains <csv>] [--limit <n>] [--budget <low|standard>] [--allow-paid] [--python <bin>]
  designforge design recommend [--root <project-path>] [--query <text>] [--types <csv>] [--limit <n>] [--budget <low|standard>] [--allow-paid] [--python <bin>]
  designforge design profile [--root <project-path>] [--query <text>] [--types <csv>] [--python <bin>]
  designforge design slop [--root <project-path>] [--entry <file>] [--python <bin>]
  designforge gate <start|status|check|off> [--root <project-path>] [--query <request>] [--every <n>] [--python <bin>]
  designforge effects list [--python <bin>]
  designforge effects add --id <csv> [--root <project-path>] [--force] [--python <bin>]
  designforge research plan --industry <text> [--aspects <csv>] [--root <project-path>] [--python <bin>]
  designforge research add --file <finding.json> [--root <project-path>] [--python <bin>]
  designforge research status [--root <project-path>] [--python <bin>]
  designforge design audit [--root <project-path>] [--entry <file>] [--css <file>] [--python <bin>]
  designforge design motion-plan [--root <project-path>] [--query <text>] [--types <csv>] [--budget <low|standard>] [--python <bin>]
  designforge design creative-plan [--root <project-path>] [--query <text>] [--types <csv>] [--budget <low|standard>] [--feedback <text>] [--framework <name>] [--allow-paid] [--compact] [--python <bin>]
  designforge system get [--root <project-path>]
  designforge system update --file <path> [--root <project-path>]
  designforge system css [--root <project-path>] [--out <path>] [--force]
  designforge components select [--root <project-path>] [--query <text>] [--category <cat>] [--limit <n>] [--budget <low|standard>] [--allow-paid] [--python <bin>]
  designforge review code [--root <project-path>]
  designforge seo check [--root <project-path>] [--entry <file>] [--site-url <url>]
  designforge verify browser [--root <project-path>] [--entry <file>] [--out-dir <dir>] [--chrome <path>] [--skip-browser]
  designforge verify lighthouse [--root <project-path>] [--entry <file>] [--out <path>] [--baseline <path>] [--chrome <path>]
  designforge metrics summary [--root <project-path>]
  designforge install [--target <project-path>] [--hosts <antigravity,codex,claude,cursor>] [--mode <copy|symlink>] [--runtime-dir <dir>] [--force] [--dry-run] [--hooks]

All commands emit JSON on stdout and diagnostics on stderr.
`;

interface ParsedArgs {
  positionals: string[];
  flags: Map<string, string>;
  boolFlags: Set<string>;
  help: boolean;
}

class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageError";
  }
}

const VALUE_FLAGS = new Set([
  "--root",
  "--file",
  "--mode",
  "--query",
  "--domains",
  "--types",
  "--category",
  "--industry",
  "--audience",
  "--style",
  "--aspects",
  "--limit",
  "--budget",
  "--python",
  "--out",
  "--out-dir",
  "--entry",
  "--css",
  "--site-url",
  "--chrome",
  "--baseline",
  "--verify-report",
  "--max-frames",
  "--scene-threshold",
  "--target",
  "--hosts",
  "--runtime-dir",
  "--feedback",
  "--framework",
  "--every",
  "--id",
  "--look",
  "--technique",
  "--url",
  "--level",
  "--text",
  "--width",
  "--seconds",
  "--fps",
  "--pages",
  "--showpiece",
  "--seed",
  "--mood",
  "--scheme",
  "--height",
]);
const BOOLEAN_FLAGS = new Set(["--allow-paid", "--force", "--skip-browser", "--compact", "--dry-run", "--hooks"]);

function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags = new Map<string, string>();
  const boolFlags = new Set<string>();
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    if (token === "--help" || token === "-h") {
      help = true;
      continue;
    }
    if (BOOLEAN_FLAGS.has(token)) {
      boolFlags.add(token);
      continue;
    }
    if (token.startsWith("--")) {
      const eqIndex = token.indexOf("=");
      if (eqIndex !== -1) {
        const key = token.slice(0, eqIndex);
        const value = token.slice(eqIndex + 1);
        if (!VALUE_FLAGS.has(key)) {
          throw new UsageError(`Unknown flag: ${key}`);
        }
        if (value.length === 0) {
          throw new UsageError(`Flag ${key} requires a value`);
        }
        flags.set(key, value);
        continue;
      }
      if (!VALUE_FLAGS.has(token)) {
        throw new UsageError(`Unknown flag: ${token}`);
      }
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("-")) {
        throw new UsageError(`Flag ${token} requires a value`);
      }
      flags.set(token, next);
      i++;
      continue;
    }
    if (token.startsWith("-")) {
      throw new UsageError(`Unknown flag: ${token}`);
    }
    positionals.push(token);
  }

  return { positionals, flags, boolFlags, help };
}

function rejectDisallowedFlags(
  flags: Map<string, string>,
  allowed: Set<string>,
  command: string,
  boolFlags?: Set<string>,
  allowedBoolFlags?: Set<string>,
): void {
  for (const key of flags.keys()) {
    if (!allowed.has(key)) {
      throw new UsageError(`Flag ${key} is not supported by "${command}"`);
    }
  }
  if (boolFlags) {
    for (const key of boolFlags) {
      if (!allowedBoolFlags || !allowedBoolFlags.has(key)) {
        throw new UsageError(`Flag ${key} is not supported by "${command}"`);
      }
    }
  }
}

function printJson(payload: unknown): void {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}

function handleInspect(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "inspect");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const result = inspectProject(root);
  printJson(withNotice(root, result));
  return EXIT_OK;
}

function handleInit(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--mode"]), "init");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());

  const modeRaw = args.flags.get("--mode") ?? "phased";
  if (!PLANNING_MODES.includes(modeRaw as PlanningMode)) {
    throw new UsageError(`Invalid --mode "${modeRaw}". Expected one of: ${PLANNING_MODES.join(", ")}`);
  }

  const inspection = inspectProject(root);
  if (inspection.state.exists) {
    process.stderr.write(
      `Error: ${STATE_RELATIVE_PATH} already exists at ${root}. Existing state was preserved.\n`,
    );
    return EXIT_ERROR;
  }

  const initialState = createInitialState(toProjectSummary(inspection), modeRaw as PlanningMode);
  try {
    const statePath = writeStateExclusive(root, initialState);
    printJson({ created: true, path: statePath, state: initialState });
    return EXIT_OK;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "EEXIST") {
      process.stderr.write(
        `Error: ${STATE_RELATIVE_PATH} already exists at ${root}. Existing state was preserved.\n`,
      );
      return EXIT_ERROR;
    }
    throw err;
  }
}

function handleStateGet(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "state get");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);

  const result = readState(root);
  if (result.status === "missing") {
    process.stderr.write(`Error: State file not found at ${result.path}. Run "designforge init" first.\n`);
    return EXIT_ERROR;
  }
  if (result.status === "invalid") {
    process.stderr.write(`Error: Invalid state file at ${result.path}:\n`);
    for (const err of result.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }
  printJson(result.state);
  return EXIT_OK;
}

function handleStateUpdate(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--file"]), "state update");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const fileArg = args.flags.get("--file");
  if (!fileArg) {
    throw new UsageError('"state update" requires --file <path>');
  }

  inspectProjectRootExists(root);

  const existing = readState(root);
  if (existing.status === "missing") {
    process.stderr.write(`Error: State file not found at ${existing.path}. Run "designforge init" first.\n`);
    return EXIT_ERROR;
  }
  if (existing.status === "invalid") {
    process.stderr.write(`Error: Existing state file at ${existing.path} is invalid and will not be overwritten:\n`);
    for (const err of existing.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const updatePath = path.resolve(process.cwd(), fileArg);
  let rawText: string;
  try {
    rawText = fs.readFileSync(updatePath, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: Unable to read update file ${updatePath}: ${message}\n`);
    return EXIT_ERROR;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: Update file ${updatePath} contains invalid JSON: ${message}\n`);
    return EXIT_ERROR;
  }

  const validation = validateState(parsed);
  if (!validation.ok) {
    process.stderr.write("Error: Proposed state failed validation (previous state unchanged):\n");
    for (const err of validation.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const transitionErrors = validateStateTransition(existing.state, validation.value);
  if (transitionErrors.length > 0) {
    process.stderr.write("Error: Proposed state transition is not allowed (previous state unchanged):\n");
    for (const err of transitionErrors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const statePath = writeStateAtomic(root, validation.value);
  printJson({ updated: true, path: statePath, state: validation.value });
  return EXIT_OK;
}

function handleBriefGet(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "brief get");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);

  const result = readBrief(root);
  if (result.status === "missing") {
    process.stderr.write(
      `Error: Brief file not found at ${result.path}. Run "designforge brief update --file <path>" to create one.\n`,
    );
    return EXIT_ERROR;
  }
  if (result.status === "invalid") {
    process.stderr.write(`Error: Invalid brief file at ${result.path}:\n`);
    for (const err of result.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const warnings = checkBriefReferenceLinks(root, result.brief);
  const summary = formatBriefSummary(result.brief, warnings);
  printJson({ brief: result.brief, summary, warnings });
  return EXIT_OK;
}

function handleBriefUpdate(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--file"]), "brief update");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const fileArg = args.flags.get("--file");
  if (!fileArg) {
    throw new UsageError('"brief update" requires --file <path>');
  }

  inspectProjectRootExists(root);

  const existing = readBrief(root);
  if (existing.status === "invalid") {
    process.stderr.write(
      `Error: Existing brief file at ${existing.path} is invalid and will not be overwritten:\n`,
    );
    for (const err of existing.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const updatePath = path.resolve(process.cwd(), fileArg);
  let rawText: string;
  try {
    rawText = fs.readFileSync(updatePath, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: Unable to read brief update file ${updatePath}: ${message}\n`);
    return EXIT_ERROR;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: Brief update file ${updatePath} contains invalid JSON: ${message}\n`);
    return EXIT_ERROR;
  }

  const validation = validateBrief(parsed);
  if (!validation.ok) {
    process.stderr.write(
      `Error: Proposed brief failed validation (${existing.status === "ok" ? "previous brief unchanged" : `${BRIEF_RELATIVE_PATH} not created`}):\n`,
    );
    for (const err of validation.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  if (existing.status === "ok") {
    const updateErrors = validateBriefUpdate(existing.brief, validation.value);
    if (updateErrors.length > 0) {
      process.stderr.write("Error: Proposed brief update is not allowed (previous brief unchanged):\n");
      for (const err of updateErrors) {
        process.stderr.write(`  - ${err}\n`);
      }
      return EXIT_ERROR;
    }
  }

  const crossFileIssues = checkBriefReferenceLinks(root, validation.value);
  if (validation.value.status === "confirmed" && crossFileIssues.length > 0) {
    process.stderr.write(
      `Error: Confirmed brief has unresolved reference issues (${existing.status === "ok" ? "previous brief unchanged" : `${BRIEF_RELATIVE_PATH} not created`}):\n`,
    );
    for (const issue of crossFileIssues) {
      process.stderr.write(`  - ${issue.message}\n`);
    }
    return EXIT_ERROR;
  }

  const created = existing.status === "missing";
  const briefPath = writeBriefAtomic(root, validation.value);
  const summary = formatBriefSummary(validation.value, crossFileIssues);
  printJson({
    created,
    updated: !created,
    path: briefPath,
    brief: validation.value,
    summary,
    warnings: crossFileIssues,
  });
  return EXIT_OK;
}

function handleReferenceGet(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "reference get");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);

  const result = readReferences(root);
  if (result.status === "missing") {
    process.stderr.write(
      `Error: References file not found at ${result.path}. Run "designforge reference update --file <path>" to create one.\n`,
    );
    return EXIT_ERROR;
  }
  if (result.status === "invalid") {
    process.stderr.write(`Error: Invalid references file at ${result.path}:\n`);
    for (const err of result.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const { issues } = checkReferencesBriefLinks(root, result.references);
  const summary = formatReferencesSummary(
    result.references,
    issues.map((i) => i.code),
  );
  printJson({ references: result.references, summary, warnings: issues });
  return EXIT_OK;
}

function handleReferenceUpdate(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--file"]), "reference update");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const fileArg = args.flags.get("--file");
  if (!fileArg) {
    throw new UsageError('"reference update" requires --file <path>');
  }

  inspectProjectRootExists(root);

  const existing = readReferences(root);
  if (existing.status === "invalid") {
    process.stderr.write(
      `Error: Existing references file at ${existing.path} is invalid and will not be overwritten:\n`,
    );
    for (const err of existing.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const updatePath = path.resolve(process.cwd(), fileArg);
  let rawText: string;
  try {
    rawText = fs.readFileSync(updatePath, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: Unable to read reference update file ${updatePath}: ${message}\n`);
    return EXIT_ERROR;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(
      `Error: Reference update file ${updatePath} contains invalid JSON: ${message}\n`,
    );
    return EXIT_ERROR;
  }

  const validation = validateReferences(parsed);
  if (!validation.ok) {
    process.stderr.write(
      `Error: Proposed references failed validation (${existing.status === "ok" ? "previous references unchanged" : `${REFERENCES_RELATIVE_PATH} not created`}):\n`,
    );
    for (const err of validation.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  if (existing.status === "ok") {
    const updateErrors = validateReferencesUpdate(existing.references, validation.value);
    if (updateErrors.length > 0) {
      process.stderr.write(
        "Error: Proposed references update is not allowed (previous references unchanged):\n",
      );
      for (const err of updateErrors) {
        process.stderr.write(`  - ${err}\n`);
      }
      return EXIT_ERROR;
    }
  }

  const { briefStatus, issues } = checkReferencesBriefLinks(root, validation.value);
  if (briefStatus === "confirmed" && issues.length > 0) {
    process.stderr.write(
      `Error: Proposed references conflict with confirmed ${BRIEF_RELATIVE_PATH} (${existing.status === "ok" ? "previous references unchanged" : `${REFERENCES_RELATIVE_PATH} not created`}):\n`,
    );
    for (const issue of issues) {
      process.stderr.write(`  - ${issue.message}\n`);
    }
    return EXIT_ERROR;
  }

  const created = existing.status === "missing";
  const refsPath = writeReferencesAtomic(root, validation.value);
  const summary = formatReferencesSummary(
    validation.value,
    issues.map((i) => i.code),
  );
  printJson({
    created,
    updated: !created,
    path: refsPath,
    references: validation.value,
    summary,
    warnings: issues,
  });
  return EXIT_OK;
}

function parsePositiveLimit(raw: string | undefined, fallback: number, max: number): number {
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw)) {
    throw new UsageError(`Invalid --limit "${raw}". Expected an integer between 1 and ${max}`);
  }
  const n = Number(raw);
  if (n < 1 || n > max) {
    throw new UsageError(`Invalid --limit "${raw}". Expected an integer between 1 and ${max}`);
  }
  return n;
}

function parseBudget(raw: string | undefined): "low" | "standard" {
  const val = raw ?? "standard";
  if (val !== "low" && val !== "standard") {
    throw new UsageError(`Invalid --budget "${val}". Expected "low" or "standard"`);
  }
  return val;
}

function handleDesignSearch(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--query", "--domains", "--limit", "--budget", "--python"]),
    "design search",
    args.boolFlags,
    new Set(["--allow-paid"]),
  );
  const query = args.flags.get("--query");
  if (!query || query.trim().length === 0) {
    throw new UsageError('"design search" requires --query <text>');
  }

  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const inspection = inspectProject(root);
  const domainsRaw = args.flags.get("--domains");
  const domains = domainsRaw
    ? domainsRaw
        .split(",")
        .map((d) => d.trim())
        .filter((d) => d.length > 0)
    : undefined;

  const request: Record<string, unknown> = {
    schemaVersion: 1,
    query: query.trim(),
    framework: inspection.framework,
    maxResults: parsePositiveLimit(args.flags.get("--limit"), 3, 20),
    performanceBudget: parseBudget(args.flags.get("--budget")),
    allowPaid: args.boolFlags.has("--allow-paid"),
    ...(domains ? { domains } : {}),
  };

  const pythonBin = args.flags.get("--python");
  const output = invokeDesignKnowledge("search", request, pythonBin ? { pythonBin } : {});
  printJson(output);
  return EXIT_OK;
}

function handleDesignRecommend(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--query", "--types", "--limit", "--budget", "--python"]),
    "design recommend",
    args.boolFlags,
    new Set(["--allow-paid"]),
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const inspection = inspectProject(root);

  const briefResult = readBrief(root);
  if (briefResult.status === "invalid") {
    process.stderr.write(`Error: Invalid brief file at ${briefResult.path}:\n`);
    for (const err of briefResult.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const refsResult = readReferences(root);
  if (refsResult.status === "invalid") {
    process.stderr.write(`Error: Invalid references file at ${refsResult.path}:\n`);
    for (const err of refsResult.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const query = args.flags.get("--query");
  if ((!query || query.trim().length === 0) && briefResult.status === "missing") {
    throw new UsageError(
      '"design recommend" requires --query <text> when .designforge/BRIEF.json does not exist',
    );
  }

  const typesRaw = args.flags.get("--types");
  const projectTypes = typesRaw
    ? typesRaw
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    : undefined;

  const request: Record<string, unknown> = {
    schemaVersion: 1,
    framework: inspection.framework,
    existingDesignFiles: inspection.designFiles,
    installedDependencies: inspection.installedDependencies,
    maxPerDomain: parsePositiveLimit(args.flags.get("--limit"), 2, 10),
    performanceBudget: parseBudget(args.flags.get("--budget")),
    allowPaid: args.boolFlags.has("--allow-paid"),
    ...(query ? { query: query.trim() } : {}),
    ...(projectTypes && projectTypes.length > 0 ? { projectTypes } : {}),
    brief: briefResult.status === "ok" ? briefResult.brief : null,
    references: refsResult.status === "ok" ? refsResult.references : null,
  };

  const pythonBin = args.flags.get("--python");
  const output = invokeDesignKnowledge("recommend", request, pythonBin ? { pythonBin } : {});
  printJson(output);
  return EXIT_OK;
}

function handleDesignAudit(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--entry", "--css", "--python"]),
    "design audit",
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);

  const entryFile = args.flags.get("--entry") ?? "index.html";
  const cssFile = args.flags.get("--css") ?? "styles.css";
  const htmlPath = path.join(root, entryFile);
  const cssPath = path.join(root, cssFile);
  const html = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, "utf8") : "";
  const css = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, "utf8") : "";

  const briefResult = readBrief(root);
  const refsResult = readReferences(root);
  const request: Record<string, unknown> = {
    html,
    css,
    brief: briefResult.status === "ok" ? briefResult.brief : null,
    references: refsResult.status === "ok" ? refsResult.references : null,
  };
  const pythonBin = args.flags.get("--python");
  const output = invokeDesignKnowledge("visualAudit", request, pythonBin ? { pythonBin } : {});
  printJson(output);
  return EXIT_OK;
}

function handleDesignMotionPlan(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--query", "--types", "--budget", "--python"]),
    "design motion-plan",
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const briefResult = fs.existsSync(root) ? readBrief(root) : ({ status: "missing", path: "" } as const);
  const refsResult = fs.existsSync(root) ? readReferences(root) : ({ status: "missing", path: "" } as const);
  const dsResult = fs.existsSync(root) ? readDesignSystem(root) : ({ status: "missing", path: "" } as const);
  const assetsResult = fs.existsSync(root) ? readAssets(root) : ({ status: "missing", path: "" } as const);

  const query = args.flags.get("--query");
  const typesRaw = args.flags.get("--types");
  const projectTypes = typesRaw
    ? typesRaw
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    : undefined;

  const request: Record<string, unknown> = {
    schemaVersion: 1,
    performanceBudget: parseBudget(args.flags.get("--budget")),
    ...(query ? { query: query.trim() } : {}),
    ...(projectTypes && projectTypes.length > 0 ? { projectTypes } : {}),
    brief: briefResult.status === "ok" ? briefResult.brief : null,
    references: refsResult.status === "ok" ? refsResult.references : null,
    designSystem: dsResult.status === "ok" ? dsResult.designSystem : null,
    assets: assetsResult.status === "ok" ? assetsResult.assets : null,
  };
  const pythonBin = args.flags.get("--python");
  const output = invokeDesignKnowledge("motionPlan", request, pythonBin ? { pythonBin } : {});
  printJson(output);
  return EXIT_OK;
}

function handleDesignProfile(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--query", "--types", "--python"]),
    "design profile",
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const briefResult = fs.existsSync(root) ? readBrief(root) : ({ status: "missing", path: "" } as const);
  if (briefResult.status === "invalid") {
    process.stderr.write(`Error: Invalid brief file at ${briefResult.path}:\n`);
    for (const err of briefResult.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const query = args.flags.get("--query");
  const typesRaw = args.flags.get("--types");
  const projectTypes = typesRaw
    ? typesRaw
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    : undefined;

  if ((!query || query.trim().length === 0) && !projectTypes?.length && briefResult.status === "missing") {
    throw new UsageError(
      '"design profile" requires --query <text> or --types <csv> when .designforge/BRIEF.json does not exist',
    );
  }

  const request: Record<string, unknown> = {
    schemaVersion: 1,
    ...(query ? { query: query.trim() } : {}),
    ...(projectTypes && projectTypes.length > 0 ? { projectTypes } : {}),
    brief: briefResult.status === "ok" ? briefResult.brief : null,
  };

  const pythonBin = args.flags.get("--python");
  const output = invokeDesignKnowledge("profiles", request, pythonBin ? { pythonBin } : {});
  printJson(output);
  return EXIT_OK;
}

function handleSystemGet(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "system get");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);

  const result = readDesignSystem(root);
  if (result.status === "missing") {
    process.stderr.write(
      `Error: Design system file not found at ${result.path}. Run "designforge system update --file <path>" to create one.\n`,
    );
    return EXIT_ERROR;
  }
  if (result.status === "invalid") {
    process.stderr.write(`Error: Invalid design system file at ${result.path}:\n`);
    for (const err of result.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const { issues, missingAssets } = checkDesignSystemLinks(root, result.designSystem);
  const contrast = checkDesignSystemContrast(result.designSystem);
  const summary = formatDesignSystemSummary(result.designSystem, issues, contrast);
  printJson({
    designSystem: result.designSystem,
    summary,
    contrast,
    missingAssets,
    warnings: issues,
  });
  return EXIT_OK;
}

function handleSystemUpdate(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--file"]), "system update");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const fileArg = args.flags.get("--file");
  if (!fileArg) {
    throw new UsageError('"system update" requires --file <path>');
  }

  inspectProjectRootExists(root);

  const existing = readDesignSystem(root);
  if (existing.status === "invalid") {
    process.stderr.write(
      `Error: Existing design system file at ${existing.path} is invalid and will not be overwritten:\n`,
    );
    for (const err of existing.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const updatePath = path.resolve(process.cwd(), fileArg);
  let rawText: string;
  try {
    rawText = fs.readFileSync(updatePath, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: Unable to read design system update file ${updatePath}: ${message}\n`);
    return EXIT_ERROR;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(
      `Error: Design system update file ${updatePath} contains invalid JSON: ${message}\n`,
    );
    return EXIT_ERROR;
  }

  const validation = validateDesignSystem(parsed);
  if (!validation.ok) {
    process.stderr.write(
      `Error: Proposed design system failed validation (${existing.status === "ok" ? "previous record unchanged" : `${DESIGN_SYSTEM_RELATIVE_PATH} not created`}):\n`,
    );
    for (const err of validation.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  if (existing.status === "ok") {
    const updateErrors = validateDesignSystemUpdate(existing.designSystem, validation.value);
    if (updateErrors.length > 0) {
      process.stderr.write(
        "Error: Proposed design system update is not allowed (previous record unchanged):\n",
      );
      for (const err of updateErrors) {
        process.stderr.write(`  - ${err}\n`);
      }
      return EXIT_ERROR;
    }
  }

  const { issues, missingAssets } = checkDesignSystemLinks(root, validation.value);
  const blockingIssues = issues.filter(
    (issue) => issue.code !== "missing_asset" && issue.code !== "brief_missing",
  );
  if (validation.value.status === "confirmed" && blockingIssues.length > 0) {
    process.stderr.write(
      `Error: Confirmed design system has cross-file or verification issues (${existing.status === "ok" ? "previous record unchanged" : `${DESIGN_SYSTEM_RELATIVE_PATH} not created`}):\n`,
    );
    for (const issue of blockingIssues) {
      process.stderr.write(`  - ${issue.message}\n`);
    }
    return EXIT_ERROR;
  }

  const contrast = checkDesignSystemContrast(validation.value);
  const created = existing.status === "missing";
  const filePath = writeDesignSystemAtomic(root, validation.value);
  const summary = formatDesignSystemSummary(validation.value, issues, contrast);
  printJson({
    created,
    updated: !created,
    path: filePath,
    designSystem: validation.value,
    summary,
    contrast,
    missingAssets,
    warnings: issues,
  });
  return EXIT_OK;
}

function handleSystemCss(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--out"]),
    "system css",
    args.boolFlags,
    new Set(["--force"]),
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);

  const result = readDesignSystem(root);
  if (result.status === "missing") {
    process.stderr.write(
      `Error: Design system file not found at ${result.path}. Run "designforge system update --file <path>" first.\n`,
    );
    return EXIT_ERROR;
  }
  if (result.status === "invalid") {
    process.stderr.write(`Error: Invalid design system file at ${result.path}:\n`);
    for (const err of result.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const css = generateDesignSystemCss(result.designSystem);
  const outArg = args.flags.get("--out");
  if (!outArg) {
    printJson({ written: false, path: null, css });
    return EXIT_OK;
  }

  const outPath = path.resolve(process.cwd(), outArg);
  const force = args.boolFlags.has("--force");
  if (fs.existsSync(outPath) && !force) {
    process.stderr.write(
      `Error: Output file already exists at ${outPath}. Inspect existing styles first or pass --force to overwrite.\n`,
    );
    return EXIT_ERROR;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, css, "utf8");
  printJson({ written: true, path: outPath, css });
  return EXIT_OK;
}

function handleReferenceDiscover(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--industry", "--audience", "--style", "--aspects", "--limit", "--python"]),
    "reference discover",
  );
  const industry = args.flags.get("--industry");
  if (!industry || industry.trim().length === 0) {
    throw new UsageError('"reference discover" requires --industry <text>');
  }

  const aspectsRaw = args.flags.get("--aspects");
  const aspects = aspectsRaw
    ? aspectsRaw
        .split(",")
        .map((a) => a.trim())
        .filter((a) => a.length > 0)
    : [];

  const request: Record<string, unknown> = {
    schemaVersion: 1,
    industry: industry.trim(),
    audience: args.flags.get("--audience")?.trim() ?? "",
    style: args.flags.get("--style")?.trim() ?? "",
    aspects,
    maxResults: parsePositiveLimit(args.flags.get("--limit"), 4, 10),
  };

  const pythonBin = args.flags.get("--python");
  const output = invokeDesignKnowledge("discover", request, pythonBin ? { pythonBin } : {});
  printJson(output);
  return EXIT_OK;
}

function handleAssetsGet(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "assets get");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);

  const result = readAssets(root);
  if (result.status === "missing") {
    process.stderr.write(
      `Error: Assets file not found at ${result.path}. Run "designforge assets update --file <path>" to create one.\n`,
    );
    return EXIT_ERROR;
  }
  if (result.status === "invalid") {
    process.stderr.write(`Error: Invalid assets file at ${result.path}:\n`);
    for (const err of result.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const warnings = checkAssetsReferenceLinks(root, result.assets);
  const summary = formatAssetsSummary(result.assets, warnings);
  printJson({ assets: result.assets, summary, warnings });
  return EXIT_OK;
}

function handleAssetsUpdate(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--file"]), "assets update");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const fileArg = args.flags.get("--file");
  if (!fileArg) {
    throw new UsageError('"assets update" requires --file <path>');
  }

  inspectProjectRootExists(root);

  const existing = readAssets(root);
  if (existing.status === "invalid") {
    process.stderr.write(
      `Error: Existing assets file at ${existing.path} is invalid and will not be overwritten:\n`,
    );
    for (const err of existing.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const updatePath = path.resolve(process.cwd(), fileArg);
  let rawText: string;
  try {
    rawText = fs.readFileSync(updatePath, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: Unable to read assets update file ${updatePath}: ${message}\n`);
    return EXIT_ERROR;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: Assets update file ${updatePath} contains invalid JSON: ${message}\n`);
    return EXIT_ERROR;
  }

  const validation = validateAssets(parsed);
  if (!validation.ok) {
    process.stderr.write(
      `Error: Proposed assets failed validation (${existing.status === "ok" ? "previous file unchanged" : `${ASSETS_RELATIVE_PATH} not created`}):\n`,
    );
    for (const err of validation.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  if (existing.status === "ok") {
    const updateErrors = validateAssetsUpdate(existing.assets, validation.value);
    if (updateErrors.length > 0) {
      process.stderr.write("Error: Proposed assets update is not allowed (previous file unchanged):\n");
      for (const err of updateErrors) {
        process.stderr.write(`  - ${err}\n`);
      }
      return EXIT_ERROR;
    }
  }

  const warnings = checkAssetsReferenceLinks(root, validation.value);
  const created = existing.status === "missing";
  const filePath = writeAssetsAtomic(root, validation.value);
  const summary = formatAssetsSummary(validation.value, warnings);
  printJson({
    created,
    updated: !created,
    path: filePath,
    assets: validation.value,
    summary,
    warnings,
  });
  return EXIT_OK;
}

function handleComponentsSelect(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--query", "--category", "--limit", "--budget", "--python"]),
    "components select",
    args.boolFlags,
    new Set(["--allow-paid"]),
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const inspection = inspectProject(root);

  const briefResult = readBrief(root);
  if (briefResult.status === "invalid") {
    process.stderr.write(`Error: Invalid brief file at ${briefResult.path}:\n`);
    for (const err of briefResult.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const refsResult = readReferences(root);
  if (refsResult.status === "invalid") {
    process.stderr.write(`Error: Invalid references file at ${refsResult.path}:\n`);
    for (const err of refsResult.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const dsResult = readDesignSystem(root);
  if (dsResult.status === "invalid") {
    process.stderr.write(`Error: Invalid design system file at ${dsResult.path}:\n`);
    for (const err of dsResult.errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    return EXIT_ERROR;
  }

  const query = args.flags.get("--query");
  if ((!query || query.trim().length === 0) && briefResult.status === "missing") {
    throw new UsageError(
      '"components select" requires --query <text> when .designforge/BRIEF.json does not exist',
    );
  }

  const category = args.flags.get("--category");
  const request: Record<string, unknown> = {
    schemaVersion: 1,
    framework: inspection.framework,
    installedDependencies: inspection.installedDependencies,
    maxResults: parsePositiveLimit(args.flags.get("--limit"), 2, 10),
    performanceBudget: parseBudget(args.flags.get("--budget")),
    allowPaid: args.boolFlags.has("--allow-paid"),
    ...(query ? { query: query.trim() } : {}),
    ...(category ? { category: category.trim() } : {}),
    brief: briefResult.status === "ok" ? briefResult.brief : null,
    references: refsResult.status === "ok" ? refsResult.references : null,
    designSystem: dsResult.status === "ok" ? dsResult.designSystem : null,
  };

  const pythonBin = args.flags.get("--python");
  const output = invokeDesignKnowledge("components", request, pythonBin ? { pythonBin } : {});
  printJson(output);
  return EXIT_OK;
}

function handleGate(args: ParsedArgs, action: string): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--every", "--python", "--query"]), `gate ${action}`);
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const every = args.flags.get("--every");
  if (every !== undefined && !/^[1-9]\d{0,2}$/.test(every)) {
    throw new UsageError("--every must be a whole number from 1 to 999");
  }
  const pythonBin = args.flags.get("--python");
  const request = {
    root,
    action: action === "check" ? "status" : action === "off" ? "stop" : action,
    ...(every ? { checkpointEvery: Number(every) } : {}),
    prompt: args.flags.get("--query") ?? "",
  };
  const output = invokeDesignKnowledge("pipeline", request, pythonBin ? { pythonBin } : {}) as {
    uiWritesAllowed?: boolean;
    checkpointDue?: boolean;
  };
  printJson(withNotice(root, output));
  return action === "check" && (!output.uiWritesAllowed || output.checkpointDue) ? EXIT_ERROR : EXIT_OK;
}

function handleDesignSlop(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--entry", "--python"]), "design slop");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const entry = args.flags.get("--entry");
  const pythonBin = args.flags.get("--python");
  const report = invokeDesignKnowledge(
    "slop",
    { root, ...(entry ? { entry } : {}) },
    pythonBin ? { pythonBin } : {},
  ) as { errors?: number };
  printJson(report);
  return report.errors ? EXIT_ERROR : EXIT_OK;
}

function handleEffects(args: ParsedArgs, action: "list" | "add"): number {
  const adding = action === "add";
  rejectDisallowedFlags(
    args.flags,
    new Set(adding ? ["--root", "--id", "--python"] : ["--python"]),
    `effects ${action}`,
    args.boolFlags,
    new Set(adding ? ["--force"] : []),
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  const ids = (args.flags.get("--id") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (adding) {
    inspectProjectRootExists(root);
    if (ids.length === 0) throw new UsageError('"effects add" requires --id <csv>');
  }
  const pythonBin = args.flags.get("--python");
  printJson(
    invokeDesignKnowledge(
      "effects",
      adding ? { action, root, ids, force: args.boolFlags.has("--force") } : { action },
      pythonBin ? { pythonBin } : {},
    ),
  );
  return EXIT_OK;
}

function pythonOptions(args: ParsedArgs): { pythonBin?: string } {
  const pythonBin = args.flags.get("--python");
  return pythonBin ? { pythonBin } : {};
}

function handleDirect(args: ParsedArgs, action: "direct" | "scaffold"): number {
  const extra = action === "direct" ? ["--technique"] : ["--pages", "--showpiece", "--seed"];
  rejectDisallowedFlags(args.flags, new Set(["--root", "--query", "--look", "--python", ...extra]), action);
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const request = {
    root,
    prompt: args.flags.get("--query") ?? "",
    look: args.flags.get("--look") ?? null,
    technique: args.flags.get("--technique") ?? null,
    pages: args.flags.get("--pages") ?? "",
    showpiece: args.flags.get("--showpiece") ?? "",
    seed: args.flags.get("--seed") ?? "",
  };
  // Compact on purpose: this output goes straight into a model's context.
  const output = withNotice(root, invokeDesignKnowledge(action, request, pythonOptions(args)));
  process.stdout.write(`${JSON.stringify(output)}\n`);
  return EXIT_OK;
}

/** Attach the update notice to commands an agent runs first, and refresh in the background. */
function withNotice(root: string, output: unknown): unknown {
  startBackground();
  const update = updateNotice(root);
  return update ? { update, ...(output as Record<string, unknown>) } : output;
}

async function handleUpdate(args: ParsedArgs, action: string): Promise<number> {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), `update ${action}`);
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  await runBackground(action === "refresh");
  if (action === "refresh") return EXIT_OK;
  printJson(updateNotice(root) ?? { required: false, installed: installedVersion() });
  return EXIT_OK;
}

function handleLearn(args: ParsedArgs, action: string): number {
  rejectDisallowedFlags(args.flags, new Set(["--text", "--types", "--url", "--root", "--python"]), `learn ${action}`);
  const request = {
    action,
    root: path.resolve(args.flags.get("--root") ?? process.cwd()),
    text: args.flags.get("--text") ?? "",
    url: args.flags.get("--url") ?? "",
    tags: (args.flags.get("--types") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  };
  const tool = action === "feedback" || action === "reference" ? "taste" : "lessons";
  printJson(invokeDesignKnowledge(tool, request, pythonOptions(args)));
  return EXIT_OK;
}

interface Verdict {
  report: string;
  pass: boolean;
  failures: Array<{ check: string; problem: string; fix: string }>;
  checked: number;
  next: string;
}

async function handleProof(args: ParsedArgs): Promise<number> {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--entry", "--url", "--level", "--out", "--chrome", "--python"]),
    "proof",
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const url = args.flags.get("--url");
  const entry = args.flags.get("--entry");
  const chromePath = args.flags.get("--chrome");
  const out = args.flags.get("--out");
  const level = args.flags.get("--level") ?? "showcase";
  // One page when asked for one; otherwise every local page the site links to.
  const site = url || entry ? null : crawlSite(root);
  const pages = site && site.pages.length > 0 ? site.pages : [entry ?? "index.html"];
  const script = fs.readFileSync(path.join(REPO_ROOT, "data", "director", "proof.js"), "utf8");
  const sheetFor = (page: string): string => {
    if (pages.length === 1) return path.resolve(out ?? path.join(root, ".designforge", "proof.jpg"));
    const name = page.replace(/\.html?$/i, "").replace(/[^\w-]+/g, "-");
    return path.join(root, ".designforge", `proof-${name}.jpg`);
  };
  const checkPage = async (page: string): Promise<Verdict & { page: string; sheet: string }> => {
    const seen = await lookAtPage({
      root,
      ...(url ? { url } : { entry: page }),
      ...(chromePath ? { chromePath } : {}),
      script,
      sheet: sheetFor(page),
      reducedMotion: true,
      readability: true,
    });
    // Outcomes are recorded once, for the whole site, after every page has passed.
    const verdict = invokeDesignKnowledge(
      "proof",
      { ...seen, level, page: pages.length > 1 ? page : null },
      pythonOptions(args),
    ) as Verdict;
    return { ...verdict, page, sheet: seen.sheet };
  };

  const results: Array<Verdict & { page: string; sheet: string }> = [];
  // Two Chrome instances at a time keeps a small machine responsive.
  for (let i = 0; i < pages.length; i += 2) {
    results.push(...(await Promise.all(pages.slice(i, i + 2).map(checkPage))));
  }

  const links: Verdict["failures"] = [];
  const list = (items: Array<{ page: string; href: string }>): string =>
    items.slice(0, 5).map((l) => `${l.page} -> ${l.href}`).join("; ");
  if (site?.broken.length) {
    links.push({ check: "broken-links", problem: `Links to missing files: ${list(site.broken)}`, fix: "Build the page or fix the address" });
  }
  if (site?.empty.length) {
    links.push({ check: "empty-links", problem: `Links that go nowhere: ${list(site.empty)}`, fix: "Point every link at a real page or address" });
  }
  if (site?.uncredited.length) {
    links.push({
      check: "uncredited-model",
      problem: `3D models with no recorded source and licence: ${site.uncredited.slice(0, 5).join(", ")}`,
      fix: "Add file, source, licence and author to models/CREDITS.md, or replace the model",
    });
  }
  if (!url) {
    // The source check reads copy and styles for the tells a screenshot cannot show.
    const tells = invokeDesignKnowledge("slop", { root }, pythonOptions(args)) as {
      genericScore: number;
      findings: Array<{ rule: string; severity: string; file: string; message: string }>;
    };
    const invented = tells.findings.filter((f) => f.severity === "error");
    const shown = (items: typeof tells.findings): string => items.slice(0, 5).map((f) => `${f.message} (${f.file})`).join("; ");
    if (invented.length) {
      links.push({ check: "invented-content", problem: shown(invented), fix: "Use the user's real facts, or remove the claim" });
    }
    if (tells.genericScore >= 20) {
      links.push({ check: "ai-tells", problem: `Reads as machine-made (${tells.genericScore}/100): ${shown(tells.findings)}`, fix: "Fix each tell; see forge-review/references/ai-tells.md" });
    }
  }
  const pass = links.length === 0 && results.every((r) => r.pass);
  if (pass && !url) invokeDesignKnowledge("proof", { record: true, root }, pythonOptions(args));

  if (results.length === 1) {
    const only = results[0]!;
    const failures = [...only.failures, ...links];
    printJson({ ...only, pass, failures, page: undefined });
  } else {
    const failed = results.filter((r) => !r.pass).length;
    printJson({
      report: `DESIGNFORGE proof: ${pass ? "PASS" : "not passing"} (${results.length - failed}/${results.length} pages)`,
      pass,
      siteFailures: links,
      pages: results.map((r) => ({ page: r.page, pass: r.pass, failures: r.failures, sheet: r.sheet })),
      next: pass ? results[0]!.next : "Fix these, then run proof again.",
    });
  }
  return pass ? EXIT_OK : EXIT_ERROR;
}

async function handleRender(args: ParsedArgs): Promise<number> {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--entry", "--out", "--width", "--height", "--chrome", "--seconds", "--fps"]), "render");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const entry = args.flags.get("--entry");
  const out = args.flags.get("--out");
  if (!entry || !out) throw new UsageError('"render" requires --entry <scene.html> and --out <image.jpg>');
  const size = (flag: string, fallback: number): number => {
    const value = Number(args.flags.get(flag) ?? fallback);
    if (!Number.isInteger(value) || value < 100 || value > 4000) throw new UsageError(`${flag} must be 100 to 4000`);
    return value;
  };
  const chromePath = args.flags.get("--chrome");
  const number = (flag: string, max: number): number | undefined => {
    const raw = args.flags.get(flag);
    if (raw === undefined) return undefined;
    const value = Number(raw);
    if (!(value > 0 && value <= max)) throw new UsageError(`${flag} must be above 0 and at most ${max}`);
    return value;
  };
  const seconds = number("--seconds", 20);
  const fps = number("--fps", 60);
  const result = await renderImage({
    root,
    entry,
    out: path.resolve(root, out),
    width: size("--width", 1600),
    height: size("--height", 1000),
    ...(seconds ? { seconds } : {}),
    ...(fps ? { fps } : {}),
    ...(chromePath ? { chromePath } : {}),
  });
  printJson(result);
  return result.errors.length ? EXIT_ERROR : EXIT_OK;
}

async function handleResearchVisit(args: ParsedArgs): Promise<number> {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--url", "--out", "--chrome", "--python"]), "research visit");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const given = args.flags.get("--url");
  if (!given) throw new UsageError('"research visit" requires --url <live-site>');
  if (!URL.canParse(given)) throw new UsageError(`Not a valid URL: ${given}`);
  const chromePath = args.flags.get("--chrome");
  const url = await liveSiteFrom(given);
  const host = new URL(url).hostname.replace(/^www\./, "");
  invokeDesignKnowledge("research", { root, action: "check-url", url }, pythonOptions(args));
  const seen = await lookAtPage({
    url,
    ...(chromePath ? { chromePath } : {}),
    script: fs.readFileSync(path.join(REPO_ROOT, "data", "research", "probe.js"), "utf8"),
    sheet: path.resolve(args.flags.get("--out") ?? path.join(root, ".designforge", "references", `${host}.jpg`)),
    settleMs: 8000,
  });
  invokeDesignKnowledge("research", { root, action: "visit", url, probe: seen.desktop }, pythonOptions(args));
  printJson({ url, measured: seen.desktop, sheet: seen.sheet, next: "Open the sheet, then save what you will borrow with research add." });
  return EXIT_OK;
}

function handleResearch(args: ParsedArgs, action: "plan" | "add" | "status"): number {
  const extra = action === "plan" ? ["--industry", "--aspects"] : action === "add" ? ["--file"] : [];
  rejectDisallowedFlags(args.flags, new Set(["--root", "--python", ...extra]), `research ${action}`);
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const request: Record<string, unknown> = { root, action };
  if (action === "plan") {
    request.industry = args.flags.get("--industry") ?? "";
    request.aspects = (args.flags.get("--aspects") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  }
  if (action === "add") {
    const file = args.flags.get("--file");
    if (!file) throw new UsageError('"research add" requires --file <path>');
    request.finding = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
  }
  const pythonBin = args.flags.get("--python");
  const output = invokeDesignKnowledge("research", request, pythonBin ? { pythonBin } : {}) as {
    complete?: boolean;
  };
  printJson(output);
  return action === "status" && !output.complete ? EXIT_ERROR : EXIT_OK;
}

function inspectProjectRootExists(root: string): void {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(root);
  } catch {
    throw new Error(`Project root does not exist: ${root}`);
  }
  if (!stat.isDirectory()) {
    throw new Error(`Project root is not a directory: ${root}`);
  }
}

function handleReferenceAnalyzeVideo(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--file", "--out-dir", "--max-frames", "--scene-threshold", "--python"]),
    "reference analyze-video",
  );
  const videoPath = args.flags.get("--file");
  if (!videoPath || videoPath.trim().length === 0) {
    throw new UsageError('"reference analyze-video" requires --file <video>');
  }
  const request: Record<string, unknown> = {
    videoPath: path.resolve(videoPath),
  };
  const outDir = args.flags.get("--out-dir");
  if (outDir) request.outDir = path.resolve(outDir);
  const maxFramesRaw = args.flags.get("--max-frames");
  if (maxFramesRaw !== undefined) {
    const parsed = Number.parseInt(maxFramesRaw, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 24) {
      throw new UsageError("--max-frames must be an integer between 1 and 24");
    }
    request.maxFrames = parsed;
  }
  const thresholdRaw = args.flags.get("--scene-threshold");
  if (thresholdRaw !== undefined) {
    const parsed = Number.parseFloat(thresholdRaw);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed >= 1) {
      throw new UsageError("--scene-threshold must be a number between 0 and 1");
    }
    request.sceneThreshold = parsed;
  }
  const pyBin = args.flags.get("--python");
  const report = invokeDesignKnowledge("videoAnalyze", request, {
    timeoutMs: 30_000,
    ...(pyBin ? { pythonBin: pyBin } : {}),
  });
  printJson(report);
  return EXIT_OK;
}

function handleDesignCreativePlan(args: ParsedArgs): number {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--query", "--types", "--budget", "--feedback", "--framework", "--python"]),
    "design creative-plan",
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const briefRes = readBrief(root);
  const refsRes = readReferences(root);
  const typesRaw = args.flags.get("--types");
  const feedback = args.flags.get("--feedback");
  const framework = args.flags.get("--framework");
  const request: Record<string, unknown> = {
    query: args.flags.get("--query") ?? "",
    projectTypes: typesRaw ? typesRaw.split(",").map((s) => s.trim()).filter(Boolean) : [],
    budget: args.flags.get("--budget") ?? "standard",
    allowPaid: args.boolFlags.has("--allow-paid"),
    compact: args.boolFlags.has("--compact"),
    ...(feedback ? { feedback } : {}),
    ...(framework ? { framework } : {}),
    brief: briefRes.status === "ok" ? briefRes.brief : null,
    references: refsRes.status === "ok" ? refsRes.references : null,
    ...(fs.existsSync(path.join(root, ".designforge"))
      ? { cacheDir: path.join(root, ".designforge", "cache") }
      : {}),
  };
  const pyBin = args.flags.get("--python");
  const plan = invokeDesignKnowledge("creativePlan", request, pyBin ? { pythonBin: pyBin } : {});
  printJson(plan);
  return EXIT_OK;
}

function handleReferenceCompare(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--verify-report"]), "reference compare");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const vr = args.flags.get("--verify-report");
  const report = runReferenceCompare(root, vr ? path.resolve(process.cwd(), vr) : undefined);
  printJson(report);
  return EXIT_OK;
}

function handleReviewCode(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "review code");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const report = runCodeReview(root);
  printJson(report);
  return EXIT_OK;
}

function handleSeoCheck(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root", "--entry", "--site-url"]), "seo check");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const entry = args.flags.get("--entry");
  const siteUrl = args.flags.get("--site-url");
  const report = runSeoCheck(root, {
    ...(entry ? { entry } : {}),
    ...(siteUrl ? { siteUrl } : {}),
  });
  printJson(report);
  return EXIT_OK;
}

async function handleVerifyBrowser(args: ParsedArgs): Promise<number> {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--entry", "--out-dir", "--chrome"]),
    "verify browser",
    args.boolFlags,
    new Set(["--skip-browser"]),
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const entry = args.flags.get("--entry");
  const outDir = args.flags.get("--out-dir");
  const chromePath = args.flags.get("--chrome");
  const report = await runBrowserVerify(root, {
    ...(entry ? { entry } : {}),
    ...(outDir ? { outDir: path.resolve(process.cwd(), outDir) } : {}),
    ...(chromePath ? { chromePath } : {}),
    skipBrowser: args.boolFlags.has("--skip-browser"),
  });
  printJson(report);
  return EXIT_OK;
}

async function handleVerifyLighthouse(args: ParsedArgs): Promise<number> {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--root", "--entry", "--out", "--baseline", "--chrome"]),
    "verify lighthouse",
  );
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  const entry = args.flags.get("--entry");
  const outArg = args.flags.get("--out");
  const baselineArg = args.flags.get("--baseline");
  const chromePath = args.flags.get("--chrome");
  const report = await runLighthouseCheck(root, {
    ...(entry ? { entry } : {}),
    ...(outArg ? { outPath: path.resolve(process.cwd(), outArg) } : {}),
    ...(baselineArg ? { baselinePath: path.resolve(process.cwd(), baselineArg) } : {}),
    ...(chromePath ? { chromePath } : {}),
  });
  printJson(report);
  return EXIT_OK;
}

function handleStateResume(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "state resume");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  printJson(buildResumeSummary(root));
  return EXIT_OK;
}

function handleMetricsSummary(args: ParsedArgs): number {
  rejectDisallowedFlags(args.flags, new Set(["--root"]), "metrics summary");
  const root = path.resolve(args.flags.get("--root") ?? process.cwd());
  inspectProjectRootExists(root);
  printJson(measureEfficiency(root));
  return EXIT_OK;
}

export async function run(argv: string[]): Promise<number> {
  const args = parseArgs(argv);
  if (args.help || args.positionals.length === 0) {
    process.stdout.write(USAGE);
    return args.help ? EXIT_OK : EXIT_USAGE;
  }

  const [cmd, sub] = args.positionals;

  if (cmd === "inspect") {
    if (args.positionals.length !== 1) {
      throw new UsageError(`Unexpected arguments for "inspect": ${args.positionals.slice(1).join(" ")}`);
    }
    return handleInspect(args);
  }

  if (cmd === "init") {
    if (args.positionals.length !== 1) {
      throw new UsageError(`Unexpected arguments for "init": ${args.positionals.slice(1).join(" ")}`);
    }
    return handleInit(args);
  }

  if (cmd === "state") {
    if (args.positionals.length !== 2) {
      throw new UsageError('Expected "state get", "state update", or "state resume"');
    }
    if (sub === "get") return handleStateGet(args);
    if (sub === "update") return handleStateUpdate(args);
    if (sub === "resume") return handleStateResume(args);
    throw new UsageError(`Unknown state subcommand: ${sub}`);
  }

  if (cmd === "brief") {
    if (args.positionals.length !== 2) {
      throw new UsageError('Expected "brief get" or "brief update"');
    }
    if (sub === "get") return handleBriefGet(args);
    if (sub === "update") return handleBriefUpdate(args);
    throw new UsageError(`Unknown brief subcommand: ${sub}`);
  }

  if (cmd === "reference") {
    if (args.positionals.length !== 2) {
      throw new UsageError(
        'Expected "reference get", "reference update", "reference discover", "reference compare", or "reference analyze-video"',
      );
    }
    if (sub === "get") return handleReferenceGet(args);
    if (sub === "update") return handleReferenceUpdate(args);
    if (sub === "discover") return handleReferenceDiscover(args);
    if (sub === "compare") return handleReferenceCompare(args);
    if (sub === "analyze-video") return handleReferenceAnalyzeVideo(args);
    throw new UsageError(`Unknown reference subcommand: ${sub}`);
  }

  if (cmd === "assets") {
    if (args.positionals.length !== 2) {
      throw new UsageError('Expected "assets get" or "assets update"');
    }
    if (sub === "get") return handleAssetsGet(args);
    if (sub === "update") return handleAssetsUpdate(args);
    throw new UsageError(`Unknown assets subcommand: ${sub}`);
  }

  if (cmd === "design") {
    if (args.positionals.length !== 2) {
      throw new UsageError(
        'Expected "design search", "design recommend", "design profile", "design audit", "design slop", "design motion-plan", or "design creative-plan"',
      );
    }
    if (sub === "search") return handleDesignSearch(args);
    if (sub === "recommend") return handleDesignRecommend(args);
    if (sub === "profile") return handleDesignProfile(args);
    if (sub === "audit") return handleDesignAudit(args);
    if (sub === "slop") return handleDesignSlop(args);
    if (sub === "motion-plan") return handleDesignMotionPlan(args);
    if (sub === "creative-plan") return handleDesignCreativePlan(args);
    throw new UsageError(`Unknown design subcommand: ${sub}`);
  }

  if (cmd === "system") {
    if (args.positionals.length !== 2) {
      throw new UsageError('Expected "system get", "system update", or "system css"');
    }
    if (sub === "get") return handleSystemGet(args);
    if (sub === "update") return handleSystemUpdate(args);
    if (sub === "css") return handleSystemCss(args);
    throw new UsageError(`Unknown system subcommand: ${sub}`);
  }

  if (cmd === "gate") {
    if (args.positionals.length !== 2 || !["start", "status", "check", "off"].includes(sub!)) {
      throw new UsageError('Expected "gate start", "gate status", "gate check", or "gate off"');
    }
    return handleGate(args, sub!);
  }

  if (cmd === "effects") {
    if (args.positionals.length !== 2 || (sub !== "list" && sub !== "add")) {
      throw new UsageError('Expected "effects list" or "effects add"');
    }
    return handleEffects(args, sub);
  }

  if (cmd === "research") {
    if (args.positionals.length === 2 && sub === "visit") return await handleResearchVisit(args);
    if (args.positionals.length !== 2 || (sub !== "plan" && sub !== "add" && sub !== "status")) {
      throw new UsageError('Expected "research plan", "research visit", "research add", or "research status"');
    }
    return handleResearch(args, sub);
  }

  if (cmd === "direct" || cmd === "scaffold") {
    if (args.positionals.length !== 1) throw new UsageError(`Quote the request: ${cmd} --query "..."`);
    return handleDirect(args, cmd);
  }

  if (cmd === "proof") {
    if (args.positionals.length !== 1) throw new UsageError('Unexpected arguments after "proof"');
    return await handleProof(args);
  }

  if (cmd === "update") {
    if (args.positionals.length !== 2 || (sub !== "check" && sub !== "refresh")) {
      throw new UsageError('Expected "update check" or "update refresh"');
    }
    return await handleUpdate(args, sub);
  }

  if (cmd === "plan") {
    if (args.positionals.length !== 2 || !["new", "check", "show"].includes(sub!)) {
      throw new UsageError('Expected "plan new", "plan check", or "plan show"');
    }
    rejectDisallowedFlags(args.flags, new Set(["--root", "--query", "--python"]), `plan ${sub}`);
    const root = path.resolve(args.flags.get("--root") ?? process.cwd());
    inspectProjectRootExists(root);
    const request = { root, action: sub, prompt: args.flags.get("--query") ?? "" };
    const output = invokeDesignKnowledge("plan", request, pythonOptions(args)) as { ready?: boolean };
    printJson(output);
    return sub === "check" && !output.ready ? EXIT_ERROR : EXIT_OK;
  }

  if (cmd === "palette") {
    if (args.positionals.length !== 1) throw new UsageError('Unexpected arguments after "palette"');
    rejectDisallowedFlags(args.flags, new Set(["--seed", "--mood", "--scheme", "--mode", "--python"]), "palette");
    const request = Object.fromEntries(["seed", "mood", "scheme", "mode"].map((k) => [k, args.flags.get(`--${k}`) ?? ""]));
    printJson(invokeDesignKnowledge("palette", request, pythonOptions(args)));
    return EXIT_OK;
  }

  if (cmd === "render") {
    if (args.positionals.length !== 1) throw new UsageError('Unexpected arguments after "render"');
    return await handleRender(args);
  }

  if (cmd === "learn") {
    if (args.positionals.length !== 2 || !["add", "list", "feedback", "reference"].includes(sub!)) {
      throw new UsageError('Expected "learn add", "learn list", "learn feedback", or "learn reference"');
    }
    return handleLearn(args, sub!);
  }

  if (cmd === "components") {
    if (args.positionals.length !== 2) {
      throw new UsageError('Expected "components select"');
    }
    if (sub === "select") return handleComponentsSelect(args);
    throw new UsageError(`Unknown components subcommand: ${sub}`);
  }

  if (cmd === "review") {
    if (args.positionals.length !== 2 || sub !== "code") {
      throw new UsageError('Expected "review code"');
    }
    return handleReviewCode(args);
  }

  if (cmd === "seo") {
    if (args.positionals.length !== 2 || sub !== "check") {
      throw new UsageError('Expected "seo check"');
    }
    return handleSeoCheck(args);
  }

  if (cmd === "verify") {
    if (args.positionals.length !== 2) {
      throw new UsageError('Expected "verify browser" or "verify lighthouse"');
    }
    if (sub === "browser") return await handleVerifyBrowser(args);
    if (sub === "lighthouse") return await handleVerifyLighthouse(args);
    throw new UsageError(`Unknown verify subcommand: ${sub}`);
  }

  if (cmd === "metrics") {
    if (args.positionals.length !== 2 || sub !== "summary") {
      throw new UsageError('Expected "metrics summary"');
    }
    return handleMetricsSummary(args);
  }

  if (cmd === "install") {
    if (args.positionals.length !== 1) {
      throw new UsageError('Unexpected arguments after "install"');
    }
    return handleInstall(args);
  }

  throw new UsageError(`Unknown command: ${cmd}`);
}

async function chooseInstallHost(): Promise<SupportedHost> {
  if (!process.stdin.isTTY || !process.stderr.isTTY) {
    throw new UsageError("For non-interactive installs, specify --hosts antigravity, codex, claude, or cursor.");
  }
  const prompt = createInterface({ input: process.stdin, output: process.stderr });
  try {
    process.stderr.write("Choose an agent to install DESIGNFORGE for:\n" +
      SUPPORTED_HOSTS.map((host, index) => `  ${index + 1}. ${host}\n`).join(""));
    const answer = (await prompt.question("Agent [1-4]: ")).trim().toLowerCase();
    const selected = SUPPORTED_HOSTS.find((host, index) => host === answer || String(index + 1) === answer);
    if (!selected) throw new UsageError("Invalid agent selection. Use 1-4 or specify --hosts.");
    return selected;
  } finally {
    prompt.close();
  }
}

async function handleInstall(args: ParsedArgs): Promise<number> {
  rejectDisallowedFlags(
    args.flags,
    new Set(["--target", "--hosts", "--mode", "--runtime-dir"]),
    "install",
  );
  const target = path.resolve(args.flags.get("--target") ?? process.cwd());
  const modeRaw = (args.flags.get("--mode") ?? "copy").toLowerCase();
  if (modeRaw !== "copy" && modeRaw !== "symlink") {
    throw new UsageError(`Invalid --mode "${modeRaw}". Expected "copy" or "symlink".`);
  }
  const hostsRaw = args.flags.get("--hosts");
  const hosts: SupportedHost[] = hostsRaw
    ? hostsRaw
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
        .map((h) => {
          if (!(SUPPORTED_HOSTS as readonly string[]).includes(h)) {
            throw new UsageError(
              `Unknown host "${h}". Supported hosts: ${SUPPORTED_HOSTS.join(", ")}`,
            );
          }
          return h as SupportedHost;
        })
    : [await chooseInstallHost()];
  if (hosts.length === 0) {
    throw new UsageError("--hosts must include at least one host");
  }
  const runtimeDir = args.flags.get("--runtime-dir");
  const report = installDesignforge({
    target,
    hosts,
    mode: modeRaw,
    ...(runtimeDir ? { runtimeDir: path.resolve(runtimeDir) } : {}),
    force: args.boolFlags.has("--force"),
    dryRun: args.boolFlags.has("--dry-run"),
    hooks: args.boolFlags.has("--hooks"),
  });
  printJson(report);
  return EXIT_OK;
}

run(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${message}\n`);
    process.exitCode = err instanceof UsageError ? EXIT_USAGE : EXIT_ERROR;
  });
