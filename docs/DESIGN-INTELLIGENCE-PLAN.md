# DESIGNFORGE — Design intelligence plan

## Goal

Turn a developer's rough idea, references and existing product into a clear creative brief, an original design direction and a tested implementation. Keep the developer's intent visible throughout the workflow.

## Research and candidate integrations

| Source | Relevant capability | Decision |
| --- | --- | --- |
| [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | Intentional art direction, typography and distinctive visual choices. | Study its brief-to-direction approach. |
| [Impeccable](https://github.com/pbakaus/impeccable) | Project context in PRODUCT.md and DESIGN.md; asks for missing product information; offers design critique and refinement commands. | Adopt the idea of persistent product context and a selective interview. |
| [Hallmark by Nutlope](https://github.com/nutlope/hallmark) | Design direction and critique workflows for generic-looking interfaces. | Study its checks and examples; assess suggestions against the brief. Another [Hallmark repository](https://github.com/mHalo/hallmark-skill) exists, so confirm which one is intended. |
| [Unslop](https://github.com/heydamir/unslop) | Refines existing AI-looking interfaces. | Use as a reference for redesign diagnosis. Preserve brand and functional intent. |
| [Vercel Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) | Reviews UI against interface guidelines. | Use as a reference for a separate usability and accessibility checklist. |
| [Astryx](https://github.com/meta/astryx) | Meta's customizable React 19+ and StyleX design system, in beta. | Optional component system for compatible projects. Study token and component patterns. |
| [Hairline](https://github.com/lucasmarkes/hairline) | Interactive isometric line figures for React or DOM projects. | Optional illustration component source for briefs that call for it. |
| [21st MCP](https://github.com/21st-dev/magic-mcp) | Component search and retrieval through an authenticated remote integration. Hosted generation depends on account access. | Optional discovery adapter. Keep local fallback and check current access and cost before use. |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Searchable design datasets and a design-system generator. | Study data organization and selection logic. |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | Art direction, real assets, copy and browser inspection. | Study reference and visual verification workflows. |

These are research inputs. No integration is installed by this plan. Check licenses, notices and asset terms before copying any material. Source documentation and availability can change.

## Developer conversation

1. Inspect the request, existing project and supplied assets. Extract known facts first.
2. Ask a short batch of high-impact questions only where answers change the design. Typical topics include audience, desired action, brand constraints, visual references and desired motion.
3. Offer two or three distinct directions when the vision remains open. Describe the layout, typography, palette and motion in plain language.
4. Record the chosen direction, constraints and assumptions in a project brief. Let the developer correct it.
5. For small changes, reuse existing decisions and proceed without a full interview.

Example: A hotel site with a reference for navigation and a video for the hero. Record which source governs each element, confirm the booking action, and identify missing photography before designing.

## Reference analysis

For each source record its URL or file, intended use, observed traits, confidence, assumptions and unavailable evidence. Describe hierarchy, spacing, type roles, colors, component states, copy and motion. A screenshot cannot establish animation timing. Video analysis requires access to frames or playback. Use user-provided screenshots when a site is inaccessible.

Separate source discovery from analysis. For Awwwards, Dribbble and other sites, use documented permitted access and respect licensing and usage terms. Keep manual links and uploads available. Extract principles and adapt them to original content.

## Architecture

- The main skill routes work and maintains the brief.
- Specialist skills cover reference analysis, direction, design tokens, components, copy and verification.
- TypeScript handles the CLI, schema validation, catalog search and integration with web tooling.
- Python is an optional tool for future data processing or image tasks when its libraries provide a concrete advantage. Avoid requiring two runtimes for the core workflow. Evaluate distribution and testing costs before adding Python.
- A small original JSON catalog holds design patterns with tags, use cases, limitations and provenance. Expand it from tested examples.
- Store project decisions under `.designforge/` and design tokens in documented CSS and JSON outputs.
- Optional component adapters check stack compatibility and source terms. Offer local alternatives when remote services are unavailable.

## Implementation sequence

1. **Vision brief** — Add selective questions, persisted product context and example briefs. Test clear, vague and conflicting requests.
2. **Reference analysis** — Produce structured, attributed observations from supplied screenshots and accessible URLs. Test unavailable sources and video limitations.
3. **Design direction** — Create distinct choices grounded in the brief. Evaluate against reference intent and content.
4. **Design system** — Generate semantic colors, type, spacing and motion tokens. Validate outputs and contrast, preserve existing brand decisions.
5. **Components and motion** — Integrate one compatible component through a documented registry. Test reduced motion and responsive rendering.
6. **Quality checks** — Add focused copy, usability, SEO and Lighthouse checks. Compare production results under consistent conditions.
7. **Distribution** — Verify fresh-session discovery in Antigravity, Claude Code and Codex. Publish real examples and measured results.

## Evaluation

Use identical briefs and starting projects with and without DESIGNFORGE. Compare reference alignment, visual quality judged by people, functional test results, accessibility and performance. Record tokens and elapsed time when available. Include conflicting references, missing assets and small edits. Report unverified checks explicitly.

## First implementation boundary

Start with the vision brief and reference analysis. Define their inputs, outputs, examples and tests before implementing design generation. Keep the existing coordinator and CLI working. Update the README as features become usable.
