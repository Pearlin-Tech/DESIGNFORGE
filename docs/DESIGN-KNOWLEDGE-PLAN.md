# DESIGNFORGE — Design knowledge and reference implementation plan

## Goal

Help the coding agent understand what it is building, select relevant design guidance, and apply it to the developer's actual content and references. This complements the brief and reference records.

## What to learn

- [UI UX Pro Max search](https://raw.githubusercontent.com/nextlevelbuilder/ui-ux-pro-max-skill/main/src/ui-ux-pro-max/scripts/search.py) and [data](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/main/src/ui-ux-pro-max/data) demonstrate domain-specific search over design knowledge. Its design generator combines recommendations and can export tokens and persist a master system with page overrides.
- [Taste Skill](https://github.com/Leonxlnx/taste-skill) starts with the job and supplied material, inspects assets, develops layout and copy, and checks rendered output. Its tools help view source images, fonts and footage and study placement. Visual judgment remains with the agent and developer.
- [Anthropic frontend-design](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md) grounds a cohesive visual direction in the product's subject and audience.

These sources inform original guidance. Check licenses and asset terms before copying any material.

## Proposed workflow

1. Read the developer's brief, reference observations and existing brand rules.
2. Ask about material gaps. For open briefs, propose distinct directions with reasons and trade-offs.
3. Search a curated catalog for relevant typography, color, layout, spacing, copy and motion patterns.
4. Explain selected patterns against the brief and reference aspects. Record rejected alternatives and assumptions when useful.
5. Produce a design direction and semantic tokens. Preserve the project's conventions and allow page-specific overrides.
6. Implement with real content and assets. Inspect desktop and mobile output and refine against the brief.

## Python and TypeScript responsibilities

Keep the existing TypeScript CLI, brief validation, reference storage and agent integration. Add a focused Python design-knowledge tool for local catalog search and recommendation assembly. Start with the Python standard library and a JSON input/output contract. This gives Python a concrete role in the next design intelligence slice.

Proposed files

```text
tools/design_knowledge/
  __init__.py
  search.py             # CLI query and ranking
  recommend.py          # Assemble explainable recommendations
data/design/
  typography.json
  layouts.json
  palettes.json
  motion.json
tests/python/
  test_search.py
  test_recommend.py
```

Catalog entries should include stable IDs, tags, suitable contexts, reasons, constraints and provenance. Start with a small original set of useful patterns. Use simple deterministic ranking first and measure relevance on representative queries before adding complexity.

The TypeScript integration should invoke Python with an argument array, pass a versioned JSON request through stdin and parse JSON from stdout. Report missing Python or invalid output clearly. Keep the brief and reference records usable without Python. Document Python support and run Python tests alongside TypeScript tests when this tool ships.

## Example

For a boutique hotel with a booking goal and a supplied editorial navigation reference, return recommendations for a readable display/body pairing, image-led layout, calm motion and clear booking copy. Include reasons, reference IDs, constraints and missing photography. The agent chooses and adapts the direction to the actual content.

## Acceptance

- Clear brand constraints override generic recommendations.
- Queries for a dense dashboard and an editorial hotel produce meaningfully different results.
- Missing assets and unobserved motion are identified.
- The same input produces stable output with traceable catalog IDs.
- Invalid input and missing Python produce useful errors.
- A scratch page demonstrates the selected direction at desktop and mobile widths, with human review of reference alignment.

## Sequence

Finish reference storage and cross-file checks, then connect the brief and reference skills. Build a small Python catalog and query tool next, followed by design direction and token generation. Integrate component discovery, copy, motion, review, SEO and Lighthouse in tested slices. Benchmark quality and token use against the same tasks without DESIGNFORGE.

## Motion sources and integration

Use these sources as optional discovery candidates for a developer's brief and references. A source's preview is not permission to redistribute its code.

| Source | Candidate use | Reuse considerations |
| --- | --- | --- |
| [React Bits](https://www.reactbits.dev/) | Animated text, backgrounds and interactive React components | Free source is MIT + Commons Clause according to its site. Check the item and avoid redistributing the library as a collection. |
| [Animmaster Lib](https://animmasterlib.dev/text) | Text, scroll, hover and transition inspiration | The site offers paid packs. Use only source the developer has rights to access and reuse. |
| [Skiper UI](https://skiper-ui.com/docs/pro-access) | Expressive component interactions for compatible React projects | Check each item's free or paid terms. Free examples can require attribution; paid source requires a license. |
| [Vengeance UI](https://www.vengenceui.com/components) | Hover, buttons, scroll reveals and interactive scenes | Check the specific registry item's license and dependencies. The [public repository](https://github.com/rivonix/VengenceUI) lists MIT; do not assume all hosted items share its terms. |

### Selection and implementation

1. Read the chosen direction, project stack and reference observations for `motion` and `interaction`. A screenshot alone cannot establish timing or easing. Ask for a clip only when that uncertainty matters.
2. Search an original motion catalog by effect family such as text, scroll, page transition, hover or feedback. Rank by the requested behavior, brand tone, device support and motion preference. Include a restrained or static option.
3. Return candidate source links, the matching reference IDs, the reason for each choice, observed versus inferred behavior, framework and dependencies, licensing/attribution requirements, and a reduced-motion fallback. Store source metadata and links rather than copying third-party component code into the catalog.
4. Prefer existing project components and CSS when they meet the goal. For a suitable external component, use its documented installation path only when access and usage rights are established and installation fits the requested work. Ask before paid purchases or introducing a material new dependency. Never request license keys in chat.
5. Adapt the component to project tokens and real content. Check keyboard and touch behavior, reduced motion, mobile layout, interaction responsiveness and runtime cost. Verify rendered behavior and report untested checks explicitly.

The Python search tool can rank original catalog entries and return source pointers. The future component and motion capabilities make the final integration decision using the brief and reference records. Start with manually curated entries; live registry access and automatic installation are separate later work.

### Acceptance scenarios

- A quiet editorial site with a static reference gets restrained motion and no invented reference timing.
- A supplied hover video yields a compatible interaction candidate, an explanation of the match and a touch alternative.
- A paid-only candidate with no entitlement produces a usable free or original alternative.
- A heavy WebGL effect is avoided or deferred when the device or performance budget cannot support it.
- Rendered checks cover reduced motion, keyboard access and mobile behavior. Measure Lighthouse on a production preview when available and report the actual results.
