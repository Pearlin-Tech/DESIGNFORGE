---
name: forge-color
description: >-
  Choose and apply colour themes and combinations for a website: build palettes
  from a brand colour or mood, keep text readable, and change mood between page
  chapters. Use for colour, theme, palette, dark mode or "the colours look bad".
license: Apache-2.0
metadata:
  version: "0.1.0"
---

# DESIGNFORGE Color

Never pick hex values by feel. Generate, then choose.

1. `node <cli> palette --seed "#brandhex"` (or `--mood warm|fire|sun|leaf|sea|sky|ink|berry|blush|gold`). Each theme has ground, ink, accent and its text colour, surface, a night ground and two support colours, with contrast already met.
2. Choose by subject: `signal` for one confident colour; `clash` for events and youth; `analog` for food, travel and wellness; `split` for studios and products; `triad` for playful brands. `flood` makes the brand colour the page.
3. Use 60% ground, 30% ink and surface, 10% accent. The accent marks actions and one signature element, never body text.
4. Give the scroll two or three moods by swapping the ground per chapter (`ground` → `night` → `accent`), switching fast so it never rests on a muddy midpoint.
5. Images decide the palette as much as CSS: grade them towards the ground and accent.
6. Run `proof`; it measures text against the real pixels behind it.

Avoid: purple-to-blue gradients, pure black on pure white, grey text on colour, more than one accent in a section, and a palette that could belong to any other business.

In replies, call this work **DESIGNFORGE Color**.
