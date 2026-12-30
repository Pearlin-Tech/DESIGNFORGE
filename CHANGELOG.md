# Changelog

All notable changes to DESIGNFORGE are recorded here.

## 0.2.0 (not yet published)

- Update notice for agents and Claude Code sessions when npm has a newer version.
- Background scout for new gallery sites; taste learned from outcomes, feedback and shared links.
- `proof` now catches unreadable text and empty screens.
- New `forge-3d` and `forge-scout` skills; `curved-text` and `logo-menu` effects.
- Works alongside other installed design skills.
- Relicensed from Apache-2.0 to MIT.
- `plan new|check|show`, the `forge-plan` skill and seven agent roles, a library of the effects seen in shared reels; a list of component libraries with their licences.
- `page-tear`, `image-wall`, `glass` and `lightning` effects; home pages are long, with a different mechanism per section.
- Nameable 3D objects, living GPU backgrounds, `render --seconds` video, media recipes and a writing method.
- Every site type has benchmark sites and patterns to match; film sites get streaming-style rows (`rails`).
- `proof` now fails template-looking pages (repeated layouts, tiny labels, one trick, short pages) and machine-sounding copy.
- `palette` colour engine, `forge-color` and `forge-remix` skills, and the `prism` 3D showpiece (`scaffold --showpiece`).
- Questions are fitted to the request (up to eight) and pages follow the user's list (`scaffold --pages`).
- 3D models need a recorded licence in `CREDITS.md`, or `proof` fails.
- `scaffold` builds linked multi-page sites with page transitions; `proof` checks every page and dead links.
- `render` turns a scene drawn in code into an image; `hero-3d` accepts your own `scene.js`.
- Fixed: kept and removed effects were never recorded after a passing `proof`.

- Added `direct`, `scaffold`, `proof`, `research visit` and `learn`, and a much shorter main skill built around them.
- Added 14 effects (19 in total) and 12 build recipes.
- `install` for Antigravity, Codex and Cursor now adds a marked block to `AGENTS.md`.
- Fixed film and other sites being classified as hospitality because of the word "room".
- Added the question gate (`gate`) and optional Claude Code hooks (`install --hooks`).
- Added `design slop`, a detector for generic patterns and unsupplied claims.
- `install` now reports outdated skills it kept.
- Added live reference research (`research plan|add|status`) with a page probe; the gate now requires it.
- Added copy-in 3D, hover and scroll effects (`effects list|add`) and Claude Code plugin manifests.
- Reference discovery returns search links for Dribbble and Behance; Godly now points to Recent.

## Unreleased (`0.1.0` — Pre-Release Public Distribution Prep)

### Added
- **Zero-runtime-dependency TypeScript CLI** (`inspect`, `init`, `state`, `brief`, `reference`, `assets`, `design`, `system`, `components`, `review`, `seo`, `verify`, `metrics`, and standalone `install`).
- **11 canonical skills** under `.agents/skills/`: `designforge`, `forge-brief`, `forge-reference`, `forge-assets`, `forge-system`, `forge-components`, `forge-motion`, `forge-copy`, `forge-review`, `forge-seo`, `forge-verify`.
- **Optional stdlib-only Python tooling** (`tools/design_knowledge/`): catalog search, design recommendation with 5-tier precedence, project profiles (7 types + custom), curated reference discovery (Awwwards, Godly, Land-book, Dribbble, Behance, Mobbin), contextual visual audit, motion choreography planner, compact deterministic creative planner with persistent SHA-256 cache (`creative_plan.py`), and optional FFmpeg/ffprobe video analysis (`video_analyze.py`).
- **Standalone npm `install` command** bundling compiled CLI, canonical skills, Python tools, and design catalogs into target projects for Antigravity, Codex, Claude Code, and Cursor while preserving existing user skills.
- **Verification & fidelity tooling**: zero-dependency headless Chrome CDP verifier (`verify browser` with `pinned-chapters`, `continuous-scrub`, overflow, images, interactions, reduced motion) and separated `traceability` / `functionalVerification` / `visualReview` reference comparison.
- **Durable examples** under `examples/`: `cala-solene`, `tomas-vela`, `kuro-architecture`, `nocturne-foundry`, `scrub-atelier`, `motion-3d-lab`, and isolated React 19 + R3F WebGL 2 `studio-lab`.
- **Public project documentation**: `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `PRIVACY.md`, `THIRD_PARTY_NOTICES.md`, `LICENSE` (MIT template pending owner approval), `docs/INSTALLATION.md`, and `docs/RELEASE-HANDOFF.md`.

### Known Limitations
- Live host discovery & interactive popup tests in fresh **Codex**, **Claude Code**, and **Cursor** sessions remain `UNVERIFIED` pending external testing.
- Production **Lighthouse** CLI scores and paired with/without token-efficiency telemetry remain pending.
