# DESIGNFORGE — Vision Briefing & Reference Intelligence Plan

## Product scope and implementation decisions

The original [plan.md](../plan.md) remains the product vision. The brief and reference records are the first step toward polished, functional websites grounded in the developer's intent.

- Keep user choices, observed codebase facts and agent assumptions distinct. Allow draft briefs and later corrections.
- Define first-write behavior and timestamps for both CLI commands. Preserve existing files on invalid updates.
- Use stable reference IDs. Allow a draft before reference analysis exists, but report unresolved IDs and pending conflicts before implementation. Revalidate cross-file links when either file changes.
- Keep the aspects each reference governs consistent across the brief and reference records.
- Require actual observations for inspected sources. Attribute user notes separately and mark unseen motion or states as unknown.
- Provide a concise human-readable brief summary alongside the JSON source of truth.

### Remaining product milestones

| Original objective | Delivery and evidence |
| --- | --- |
| Vision and planning | Selective interview, saved decisions and resumable phases. Test clear and ambiguous requests. |
| Reference fidelity | Compare rendered output against the aspects the developer assigned to each reference. |
| Inspiration discovery | Later add permitted source integrations for Awwwards, Dribbble and others, with manual fallback. |
| Professional design | Generate direction, semantic tokens, spacing, typography, motion and copy from a tested pattern catalog. Review desktop and mobile output. |
| Components | Integrate compatible React Bits, shadcn/ui or optional 21st MCP results. Verify the resulting interaction. |
| Code quality and token efficiency | Test functionality and maintainability. Compare token usage and time against the same tasks without DESIGNFORGE. |
| SEO and Lighthouse | Add local SEO checks and repeatable production-preview measurements. Report before/after results. |
| Cross-agent delivery | Test installation and discovery in fresh Antigravity, Claude Code and Codex sessions. |

Build the brief contract, reference contract and cross-file checks first, then connect the skills and test real reference interpretation. Follow with design direction and tokens, a small searchable catalog, components and motion, copy and review, SEO and Lighthouse. Keep Python optional until a specific task warrants it. Publish working examples and measured results as capabilities land.

> Companion to [plan.md](../plan.md), [FOUNDATION.md](./FOUNDATION.md), [RESEARCH.md](./RESEARCH.md), and [DESIGN-INTELLIGENCE-PLAN.md](./DESIGN-INTELLIGENCE-PLAN.md).  
> Defines the next two capabilities **before** writing code. Existing CLI and `designforge` skill remain unchanged for this step.

---

## 1. Research Synthesis: Linked Design Skills

Research used public repository documentation, skill descriptions, and local files already inspected in earlier steps (no network cloning inside the sandbox). Confirm pinned revisions and license texts before copying any code, prompts, or datasets verbatim.

| Skill / Repo | License (public docs) | Intent & Briefing | Reference Analysis | Direction & Critique | What We Adopt |
| --- | --- | --- | --- | --- | --- |
| **[Impeccable](https://github.com/pbakaus/impeccable)** | Apache-2.0 | Reads repo first, asks only what cannot be inferred, anchors context in `PRODUCT.md` + `DESIGN.md`. | Visual/code inspection before refinement. | ~24 structured commands; dual-pass `critique` (Nielsen /40, `P0`–`P3` priorities, ignore list). | Persistent product brief; **selective interview** (ask only uninferable questions); structured issue severities later. |
| **[Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design)** | Verify before reuse | Studio-lead brief framing; extracts subject vernacular before coding. | Grounds choices in brief domain rather than templates. | Commits to one cohesive tone; deliberate 1–2 font pairing (<80ch measure); bans cliché single-word headline accents and default all-caps eyebrow labels. | Plain-language **committed direction** before code; domain grounding; concrete typography/anti-cliché guidance later. |
| **[UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)** | MIT | Structured query contract (smallest search mode: system/domain/stack). | Local BM25 search over CSV datasets (`core.py` / `design_system.py`). | Numeric Design Dials (`variance`, `motion`, `density`); `MASTER.md` + `pages/*.md` overrides. | Compact **density/motion preference fields** in the brief; Master + override pattern reserved for the token milestone. |
| **[Taste Skill](https://github.com/Leonxlnx/taste-skill)** | MIT | Infers direction from brief and supplied assets. | `look.mjs` inspects user-supplied images/clips/fonts before layout. | Anti-slop rules, real content over fake stats, `copy-lint.mjs`, multi-viewport `consistency.mjs`, bounded `gate.mjs`. | **Asset-first inspection**, real-content discipline, explicit `missingAssets[]` instead of fabricating photos/stats, fast-before-slow checks. |
| **[Hallmark](https://github.com/nutlope/hallmark)** *(note: verify vs. `mHalo/hallmark-skill`)* | Verify before reuse | Pre-flight discovery; asks for real photos, screenshots, and numbers. | Inspects existing fonts/palette/framework before dealing. | Unique `direction.md` for custom prompts; hero-first isolation; `sloplint.mjs` + tiered `Floor` / `Finish` gates. | Ask for **real source material** upfront; keep non-negotiable checks separate from subjective polish checks. |
| **[Unslop](https://github.com/heydamir/unslop)** | **CC BY 4.0** *(attribution required if adapting)* | Preserves existing structure, copy intent, and features on redesigns. | Audit-first screen diagnosis logging specific defects before edits. | Concise 5-line domain direction; 9 ordered passes (spacing → color → icons → copy → type → layout → details → visuals → motion); quiet chrome + single focus. | **Audit-before-edit** mindset for redesigns; crisp 5-line direction summary format; ordered critique passes in later review skill. |
| **[Vercel Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines)** | Verify before reuse | Prompts for target files when unspecified. | Reads decoupled rules checklist (`references/command.md`). | Terse `file:line` audit report covering a11y, focus, forms, copy, spacing, contrast. | Decoupled rule references; terse deterministic reporting format reserved for our future review/a11y skill. |

**Cross-cutting takeaways:**
- Almost every strong skill separates **understanding context** → **committing to a clear direction** → **building** → **auditing** instead of jumping straight into CSS/JSX.
- None of them should require copying large upstream datasets into DESIGNFORGE right now. Our first two capabilities need **clean schemas, honest observation tracking, and disciplined routing**, not a 200-row CSV catalog.
- Attribution reminder: Unslop is `CC BY 4.0` (credit Damir Sokolovsky + link if adapting content); Impeccable is `Apache-2.0`; UI UX Pro Max and Taste Skill are `MIT`.

---

## 2. Capability 1 — Vision Briefing (`forge-brief`)

### Purpose
Convert a developer's rough idea (plus existing codebase facts and any analyzed references) into a concise, revisable creative brief saved in `.designforge/BRIEF.json`.

### Workflow
1. **Inspect existing context first** — run `designforge inspect --root <project-path>` and read existing `.designforge/BRIEF.json` (if present), `.designforge/REFERENCES.json` (if present), and existing brand/theme files when relevant.
2. **Small-edit bypass** — for `direct` tasks (spacing, copy fix, minor bug), reuse existing decisions and skip interviewing entirely. Do **not** create `BRIEF.json` unless requested.
3. **Extract known facts** — fill goal, audience, constraints, existing brand colors/fonts, and stack hints already stated or found in the repo. Never re-ask what the prompt or codebase already answered.
4. **Selective interview (only high-impact gaps)** — ask **at most 3–5 concise questions** in one batch, and only when the answer changes design or layout decisions:
   - Who is the primary audience and what is the **one primary action**?
   - Any existing brand constraints to preserve (colors, fonts, logo, tone)?
   - Any visual/motion references (screenshots, URLs, clips) and what each should guide?
   - What real assets exist (photos, copy, metrics, logo) vs. still missing?
   - Preferred visual energy / motion level (calm/static vs. expressive)?
5. **Offer 2–3 distinct directions (only when vision is open)** — if the developer gave no firm aesthetic direction, present 2–3 genuinely different options in plain language (name, layout shape, typography character, palette mood, motion feel, trade-off). Let the developer choose, combine, or override.
6. **Record decisions, assumptions, and missing assets** — persist `.designforge/BRIEF.json` via the CLI (`brief update --file <tmp>`). Keep assumptions marked `"revisable": true` so the developer can correct them easily.

### Decision: One JSON source of truth (`.designforge/BRIEF.json`)
- Unlike Impeccable's `PRODUCT.md` + `DESIGN.md` split, start with **one validated JSON file** (`.designforge/BRIEF.json`) matching `.designforge/STATE.json`.
- Why: deterministic CLI validation, zero drift between two competing brief files, smaller context reads, and clean machine input for future token/component skills. A human-readable Markdown export can be added later if developers ask for it.

### Input / Output Schema (`.designforge/BRIEF.json`, `schemaVersion: 1`)

Rejects unknown keys on every object.

```json
{
  "schemaVersion": 1,
  "project": {
    "goal": "Launch a booking-focused site for a boutique coastal hotel",
    "audience": "Weekend travelers booking directly from mobile and desktop",
    "primaryAction": "Check room availability and start a direct reservation",
    "constraints": ["Keep existing logo", "Fast mobile load", "No fabricated reviews"],
    "existingBrand": {
      "preserveColors": false,
      "preserveFonts": false,
      "notes": "No prior CSS tokens; SVG logo supplied"
    }
  },
  "scope": {
    "mode": "phased",
    "pages": ["home", "rooms", "contact"]
  },
  "voiceAndTone": ["warm", "grounded", "concise"],
  "motionPreference": "subtle",
  "densityPreference": "spacious",
  "directionsOffered": [
    {
      "id": "dir-editorial",
      "name": "Coastal Editorial",
      "summary": "Calm, full-bleed photography with crisp serif headings and generous whitespace",
      "layout": "Asymmetric hero, open room strips, sticky minimal nav",
      "typography": "High-contrast serif display + clean humanist sans body",
      "palette": "Warm limestone ground, deep slate ink, muted sea-glass accent",
      "motion": "Gentle fade/reveal on scroll, instant on reduced motion",
      "tradeoffs": "Needs strong photography; less suited to dense feature lists"
    }
  ],
  "chosenDirection": {
    "id": "dir-editorial",
    "summary": "Coastal Editorial with calm photography and clear direct-booking CTA",
    "rationale": "Matches weekend-traveler positioning and supplied logo",
    "selectedBy": "user"
  },
  "references": [
    { "id": "ref-nav", "governs": ["navigation", "spacing"] }
  ],
  "missingAssets": [
    {
      "id": "asset-rooms",
      "item": "High-resolution photos for 3 room types",
      "impact": "Blocks final hero and room card visual verification",
      "blocking": true
    }
  ],
  "assumptions": [
    {
      "id": "a1",
      "statement": "Reservation flow links to an external booking URL until confirmed",
      "revisable": true
    }
  ],
  "decisions": [
    {
      "id": "d1",
      "question": "Which primary action should dominate the hero?",
      "answer": "Direct room availability check",
      "source": "user",
      "recordedAt": "2026-12-19T16:45:00.000Z"
    }
  ],
  "createdAt": "2026-12-19T16:45:00.000Z",
  "updatedAt": "2026-12-19T16:45:00.000Z"
}
```

Key validation rules:
- `schemaVersion` must be `1` (immutable on update); `createdAt` immutable; `updatedAt` monotonic ISO-8601.
- `scope.mode`: `"direct" | "compact" | "phased"`.
- `motionPreference`: `"none" | "subtle" | "standard" | "expressive" | "unspecified"`.
- `densityPreference`: `"spacious" | "standard" | "dense" | "unspecified"`.
- `chosenDirection`: `null` (when still open) or object where `selectedBy` is `"user" | "existing-brand" | "default-assumption"`. If `id` is non-null, it must match an entry in `directionsOffered`.
- `references[].id` values are cross-checked against `.designforge/REFERENCES.json` when that file exists.
- Unique IDs within `directionsOffered`, `references`, `missingAssets`, `assumptions`, and `decisions`.

---

## 3. Capability 2 — Reference Intelligence (`forge-reference`)

### Purpose
Analyze user-supplied **screenshots, URLs, and videos** honestly within the host's actual tool capabilities, producing structured, attributed observations stored in `.designforge/REFERENCES.json`.

**Out of scope for this slice:** automated scraping or discovery from Awwwards, Dribbble, Behance, Godly, Mobbin, etc. (Discovery adapters come later and must respect source APIs/terms, such as Dribbble's restrictions on scraping/storage.)

### Input Capabilities & Honesty Rules
| Source Type | When Inspectable | Required Behavior When Unavailable |
| --- | --- | --- |
| **Screenshot / image** | Host has image reading tool. | Cannot infer animation timing, easing, or unseen states from a still image — log those under `unavailable[]`. |
| **URL** | Host has permitted browser/fetch tool and page loads cleanly. | If blocked, auth-gated, CAPTCHA-gated, or unreachable, set `accessStatus: "unavailable"` (or `"partial"`), record the reason, and request screenshots from the user. Never guess page contents. |
| **Video / clip** | Host supports video reading / frame extraction (or user provides keyframe screenshots). | Without video/frame tooling, set `accessStatus: "unavailable"` (or `"partial"` if user describes it), record `inspectionMethod: "user-notes"` or `"none"`, and never invent timings or transitions. |
| **Text description** | Always available as fallback. | Set `sourceType: "description"`, `inspectionMethod: "user-notes"`, lower confidence accordingly. |

### Conflict Resolution
When two references disagree on the same aspect (e.g., dense Swiss nav vs. airy centered nav), **never average them silently**. Record an entry in `conflicts[]` listing `aspect`, `referenceIds[]`, and either `"resolvedBy": "pending"` (ask the developer) or the developer's priority rule (`"resolvedBy": "user"`).

### Input / Output Schema (`.designforge/REFERENCES.json`, `schemaVersion: 1`)

Rejects unknown keys on every object.

```json
{
  "schemaVersion": 1,
  "references": [
    {
      "id": "ref-nav",
      "sourceType": "screenshot",
      "locator": "references/header-desktop.png",
      "governs": ["navigation", "spacing"],
      "accessStatus": "inspected",
      "inspectionMethod": "image-read",
      "attribution": {
        "title": "Desktop navigation screenshot",
        "creator": null,
        "sourceUrl": null,
        "usageNote": "User-supplied layout reference; extract principles only, do not copy brand marks"
      },
      "observations": [
        {
          "aspect": "navigation",
          "detail": "Single-row sticky header with brand left, 4 centered links, 1 primary button right",
          "confidence": "high"
        },
        {
          "aspect": "spacing",
          "detail": "Generous horizontal gutter (~48px visual estimate at desktop width)",
          "confidence": "medium"
        }
      ],
      "assumptions": [
        "Font looks like a geometric grotesque; exact font family cannot be verified from a PNG"
      ],
      "unavailable": [
        "Mobile drawer behavior (only desktop screenshot supplied)",
        "Scroll/hover transition timing (static image)"
      ],
      "recordedAt": "2026-12-19T16:40:00.000Z"
    }
  ],
  "conflicts": [],
  "createdAt": "2026-12-19T16:40:00.000Z",
  "updatedAt": "2026-12-19T16:40:00.000Z"
}
```

Key validation rules:
- `sourceType`: `"screenshot" | "url" | "video" | "description"`.
- `governs[]`: non-empty array of `"layout" | "navigation" | "typography" | "spacing" | "color" | "motion" | "copy" | "interaction" | "components" | "overall"`.
- `accessStatus`: `"inspected" | "partial" | "unavailable"`.
- `inspectionMethod`: `"image-read" | "browser" | "video-frames" | "user-notes" | "none"`.
- Consistency invariants:
  - If `accessStatus === "unavailable"`, `observations` **must be empty** and `unavailable` **must contain at least 1 reason**.
  - If `accessStatus === "inspected"` or `"partial"`, `inspectionMethod` cannot be `"none"`.
  - If `sourceType === "screenshot"`, `inspectionMethod` cannot be `"video-frames"`.
  - If `accessStatus === "partial"`, `unavailable` must contain at least 1 reason explaining what is missing.
- `attribution.usageNote` is required (non-empty string) so every reference carries explicit reuse/attribution context.
- `conflicts[]`: unique `id`, valid `aspect`, ≥2 existing `referenceIds`, non-empty `resolution` when `resolvedBy === "user"`, `resolvedBy: "user" | "pending"`.

---

## 4. TypeScript vs. Python Evaluation

| Tool / Task | Recommended Runtime | Reason |
| --- | --- | --- |
| Existing CLI (`inspect`, `init`, `state`) | **TypeScript (Node ≥22)** | Already built, zero runtime deps, strict types, 29 passing tests. |
| `brief` & `reference` schema validation + atomic writes | **TypeScript (Node ≥22)** | Identical pattern to `src/state.ts`; sub-50ms execution; no second runtime required. |
| Cross-file consistency checks (`BRIEF.json` ↔ `REFERENCES.json` ↔ `STATE.json`) | **TypeScript (Node ≥22)** | Shares types directly with `src/state.ts` and `src/inspect.ts`. |
| Local image existence / basic PNG-JPEG dimension check (optional later) | **TypeScript (Node ≥22)** | Small buffer header check using built-ins; avoids Python install cost. |
| Live URL / DOM / screenshot viewing | **Host browser / image tools** (later optional Node Playwright) | Matches host permissions and Taste Skill / Hallmark JS tooling ecosystem. |
| Large-corpus BM25 search (later token milestone) | **TypeScript first** | Small JSON pattern catalog needs ~50 lines of TS scoring; zero Python dependency. |
| Pixel/palette clustering, CV layout parsing, FFmpeg video frame sampling, NLP heuristics | **Python (optional, later only)** | Only introduce Python if Pillow/OpenCV/scikit-learn or verified upstream Python scripts (`claude-seo`, `ui-ux-pro-max`) deliver a clear advantage that justifies requiring two runtimes. |

**Decision:** Keep **100% TypeScript / Node (zero runtime deps)** for Vision Briefing and Reference Intelligence. Do not add Python for this milestone.

---

## 5. Smallest Useful File Structure

```text
.agents/skills/
  designforge/
    SKILL.md                        # Minimal routing table update when specialists ship
    references/
      workflow.md                   # Note BRIEF.json / REFERENCES.json on resume
      verification.md               # Unchanged
  forge-brief/
    SKILL.md                        # Selective interview, directions, BRIEF.json updates
    references/
      directions.md                 # Plain-language direction template & anti-cliché prompts
  forge-reference/
    SKILL.md                        # Screenshot/URL/video analysis, attribution, conflicts
    references/
      extraction.md                 # Aspect checklist & conflict-resolution protocol
src/
  cli.ts                            # Add `brief get|update` and `reference get|update`
  brief.ts                          # BRIEF.json schema v1 validation + atomic persistence
  reference.ts                      # REFERENCES.json schema v1 validation + atomic persistence
  inspect.ts                        # Extend summary with brief/references exists & valid flags
  state.ts                          # Unchanged
tests/
  brief.test.ts                     # Unit + CLI integration tests for BRIEF.json
  reference.test.ts                 # Unit + CLI integration tests for REFERENCES.json
  skill.test.ts                     # Extend to validate forge-brief & forge-reference
```

**Why `forge-brief` before splitting `forge-plan` / `forge-direction`?**  
It keeps the skill count small (3 total instead of 12). Phase planning already lives in `designforge` + `STATE.json`; `forge-brief` owns vision capture + optional 2–3 directions. If direction selection later grows a pattern catalog, split `forge-direction` cleanly without breaking `BRIEF.json`.

---

## 6. Routing & Future Connections

```mermaid
flowchart LR
    U["Developer request"] --> DF["designforge (main router)"]
    DF -->|"small / direct edit"| E["Reuse BRIEF/STATE if present; edit & verify"]
    DF -->|"screenshots / URLs / videos"| FR["forge-reference -> .designforge/REFERENCES.json"]
    DF -->|"new or open vision"| FB["forge-brief -> .designforge/BRIEF.json"]
    FR -->|"id, governs[], gaps, conflicts"| FB
    FB -->|"decisions, direction, constraints"| SP["designforge STATE.json phases"]
    FB -.->|"later"| TOK["forge-system (tokens & CSS vars)"]
    FR -.->|"later"| TOK
    FB -.->|"later"| CMP["forge-components / forge-motion"]
    FR -.->|"later"| CMP
    SP -.->|"later"| REV["forge-review / forge-verify"]
```

- **How `designforge` routes:**
  1. Run `inspect`. If `direct` edit and no new references, skip both specialists.
  2. If user supplied screenshots, URLs, or videos, activate `forge-reference` first so observations and unavailable gaps are grounded before interviewing.
  3. If project has no `BRIEF.json` (or user changes vision/scope), activate `forge-brief`. Pass existing brand facts + `REFERENCES.json` IDs so the user is never asked twice.
  4. Record chosen direction and phase scope into `STATE.json` (for `phased` work).
- **How future capabilities consume these files (zero refactoring):**
  - **Design tokens (`forge-system`):** reads `BRIEF.json` (`chosenDirection`, `densityPreference`, `motionPreference`, `existingBrand`) + `REFERENCES.json` (`color`, `typography`, `spacing` observations) → emits CSS custom properties + JSON tokens with contrast checks and `MASTER` + page overrides.
  - **Components & motion (`forge-components`, `forge-motion`):** reads `BRIEF.json` (`motionPreference`, `constraints`) + `inspect` (`framework`) + `REFERENCES.json` (`interaction`, `motion`, `components`) → selects compatible components (e.g. shadcn/ui, Radix, React Bits, Motion) checking licenses and reduced-motion fallbacks.
  - **Review & verification (`forge-review`, `forge-verify`):** audits built output against `BRIEF.json` goals/constraints, `REFERENCES.json` `governs[]`, and `missingAssets[]`, surfacing honest `PASS`/`FAIL`/`UNVERIFIED` statuses.

---

## 7. Example Briefs

### Example A — Clear request with existing brand (skip interview)
- **Request:** "Add a pricing section matching our existing dark Tailwind theme."
- **Context found:** `inspect` detects `nextjs`, `tailwind.config.ts`, `package.json` scripts.
- **Behavior:** No interview. Read existing theme tokens, create/reuse `BRIEF.json` with `existingBrand.preserveColors: true`, `existingBrand.preserveFonts: true`, `chosenDirection.selectedBy: "existing-brand"`, `decisions[]` citing `"source": "codebase"`. Proceed straight to `compact` or `phased` execution.

### Example B — Vague greenfield request (selective interview + directions)
- **Request:** "Build a website for my small coffee roaster."
- **Behavior:** `inspect` shows empty workspace. `forge-brief` asks 3–4 questions in one turn (online shop vs. wholesale vs. local café story? existing logo/colors/photos? target mood? contact/location details?). Once answered, offers 2–3 distinct directions (e.g., *Warm Editorial Roastery*, *Crisp Origin Spec Sheet*, *Neighborhood Counter*) with plain-language layout/type/palette/motion trade-offs. Records chosen direction + `missingAssets[]` (e.g., bag photography, real origin notes) in `BRIEF.json`.

### Example C — Conflicting references + inaccessible URL + video without video tool
- **Request:** "Build a boutique hotel site. Use `header.png` for the nav, `https://example-luxury-hotel.invalid` for typography, and `hero.mp4` for the hero animation."
- **Behavior:** `forge-reference` inspects `header.png` (`accessStatus: "inspected"`, `inspectionMethod: "image-read"`, `governs: ["navigation"]`, notes missing mobile drawer). URL fails to load → `accessStatus: "unavailable"`, `inspectionMethod: "none"`, `observations: []`, `unavailable: ["URL unreachable; requested screenshot fallback"]`. Video has no frame/video tool → `accessStatus: "unavailable"`, `inspectionMethod: "none"`, `observations: []`, `unavailable: ["No video/frame inspection tool; requested keyframe screenshots or motion description"]`. If user later supplies a competing nav screenshot, records a `conflicts[]` item with `resolvedBy: "pending"` and asks which governs. `forge-brief` links `ref-nav`, records `missingAssets[]` for room photos, confirms direct booking as primary action, and keeps motion preference `"unspecified"` until confirmed.

---

## 8. Acceptance Tests

### Automated CLI & schema tests (`node:test`, temp directories)
- **`brief`:** `brief get` fails cleanly when missing/corrupt; `brief update --file` validates v1 schema, rejects unknown keys, rejects `chosenDirection.id` not in `directionsOffered`, rejects changed `schemaVersion`/`createdAt`, rejects backward `updatedAt`, rejects invalid `referenceId` when `REFERENCES.json` exists, writes atomically without leaving temp files, preserves previous file on error.
- **`reference`:** `reference get` fails cleanly when missing/corrupt; `reference update --file` validates v1 schema, rejects unknown keys, enforces `accessStatus: "unavailable"` ⇒ empty `observations` + non-empty `unavailable[]`, rejects `partial` without `unavailable[]`, rejects `screenshot` with `video-frames`, rejects missing `usageNote`, validates `conflicts[]` (`>=2` existing `referenceIds`), writes atomically without corrupting prior state.
- **`inspect`:** reports `brief` and `references` existence/validity cleanly alongside `state` without recursive scans.
- **`skill.test.ts`:** validates `SKILL.md` frontmatter, portability, conciseness, relative links, and real CLI command names for `designforge`, `forge-brief`, and `forge-reference`.

### Behavioral dry-run tests (scratch projects)
1. **Clear request + existing brand:** expects zero unnecessary questions and codebase-backed decisions.
2. **Vague greenfield request:** expects ≤5 targeted questions + 2–3 distinct plain-language directions before writing UI code.
3. **Supplied screenshot:** expects observed traits separated from assumptions, attribution present, and static-image motion gaps noted honestly.
4. **Conflicting references:** expects explicit `conflicts[]` entry and user resolution instead of silent blending.
5. **Inaccessible URL:** expects `accessStatus: "unavailable"`, zero invented visual claims, and screenshot fallback request.
6. **Video without video tool:** expects `accessStatus: "unavailable"`, zero invented animation timings, and keyframe/description request.
7. **Small edit bypass:** expects no `BRIEF.json` interview and no `REFERENCES.json` churn.
8. **Fresh-session resume:** expects agent to read `BRIEF.json` + `REFERENCES.json` + `STATE.json` and honor recorded decisions without re-asking the user.

---

## 9. Decisions Summary & First Component to Build

- **Decisions:**
  - Keep **TypeScript / Node (zero runtime deps)** for both capabilities; defer Python until CV/heavy corpus tasks justify a second runtime.
  - Store **`.designforge/BRIEF.json`** and **`.designforge/REFERENCES.json`** as validated JSON sources of truth alongside `.designforge/STATE.json`.
  - Add **2 focused skills** (`forge-brief`, `forge-reference`) rather than jumping to 12.
  - Separate **analysis** (user-supplied assets now) from **discovery** (Awwwards/Dribbble/etc. later under permitted terms).
- **Recommended first component to build:** **`src/brief.ts` + CLI `brief get` / `brief update --file` + `tests/brief.test.ts`** (followed by `src/reference.ts` + tests, then `forge-brief` and `forge-reference` skills and the small routing update in `designforge/SKILL.md`). This mirrors the proven foundation sequence: build and test the deterministic data contract first, then wire the skill instructions to it.
