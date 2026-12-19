# DESIGNFORGE architecture

## Current layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Agent instructions | `.agents/skills/{designforge,forge-brief,forge-reference,forge-assets,forge-system,forge-components,forge-motion}/` | Main router plus focused briefing, reference discovery/analysis, visual asset planning, design system, component selection, and motion guidance. |
| CLI | `src/cli.ts`, `src/inspect.ts` | Inspect project hints (including top-level `installedDependencies` and record status) and expose `state`, `brief`, `reference` (`get`, `update`, `discover`), `assets`, `design` (`search`, `recommend`, `profile`), `system`, and `components` commands. |
| Project records | `src/state.ts`, `src/brief.ts`, `src/reference.ts`, `src/assets.ts`, `src/designSystem.ts` | Validate and persist `.designforge/STATE.json`, `BRIEF.json`, `REFERENCES.json` (15 whole-experience aspects), `ASSETS.json` (structured `artDirection` visual brief, provenance & anti-fabrication rules), and `DESIGN_SYSTEM.json` with cross-file consistency checks, WCAG `#hex` contrast checks, and safe `--df-*` CSS export. |
| Design & component bridge | `src/designKnowledge.ts`, `tools/design_knowledge/{search,recommend,profiles,components,discover}.py` | Pass versioned JSON requests to Python (stdlib only) for deterministic ranking, project-type profiling (`portfolio`, `saas`, `ecommerce`, `hospitality`, `agency`, `dashboard`, `editorial`, mixed, `custom`), 5-tier decision precedence, framework/budget/license-gated component selection, and honest reference-discovery link ranking (`inspected: false`). Core CLI records work without Python. |
| Design & component catalogs | `data/design/{typography,layouts,palettes,motion,components,discovery_sources,project_profiles}.json` | Original guidance, 7 project profiles + custom fallback, curated component registry (`verified_component` vs. `source_pointer`), and permitted reference-discovery catalog covering Awwwards, Godly, Land-book, Dribbble, Behance, and Mobbin with access limits and manual fallbacks. |
| Tests | `tests/` | CLI/record/CSS/assets/profiles/component bridge tests, skill contract tests (all 7 skills), and Python search/recommend/profiles/components/discover tests. |

The agent interprets the developer's vision and actual reference material. The CLI validates records, exports tokens, and ranks catalog and discovery entries. It does not scrape external websites, view images or videos, generate images, auto-install external packages, run SEO audits, or measure Lighthouse on its own.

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
