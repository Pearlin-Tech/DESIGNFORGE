# DESIGNFORGE

Local-first skill and CLI framework for planning, briefing, analyzing references, recommending design patterns, and verifying web and frontend work across coding agents (Antigravity, Codex, Claude Code, and Cursor).

> **Current status:** Pre-release public distribution (`0.1.0`, Apache License 2.0, **not yet published to npm**). Includes 11 canonical skills (`designforge`, `forge-brief`, `forge-reference`, `forge-assets`, `forge-system`, `forge-components`, `forge-motion`, `forge-copy`, `forge-review`, `forge-seo`, `forge-verify`), a zero-runtime-dependency TypeScript CLI (including standalone `install`), headless Chrome CDP verification with screenshots, CSS custom-property generation, and optional stdlib-only Python tooling (catalog search, recommendations, profiles, visual audit, motion planning, compact creative planning with SHA-256 caching, and FFmpeg/ffprobe video analysis). See [LICENSE](./LICENSE), [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md), [PRIVACY.md](./PRIVACY.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/INSTALLATION.md](./docs/INSTALLATION.md), and [docs/RELEASE-HANDOFF.md](./docs/RELEASE-HANDOFF.md).

## Requirements

- Node.js `>=22.0.0` (verified locally on Node `v24.14.0`)
- npm
- Zero runtime npm dependencies (dev dependencies: `typescript`, `@types/node`)
- **Optional:** Python `3.10+` (standard library only) for `design search`, `design recommend`, `design profile`, `design audit`, `design motion-plan`, `design creative-plan`, `components select`, `reference discover`, and `reference analyze-video`. Verified locally on `Python 3.15.0a3` (alpha); core `inspect`, `init`, `state`, `brief`, `reference get/update/compare`, `assets`, `system`, `review`, `seo`, and `verify` commands work without Python.
- **Optional:** Local Google Chrome/Chromium for `verify browser`, `lighthouse` CLI for `verify lighthouse`, and `ffmpeg`/`ffprobe` for `reference analyze-video`.

## Installation & Build

Once published publicly to npm:

```bash
npx @pearlin/designforge@latest install
```

From this repository (local checkout):

```bash
npm install
npm run typecheck
npm run build
npm run test          # TypeScript tests only (no Python required)
npm run test:python   # Python catalog & tooling tests (requires python3)
npm run test:all      # Both suites
```

Install into a separate user project (default `--mode copy` bundles `dist/`, `data/design/`, and `tools/design_knowledge/` into `<target>/.designforge/runtime/` so installed skills keep working after `npx` exits):

```bash
node /path/to/DESIGNFORGE/dist/cli.js install --target /path/to/your-project
```

See [docs/INSTALLATION.md](./docs/INSTALLATION.md) for `--hosts`, `--mode symlink`, `--dry-run`, `--force`, and host directory paths.

## CLI Usage

All commands accept `--root <project-path>` (default: current directory). Output is JSON on `stdout` and diagnostics on `stderr`. Exit codes: `0` success, `1` runtime/validation/state error, `2` invalid CLI usage.

```bash
# Inspect framework, scripts, design files, and state/brief/references status
node dist/cli.js inspect --root /path/to/project

# Phased workflow state (.designforge/STATE.json)
node dist/cli.js init --root /path/to/project [--mode <direct|compact|phased>]
node dist/cli.js state get --root /path/to/project
node dist/cli.js state update --root /path/to/project --file /tmp/next-state.json

# Reference records (.designforge/REFERENCES.json) & discovery links
node dist/cli.js reference get --root /path/to/project
node dist/cli.js reference update --root /path/to/project --file /tmp/next-refs.json
node dist/cli.js reference discover --industry portfolio --audience "creative directors" --style "dark editorial" --aspects "layout,typography,art-direction,motion" [--limit 4] [--python <bin>]

# Visual asset plan (.designforge/ASSETS.json)
node dist/cli.js assets get --root /path/to/project
node dist/cli.js assets update --root /path/to/project --file /tmp/next-assets.json

# Vision brief (.designforge/BRIEF.json)
node dist/cli.js brief get --root /path/to/project
node dist/cli.js brief update --root /path/to/project --file /tmp/next-brief.json

# Local design catalog search, recommendations & project profiles (optional Python 3.10+)
node dist/cli.js design search --query "boutique hotel editorial" --root /path/to/project [--domains typography,motion] [--limit 3] [--budget low|standard] [--allow-paid] [--python <bin>]
node dist/cli.js design recommend --root /path/to/project [--query "text"] [--types <csv>] [--limit 2] [--budget low|standard] [--allow-paid] [--python <bin>]
node dist/cli.js design profile [--root /path/to/project] [--query "text"] [--types <csv>] [--python <bin>]

# Design system tokens & CSS export (.designforge/DESIGN_SYSTEM.json)
node dist/cli.js system get --root /path/to/project
node dist/cli.js system update --root /path/to/project --file /tmp/next-system.json
node dist/cli.js system css --root /path/to/project [--out /path/to/tokens.css] [--force]

# Component & motion selection (optional Python 3.10+)
node dist/cli.js components select --root /path/to/project [--query "text"] [--category <cat>] [--limit 2] [--budget low|standard] [--allow-paid] [--python <bin>]

# Quality, SEO, fidelity, browser verification & efficiency
node dist/cli.js review code --root /path/to/project
node dist/cli.js seo check --root /path/to/project [--entry index.html] [--site-url https://domain]
node dist/cli.js reference compare --root /path/to/project [--verify-report report.json]
node dist/cli.js verify browser --root /path/to/project [--entry index.html] [--out-dir shots] [--chrome <path>] [--skip-browser]
node dist/cli.js verify lighthouse --root /path/to/project [--entry index.html] [--out lh.json] [--baseline prev.json]
node dist/cli.js metrics summary --root /path/to/project
```

Keep temporary JSON files for `update --file` outside `.designforge/` and delete them after success.

Core record guarantees:
- **State (`STATE.json`):** New phases start as `pending` or `in_progress`; `completed` phases require ≥1 acceptance criterion, all `PASS` with non-empty `evidence`.
- **References (`REFERENCES.json`):** 15 whole-experience aspects; `unavailable` sources disallow invented observations and require `inspectionMethod: "none"` + ≥1 reason; screenshots cannot use `video-frames`, videos cannot use `image-read`. `reference discover` always returns `inspected: false`.
- **Assets (`ASSETS.json`):** Optional structured `artDirection` visual brief fields; `missing` requires `locator: null` + prompt; `ai-generated` requires `locator`, `prompt`, and `depictsRealSubject: false`; `referenceIds` are cross-checked against `REFERENCES.json`.
- **Profiles & Precedence:** `design profile` covers `portfolio`, `saas`, `ecommerce`, `hospitality`, `agency`, `dashboard`, `editorial`, mixed categories, and `custom` fallback with clarifying questions. `design recommend` applies 5-tier precedence (developer requirements > supplied references > existing conventions > discovered inspiration > catalog/profile defaults).
- **Brief (`BRIEF.json`) ↔ References:** `draft` briefs allow unresolved IDs / mismatches / pending conflicts with warnings; `confirmed` briefs reject cross-file drift from either side.

## Skills

```text
.agents/skills/
├── designforge/                # Main router: inspect -> discover/reference -> brief -> assets -> recommend -> system -> components/motion -> state -> verify
│   ├── SKILL.md
│   └── references/
│       ├── workflow.md
│       └── verification.md
├── forge-brief/                # Selective interview, directions, BRIEF.json updates
│   ├── SKILL.md
│   └── references/
│       └── directions.md
├── forge-reference/            # Curated discovery, 15-aspect screenshot/URL/video analysis, attribution, conflicts, REFERENCES.json
│   ├── SKILL.md
│   └── references/
│       └── extraction.md
├── forge-assets/               # Image/stock/AI asset planning, prompts, provenance, anti-fabrication, ASSETS.json
│   ├── SKILL.md
│   └── references/
│       └── asset-schema.md
├── forge-system/               # Semantic design tokens, contrast checks, page overrides, CSS export
│   └── SKILL.md
├── forge-components/           # Compatible component selection, licensing, dependency reuse, fallbacks
│   └── SKILL.md
├── forge-motion/               # Motion planning, reduced-motion, touch behavior, performance budgets
│   └── SKILL.md
├── forge-review/               # Functional code review & bounded 3-round repair loop
│   └── SKILL.md
├── forge-seo/                  # Practical SEO, metadata, headings, links, JSON-LD honesty
│   └── SKILL.md
└── forge-verify/               # Headless Chrome CDP verification, screenshots, fidelity & Lighthouse
    └── SKILL.md
```

## Using DESIGNFORGE From Another Project

Build the CLI inside this repository first (`npm run build`), keeping `dist/`, `data/design/`, and `tools/design_knowledge/` intact:

1. **Recommended — global `npm link` (works with symlinks or copies):**
   ```bash
   cd /path/to/DESIGNFORGE
   npm link
   ```
   This puts `designforge` on `PATH` and keeps Python catalog resolution pointed at this repo. You can then link or copy all seven skill folders (`designforge`, `forge-brief`, `forge-reference`, `forge-assets`, `forge-system`, `forge-components`, `forge-motion`) into the target project (or global host skill directory). Refresh copies after updating.

2. **Without `npm link` — symlink all seven skills:**
   ```bash
   mkdir -p /path/to/target-project/.agents/skills
   for s in designforge forge-brief forge-reference forge-assets forge-system forge-components forge-motion forge-review forge-seo forge-verify; do
     [ -e "/path/to/target-project/.agents/skills/$s" ] || ln -s "/path/to/DESIGNFORGE/.agents/skills/$s" "/path/to/target-project/.agents/skills/$s"
   done
   ```
   Do **not** copy skill folders without `npm link`, or the relative `../../../dist/cli.js` path will not find the CLI.

3. **Explicit CLI path fallback:**
   Run `node /path/to/DESIGNFORGE/dist/cli.js <command> --root /path/to/target-project`.

## Host Setup & Compatibility

| Host | Skill Path | Setup | Status |
| --- | --- | --- | --- |
| **Antigravity** (primary) | `.agents/skills/<name>/` or `~/.gemini/config/skills/` | Native discovery | Workspace catalog & fresh blind subagent tests passed; standalone external chat UI unverified |
| **OpenAI Codex** | `.agents/skills/<name>/` or `~/.agents/skills/` | Native discovery | `UNVERIFIED` — not tested in Codex |
| **Claude Code** | `.claude/skills/<name>/` or `~/.claude/skills/` | Non-overwriting symlink (below) | `UNVERIFIED` — not tested in Claude Code |

### Claude Code non-overwriting links

```bash
mkdir -p .claude/skills
for s in designforge forge-brief forge-reference forge-assets forge-system forge-components forge-motion forge-review forge-seo forge-verify; do
  [ -e ".claude/skills/$s" ] || ln -s "../../.agents/skills/$s" ".claude/skills/$s"
done
```

On Windows (or if symlinks are disabled), copy all seven folders into `.claude/skills/`, run `npm link` in DESIGNFORGE so `designforge` stays on `PATH`, and re-copy after updates.

## Documentation

- [plan.md](./plan.md) — full product vision
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — current layers, data flow, and boundaries
- [docs/ROADMAP.md](./docs/ROADMAP.md) — milestone checklist
- [docs/FOUNDATION.md](./docs/FOUNDATION.md) — CLI and state foundation decisions
- [docs/REFERENCE-PLAN.md](./docs/REFERENCE-PLAN.md) — vision brief and reference contracts
- [docs/DESIGN-KNOWLEDGE-PLAN.md](./docs/DESIGN-KNOWLEDGE-PLAN.md) — Python catalog and motion source rules
- [docs/DISCOVERY-AND-ASSETS.md](./docs/DISCOVERY-AND-ASSETS.md) — reference discovery platform limits and visual asset planning rules
# DESIGNFORGE
