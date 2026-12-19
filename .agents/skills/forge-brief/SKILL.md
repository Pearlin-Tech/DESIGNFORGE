---
name: forge-brief
description: >-
  Capture and persist a developer's website vision, brand constraints, selective
  clarifying answers, design directions, assumptions, and missing assets in
  .designforge/BRIEF.json. Use for new sites, redesigns, open visual briefs, or
  brief revisions.
license: MIT
metadata:
  version: "0.1.0"
---

# DESIGNFORGE — Vision Briefing (`forge-brief`)

Turn a rough idea, codebase facts, and analyzed references into a concise, revisable `.designforge/BRIEF.json` before design tokens or full page code are built.

## CLI Commands

Locate `<cli>` via `designforge` on `PATH` or `node <this-skill>/../../../dist/cli.js`:

```bash
node <cli> inspect --root <project-path>
node <cli> brief get --root <project-path>
node <cli> brief update --root <project-path> --file <tmp-brief.json>
```

Keep `<tmp-brief.json>` outside `.designforge/` and delete it after the update succeeds.

## Workflow

1. **Inspect existing context first**  
   Run `inspect --root <project-path>`. If `brief.exists` is `true`, read it with `brief get`. If `references.exists` is `true`, read it with `reference get` (or run `forge-reference` first when the user supplied new screenshots, URLs, or videos). Never re-ask facts already present in the prompt or codebase.

2. **Skip interviewing for small edits**  
   For `direct` tasks (spacing, copy fix, minor bug), reuse existing brief decisions and stop here. Do not create `BRIEF.json` unless requested.

3. **Classify project type & ask only high-impact missing questions**  
   When Python is available, run `design profile --query "<idea>" [--types <csv>]` to get tailored goals, structure, copy, imagery, motion, and accessibility defaults for `portfolio`, `saas`, `ecommerce`, `hospitality`, `agency`, `dashboard`, `editorial`, mixed combinations, or `custom` fallback. Ask at most 3–5 concise questions in one batch (reusing `clarifyingQuestions` when intent is genuinely unclear), and only when the answer changes layout, tone, or scope:
   - Target audience and **one primary action**?
   - Existing brand elements to preserve (`preserveColors`, `preserveFonts`, logo, copy voice)?
   - Real assets available vs. missing (photography, metrics, contact details)?
   - Motion and density preference (`none`/`subtle`/`standard`/`expressive`; `spacious`/`standard`/`dense`)?
   - Any reference conflicts still marked `pending`?

   If the developer asks to proceed without answering (or wants a first draft), record unconfirmed choices explicitly as `assumptions[]` (`"revisable": true`) and keep `status: "draft"`.

4. **Offer 2–3 distinct directions when the vision is open**  
   Read [references/directions.md](./references/directions.md) for the plain-language direction template, exact `BRIEF.json` v1 schema, and cross-file rules. You may run `design recommend` after drafting context to ground options in the local catalog, then adapt them to the developer's actual brand and references.

5. **Persist and validate `.designforge/BRIEF.json`**  
   - Use `status: "draft"` while `audience`, `primaryAction`, `chosenDirection`, or reference links/conflicts are still open (warnings are allowed on drafts).
   - Use `status: "confirmed"` only when `goal`, `audience`, `primaryAction`, and `chosenDirection` are finalized **and** all linked `REFERENCES.json` IDs, `governs[]` arrays, and conflicts match cleanly.
   - Always keep `decisions[].source` accurate: `"user"`, `"codebase"`, or `"assumption"`.
   - Record missing photography, copy, or brand marks in `missingAssets[]` instead of fabricating them.

6. **Hand off clearly**  
   Return the CLI's human-readable `summary`, any `warnings`, open `missingAssets`, and the recommended next step (`design recommend` → phased plan in `STATE.json`).

## Token Discipline

- Open [references/directions.md](./references/directions.md) only when proposing directions or writing/updating `BRIEF.json`.
- Keep decisions and assumptions to one crisp sentence each.
