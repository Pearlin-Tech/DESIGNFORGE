import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(MODULE_DIR, "..");

export const SUPPORTED_HOSTS = ["antigravity", "codex", "claude", "cursor"] as const;
export type SupportedHost = (typeof SUPPORTED_HOSTS)[number];

export const HOST_SKILL_DIRS: Record<SupportedHost, string[]> = {
  antigravity: [".agents", "skills"],
  codex: [".agents", "skills"],
  claude: [".claude", "skills"],
  cursor: [".cursor", "skills"],
};

export interface InstallOptions {
  target: string;
  hosts: SupportedHost[];
  mode: "copy" | "symlink";
  runtimeDir?: string;
  force: boolean;
  dryRun: boolean;
  hooks?: boolean;
}

export interface HostInstallResult {
  status: "OK" | "SHARED";
  destRoot: string;
  installed: string[];
  upgraded: string[];
  skipped: string[];
  /** Skipped skills whose installed text differs from this package version. */
  outdated: string[];
  detail?: string;
}

export interface InstallReport {
  schemaVersion: 1;
  packageVersion: string;
  sourceSkillsDir: string;
  target: string;
  mode: "copy" | "symlink";
  dryRun: boolean;
  force: boolean;
  runtime: {
    mode: "bundled" | "repo-linked";
    path: string;
    cliPath: string;
    updated: boolean;
  };
  skillsCount: number;
  hosts: Record<string, HostInstallResult>;
  nextSteps: string[];
  hooks?: { settingsPath: string; added: string[] };
  agentRules?: string;
}

function copyFilteredDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === "__pycache__" || entry.name === ".DS_Store" || entry.name === "tests") {
      continue;
    }
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyFilteredDir(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

const HOOK_EVENTS: ReadonlyArray<readonly [string, string | null]> = [
  ["SessionStart", null],
  ["UserPromptSubmit", null],
  ["PreToolUse", "Write|Edit|MultiEdit"],
  ["PostToolUse", "Write|Edit|MultiEdit|AskUserQuestion"],
  ["Stop", null],
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Merge gate hooks into the project's Claude Code settings without touching other entries. */
function planClaudeHooks(target: string, runtimeRoot: string): { settingsPath: string; added: string[]; next: string } {
  const settingsPath = path.join(target, ".claude", "settings.json");
  let settings: unknown = {};
  if (fs.existsSync(settingsPath)) {
    try {
      settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    } catch {
      throw new Error(`${settingsPath} is not valid JSON; fix it before installing hooks.`);
    }
  }
  if (!isRecord(settings) || (settings.hooks !== undefined && !isRecord(settings.hooks))) {
    throw new Error(`${settingsPath} has an unexpected shape; hooks were not installed.`);
  }
  const hooks = (settings.hooks ?? {}) as Record<string, unknown>;
  const relative = path.relative(target, runtimeRoot);
  const inside = !relative.startsWith("..") && !path.isAbsolute(relative);
  const base = inside ? `$CLAUDE_PROJECT_DIR/${relative.split(path.sep).join("/")}` : runtimeRoot;
  const python = process.platform === "win32" ? "python" : "python3";
  const command = `${python} "${base}/tools/design_knowledge/hook.py"`;
  const added: string[] = [];
  for (const [event, matcher] of HOOK_EVENTS) {
    const groups = hooks[event] ?? [];
    if (!Array.isArray(groups)) {
      throw new Error(`${settingsPath}: hooks.${event} is not an array; hooks were not installed.`);
    }
    if (JSON.stringify(groups).includes("design_knowledge/hook.py")) continue;
    hooks[event] = [...groups, { ...(matcher ? { matcher } : {}), hooks: [{ type: "command", command }] }];
    added.push(event);
  }
  return { settingsPath, added, next: `${JSON.stringify({ ...settings, hooks }, null, 2)}\n` };
}

const RULES_START = "<!-- designforge:start -->";
const RULES_END = "<!-- designforge:end -->";

/**
 * Antigravity, Codex and Cursor have no DesignForge hooks, so the rule that starts the skill
 * goes in AGENTS.md, which they read on every task. Only our marked block is ever touched.
 */
function agentRules(existing: string, skillDir: string, cli: string): string {
  const block = [
    RULES_START,
    "## Websites and interfaces: use DESIGNFORGE",
    "",
    `When you start work in this project, run \`node ${cli} update check\` once. If it says \`"required": true\`, tell the user a new DesignForge is out and offer to run its command before anything else.`,
    "",
    `For any request to make, redesign, improve or animate a website or interface, however short, first read \`${skillDir}/designforge/SKILL.md\` and follow its build loop. The user does not need to name it.`,
    "",
    `1. Start with \`node ${cli} direct --query "<the user's words>"\`.`,
    "   If any command returns `update`, tell the user first and offer to run its command.",
    "2. Ask its questions in one message, then work to the end without stopping.",
    "   For a new site or redesign, follow the forge-plan skill: references, then a section plan that passes `plan check`, then building, then a harsh review.",
    "   Other installed design skills may help, but DESIGNFORGE leads: its direction, gate and proof decide.",
    `3. Do not say the site is done until \`node ${cli} proof --root .\` passes and you have looked at the sheet image it writes.`,
    RULES_END,
  ].join("\n");
  const start = existing.indexOf(RULES_START);
  const end = existing.indexOf(RULES_END);
  if (start !== -1 && end > start) {
    return existing.slice(0, start) + block + existing.slice(end + RULES_END.length);
  }
  return `${existing.trimEnd()}${existing.trim() ? "\n\n" : ""}${block}\n`;
}

function isSameSkill(src: string, dest: string): boolean {
  try {
    return fs.readdirSync(src, { withFileTypes: true }).every((entry) => {
      if (entry.name === "__pycache__" || entry.name === ".DS_Store") return true;
      const a = path.join(src, entry.name);
      const b = path.join(dest, entry.name);
      return entry.isDirectory() ? isSameSkill(a, b) : fs.readFileSync(a).equals(fs.readFileSync(b));
    });
  } catch {
    return false;
  }
}

function previousHosts(manifestPath: string): string[] {
  try {
    const { hosts } = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as { hosts?: unknown };
    return Array.isArray(hosts) ? hosts.filter((h) => (SUPPORTED_HOSTS as readonly unknown[]).includes(h)) : [];
  } catch {
    return [];
  }
}

function readPackageVersion(): string {
  try {
    const pkgPath = path.join(PACKAGE_ROOT, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as { version?: unknown };
    return typeof pkg.version === "string" ? pkg.version : "0.1.0";
  } catch {
    return "0.1.0";
  }
}

export function listCanonicalSkills(skillsDir = path.join(PACKAGE_ROOT, ".agents", "skills")): string[] {
  if (!fs.existsSync(skillsDir)) {
    throw new Error(`Canonical skills directory not found at ${skillsDir}`);
  }
  return fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(skillsDir, d.name, "SKILL.md")))
    .map((d) => d.name)
    .sort();
}

export function installDesignforge(options: InstallOptions): InstallReport {
  const target = path.resolve(options.target);
  const sourceSkillsDir = path.join(PACKAGE_ROOT, ".agents", "skills");
  const skillNames = listCanonicalSkills(sourceSkillsDir);
  const packageVersion = readPackageVersion();

  const bundledRuntimeDir = options.runtimeDir
    ? path.resolve(options.runtimeDir)
    : path.join(target, ".designforge", "runtime");
  const runtimeCliPath =
    options.mode === "copy"
      ? path.join(bundledRuntimeDir, "dist", "cli.js")
      : path.join(PACKAGE_ROOT, "dist", "cli.js");

  if (options.hooks && !options.hosts.includes("claude")) {
    throw new Error("--hooks currently supports Claude Code only; add claude to --hosts.");
  }
  // Planned before anything is written, so a bad settings file aborts the whole install.
  const hookPlan = options.hooks
    ? planClaudeHooks(target, options.mode === "copy" ? bundledRuntimeDir : PACKAGE_ROOT)
    : null;

  let runtimeUpdated = false;
  if (options.mode === "copy") {
    const runtimeAssets = [
      { src: path.join(PACKAGE_ROOT, "dist"), dest: path.join(bundledRuntimeDir, "dist") },
      { src: path.join(PACKAGE_ROOT, "data", "design"), dest: path.join(bundledRuntimeDir, "data", "design") },
      { src: path.join(PACKAGE_ROOT, "data", "research"), dest: path.join(bundledRuntimeDir, "data", "research") },
      { src: path.join(PACKAGE_ROOT, "data", "director"), dest: path.join(bundledRuntimeDir, "data", "director") },
      { src: path.join(PACKAGE_ROOT, "data", "showpieces"), dest: path.join(bundledRuntimeDir, "data", "showpieces") },
      { src: path.join(PACKAGE_ROOT, "data", "media"), dest: path.join(bundledRuntimeDir, "data", "media") },
      { src: path.join(PACKAGE_ROOT, "data", "effects"), dest: path.join(bundledRuntimeDir, "data", "effects") },
      {
        src: path.join(PACKAGE_ROOT, "tools", "design_knowledge"),
        dest: path.join(bundledRuntimeDir, "tools", "design_knowledge"),
      },
    ];
    if (!options.dryRun) {
      fs.mkdirSync(bundledRuntimeDir, { recursive: true });
      for (const item of runtimeAssets) {
        if (!fs.existsSync(item.src)) {
          throw new Error(`Required runtime asset missing from package: ${item.src}`);
        }
        copyFilteredDir(item.src, item.dest);
      }
      const pkgSrc = path.join(PACKAGE_ROOT, "package.json");
      if (fs.existsSync(pkgSrc)) {
        fs.copyFileSync(pkgSrc, path.join(bundledRuntimeDir, "package.json"));
      }
      const manifestPath = path.join(target, ".designforge", "runtime.json");
      fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
      fs.writeFileSync(
        manifestPath,
        `${JSON.stringify(
          {
            schemaVersion: 1,
            version: packageVersion,
            mode: "copy",
            runtimeDir: path.relative(target, bundledRuntimeDir) || ".designforge/runtime",
            cliPath: path.relative(target, runtimeCliPath) || ".designforge/runtime/dist/cli.js",
            // Lets the update notice repeat this exact install.
            hosts: [...new Set([...previousHosts(manifestPath), ...options.hosts])],
            hooks: options.hooks === true,
            installedAt: new Date().toISOString(),
          },
          null,
          2,
        )}\n`,
        "utf8",
      );
      runtimeUpdated = true;
    }
  }

  const seenRoots = new Set<string>();
  const hosts: Record<string, HostInstallResult> = {};
  const linkType = process.platform === "win32" ? "junction" : "dir";

  for (const host of options.hosts) {
    const rel = HOST_SKILL_DIRS[host];
    const destRoot = path.join(target, ...rel);
    if (seenRoots.has(destRoot)) {
      hosts[host] = {
        status: "SHARED",
        destRoot,
        installed: [],
        upgraded: [],
        skipped: [],
        outdated: [],
        detail: "Shares canonical .agents/skills directory",
      };
      continue;
    }
    seenRoots.add(destRoot);

    if (!options.dryRun) {
      fs.mkdirSync(destRoot, { recursive: true });
    }

    const installed: string[] = [];
    const upgraded: string[] = [];
    const skipped: string[] = [];
    const outdated: string[] = [];

    for (const skill of skillNames) {
      const src = path.join(sourceSkillsDir, skill);
      const dest = path.join(destRoot, skill);
      const exists = fs.existsSync(dest) || isBrokenSymlink(dest);

      if (exists && !options.force) {
        skipped.push(skill);
        if (!isSameSkill(src, dest)) outdated.push(skill);
        continue;
      }

      if (!options.dryRun) {
        if (exists && options.force) {
          fs.rmSync(dest, { recursive: true, force: true });
          upgraded.push(skill);
        } else {
          installed.push(skill);
        }

        if (options.mode === "symlink") {
          fs.symlinkSync(src, dest, linkType);
        } else {
          copyFilteredDir(src, dest);
        }
      } else if (exists && options.force) {
        upgraded.push(skill);
      } else {
        installed.push(skill);
      }
    }

    hosts[host] = {
      status: "OK",
      destRoot,
      installed,
      upgraded,
      skipped,
      outdated,
    };
  }

  if (hookPlan && !options.dryRun && hookPlan.added.length > 0) {
    fs.mkdirSync(path.dirname(hookPlan.settingsPath), { recursive: true });
    fs.writeFileSync(hookPlan.settingsPath, hookPlan.next, "utf8");
  }
  const cliDisplay =
    options.mode === "copy"
      ? path.relative(target, runtimeCliPath) || ".designforge/runtime/dist/cli.js"
      : runtimeCliPath;
  const ruleHost = options.hosts.find((host) => host !== "claude");
  const rulesPath = ruleHost ? path.join(target, "AGENTS.md") : null;
  if (ruleHost && rulesPath && !options.dryRun) {
    const existing = fs.existsSync(rulesPath) ? fs.readFileSync(rulesPath, "utf8") : "";
    fs.writeFileSync(rulesPath, agentRules(existing, HOST_SKILL_DIRS[ruleHost].join("/"), cliDisplay), "utf8");
  }
  // Claude Code can run each role as its own agent; the user's own agent files are never overwritten.
  if (options.hosts.includes("claude") && !options.dryRun) {
    const from = path.join(PACKAGE_ROOT, "agents");
    const to = path.join(target, ".claude", "agents");
    fs.mkdirSync(to, { recursive: true });
    for (const file of fs.readdirSync(from)) {
      if (file.endsWith(".md") && (options.force || !fs.existsSync(path.join(to, file)))) {
        fs.copyFileSync(path.join(from, file), path.join(to, file));
      }
    }
  }
  const stale = [...new Set(Object.values(hosts).flatMap((h) => h.outdated))];

  return {
    schemaVersion: 1,
    packageVersion,
    sourceSkillsDir,
    target,
    mode: options.mode,
    dryRun: options.dryRun,
    force: options.force,
    runtime: {
      mode: options.mode === "copy" ? "bundled" : "repo-linked",
      path: options.mode === "copy" ? bundledRuntimeDir : PACKAGE_ROOT,
      cliPath: runtimeCliPath,
      updated: runtimeUpdated,
    },
    skillsCount: skillNames.length,
    hosts,
    ...(rulesPath ? { agentRules: rulesPath } : {}),
    ...(hookPlan ? { hooks: { settingsPath: hookPlan.settingsPath, added: hookPlan.added } } : {}),
    nextSteps: [
      ...(stale.length > 0
        ? [`OUTDATED skills were kept: ${stale.join(", ")}. Agents still follow the old text; re-run with --force to update.`]
        : []),
      `Run \`node ${cliDisplay} inspect --root .\` to verify standalone CLI resolution.`,
      "DesignForge checks npm for a new version once a day and reads four design galleries' public feeds every few days. Nothing about you or the project is sent. Set DESIGNFORGE_OFFLINE=1 to turn both off.",
      "Optional Python 3.10+ enables design search, creative-plan, components select, and video analysis.",
      "Existing user skills were preserved; re-run with --force only if you want to overwrite conflicting DESIGNFORGE skill folders.",
    ],
  };
}

function isBrokenSymlink(targetPath: string): boolean {
  try {
    const stat = fs.lstatSync(targetPath);
    return stat.isSymbolicLink();
  } catch {
    return false;
  }
}
