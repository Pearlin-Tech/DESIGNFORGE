# Full workflow

For multi-page, multi-session or existing-brand work. A new landing page needs only the build loop in SKILL.md.

## Decision Precedence

Apply this order on every design decision and record which tier supports it:
1. Explicit developer requirements & brand constraints (`BRIEF.json`)
2. Developer-supplied references and assigned `governs[]` aspects (`REFERENCES.json`)
3. Existing project design conventions (`inspect.designFiles`, `installedDependencies`)
4. Relevant discovered inspiration (`reference discover`, `inspected: false` until viewed)
5. Original project-profile and catalog recommendations (`design profile`, `design recommend`)

## Integrated Workflow

1. **Inspect the project**  
   Run `inspect --root <project-path>` first. It reports stack hints, scripts, design files, and `state`, `brief`, and `references` status. If existing `.designforge/*.json` records exist, read them before asking questions or editing. Never edit a file before reading it.

2. **Choose planning mode**  
   - **Direct**: small, isolated edit (spacing, copy, single-component tweak). Skip `BRIEF.json`, `REFERENCES.json`, and `STATE.json` unless the user supplied new references or asked to update them.
   - **Compact**: 2–4 dependent steps in one session. Keep a brief inline checklist unless cross-session resumption is needed.
   - **Phased**: new site, multi-page work, major redesign, or multi-session project. Persist `REFERENCES.json` (if references exist), `BRIEF.json`, and `STATE.json`.

   For `compact`/`phased` planning, state updates, or resuming a saved session, read [references/workflow.md](./workflow.md).

3. **Discover & analyze references (when supplied or exploring)**  
   For new sites, study live sites per [live research](../../forge-reference/references/research.md). Whenever the developer needs inspiration links, run `reference discover` (honest uninspected links with platform terms). Whenever screenshots, URLs, videos, or descriptions are supplied, activate [forge-reference](../../forge-reference/SKILL.md) to save `.designforge/REFERENCES.json` **before** confirming a brief. Never invent visual details from inaccessible sources or animation timing from static screenshots.

4. **Capture the vision brief (new or open work)**  
   When starting a new site, redesign, or ambiguous task (or updating project vision), activate [forge-brief](../../forge-brief/SKILL.md) to save `.designforge/BRIEF.json` linked to any `REFERENCES.json` IDs. Keep existing brand rules locked and assumptions explicit.

5. **Plan visual assets (when imagery is needed)**  
   Activate [forge-assets](../../forge-assets/SKILL.md) to track required images, crops, lighting, alt text, usage rights, and generation prompts in `.designforge/ASSETS.json` (`depictsRealSubject: false` mandatory for `ai-generated` assets).

6. **Profile the project & get design recommendations**  
   For new sites or redesigns, run `design creative-plan --root <project-path> --compact` once after briefing. It combines composition, image prompts, motion and component candidates. Use `--budget low` when constrained. Request the full plan without `--compact` only when more sequence detail is needed. Review the plan against approved references and adapt it to the actual project. Catalog links are candidates whose compatibility and usage terms need checking. If Python is unavailable, continue using the brief and reference records directly.

7. **Build the design system (new sites & redesigns)**  
   Activate [forge-system](../../forge-system/SKILL.md) to save `.designforge/DESIGN_SYSTEM.json` and export `--df-*` CSS custom properties (`system css --out`). Preserve existing brand tokens and link every reference-based decision to `referenceIds[]`.

8. **Review the whole-page experience before building**  
   Read [references/experience-pass.md](./experience-pass.md) for new sites and major redesigns. Adapt the creative plan's `sectionExperience` to the actual page. Resolve weak transitions between sections, missing imagery and interaction needs before selecting effects. Ask only about consequential open choices.

9. **Select compatible components & motion**  
   Activate [forge-components](../../forge-components/SKILL.md) and/or [forge-motion](../../forge-motion/SKILL.md) when building interactive UI or animated sections; unless motion is `none`, add a 3D or hover effect yourself with [ready-made effects](../../forge-motion/references/effects.md). Run `components select --root <project-path>` to match `BRIEF.json`, `REFERENCES.json`, `DESIGN_SYSTEM.json`, and existing dependencies while gating paid sources and GPU-heavy effects.

10. **Refine copy (new pages, redesigns, and case studies)**  
   Activate [forge-copy](../../forge-copy/SKILL.md) to write clear headlines, useful section copy, authentic project descriptions, and honest CTAs while stripping internal implementation notes and unsupported claims. Skip on small unrelated edits.

11. **Save phased plan & implement active scope**  
    For `phased` work, run `init --root <project-path>` only when `state.exists` is `false`. Save ordered phases, scope, acceptance criteria, and key decisions in `.designforge/STATE.json`, then implement only the active phase scope.

12. **Handle iterative developer feedback (when refining)**  
    For requests like *"the hero looks great but later sections feel generic"*, *"make the background change with scrolling"*, or *"the text reveals feel too fast"*, run `design creative-plan --root <project-path> --feedback "<request>" --compact` and read [references/feedback-refinement.md](./feedback-refinement.md). Persist changes in existing `.designforge/` records, preserve approved decisions, and re-verify only changed states.

13. **Scope-aware verification before completion**  
    - **Design-only scope** (visual redesign, layout, typography, imagery, motion, reference work): run `design audit`, `design motion-plan`, asset/reference checks, and relevant `verify browser` screenshot/interaction checks. **Skip `seo check` and `verify lighthouse`** unless explicitly requested or required by the active task's acceptance criteria.
    - **Full-site / launch / SEO / perf scope**: activate [forge-review](../../forge-review/SKILL.md) (`review code`), [forge-seo](../../forge-seo/SKILL.md) (`seo check`), and [forge-verify](../../forge-verify/SKILL.md) (`verify browser`, `reference compare`, `verify lighthouse`, `metrics summary`).
    - Always preserve any check explicitly required by the user's acceptance criteria. Read [references/verification.md](./verification.md), record honest `PASS`/`FAIL`/`UNVERIFIED` evidence, and fix defects within a bounded 3-round loop.

## Specialist Routing

| Need | Skill / Status |
| --- | --- |
| Reference discovery & analysis (`REFERENCES.json`) | [forge-reference](../../forge-reference/SKILL.md) (`reference discover` needs Python 3.10+) |
| Vision brief & direction options (`BRIEF.json`) | [forge-brief](../../forge-brief/SKILL.md) (available) |
| Visual asset planning & provenance (`ASSETS.json`) | [forge-assets](../../forge-assets/SKILL.md) (available) |
| Local pattern recommendations (type/layout/palette/motion) | `design search` / `design recommend` CLI (available; requires Python 3.10+) |
| Design system & CSS tokens (`DESIGN_SYSTEM.json`) | [forge-system](../../forge-system/SKILL.md) (available) |
| Component selection & compatibility (`components select`) | [forge-components](../../forge-components/SKILL.md) (available; Python 3.10+ for CLI selector) |
| Motion design, touch & reduced-motion rules | [forge-motion](../../forge-motion/SKILL.md) (available) |
| Functional code review (`review code`) | [forge-review](../../forge-review/SKILL.md) (available) |
| Practical SEO & structured data (`seo check`) | [forge-seo](../../forge-seo/SKILL.md) (available) |
| Browser verify, fidelity & Lighthouse (`verify`, `reference compare`) | [forge-verify](../../forge-verify/SKILL.md) (available) |
| Copywriting (`forge-copy`) | [forge-copy](../../forge-copy/SKILL.md) (available) |

Do not search for or invent uninstalled `forge-*` skills.

## Token Discipline

- Open `references/` files and specialist skills only when their step applies.
- Use `inspect` once instead of broad recursive scans.
- On resumption, read existing `.designforge/*.json` records and only files in the active phase's `scope`.
- A bare “continue” after a reset starts with `node <cli> state resume --root <project-path>`
  to inspect saved decisions, changed files, stale cached plans, and the next unresolved phase
  without restarting the interview or regenerating large plans.
- Never run interviews, recommendations, or phased planning for `direct` edits.
