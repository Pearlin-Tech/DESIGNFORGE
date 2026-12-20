# DESIGNFORGE — Capability research and expansion plan

## Scope

This is a documentation and source-sampling study of the linked repositories. It is not a full upstream code audit or a benchmark. Repository contents evolve. Confirm the revision and licenses before reusing any code, data or assets.

## What the screenshots show

The screenshots show mature repositories with multiple skills, datasets, scripts, installers, documentation, examples and release support. GitHub's language bar describes tracked code by language, not the number of skills or their quality. Markdown instructions and data files can be essential even when they do not dominate that bar.

## Repository comparison

| Repository | How it works | What DESIGNFORGE can learn |
| --- | --- | --- |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | A skill directs queries to Python tooling. `core.py` searches structured CSV data using BM25; `design_system.py` aggregates results and applies decision rules. Data includes styles, colors, typography, motion and UX guidelines. The CLI supports design-system output and persistence. | Add curated, searchable design knowledge and a generator that returns reasons and reusable tokens. Test relevance and validate the data. |
| [Claude SEO](https://github.com/AgriciDaniel/claude-seo) | A hub routes requests to specialist skills such as schema, sitemap and content. Python scripts perform focused tasks. The repository includes agent definitions, installers, tests and host manifests. Some workflows use external data services. | Give each SEO capability a defined input, output and verification method. Keep optional services separate from local checks. |
| [Gravitas](https://github.com/udaysharmadev/Gravitas) | A portable skill guides task scoping and verification. Its runtime records validator results and offers host-specific integrations with different guarantees. | Retain adaptive planning and explicit evidence. Treat host-specific lifecycle features as optional, separately tested integrations. |
| [GSD Core](https://github.com/open-gsd/gsd-core) | A phase-based workflow carries decisions and state between sessions. Commands, templates and runtime tooling support planning, execution and verification. | Keep durable state and concise phase plans. Add richer artifacts when a real workflow needs them. |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | Design and copy skills guide art direction, supplied assets and browser inspection. Scripts support viewing source material and checking output. | Use concrete visual criteria, real content and desktop/mobile review. |
| [Agentic Awesome Skills](https://github.com/sickn33/agentic-awesome-skills) | A catalog organizes many reusable skills and supports discovery and installation planning. | Introduce a small capability catalog once there are real specialists to route to. |

## Source examples

- [UI UX Pro Max scripts](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/main/src/ui-ux-pro-max/scripts) include search, design generation and data validation.
- [UI UX Pro Max data](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/main/src/ui-ux-pro-max/data) separates styles, colors, motion, typography and other domains. [Color data example](https://raw.githubusercontent.com/nextlevelbuilder/ui-ux-pro-max-skill/main/src/ui-ux-pro-max/data/colors.csv) has semantic roles such as background, foreground and accent.
- [Claude SEO hub](https://raw.githubusercontent.com/AgriciDaniel/claude-seo/main/skills/seo/SKILL.md) describes routing and commands. [Schema skill](https://raw.githubusercontent.com/AgriciDaniel/claude-seo/main/skills/seo-schema/SKILL.md) describes a specialized workflow. [Scripts](https://github.com/AgriciDaniel/claude-seo/tree/main/scripts) contain focused executable helpers.
- [Claude SEO content quality helper](https://raw.githubusercontent.com/AgriciDaniel/claude-seo/main/scripts/content_quality.py) reports heuristic signals. Its output is advisory and cannot establish authorship or ranking.

## Python and file counts

Python is useful for local data processing, search and reporting. The agent reads Markdown instructions and invokes scripts when needed. A Python language percentage does not mean that Python is required by the Agent Skills format. See the [Agent Skills specification](https://agentskills.io/specification).

Keep TypeScript/Node for the existing CLI. Start with JSON data and a small deterministic search or scoring function. Add Python only if a future capability benefits from it and its installation cost is justified. Use separate data files when content becomes substantial. Avoid duplicate datasets and placeholder skills.

The README is the entry point for people. Later, add a clear demo, real outputs, installation steps, supported hosts and measured results. Badges, screenshots and translations improve presentation when backed by working features.

## Current gap

DESIGNFORGE has a coordinator skill, planning and verification references, a TypeScript inspection/state CLI, tests and a README. It can guide a workflow. It does not yet extract reference details, generate a design system, discover components, run SEO audits or measure Lighthouse. Its state validator checks recorded evidence structure; it cannot establish that evidence is true or fresh.

## Proposed sequence

### 1. Reference analysis

Create `forge-reference` with a reference brief template and examples. Accept user URLs, screenshots and videos when the host can inspect them. Record source, target aspect, observed traits, assumptions and unavailable views. Extract layout, typography, spacing, colors, motion and copy patterns. Resolve conflicting references using the developer's priorities.

Start with user-supplied material. Add discovery adapters later for sources with permitted access. Awwwards and Dribbble access is not guaranteed. [Dribbble API terms](https://developer.dribbble.com/terms/) restrict scraping and storage. Record source links and offer manual input when access is unavailable.

Acceptance includes a supplied screenshot, conflicting references, an inaccessible URL and a video without a video tool. Compare the brief against the actual material.

### 2. Design direction and tokens

Create `forge-direction` and `forge-system` when their responsibilities are distinct. Define a small original pattern catalog with provenance, tags, use cases and limitations. Select a direction from the brief, generate semantic color and typography roles, spacing and motion rules, and save CSS variables plus JSON. Preserve existing brand rules and allow page overrides.

Test multiple categories, contrast, consistent token names and deterministic output. Review actual desktop and mobile renderings with a human.

### 3. Components, motion and copy

Add a registry for React Bits and shadcn/ui with framework, dependencies, source, license and installation instructions. Use documented integration methods. Select compatible components based on the brief and explain added dependencies. Check reduced motion and keep useful content available without animation. Add copy guidance grounded in real product facts.

Test one supported framework end to end and record unsupported cases. Review component licenses individually. [React Bits](https://www.reactbits.dev/get-started/introduction) documents source installation and its license terms.

### 4. Quality, SEO and Lighthouse

Add scoped correctness and maintainability review, local SEO checks, and a Lighthouse runner for a production preview. Record test conditions and compare repeated performance runs. Add optional external data integrations only when needed.

Test semantic markup, metadata, structured data and page performance on known fixtures. Report unavailable checks and measured regressions. [Lighthouse scoring](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring) varies with test conditions.

### 5. Distribution and evaluation

Test installation and discovery in fresh Antigravity, Claude Code and Codex sessions. Document actual host versions and limitations. Build a small example with before/after screenshots. Compare identical briefs with and without DESIGNFORGE, recording human design ratings, functional checks, performance, time and token usage where available.

## Design principles

- Keep the coordinator small and load specialist references only when relevant.
- Put repeatable work in tested tools and curated data. Keep visual judgment with the agent and developer.
- Define each skill's inputs, outputs, failure behavior, examples and acceptance tests.
- Preserve licenses and attribution for reused material. Check asset terms separately.
- Expand README and release materials as capabilities become usable.
