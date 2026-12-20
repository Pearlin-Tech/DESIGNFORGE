# CLAUDE.md — Claude Code Project Guidance

Follow the shared repository rules in [AGENTS.md](./AGENTS.md).

## Key Locations

- `src/` — Zero-runtime-dependency TypeScript CLI (compiled to `dist/cli.js`).
- `tools/design_knowledge/` — Optional stdlib-only Python modules for catalogs, recommendations, creative planning, visual audit, motion planning, and video analysis.
- `data/design/` — Original JSON catalogs (typography, layouts, palettes, motion, components, project profiles, discovery sources).
- `.agents/skills/` — Canonical skill definitions (11 skills).
- `examples/` — Durable showcase projects (`cala-solene`, `tomas-vela`, `kuro-architecture`, `nocturne-foundry`, `scrub-atelier`, `motion-3d-lab`, and isolated React app `studio-lab`).

## Verification

Before reporting completion, run:

```bash
npm run typecheck && npm run test:all
```

When polishing `README.md`, rely strictly on verified commands and statuses in `docs/INSTALLATION.md`, `docs/RELEASE-HANDOFF.md`, and `THIRD_PARTY_NOTICES.md`. Do not claim npm publication or live host verification without recorded evidence.
