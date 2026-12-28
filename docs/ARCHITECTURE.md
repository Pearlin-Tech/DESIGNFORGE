# DESIGNFORGE architecture

## Current layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Agent instructions | `.agents/skills/{designforge,forge-brief,forge-reference,forge-assets,forge-system,forge-components,forge-motion,forge-copy,forge-review,forge-seo,forge-verify}/` | Canonical source for main router plus focused briefing, reference discovery/analysis, visual asset planning, design system, component selection, motion, copy guidance, functional review, SEO, and browser/fidelity/Lighthouse verification. Cross-agent installer: `scripts/install-skills.mjs` (see `docs/INSTALLATION.md`). |
| CLI | `src/cli.ts`, `src/inspect.ts` | Inspect project hints (including top-level `installedDependencies` and record status) and expose `state`, `brief`, `reference` (`get`, `update`, `discover`, `compare`, `analyze-video`), `assets`, `design` (`search`, `recommend`, `profile`, `audit`, `motion-plan`, `creative-plan`), `system`, `components`, `review`, `seo`, `verify` (`browser`, `lighthouse`), and `metrics` commands. |
| Project records | `src/state.ts`, `src/brief.ts`, `src/reference.ts`, `src/assets.ts`, `src/designSystem.ts` | Validate and persist `.designforge/STATE.json`, `BRIEF.json`, `REFERENCES.json` (15 whole-experience aspects), `ASSETS.json` (structured `artDirection` visual brief, provenance & anti-fabrication rules), and `DESIGN_SYSTEM.json` with cross-file consistency checks, WCAG `#hex` contrast checks, and safe `--df-*` CSS export. |
| Quality & verification | `src/verify.ts`, `src/fidelity.ts`, `src/review.ts`, `src/seo.ts`, `src/lighthouse.ts`, `src/metrics.ts` | Zero-dependency headless Chrome CDP runner (desktop/tablet/mobile PNG screenshots, overflow, typography, image crop drift, interactions, scroll/reduced motion, and sequence checks including `pinned-chapters` requiring both image and text state changes), assigned-aspect reference-fidelity comparison, static functional code review, practical SEO checks, Lighthouse runner with disk payload breakdown, and honest efficiency reporting. |
| Durable examples | `examples/{cala-solene,tomas-vela,motion-3d-lab,studio-lab}/` | Reference-driven showcase builds: `cala-solene` (full-bleed cinematic hospitality + pinned scroll narrative), `tomas-vela` (project-led editorial Index with live hover preview, substantial case-study dialogs, contact journey, + optional `Orbit` toggle), `motion-3d-lab` (zero-dep procedural 3D fallback showcase), and `studio-lab` (isolated React 19 + Vite + TypeScript app integrating `motion`, `lenis`, React Bits `BlurText`, and real `three` / `@react-three/fiber` with clean WebGL fallback; zero runtime deps added to root CLI). |
| Design & component bridge | `src/designKnowledge.ts`, `tools/design_knowledge/{search,recommend,profiles,components,discover,visual_audit,motion_plan}.py` | Pass versioned JSON requests to Python (stdlib only) for deterministic ranking, project-type profiling (`portfolio`, `saas`, `ecommerce`, `hospitality`, `agency`, `dashboard`, `editorial`, mixed, `custom`), 5-tier decision precedence, framework/budget/license-gated component selection, contextual source-level design audit prompts (`renderedReview: "UNVERIFIED"`), motion choreography planning + image crop-suitability checks, and honest reference-discovery link ranking (`inspected: false`). Core CLI records work without Python. |
| Design & component catalogs | `data/design/{typography,layouts,palettes,motion,components,discovery_sources,project_profiles}.json` | Original guidance including non-generic architectural compositions (`layout-fullbleed-cinematic-editorial`, `layout-circular-orbital-gallery`, `layout-oversized-typographic-poster`, `layout-pinned-scroll-narrative`), motion choreography specs (`trigger`, `targets`, `sequence`, `durationInferred`, `easing`, `reducedMotionFallback`, `touchAlternative`), 7 project profiles + custom fallback, curated component registry (`verified_component` vs. `source_pointer`), and permitted reference-discovery catalog covering Awwwards, Godly, Land-book, Dribbble, Behance, and Mobbin. |
| Tests | `tests/` | CLI/record/CSS/assets/profiles/component/quality bridge tests, skill contract tests (all 10 skills), and Python search/recommend/profiles/components/discover tests. |

The agent interprets the developer's vision and actual reference material. The CLI validates records, exports tokens, ranks catalog/discovery entries, drives local headless Chrome CDP for screenshots and runtime checks, and runs static review/SEO/payload audits. It does not scrape external websites, generate images itself, auto-install external packages, or fabricate Lighthouse scores/token telemetry when unavailable.

## Data flow

1. Run `inspect` (framework, scripts, `installedDependencies`, design files, existing record validity) and choose `direct`, `compact`, or `phased` mode.
2. Optionally call `reference discover` for curated links with limitations and manual fallbacks (`inspected: false`), then record observed traits across up to 15 whole-experience aspects, assumptions, attribution, conflicts, and unknowns in `REFERENCES.json` (`forge-reference`).
3. Capture goals, brand locks, directions, missing assets, and reference links in `BRIEF.json` (`forge-brief`).
4. Plan imagery, structured `artDirection` visual brief (`visualConcept`, `framing`, `materials`, `colorPalette`, `responsiveCrop`, `provider`), alt text, usage rights, prompts, provenance, and `depictsRealSubject` flags in `ASSETS.json` (`forge-assets`).
5. Run `design profile` and `design recommend` for project-aware guidance, explicit 5-tier decision precedence (`developer-requirements` > `developer-references` > `existing-conventions` > `discovered-inspiration` > `original-recommendations`), and traceable typography, layout, palette, and motion candidates.
6. Save semantic tokens, reference-linked decisions, brand preservation, contrast checks, and page overrides in `DESIGN_SYSTEM.json` and export `tokens.css` (`forge-system`).
7. Call `components select` (`forge-components` / `forge-motion`) to pick compatible, properly licensed components or zero-dep fallbacks honoring motion preference, existing dependencies, and performance budgets.
8. Persist phased progress and verification evidence in `STATE.json`, then verify rendered output when browser tools are available.

## Design decisions

- TypeScript owns the CLI, persistent records, cross-file checks, contrast math, and CSS generation. Python (stdlib only) owns local catalog search, recommendations, reference discovery ranking, and component selection.
- Every discovery result returns `inspected: false`; platforms with restricted APIs or anti-scraping terms (Dribbble, Behance, Mobbin, Awwwards, Godly, Land-book) remain manual/browse links with attribution notes and manual screenshot/clip fallbacks.
- `ASSETS.json` enforces `depictsRealSubject: false` on `ai-generated` assets, requires a `prompt` on `missing` and `ai-generated` entries, cross-checks `referenceIds` against `REFERENCES.json`, and supports optional provider-independent `artDirection` brief fields (including optional Nano Banana provider metadata and manual prompts).
- Recommendation precedence is enforced explicitly: Tier 1 explicit developer/brand locks > Tier 2 supplied references > Tier 3 existing project conventions > Tier 4 discovered inspiration (`inspected: false`) > Tier 5 original profile/catalog suggestions.
- Every component entry distinguishes `verified_component` (documented install command/URL) from `source_pointer` (verify item URL, dependencies, and license before use). Paid packs are deferred unless entitlement is established.
- References carry observations and uncertainty. Screenshots cannot establish animation timing; `timingSource: "observed-video"` requires a `video` reference inspected via `video-frames`.
- Host-specific discovery and installation need real smoke tests in Claude Code and Codex (currently `UNVERIFIED`).

## Question gate and hooks

`tools/design_knowledge/pipeline.py` derives the open questions from `.designforge/BRIEF.json`. `hook.py` applies them to Claude Code events, installed by `install --hooks`:

| Event | Effect |
|---|---|
| `UserPromptSubmit` | Turns the gate on for a new-site request, records the user's words, adds the current status |
| `SessionStart` | Restores the status after startup, resume or compaction |
| `PreToolUse` (`Write`, `Edit`, `MultiEdit`) | Denies UI file writes while questions are open or a checkpoint is due |
| `PostToolUse` | Counts UI edits; records `AskUserQuestion` answers |
| `Stop` | Blocks once if edited files contain unsupported claims or placeholder content |

Limits: files written through shell commands are not intercepted. The check on `source: "user"` is a word-overlap test, and any numeric option reply or delegation phrase satisfies it, so it catches invented answers but is not proof. Codex, Cursor and Antigravity get the skill instructions only. `design slop` is a source heuristic and does not replace looking at the rendered page.

Ready-made effects live in `data/effects/` and are copied by `effects add` (`tools/design_knowledge/effects.py`).

## Live reference research

After the questions, the gate holds UI writes until `.designforge/RESEARCH.json` has two live sites per planned aspect, or the user says to skip research. The agent does the browsing with its own tools; `research.py` plans sources, rejects gallery pages and findings without a `data/research/probe.js` result from the same host. The probe result is supplied by the agent, so this deters shortcuts and is not proof of a visit.

## Build loop

| Command | Code | Role |
|---|---|---|
| `direct` | `direct.py`, `data/director/director.json` | Subject, look, effects, references, questions, lessons in about 1k tokens |
| `scaffold` | `scaffold.py` | Composes a page from effect blocks. Unfilled `data-df-slot` text and missing images make `proof` fail |
| `proof` | `src/look.ts`, `proof.js`, `proof.py` | Desktop, phone and reduced-motion views run in parallel in one Chrome; scroll positions land on one image |
| `research visit` | `src/look.ts`, `probe.js` | The same runner on a live reference site; measurements come from the CLI, not the agent |
| `learn` | `lessons.py` | `~/.designforge/lessons.json` (or `DESIGNFORGE_HOME`), most repeated first |

`install` for Antigravity, Codex or Cursor adds a marked block to the project's `AGENTS.md` that starts the skill for any website request. Those hosts are instructed, not forced: only Claude Code has enforcing hooks.

## Learning and upkeep

| Part | Code | Notes |
|---|---|---|
| Background scout and update check | `src/background.ts` | Detached process, no model. Stores only addresses, tags and a version number |
| Taste | `taste.py` | Outcomes on passing `proof`, wish counts from feedback, saved references; `direct` reads all three |
| Partner skills | `partners.py` | Sorts other installed skills into fixed supporting jobs; DesignForge's rules win |
| Pixel checks | `src/readability.ts` | Text contrast over the real background, and empty screens |

Nothing here edits DesignForge's own code or skills. "Self-improving" means the next project reads what earlier ones recorded.

## Multi-page sites

`scaffold` writes one file per entry in the subject's `pages` (home, catalog, story, contact), each composed differently, with shared navigation and cross-document view transitions. `proof` crawls local links from `index.html` (`src/site.ts`), checks each page, and reports links that are broken or go nowhere.
