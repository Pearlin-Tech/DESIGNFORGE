---
name: forge-motion
description: >-
  Plan, select, and implement restrained or expressive web animations anchored
  in BRIEF.json, REFERENCES.json, and DESIGN_SYSTEM.json with strict
  reduced-motion, touch-alternative, and performance-budget guarantees. Use when
  adding headline reveals, scroll reveals, hover/press feedback, nav or page
  transitions, or evaluating motion references.
license: MIT
metadata:
  version: "0.2.0"
---

# DESIGNFORGE — Motion Design & Implementation (`forge-motion`)

Apply motion purposefully from the brief and verified references while keeping content legible, accessible, touch-friendly, and fast.

## CLI Commands

Locate `<cli>` via `designforge` on `PATH` or `node <this-skill>/../../../dist/cli.js`:

```bash
node <cli> design search --domains motion --query <effect> --root <project-path> [--budget <low|standard>] [--allow-paid]
node <cli> design motion-plan --root <project-path> [--types <csv>] [--budget <low|standard>]
node <cli> components select --root <project-path> [--category <cat>] [--budget <low|standard>] [--allow-paid]
```

## Ready-made 3D and hover effects

For new sites whose brief allows motion, start from [references/effects.md](./references/effects.md) instead of writing 3D from scratch.

## Workflow

1. **Check motion authority first**  
   Read `BRIEF.json` (`motionPreference`), `DESIGN_SYSTEM.json` (`motion.level`, `timingSource`, `reducedMotion`, `touchAlternative`), and `REFERENCES.json` (`motion` / `interaction` entries and `unavailable[]`).
   - **Screenshot rule:** Never infer animation timing, easing, or scroll triggers from a static PNG. Keep `timingSource: "inferred-default"` and stay restrained unless a video or explicit user spec establishes timing.
   - **No-motion rule:** When `motion.level === "none"`, use instantaneous state swaps only (zero transitions/keyframes).

2. **Select the lightest pattern that meets the brief**  
   Read [references/motion-rules.md](./references/motion-rules.md) for the effect-family guide, GPU/budget rules, React vs. vanilla reduced-motion implementation, and accessible controls.
   - Align scroll, text, container, and page motion with the project profile (`design profile`) and cohesive visual direction — explain why each effect fits the project instead of decorating arbitrarily.
   - Prefer CSS transitions/keyframes over JS runtimes for subtle feedback.
   - Gate WebGL/shader backgrounds and paid motion packs behind explicit budget and entitlement checks.

3. **Implement with safety guarantees**  
   - Animate compositor-safe properties (`opacity`, `transform`) or simple color/border changes; never use `transition: all`.
   - Never trap content at `opacity: 0` if JS fails or observers do not fire.
   - Always honor `@media (prefers-reduced-motion: reduce)` (and `<MotionConfig reducedMotion="user">` in React/Motion apps).
   - Provide an explicit touch alternative for hover-driven effects and keyboard controls alongside drag/swipe interactions.
   - Add a pause/reduce-motion control when showcasing expressive choreography.

4. **Distinguish scroll modes & verify selective 3D**  
   - **Viewport-triggered** reveals fire once on entry (good for quiet editorial cards or calm lists).
   - **Continuous scroll-scrubbed** sequences tie `opacity`, `clip-path`, `transform`, or section background color directly to bounded scroll progress (`0..1`) and **must reverse cleanly** when scrolling upward.
   - **Variable-font animation** (weight/width) only when the loaded font actually supports the variable axis and layout does not shift.
   - **Selective 3D (Three.js / R3F / WebGL):** use only when geometry/lighting genuinely improves the page. Require camera framing, responsive DPR cap (`<= 1.5`), off-screen pause (`IntersectionObserver`), context-loss fallback, static poster fallback, reduced-motion static mode, and keyboard/touch controls. A `<canvas>` element alone is **never** proof that 3D rendered.

5. **Verify & report honestly**  
   Confirm static checks (`prefers-reduced-motion` rules present, no `transition: all`, no missing tokens). Verify rendered desktop, mobile, forward + reverse scroll, touch, and reduced-motion behavior when browser tools are available — mark them `UNVERIFIED` with reason otherwise.

## Token Discipline

- Open [references/motion-rules.md](./references/motion-rules.md) only when implementing or auditing motion rules.
