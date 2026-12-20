#!/usr/bin/env node
/**
 * Safe cross-agent skill installer for DESIGNFORGE.
 * Canonical source: <designforge-repo>/.agents/skills/
 *
 * Hosts supported:
 *   - antigravity -> <target>/.agents/skills/
 *   - codex       -> <target>/.agents/skills/
 *   - claude      -> <target>/.claude/skills/
 *   - cursor      -> <target>/.cursor/skills/
 *
 * Never overwrites existing user skills or directories.
 * Usage:
 *   node scripts/install-skills.mjs --target <project-dir> [--hosts antigravity,codex,claude,cursor] [--mode symlink|copy] [--dry-run]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const CANONICAL_SKILLS = path.join(REPO_ROOT, ".agents", "skills");

const HOST_DIRS = {
  antigravity: [".agents", "skills"],
  codex: [".agents", "skills"],
  claude: [".claude", "skills"],
  cursor: [".cursor", "skills"],
};

function parseArgs(argv) {
  const opts = {
    target: null,
    hosts: ["antigravity", "codex", "claude", "cursor"],
    mode: "symlink",
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--target" && argv[i + 1]) {
      opts.target = path.resolve(argv[++i]);
    } else if (arg === "--hosts" && argv[i + 1]) {
      opts.hosts = argv[++i]
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    } else if (arg === "--mode" && argv[i + 1]) {
      opts.mode = argv[++i].toLowerCase();
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    }
  }
  return opts;
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.target) {
    console.error("Usage: node scripts/install-skills.mjs --target <project-dir> [--hosts antigravity,codex,claude,cursor] [--mode symlink|copy] [--dry-run]");
    process.exit(2);
  }
  if (opts.mode !== "symlink" && opts.mode !== "copy") {
    console.error(`Invalid --mode "${opts.mode}". Expected symlink or copy.`);
    process.exit(2);
  }
  if (!fs.existsSync(CANONICAL_SKILLS)) {
    console.error(`Canonical skills directory not found: ${CANONICAL_SKILLS}`);
    process.exit(1);
  }

  const skillNames = fs
    .readdirSync(CANONICAL_SKILLS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(CANONICAL_SKILLS, d.name, "SKILL.md")))
    .map((d) => d.name)
    .sort();

  const seenDestRoots = new Set();
  const report = {
    source: CANONICAL_SKILLS,
    cliPath: path.join(REPO_ROOT, "dist", "cli.js"),
    target: opts.target,
    mode: opts.mode,
    dryRun: opts.dryRun,
    skillsCount: skillNames.length,
    hosts: {},
  };

  for (const host of opts.hosts) {
    const rel = HOST_DIRS[host];
    if (!rel) {
      report.hosts[host] = { status: "ERROR", detail: "Unknown host" };
      continue;
    }
    const destRoot = path.join(opts.target, ...rel);
    if (seenDestRoots.has(destRoot)) {
      report.hosts[host] = {
        status: "SHARED",
        destRoot,
        detail: "Shares canonical .agents/skills directory",
      };
      continue;
    }
    seenDestRoots.add(destRoot);

    if (!opts.dryRun) fs.mkdirSync(destRoot, { recursive: true });
    const installed = [];
    const skipped = [];

    for (const skill of skillNames) {
      const src = path.join(CANONICAL_SKILLS, skill);
      const dest = path.join(destRoot, skill);
      if (fs.existsSync(dest)) {
        skipped.push(skill);
        continue;
      }
      if (!opts.dryRun) {
        if (opts.mode === "symlink") fs.symlinkSync(src, dest, "dir");
        else copyDir(src, dest);
      }
      installed.push(skill);
    }

    report.hosts[host] = {
      status: "OK",
      destRoot,
      installed,
      skipped,
    };
  }

  console.log(JSON.stringify(report, null, 2));
}

main();
