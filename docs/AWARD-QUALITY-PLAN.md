# Plan: motion-rich websites from any prompt

Status: steps 1 to 6 are built (see `ARCHITECTURE.md`, "Build loop"). Step 7, a side-by-side rebuild of Vesper by an agent, is still open.

## Why the movie site (Vesper) came out flat

| Cause | Evidence |
|---|---|
| The briefs asked for restraint | `ANTIGRAVITY.md`: "restrained motion". `INTERACTIONS.md`: hover scale at most 1.02. `VISUAL_SYSTEM.md`: avoid animated text on every heading. The prompt asked for "all hover effects"; nothing resolved the conflict. |
| DesignForge misread the subject | `design profile` still returns `hospitality`, matched on the word "room" in "screening room". The planning pack had already noted hotel suggestions and rejected them. There is no film or media profile. |
| DesignForge's own advice is timid | `design motion-plan` proposes a 1px press shift and 6% hero drift. Many skill lines say "restrained" or "quiet". |
| Much of the skill was skipped | Antigravity never read `forge-brief`, `forge-reference`, `forge-assets` or `forge-copy`, never ran `creative-plan`, and used no browser tool. |
| Nothing checked the result | All seven phases are still `pending`. Screenshot checks prove a page loads, not that it is good. |
| Older install | The project has the published 0.1.0, without the question gate, research or effects. |

Seen on the built page: a still hero, the same rhythm in every section, numbered eyebrow labels throughout,
hero arrow buttons that render as dots, and an empty slot in the collections grid.

## Work, in order

### 1. Fix the advice (small)
- Match profile terms on meaning, not a lone word; add a `media / film / streaming` profile.
- Add an **ambition** question: `quiet`, `expressive` or `showcase`. A new site defaults to `expressive` when the user delegates.
- When project MD files ask for restraint and the prompt asks for rich motion, ask which wins. Never settle it silently.
- Make restraint rules apply to `quiet` only. Reduced-motion and keyboard rules apply at every level.

### 2. All ten effects in the kit

| Effect | Status | Needs |
|---|---|---|
| Parallax layers | have (`depth`) | layered images |
| Scroll video | build | real footage; poster fallback |
| Link preview | build | one image per link |
| Rising lines | build | nothing |
| Hero zoom | build | hero image with a focal shape |
| Circle reveal | build | hero image |
| Film grain | build | nothing |
| Curved text | build | short headline |
| Logo menu (fan-out) | build | 3 to 6 destinations |
| Sticky titles | build | 3 or more sections |

Each gets reduced-motion and touch behaviour, a catalog entry, and a browser check at desktop and mobile.

### 3. Recipes, so a short prompt is enough
Every site gets a **set** chosen for its subject: one signature moment, two or three supporting effects, and hover
feedback everywhere it is useful. All ten on one page would fight each other.

| Subject | Signature | Support |
|---|---|---|
| Film / streaming | hero zoom or scroll video | link preview, film grain, sticky titles, tilt |
| Portfolio / studio | `hero-3d` or orbit | rising lines, link preview, magnetic |
| Product / shop | scroll video or `hero-3d` | circle reveal, tilt, sticky titles |
| Travel / hospitality | circle reveal | parallax, rising lines, curved text |
| SaaS / developer | product screen with tilt | rising lines, sticky titles |

The agent states the set it picked and why; the user can swap any of it.

### 4. Real imagery first
Effects cannot rescue weak images. Before building: list the hero, posters and video needed; use supplied files,
generate labelled concept art, or ask. Do not ship flat SVG placeholders as finished art.

### 5. Prove it moves, and look at it
A `design proof` step that opens the built page in a browser and fails when:
- the signature effect does not change between scroll positions,
- hover changes nothing on primary cards,
- a control renders empty, or a grid leaves a hole,
- mobile overflows, or reduced motion still animates.

Then the agent reviews screenshots against the researched references and repairs, up to three rounds.

### 6. Enforce it outside Claude Code
Antigravity, Codex and Cursor have no DesignForge hooks. Investigate each host's hook support; where there is
none, make `gate check` and `design proof` required lines in the skill and in the installed `AGENTS.md`.

### 7. Test on Vesper
Rebuild a copy of the movie project from the same MD files and one-line prompt, then compare screenshots and
recordings side by side. The original folder stays untouched.

## Limits
No tool can promise an award. Quality still depends on the images, the model doing the building, and review by
a person. The checks above only remove the failures seen here.

## Owner requirements log
- 2026-12-28: all ten reel effects, chosen per site; simple or detailed prompts must give motion-rich results.
- 2026-12-28: movie redesign handoff written to `~/Desktop/Movie/CLAUDE.md` and `~/Desktop/Movie/redesign/`.
- Next: the owner sends more Instagram links with instructions, then DesignForge improvements start.
