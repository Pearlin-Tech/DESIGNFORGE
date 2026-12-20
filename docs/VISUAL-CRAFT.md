# Visual craft review

Use the developer's brief and supplied references to judge design choices. Common fonts, grids, gradients, glass, rounded corners, numeric labels, and animation can all be appropriate when the reference and purpose support them. Avoid applying them as default decoration.

## Local source hints

Run through the DESIGNFORGE CLI (or standalone via Python):

```bash
node dist/cli.js design audit --root /path/to/project
python3 -m tools.design_knowledge.visual_audit --html /path/to/index.html --css /path/to/styles.css
```

The JSON output provides contextual review prompts (`renderedReview: "UNVERIFIED"`). It reads source files only and cannot judge rendered composition, muddy tones, contrast feel, genuine testimonials, or live animation timing.

## Color & Imagery Direction

- Derive palettes directly from the user's brand, references, and **actual hero imagery**.
- Define roles clearly: background, surface, foreground, muted, primary accent, secondary accent, overlay scrim, and interactive focus/hover states.
- Keep photo overlays **localized** around text zones so photography retains depth and light rather than darkening the entire canvas.
- Export and **actually consume** generated `--df-*` CSS tokens (`tokens.css`) inside the page stylesheet.

## Remove Automatic Visual Habits

- Do **not** add numeric labels, chapter counters, decorative arrows, gradients, glass effects, card grids, or hover animations by default.
- Keep meaningful numbers (prices, measurements, dates, project archive indexes) and concise directional copy that earns its place.

## Suggested Workflow

1. Capture the brief, reference aspects, palette roles, and creative direction.
2. Run `design motion-plan` for coordinated motion sequences grounded in actual reference evidence.
3. Implement a coherent pass consuming generated `--df-*` tokens.
4. Run `design audit` and `verify browser --out-dir <shots>` (which now checks real 0%/50%/100% scroll property changes, orbital rotation, filters, dialogs, and captures `scroll-mid.png` / `scroll-end.png`).
5. Inspect desktop, mobile, and scroll-state screenshots separately from automated checks; refine the highest-impact visual issues and record remaining gaps honestly.
6. Keep scope focused: skip SEO and Lighthouse for design-only work unless requested or required by acceptance criteria.