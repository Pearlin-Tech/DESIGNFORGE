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
}

export interface HostInstallResult {
  status: "OK" | "SHARED";
  destRoot: string;
  installed: string[];
  upgraded: string[];
  skipped: string[];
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

  let runtimeUpdated = false;
  if (options.mode === "copy") {
    const runtimeAssets = [
      { src: path.join(PACKAGE_ROOT, "dist"), dest: path.join(bundledRuntimeDir, "dist") },
      { src: path.join(PACKAGE_ROOT, "data", "design"), dest: path.join(bundledRuntimeDir, "data", "design") },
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

    for (const skill of skillNames) {
      const src = path.join(sourceSkillsDir, skill);
      const dest = path.join(destRoot, skill);
      const exists = fs.existsSync(dest) || isBrokenSymlink(dest);

      if (exists && !options.force) {
        skipped.push(skill);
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
    };
  }

  const cliDisplay =
    options.mode === "copy"
      ? path.relative(target, runtimeCliPath) || ".designforge/runtime/dist/cli.js"
      : runtimeCliPath;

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
    nextSteps: [
      `Run \`node ${cliDisplay} inspect --root .\` to verify standalone CLI resolution.`,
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
