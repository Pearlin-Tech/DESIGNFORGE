# DESIGNFORGE roadmap

## Milestone 1 — Foundation

- [x] Main planning instructions, CLI, persisted state and automated tests.
- [x] Brief and reference record validation, including cross-file checks.
- [x] Local Python design catalog and recommendation bridge.
- [x] Connect briefing and reference workflows to the main instructions and design recommendations.
- [x] Update installation guidance for Python and the complete set of files.
- [ ] Verify a complete example project with live browser rendering and fresh-session discovery in all three hosts (Antigravity subagent checks passed; Chrome remote debugging, Claude Code, and Codex remain `UNVERIFIED`).
- [ ] Test stable Python versions (3.10–3.13) and supported operating systems (verified locally on `Python 3.15.0a3` alpha on macOS).

## Milestone 2 — Design and components

- [x] Generate reusable semantic design tokens (`DESIGN_SYSTEM.json`), WCAG `#hex` contrast checks, page overrides, and `--df-*` CSS export (`forge-system`).
- [x] Add curated component registry (`data/design/components.json`), `components select` CLI bridge, `forge-components`, and `forge-motion` with `verified_component` vs. `source_pointer`, licensing, dependency reuse, framework compatibility, paid-source deferral, touch, and reduced-motion rules.
- [x] Build restrained hotel and expressive portfolio example sites using the saved records (static/contrast checks passed; live browser rendering `UNVERIFIED` without Chrome remote debugging).
- [x] Implement curated reference discovery (`data/design/discovery_sources.json`, `tools/design_knowledge/discover.py`, `reference discover`) covering Awwwards, Godly, Land-book, Dribbble, Behance, and Mobbin with honest `inspected: false`, ToS limits, attribution, and manual fallback.
- [x] Extend `REFERENCES.json` to 15 whole-experience aspects (`photography`, `art-direction`, `scroll`, `responsive`, `reduced-motion` added).
- [x] Add visual asset planning (`ASSETS.json`, `src/assets.ts`, `forge-assets`) enforcing prompt, provenance, license, `referenceIds`, and `depictsRealSubject: false` on AI-generated imagery; prove it with an expressive portfolio v2 example using 3 generated abstract studio art studies (live browser verification `UNVERIFIED` without Chrome remote debugging).
- [x] Add project-aware profiles (`data/design/project_profiles.json`, `tools/design_knowledge/profiles.py`, `design profile`) for `portfolio`, `saas`, `ecommerce`, `hospitality`, `agency`, `dashboard`, `editorial`, mixed categories, and `custom` fallback with clarifying questions.
- [x] Enforce explicit 5-tier decision precedence in `design recommend` (`developer-requirements` > `developer-references` > `existing-conventions` > `discovered-inspiration` > `original-recommendations`) with per-recommendation `precedenceTier`, `overridesGeneric`, and `rationale`, plus `video-frames` vs. static-screenshot honesty.
- [x] Extend `ASSETS.json` with optional structured `artDirection` brief fields (`summary`, `mood`, `avoid`, `providerStrategy`, `visualConcept`, `framing`, `materials`, `colorPalette`, `responsiveCrop`, `provider`) supporting provider-independent generation (optional Nano Banana when authorized) and manual prompt fallback; prove with contrasting restrained boutique hotel (`hospitality` + `subtle`) and expressive portfolio (`portfolio` + `standard`) examples (live browser rendering `UNVERIFIED` without Chrome remote debugging).
- [ ] Add live external registry installation verification on a React/Next.js sample project.
- [ ] Connect copy guidance (`forge-copy`) and verify rendered desktop and mobile examples in Chrome.

## Milestone 3 — Quality and SEO

- [ ] Add functional code review and bounded verification workflows.
- [ ] Add page-level SEO checks and production-preview Lighthouse measurements.
- [ ] Compare actual results before and after changes, including unavailable checks.

## Milestone 4 — Release

- [ ] Test clean installation and end-to-end workflows in Antigravity, Claude Code and Codex.
- [ ] Verify distribution includes the CLI, catalogs, Python tools and instructions.
- [ ] Benchmark quality and token usage against equivalent tasks without DESIGNFORGE.
- [ ] Publish examples and release documentation.

See [plan.md](../plan.md) for the original product vision and [architecture](./ARCHITECTURE.md) for the current implementation boundaries.
