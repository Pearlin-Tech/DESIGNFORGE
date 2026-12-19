import fs from "node:fs";
import path from "node:path";
import { ASSETS_RELATIVE_PATH, readAssets } from "./assets.js";
import { BRIEF_RELATIVE_PATH, readBrief, type BriefStatus } from "./brief.js";
import {
  DESIGN_SYSTEM_RELATIVE_PATH,
  readDesignSystem,
  type DesignSystemStatus,
} from "./designSystem.js";
import { readReferences, REFERENCES_RELATIVE_PATH } from "./reference.js";
import {
  readState,
  STATE_RELATIVE_PATH,
  type PlanningMode,
  type ProjectSummary,
} from "./state.js";

export type FrameworkConfidence = "high" | "medium" | "low";

export interface InspectResult {
  root: string;
  isEmpty: boolean;
  projectName: string | null;
  framework: string;
  frameworkConfidence: FrameworkConfidence;
  frameworkSignals: string[];
  packageManager: string | null;
  packageJson: {
    exists: boolean;
    valid: boolean | null;
    error: string | null;
  };
  scripts: Record<string, string>;
  installedDependencies: string[];
  designFiles: string[];
  state: {
    exists: boolean;
    path: string;
    valid: boolean | null;
    error: string | null;
    mode: PlanningMode | null;
    activePhase: string | null;
    phaseCount: number;
  };
  brief: {
    exists: boolean;
    path: string;
    valid: boolean | null;
    error: string | null;
    status: BriefStatus | null;
    referenceCount: number;
  };
  references: {
    exists: boolean;
    path: string;
    valid: boolean | null;
    error: string | null;
    referenceCount: number;
    pendingConflictCount: number;
  };
  designSystem: {
    exists: boolean;
    path: string;
    valid: boolean | null;
    error: string | null;
    status: DesignSystemStatus | null;
    overrideCount: number;
  };
  assets: {
    exists: boolean;
    path: string;
    valid: boolean | null;
    error: string | null;
    totalCount: number;
    missingCount: number;
    aiGeneratedCount: number;
  };
}

interface ParsedPackageJson {
  name: string | null;
  scripts: Record<string, string>;
  deps: Set<string>;
  packageManagerField: string | null;
}

const KNOWN_DESIGN_FILES = new Set([
  "design-system",
  "components.json",
  "tokens.json",
  "theme.json",
  "DESIGN.md",
  "globals.css",
  "style.css",
  "styles.css",
  "app.css",
  "index.css",
]);

const DESIGN_FILE_PREFIXES = ["tailwind.config.", "postcss.config."];

const LOCKFILE_TO_PM: ReadonlyArray<readonly [string, string]> = [
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["package-lock.json", "npm"],
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function findMatchingEntry(entryNames: Set<string>, prefixes: string[]): string | null {
  for (const name of entryNames) {
    for (const prefix of prefixes) {
      if (name.startsWith(prefix)) return name;
    }
  }
  return null;
}

function parsePackageJson(root: string): {
  meta: InspectResult["packageJson"];
  parsed: ParsedPackageJson;
} {
  const pkgPath = path.join(root, "package.json");
  let rawText: string;
  try {
    rawText = fs.readFileSync(pkgPath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return {
        meta: { exists: false, valid: null, error: null },
        parsed: { name: null, scripts: {}, deps: new Set(), packageManagerField: null },
      };
    }
    const message = err instanceof Error ? err.message : String(err);
    return {
      meta: { exists: true, valid: false, error: `Unable to read package.json: ${message}` },
      parsed: { name: null, scripts: {}, deps: new Set(), packageManagerField: null },
    };
  }

  let data: unknown;
  try {
    data = JSON.parse(rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      meta: { exists: true, valid: false, error: `Malformed package.json: ${message}` },
      parsed: { name: null, scripts: {}, deps: new Set(), packageManagerField: null },
    };
  }

  if (!isRecord(data)) {
    return {
      meta: { exists: true, valid: false, error: "package.json root must be a JSON object" },
      parsed: { name: null, scripts: {}, deps: new Set(), packageManagerField: null },
    };
  }

  const name =
    typeof data.name === "string" && data.name.trim().length > 0 ? data.name.trim() : null;

  const scripts: Record<string, string> = {};
  if (isRecord(data.scripts)) {
    for (const [key, val] of Object.entries(data.scripts)) {
      if (typeof val === "string") scripts[key] = val;
    }
  }

  const deps = new Set<string>();
  for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
    const group = data[field];
    if (isRecord(group)) {
      for (const dep of Object.keys(group)) deps.add(dep);
    }
  }

  let packageManagerField: string | null = null;
  if (typeof data.packageManager === "string" && data.packageManager.trim().length > 0) {
    const pmName = data.packageManager.trim().split("@")[0];
    if (pmName) packageManagerField = pmName;
  }

  return {
    meta: { exists: true, valid: true, error: null },
    parsed: { name, scripts, deps, packageManagerField },
  };
}

function detectPackageManager(
  entryNames: Set<string>,
  packageManagerField: string | null,
): string | null {
  if (packageManagerField) return packageManagerField;
  for (const [lockfile, pm] of LOCKFILE_TO_PM) {
    if (entryNames.has(lockfile)) return pm;
  }
  return null;
}

function detectFramework(
  entryNames: Set<string>,
  deps: Set<string>,
  pkgValid: boolean | null,
): { framework: string; confidence: FrameworkConfidence; signals: string[] } {
  const nextConfig = findMatchingEntry(entryNames, ["next.config."]);
  if (deps.has("next") || nextConfig) {
    const signals: string[] = [];
    if (deps.has("next")) signals.push("next dependency");
    if (nextConfig) signals.push(nextConfig);
    return {
      framework: "nextjs",
      confidence: deps.has("next") && nextConfig ? "high" : "medium",
      signals,
    };
  }

  const nuxtConfig = findMatchingEntry(entryNames, ["nuxt.config."]);
  if (deps.has("nuxt") || nuxtConfig) {
    const signals: string[] = [];
    if (deps.has("nuxt")) signals.push("nuxt dependency");
    if (nuxtConfig) signals.push(nuxtConfig);
    return {
      framework: "nuxt",
      confidence: deps.has("nuxt") && nuxtConfig ? "high" : "medium",
      signals,
    };
  }

  const astroConfig = findMatchingEntry(entryNames, ["astro.config."]);
  if (deps.has("astro") || astroConfig) {
    const signals: string[] = [];
    if (deps.has("astro")) signals.push("astro dependency");
    if (astroConfig) signals.push(astroConfig);
    return {
      framework: "astro",
      confidence: deps.has("astro") && astroConfig ? "high" : "medium",
      signals,
    };
  }

  const svelteConfig = findMatchingEntry(entryNames, ["svelte.config."]);
  if (deps.has("@sveltejs/kit")) {
    const signals = ["@sveltejs/kit dependency"];
    if (svelteConfig) signals.push(svelteConfig);
    return { framework: "sveltekit", confidence: "high", signals };
  }

  const remixConfig = findMatchingEntry(entryNames, ["remix.config."]);
  if (deps.has("@remix-run/react") || remixConfig) {
    const signals: string[] = [];
    if (deps.has("@remix-run/react")) signals.push("@remix-run/react dependency");
    if (remixConfig) signals.push(remixConfig);
    return {
      framework: "remix",
      confidence: deps.has("@remix-run/react") ? "high" : "medium",
      signals,
    };
  }

  if (deps.has("@angular/core") || entryNames.has("angular.json")) {
    const signals: string[] = [];
    if (deps.has("@angular/core")) signals.push("@angular/core dependency");
    if (entryNames.has("angular.json")) signals.push("angular.json");
    return {
      framework: "angular",
      confidence: deps.has("@angular/core") && entryNames.has("angular.json") ? "high" : "medium",
      signals,
    };
  }

  const viteConfig = findMatchingEntry(entryNames, ["vite.config."]);
  if (deps.has("vite") || viteConfig) {
    const signals: string[] = [];
    if (deps.has("vite")) signals.push("vite dependency");
    if (viteConfig) signals.push(viteConfig);
    if (deps.has("react")) {
      signals.push("react dependency");
      return { framework: "vite-react", confidence: "high", signals };
    }
    if (deps.has("vue")) {
      signals.push("vue dependency");
      return { framework: "vite-vue", confidence: "high", signals };
    }
    if (deps.has("svelte")) {
      signals.push("svelte dependency");
      return { framework: "vite-svelte", confidence: "high", signals };
    }
    return { framework: "vite", confidence: deps.has("vite") ? "high" : "medium", signals };
  }

  if (deps.has("react")) {
    return { framework: "react", confidence: "medium", signals: ["react dependency"] };
  }
  if (deps.has("vue")) {
    return { framework: "vue", confidence: "medium", signals: ["vue dependency"] };
  }
  if (deps.has("svelte") || svelteConfig) {
    const signals: string[] = [];
    if (deps.has("svelte")) signals.push("svelte dependency");
    if (svelteConfig) signals.push(svelteConfig);
    return { framework: "svelte", confidence: "medium", signals };
  }

  if (entryNames.has("index.html")) {
    return { framework: "html", confidence: "medium", signals: ["index.html"] };
  }

  if (pkgValid === true) {
    return { framework: "node", confidence: "low", signals: ["package.json"] };
  }

  return { framework: "unknown", confidence: "low", signals: [] };
}

function detectDesignFiles(entryNames: Set<string>): string[] {
  const found: string[] = [];
  for (const name of entryNames) {
    if (
      KNOWN_DESIGN_FILES.has(name) ||
      DESIGN_FILE_PREFIXES.some((prefix) => name.startsWith(prefix))
    ) {
      found.push(name);
    }
  }
  return found.sort();
}

export function inspectProject(rootInput: string): InspectResult {
  const root = path.resolve(rootInput);
  let stat: fs.Stats;
  try {
    stat = fs.statSync(root);
  } catch {
    throw new Error(`Project root does not exist: ${root}`);
  }
  if (!stat.isDirectory()) {
    throw new Error(`Project root is not a directory: ${root}`);
  }

  const entries = fs.readdirSync(root, { withFileTypes: true });
  const entryNames = new Set(entries.map((e) => e.name));
  const isEmpty = entries.length === 0;

  const { meta: packageJson, parsed } = parsePackageJson(root);
  const packageManager = detectPackageManager(entryNames, parsed.packageManagerField);
  const detected = detectFramework(entryNames, parsed.deps, packageJson.valid);
  const designFiles = detectDesignFiles(entryNames);

  const stateResult = readState(root);
  const state: InspectResult["state"] =
    stateResult.status === "missing"
      ? {
          exists: false,
          path: STATE_RELATIVE_PATH,
          valid: null,
          error: null,
          mode: null,
          activePhase: null,
          phaseCount: 0,
        }
      : stateResult.status === "invalid"
        ? {
            exists: true,
            path: STATE_RELATIVE_PATH,
            valid: false,
            error: stateResult.errors.join("; "),
            mode: null,
            activePhase: null,
            phaseCount: 0,
          }
        : {
            exists: true,
            path: STATE_RELATIVE_PATH,
            valid: true,
            error: null,
            mode: stateResult.state.mode,
            activePhase: stateResult.state.activePhase,
            phaseCount: stateResult.state.phases.length,
          };

  const briefResult = readBrief(root);
  const brief: InspectResult["brief"] =
    briefResult.status === "missing"
      ? {
          exists: false,
          path: BRIEF_RELATIVE_PATH,
          valid: null,
          error: null,
          status: null,
          referenceCount: 0,
        }
      : briefResult.status === "invalid"
        ? {
            exists: true,
            path: BRIEF_RELATIVE_PATH,
            valid: false,
            error: briefResult.errors.join("; "),
            status: null,
            referenceCount: 0,
          }
        : {
            exists: true,
            path: BRIEF_RELATIVE_PATH,
            valid: true,
            error: null,
            status: briefResult.brief.status,
            referenceCount: briefResult.brief.references.length,
          };

  const refsResult = readReferences(root);
  const references: InspectResult["references"] =
    refsResult.status === "missing"
      ? {
          exists: false,
          path: REFERENCES_RELATIVE_PATH,
          valid: null,
          error: null,
          referenceCount: 0,
          pendingConflictCount: 0,
        }
      : refsResult.status === "invalid"
        ? {
            exists: true,
            path: REFERENCES_RELATIVE_PATH,
            valid: false,
            error: refsResult.errors.join("; "),
            referenceCount: 0,
            pendingConflictCount: 0,
          }
        : {
            exists: true,
            path: REFERENCES_RELATIVE_PATH,
            valid: true,
            error: null,
            referenceCount: refsResult.references.references.length,
            pendingConflictCount: refsResult.references.conflicts.filter(
              (c) => c.resolvedBy === "pending",
            ).length,
          };

  const dsResult = readDesignSystem(root);
  const designSystem: InspectResult["designSystem"] =
    dsResult.status === "missing"
      ? {
          exists: false,
          path: DESIGN_SYSTEM_RELATIVE_PATH,
          valid: null,
          error: null,
          status: null,
          overrideCount: 0,
        }
      : dsResult.status === "invalid"
        ? {
            exists: true,
            path: DESIGN_SYSTEM_RELATIVE_PATH,
            valid: false,
            error: dsResult.errors.join("; "),
            status: null,
            overrideCount: 0,
          }
        : {
            exists: true,
            path: DESIGN_SYSTEM_RELATIVE_PATH,
            valid: true,
            error: null,
            status: dsResult.designSystem.status,
            overrideCount: dsResult.designSystem.pageOverrides.length,
          };

  const assetsResult = readAssets(root);
  const assets: InspectResult["assets"] =
    assetsResult.status === "missing"
      ? {
          exists: false,
          path: ASSETS_RELATIVE_PATH,
          valid: null,
          error: null,
          totalCount: 0,
          missingCount: 0,
          aiGeneratedCount: 0,
        }
      : assetsResult.status === "invalid"
        ? {
            exists: true,
            path: ASSETS_RELATIVE_PATH,
            valid: false,
            error: assetsResult.errors.join("; "),
            totalCount: 0,
            missingCount: 0,
            aiGeneratedCount: 0,
          }
        : {
            exists: true,
            path: ASSETS_RELATIVE_PATH,
            valid: true,
            error: null,
            totalCount: assetsResult.assets.assets.length,
            missingCount: assetsResult.assets.assets.filter((a) => a.status === "missing").length,
            aiGeneratedCount: assetsResult.assets.assets.filter((a) => a.status === "ai-generated")
              .length,
          };

  return {
    root,
    isEmpty,
    projectName: parsed.name,
    framework: detected.framework,
    frameworkConfidence: detected.confidence,
    frameworkSignals: detected.signals,
    packageManager,
    packageJson,
    scripts: parsed.scripts,
    installedDependencies: [...parsed.deps].sort(),
    designFiles,
    state,
    brief,
    references,
    designSystem,
    assets,
  };
}

export function toProjectSummary(result: InspectResult): ProjectSummary {
  const parts = [`Detected framework: ${result.framework} (${result.frameworkConfidence} confidence)`];
  if (result.packageManager) parts.push(`package manager: ${result.packageManager}`);
  if (result.packageJson.valid === false) parts.push("package.json is malformed");
  if (result.isEmpty) parts.push("empty workspace");
  return {
    name: result.projectName,
    framework: result.framework,
    packageManager: result.packageManager,
    summary: parts.join("; "),
  };
}
