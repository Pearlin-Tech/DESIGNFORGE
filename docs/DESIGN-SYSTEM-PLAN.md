# DESIGNFORGE — Design System & Motion Integration Plan

> Companion to [plan.md](../plan.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [ROADMAP.md](./ROADMAP.md), [REFERENCE-PLAN.md](./REFERENCE-PLAN.md), and [DESIGN-KNOWLEDGE-PLAN.md](./DESIGN-KNOWLEDGE-PLAN.md).

## 1. Research Summary & Attribution

No third-party code or component source is copied into DESIGNFORGE. Patterns are implemented as original schemas, CLI validation, and concise guidance:

| Source | License (public docs) | Design System & Craft Takeaways |
| --- | --- | --- |
| **UI UX Pro Max** | MIT | Semantic color roles, font pairings, spacing rhythm, numeric density/motion dials, master + page-override hierarchy. |
| **Taste Skill** | MIT | Asset-first brief grounding, real content over fake stats, restrained chrome, multi-viewport browser checks. |
| **Anthropic `frontend-design`** | Verify before reuse | Intentional 1–2 family typography (<80ch measure), cohesive subject-grounded direction, avoiding single-word headline gimmicks. |
| **Impeccable** | Apache-2.0 | Persistent context (`PRODUCT`/`DESIGN`), selective interview, structured critique severities for later review slice. |
| **Vercel Web Design Guidelines** | Verify before reuse | Decoupled accessibility/focus/form/spacing rules (`file:line` audit style reserved for `forge-review`). |
| **React Bits** | MIT + Commons Clause | Free animated React components (text, backgrounds, interactive). Do **not** redistribute as a collection; verify item deps before use. |
| **Skiper UI** | Mixed (free attribution / paid) | Expressive React/Tailwind interactions. Check free attribution vs. paid entitlement per item. |
| **Vengeance UI** | Public repo MIT (verify hosted item) | Hover, buttons, and scroll reveal candidates. Verify individual hosted item license and dependencies. |
| **Animmaster Lib** | Paid commercial packs | Inspiration pointer only unless the developer explicitly holds rights/entitlement; never request license keys in chat. |

## 2. `forge-system` Workflow & Data Flow

```text
REFERENCES.json  ──┐
BRIEF.json       ──┼──> design recommend (optional Python) ──> forge-system ──> .designforge/DESIGN_SYSTEM.json
Existing CSS     ──┘                                                       └──> system css --out tokens.css
```

1. Read `inspect`, `BRIEF.json`, `REFERENCES.json`, and any existing stylesheet/token files before proposing values.
2. Preserve locked brand rules (`existingBrand.preserveColors` / `preserveFonts`). Never overwrite existing CSS files without `--force` and inspecting them first.
3. Call `design recommend` (when Python is available) to pull traceable `catalogIds` (`typography`, `layout`, `palette`, `motion`); adapt candidates to real content and references.
4. Save `.designforge/DESIGN_SYSTEM.json` (`schemaVersion: 1`) containing semantic tokens, `decisions[]` linked to `referenceIds[]` and `basis` (`brief`, `reference`, `existing-brand`, `catalog`, `assumption`), explicit `observedTraits[]` vs. `inferredChoices[]`, and `pageOverrides[]`.
5. Run deterministic WCAG `#hex` contrast checks and emit CSS custom properties (`:root`, `[data-page="..."]`, `@media (prefers-reduced-motion: reduce)`).

## 3. Reference Fidelity Rules

- `decisions[].basis === "reference"` requires non-empty `referenceIds[]`.
- Every `referenceIds[]` entry must exist in `REFERENCES.json` (warning on `draft`, error on `confirmed`).
- `motion.timingSource`: `"observed-video"` | `"user-specified"` | `"inferred-default"`. Claiming `"observed-video"` is rejected unless `REFERENCES.json` contains a `video` reference inspected via `video-frames`.
- Pending conflicts affecting linked references warn on `draft` and block `confirmed`.
- Missing assets from `BRIEF.json` surface in `system get` / `system update` output so placeholder choices stay honest.

## 4. Preparing `forge-motion` and `forge-components` (Next Slice)

Both future skills consume `.designforge/DESIGN_SYSTEM.json` instead of inventing parallel styling:

| Capability | Reads From DESIGNFORGE | Candidate Discovery & Guardrails |
| --- | --- | --- |
| **`forge-components`** | `DESIGN_SYSTEM.json` (`colors`, `typography`, `radii`, `borders`, `shadows`, `components.button`/`card`, `breakpoints`), `inspect` (`framework`), `BRIEF.json` (`constraints`) | Prefer existing project components first; then local catalog pointers (React Bits, Skiper UI, Vengeance UI, shadcn/ui, Radix). Check framework compatibility, dependencies, per-item license, and token adaptation before installing. |
| **`forge-motion`** | `DESIGN_SYSTEM.json` (`motion.level`, durations, `easing`, `reducedMotion`, `touchAlternative`, `timingSource`), `REFERENCES.json` (`motion`/`interaction` observations & `unavailable[]`) | Search `data/design/motion.json` + optional pointers (React Bits, Skiper UI, Vengeance UI, Animmaster Lib). Defer paid sources without entitlement and heavy WebGL/GPU effects under low budget. Always implement touch alternatives and `@media (prefers-reduced-motion: reduce)` fallbacks. |

Required candidate metadata before any live install:
- `sourceUrl`, `accessTier` (`original` | `free` | `mixed` | `paid`), `license`, `attributionNote`
- `frameworks[]`, `dependencies[]`, `performanceCost`, `requiresGpu`
- `touchAlternative`, `reducedMotionFallback`
- Observed vs. inferred behavior link (`referenceIds[]`)

Live package installation remains deferred to a separate tested Milestone 2 slice.
