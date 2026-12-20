# Installation Guide

`.agents/skills/` is DESIGNFORGE's canonical source for all 11 skills (`designforge`, `forge-brief`, `forge-reference`, `forge-assets`, `forge-system`, `forge-components`, `forge-motion`, `forge-copy`, `forge-review`, `forge-seo`, `forge-verify`).

## Option 1 — Standalone Install (Recommended for User Projects)

Once published publicly to npm:

```bash
npx @pearlin/designforge@latest install
```

From a local checkout or tarball before publishing:

```bash
# Install into a target project (default: --mode copy, all 4 hosts)
node /path/to/DESIGNFORGE/dist/cli.js install --target /path/to/your-project

# Limit hosts or preview without modifying disk
node /path/to/DESIGNFORGE/dist/cli.js install --target /path/to/your-project --hosts antigravity,claude,cursor --dry-run

# Upgrade conflicting DESIGNFORGE skill folders (never touches unrelated user skills)
node /path/to/DESIGNFORGE/dist/cli.js install --target /path/to/your-project --force
```

`--mode copy` (the default) copies the compiled CLI, design catalogs, and Python tools into `<target>/.designforge/runtime/` and records `.designforge/runtime.json`, so installed skills continue working even after the temporary `npx` process exits.

## Option 2 — Symlink Install (Local Development)

```bash
node /path/to/DESIGNFORGE/dist/cli.js install --target /path/to/your-project --mode symlink
```

Symlinks (directory junctions on Windows) point directly at the local DESIGNFORGE checkout. When resolving the CLI manually from a symlinked skill path, follow symlinks via `fs.realpathSync`:

```bash
CLI="$(node -e "const fs=require('fs'),p=require('path'); console.log(p.resolve(fs.realpathSync('.agents/skills/designforge'), '../../../dist/cli.js'))")"
node "$CLI" inspect --root .
```

## Supported Host Directories

| Host | Project Skill Directory | Mechanism | Live Host Status |
| --- | --- | --- | --- |
| **Antigravity** | `.agents/skills/` | Native canonical discovery | Verified locally (`ask_question` + skill execution) |
| **Codex** | `.agents/skills/` | Shared canonical directory | `UNVERIFIED` (requires live Codex session) |
| **Claude Code** | `.claude/skills/` | Copy or symlink | `UNVERIFIED` (requires live Claude Code session) |
| **Cursor** | `.cursor/skills/` | Copy or symlink | `UNVERIFIED` (requires live Cursor session) |

## Repeat Installs & Existing Skills

- Existing unrelated user skills are **never** modified or removed.
- Existing skill folders with matching names are **skipped** unless `--force` is passed.
- In `--mode copy`, re-running `install` refreshes `.designforge/runtime/` cleanly.
