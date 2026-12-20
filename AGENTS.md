# AGENTS.md — DESIGNFORGE Development Instructions

Shared instructions for coding agents contributing to this repository (Antigravity, Codex, Claude Code, Cursor).

## Architecture Rules

- **Root CLI must keep zero runtime npm dependencies.** Only `devDependencies` (`typescript`, `@types/node`) belong in root `package.json`.
- **Python tooling (`tools/design_knowledge/`) is optional and standard-library only.** Core CLI commands (`inspect`, `init`, `state`, `brief`, `reference get/update/compare`, `assets`, `system`, `review`, `seo`, `verify`) must continue working when Python is unavailable.
- **Canonical skills live in `.agents/skills/`.** Never edit generated/symlinked copies in other projects; edit `.agents/skills/<name>/` here.
- **Keep `examples/studio-lab/` isolated.** Do not hoist React, Motion, Lenis, Three.js, or React Three Fiber into the root `package.json`.
- **Preserve honest verification.** Never mark inaccessible references as inspected, static screenshots as animation timing evidence, or unverified host tests as `PASS`.

## Common Commands

```bash
npm run typecheck     # TypeScript strict check
npm run build         # Compile src/ -> dist/
npm run test          # Build + Node test runner (TS tests)
npm run test:python   # Python unittest suite (stdlib only)
npm run test:all      # Run both TS and Python suites
npm pack --dry-run    # Inspect distributable npm package contents
```

## Change Checklist

1. Run `npm run typecheck && npm run test:all` after modifying `src/`, `tools/`, `data/`, or `.agents/skills/`.
2. Update `docs/ARCHITECTURE.md` or `docs/INSTALLATION.md` when CLI flags or install behavior change.
3. Keep PRs focused; do not commit local planning files listed in `.gitignore`, `node_modules/`, `dist/`, or `*.tgz`.
