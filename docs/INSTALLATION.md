# Cross-Agent Installation Guide

`.agents/skills/` is DESIGNFORGE's **canonical source** for all 11 skills (`designforge`, `forge-brief`, `forge-reference`, `forge-assets`, `forge-system`, `forge-components`, `forge-motion`, `forge-copy`, `forge-review`, `forge-seo`, `forge-verify`).

## Install into a Separate Target Project

```bash
# Default: symlink skills (keeps CLI, catalogs, and Python tools resolvable via ../../../dist/cli.js)
node /path/to/DESIGNFORGE/scripts/install-skills.mjs --target /path/to/your-project

# Limit to specific hosts or preview changes first
node /path/to/DESIGNFORGE/scripts/install-skills.mjs --target /path/to/your-project --hosts antigravity,claude,cursor --dry-run
```

Existing user skills in any target folder are **never overwritten** (they are reported under `skipped[]`).

## Host Paths & Discovery Matrix

| Host | Project Skill Directory | Mechanism | Status |
| --- | --- | --- | --- |
| **Antigravity** | `.agents/skills/` | Native canonical discovery | Verified locally via subagent & symlink test |
| **Codex** | `.agents/skills/` | Shared canonical directory | `UNVERIFIED` (requires live Codex host session) |
| **Claude Code** | `.claude/skills/` | Symlinks to `.agents/skills/` | `UNVERIFIED` (requires live Claude Code host session) |
| **Cursor** | `.cursor/skills/` | Symlinks to `.agents/skills/` | `UNVERIFIED` (requires live Cursor host session) |

## Locating the CLI, Catalogs, and Python Tools

When installed via symlink (`--mode symlink`), resolve the skill's **canonical realpath** before walking `../../../dist/cli.js` (some shells and Node's CLI path resolver keep the logical symlink path instead of following symlinks):

```bash
CLI="$(node -e "const fs=require('fs'),p=require('path'); console.log(p.resolve(fs.realpathSync('.agents/skills/designforge'), '../../../dist/cli.js'))")"
node "$CLI" inspect --root .
```

The CLI resolves `<repo>/data/design/` and `<repo>/tools/design_knowledge/` relative to its own real file location (`dist/cli.js`). For `--mode copy`, add the built CLI to `PATH` or invoke `node /path/to/DESIGNFORGE/dist/cli.js` explicitly.
