<h1 align="center">DESIGNFORGE</h1>

<p align="center">
  <b>Claude Code design skills for building websites with 3D, hover effects and scroll animation.</b><br>
  Also works with Codex, Cursor and Antigravity. Asks before it builds, and flags generic AI-looking design.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.2.0-blue?style=for-the-badge" alt="Version 0.2.0">
  <img src="https://img.shields.io/badge/license-Apache--2.0-green?style=for-the-badge" alt="License: Apache 2.0">
  <img src="https://img.shields.io/badge/agent_skills-16-purple?style=for-the-badge" alt="16 agent skills">
  <img src="https://img.shields.io/badge/supported_hosts-4-orange?style=for-the-badge" alt="4 supported coding agent hosts">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22+">
  <img src="https://img.shields.io/badge/TypeScript-CLI-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript CLI">
  <img src="https://img.shields.io/badge/Python-3.10%2B_optional-yellow?style=flat-square&logo=python&logoColor=white" alt="Python 3.10+ (optional)">
  <img src="https://img.shields.io/badge/runtime_npm_deps-0-lightgrey?style=flat-square" alt="Zero runtime npm dependencies">
</p>

<p align="center">
  <a href="#quick-installation">Install</a> ·
  <a href="#demo-and-example-websites">Examples</a> ·
  <a href="#first-website-walkthrough">Walkthrough</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#cli-reference">CLI</a> ·
  <a href="#known-limitations">Limitations</a>
</p>

---

DESIGNFORGE gives AI coding agents the structure that design-led web work usually lacks: reusable **agent skills**, a **TypeScript CLI**, a **Python design-intelligence layer**, **persistent project records**, **reference analysis workflows**, **design recommendations**, **motion planning** and **verification tools**.

The aim is to help developers build distinctive websites with deliberate typography, color, imagery, layout, motion and interaction, without having to re-explain the design intent in every session. DESIGNFORGE does not promise that every generated website will be award-winning; it gives the agent a better process and better inputs.

```bash
# From your existing project directory
npx @pearlin/designforge@latest install
```

> [!NOTE]
> **Publication status.** npm serves `0.1.0`. This source is `0.2.0`, which is not published yet; to try it now, use [local development installation](#local-development-installation).

## Install as a Claude Code plugin

```bash
claude plugin marketplace add Pearlin-Tech/DESIGNFORGE
```

```bash
claude plugin install designforge@designforge
```

This installs the 16 skills. The CLI is not prebuilt in the plugin, and the enforced question gate needs the [project install](docs/INSTALLATION.md#enforced-question-gate-claude-code).

## One plain prompt, a finished moving site

Say "make a website for my bakery". The skill works out the rest:

1. **Direct**: picks the idea, look, effects and which reference site to take what from.
2. **Ask**: usually five to eight questions fitted to the request, including which pages you want. "You decide" is a valid answer.
3. **Study**: opens live reference sites and measures their type, colour, hover and motion.
4. **Scaffold**: writes a composed, animated first version to adapt, so any model starts strong. A "website" gets linked pages that suit its type, or exactly the ones you name; a "landing page" gets one.
5. **Prove**: opens the page in Chrome at desktop and phone size, fails it if it is static, broken or unfinished, and returns the whole site as one image to judge.
6. **Learn**: what you keep, remove and complain about is noted on your machine, so the next site starts closer to your taste.

### It keeps itself current, and works with your other skills

- A background job reads two design galleries' public feeds every few days, with no model calls. New sites that fit your project show up in `direct`.
- Once a day it asks npm for the latest version. When there is one, your agent is told to offer the update before design work. Copies older than 0.2.0 cannot be notified.
- Installed UI skills such as palette or component helpers are detected and given a supporting job. DesignForge leads and names whatever helped.
- Set `DESIGNFORGE_OFFLINE=1` to turn both network checks off.

## Updating

```bash
npx @pearlin/designforge@latest install --hosts <your-agent> --force
```

Add `--hooks` if you used it before. Project records are kept.

```bash
node dist/cli.js direct --query "website for my bakery"
node dist/cli.js scaffold --query "website for my bakery" --root /path/to/empty/folder
node dist/cli.js proof --root /path/to/project
```

The checks are a floor. They cannot promise an award: images, copy and the model still decide how good it gets.

### Effects

| Kind | Effects |
|---|---|
| 3D and depth | `hero-3d` (or your `.glb`), `tilt`, `orbit`, `depth` |
| Scroll | `hero-zoom`, `scroll-film`, `circle-reveal`, `sideways`, `sticky-stack`, `light-words`, `marquee`, `rise` |
| Hover and pointer | `link-preview`, `accordion`, `before-after`, `magnetic` |
| Type and texture | `rising-lines`, `scramble`, `film-grain`, `curved-text` |
| Menu | `logo-menu` |
| Drama and ground | `page-tear`, `image-wall`, `glass`, `lightning`, `backdrop`, `rails` |

Plain JavaScript and CSS, no build step, with touch and reduced-motion versions. Ten more, from liquid distortion to ASCII, come as build recipes: `direct --technique <name>`.

---

## Table of Contents

1. [Why DESIGNFORGE exists](#why-designforge-exists)
2. [Demo and example websites](#demo-and-example-websites)
3. [Quick installation](#quick-installation)
4. [Supported coding agents](#supported-coding-agents)
5. [First website walkthrough](#first-website-walkthrough)
6. [Features](#features)
7. [Interactive briefing](#interactive-briefing)
8. [Reference intelligence](#reference-intelligence)
9. [Python creative pipeline](#python-creative-pipeline)
10. [Design systems and imagery](#design-systems-and-imagery)
11. [Animation and motion](#animation-and-motion)
12. [Skills catalog](#skills-catalog)
13. [Architecture](#architecture)
14. [Persistent project records](#persistent-project-records)
15. [CLI reference](#cli-reference)
16. [Repository structure](#repository-structure)
17. [Development setup](#development-setup)
18. [Testing and verification](#testing-and-verification)
19. [Privacy and data handling](#privacy-and-data-handling)
20. [Licensing and attribution](#licensing-and-attribution)
21. [Contributing](#contributing)
22. [Known limitations](#known-limitations)
23. [Roadmap](#roadmap)
24. [Project author](#project-author)

---

## Why DESIGNFORGE exists

A one-line request such as *"build a premium architecture studio website"* leaves an AI coding agent with almost no design direction. The usual result is a competent but generic page: default fonts, safe palettes, stock-looking imagery and motion added as an afterthought.

DESIGNFORGE addresses the gaps that cause that outcome:

| Problem | How DESIGNFORGE responds |
|---|---|
| Vague briefs produce generic sites | Asks only the high-impact missing questions and records the answers |
| Agents rarely study references properly | Reference records separate observed evidence from assumptions |
| Typography, color and imagery are decided ad hoc | A compact creative plan fixes direction before implementation |
| Motion is bolted on late | Motion is planned per section, with reduced-motion and mobile alternatives |
| Decisions are lost between sessions | Briefs, references, assets and design tokens persist in `.designforge/` |
| "It looks fine" is never checked | Browser verification and review workflows check rendered behavior |

**Design principle:** the coding agent performs creative interpretation and website implementation. DESIGNFORGE provides instructions, structured data and local tools; it does not replace the agent's judgment.

---

## Demo and example websites

The repository ships example websites under [`examples/`](examples/). They are demonstrations of the kinds of output the workflow targets, not benchmarks.

| Order | Example | Focus |
|---|---|---|
| 1 | [`examples/scrub-atelier/`](examples/scrub-atelier/) | Continuous text and image scroll choreography |
| 2 | [`examples/cala-solene/`](examples/cala-solene/) | Cinematic hospitality and pinned storytelling |
| 3 | [`examples/studio-lab/`](examples/studio-lab/) | React, Motion, Lenis and WebGL |
| 4 | [`examples/tomas-vela/`](examples/tomas-vela/) | Editorial portfolio, hover previews and orbital gallery |
| 5 | [`examples/kuro-architecture/`](examples/kuro-architecture/) | Quiet architectural art direction |
| 6 | [`examples/nocturne-foundry/`](examples/nocturne-foundry/) | Bold kinetic creative portfolio |
| 7 | [`examples/motion-3d-lab/`](examples/motion-3d-lab/) | Progressive 3D showcase |

<!--
PREVIEW MEDIA (add real captures before publishing, then delete this comment):
A short screen recording communicates scroll motion far better than still images.

<p align="center">
  <img src="docs/media/scrub-atelier.gif" alt="Scrub Atelier: headline text fades and masks in sync with scrolling imagery" width="800">
</p>

Use descriptive alt text for each preview. Only reference files that exist in the repository.
-->

### Running the examples

**Static examples** (all except Studio Lab): open the example's `index.html` in a browser, or serve the folder locally:

```bash
cd examples/scrub-atelier
python3 -m http.server 8080
# then open http://localhost:8080
```

**Studio Lab** is a separate npm project with its own, isolated frontend dependencies. Install and run it from its own folder, using the scripts defined in [`examples/studio-lab/package.json`](examples/studio-lab/package.json):

```bash
cd examples/studio-lab
npm ci
npm run          # lists the available scripts (development and build commands)
```

---

## Quick installation

Run the installer from the **existing project directory** where you want the skills to live.

```bash
# Intended command following npm publication
npx @pearlin/designforge@latest install
```

### Choose your coding agent

```bash
npx @pearlin/designforge@latest install --hosts antigravity
npx @pearlin/designforge@latest install --hosts codex
npx @pearlin/designforge@latest install --hosts claude
npx @pearlin/designforge@latest install --hosts cursor
```

Install for several hosts at once with a comma-separated list:

```bash
npx @pearlin/designforge@latest install --hosts antigravity,claude,cursor
```

Preview what would be installed without writing anything:

```bash
npx @pearlin/designforge@latest install --dry-run
```

> Run `designforge install --help` (or `node dist/cli.js install --help` from a local build) for the exact flags supported by your version.

### What the installer does

```text
npx @pearlin/designforge@latest install
        |
        v
Detect / select hosts  ──►  Copy skills into each host's skills directory
        |
        v
Bundle runtime into  .designforge/runtime/
  (CLI + Python modules + design catalogs)
        |
        v
Record runtime location in  .designforge/runtime.json
```

| Behavior | Detail |
|---|---|
| **Default: copy install** | Skills are copied into the project, and the runtime is bundled into `.designforge/runtime/`. CLI, Python and catalog access keep working after the temporary `npx` process ends. |
| **Symlink mode** | Available as an alternative to copying. See `install --help` for the exact option. |
| **Repeat installation** | Safe to run again from the same project to refresh the installation. |
| **Existing skills** | Existing skill folders are preserved by default. |
| **`--force`** | Overrides preservation and replaces existing installed skill folders. Use it deliberately. |
| **`--dry-run`** | Shows the planned actions without changing files. |

### Local development installation

Use this path if the npm package is not yet published, or when contributing:

```bash
git clone https://github.com/Pearlin-Tech/DESIGNFORGE.git
cd DESIGNFORGE
npm ci
npm run build
node dist/cli.js install --target /path/to/project
```

More detail: [`docs/INSTALLATION.md`](docs/INSTALLATION.md).

---

## Supported coding agents

| Agent | Project directory |
|---|---|
| Antigravity | `.agents/skills/` |
| Codex | `.agents/skills/` |
| Claude Code | `.claude/skills/` |
| Cursor | `.cursor/skills/` |

- **Antigravity is the primary development host.**
- **Filesystem installation is supported across all four hosts.** Live skill discovery and native popup behavior for Codex, Claude Code and Cursor still require independent host testing.
- Agents discover skills according to their own capabilities. Automatic skill selection and interactive controls (such as selectable question popups) depend on the host.

---

## First website walkthrough

**Example request to your coding agent:**

> Build a premium architecture studio website.

**Expected workflow:**

```mermaid
flowchart TD
    A["1. Inspect the existing project"] --> B["2. Understand business and audience"]
    B --> C["3. Ask only high-impact missing questions"]
    C --> D["4. Offer selectable options when the host supports them"]
    D --> E["5. Recommend 2-3 creative directions when useful"]
    E --> F["6. Analyze supplied references or propose discovery sources"]
    F --> G["7. Plan image art direction, typography and colors"]
    G --> H["8. Generate a compact creative plan"]
    H --> I["9. Select components and motion"]
    I --> J["10. Implement the website"]
    J --> K["11. Verify rendered behavior"]
    K --> L["12. Save decisions for future sessions"]
```

Questions typically cover the main visitor action, visual direction, imagery and motion preferences. Where the host has no native popup, DESIGNFORGE falls back to **numbered options** you can answer with a number.

**Small edits use lightweight routing.** Changing a button label or adjusting spacing does not trigger the full briefing workflow.

### More example prompts

> Redesign this landing page to feel more editorial. Here is a screenshot of the direction I like.

> Use this URL as a reference for the hero, but keep our own palette and copy.

> Add scroll-driven storytelling to the About section, with a reduced-motion fallback.

> Tone the motion down. Keep reveals, remove parallax and the animated background.

---

## Features

- **Agent skills.** Eleven skills covering briefing, references, assets, design system, components, motion, copy, review, SEO and verification.
- **TypeScript CLI.** Inspects projects, manages records, calls the Python layer, exports CSS and runs review, SEO and browser-verification workflows.
- **Python design intelligence.** Standard-library modules for profiling, catalog search, recommendations, discovery ranking, component selection, motion planning, creative planning, video analysis and visual-audit signals.
- **Persistent project records.** Decisions survive between sessions in `.designforge/`.
- **Reference intelligence.** Website, screenshot, video and written-description records that keep evidence and assumptions apart.
- **Creative planning.** A compact blueprint combining composition, typography, palette, section order, motion, components and image prompts.
- **Responsible motion.** Per-section motion with reduced-motion and mobile alternatives; respects the motion level you choose.
- **Local-first.** Project data stays in your project; see [Privacy and data handling](#privacy-and-data-handling).
- **Zero runtime npm dependencies** in the root CLI.

---

## Interactive briefing

The `forge-brief` skill gathers just enough context to avoid generic output.

1. It reads the existing project and any saved `.designforge/BRIEF.json`.
2. It asks only questions whose answers would change the design materially (for example: primary visitor action, visual direction, imagery approach, motion preference).
3. When useful, it proposes **two or three creative directions** and records the one you choose.
4. It saves goals, audience, chosen direction and constraints to the brief for future sessions.

Interactive controls depend on the host. Hosts with native selection UI can present options as choices; otherwise numbered options are used.

---

## Reference intelligence

DESIGNFORGE supports reference records for:

- Websites
- Screenshots
- Videos
- Written descriptions

Records separate **observed evidence**, **assumptions**, **inaccessible material**, **attribution** and **conflicting guidance**, so later decisions can be traced to what was actually seen.

### Discovery catalogs

Discovery ranks places to look for inspiration: **Awwwards, Godly, Land-book, Behance, Dribbble and Mobbin.**

> [!IMPORTANT]
> Discovery results are **uninspected links** until the agent actually reviews them. The CLI is **not** an autonomous website scraper.

### Video analysis

Video analysis uses optional local **FFmpeg** and **ffprobe** for metadata, scene changes and bounded, timestamped frames. The host agent interprets the visual evidence. A still frame cannot establish exact animation timing or easing, and the records say so.

---

## Python creative pipeline

DESIGNFORGE uses standard-library Python modules (no third-party Python packages). The TypeScript CLI calls them through a **JSON bridge**: it passes structured input to the Python module and receives structured JSON output that it can store, cache and hand to the agent.

| Module | Function |
|---|---|
| `profiles.py` | Identify project type and design priorities |
| `search.py` | Search local design catalogs |
| `recommend.py` | Rank design recommendations |
| `discover.py` | Rank reference discovery sources |
| `components.py` | Select compatible component candidates |
| `motion_plan.py` | Produce motion sequences and crop guidance |
| `creative_plan.py` | Combine creative decisions into a blueprint |
| `video_analyze.py` | Extract video metadata and representative frames |
| `visual_audit.py` | Identify contextual visual design review signals |

```text
TypeScript CLI  ──JSON in──►  Python module  ──JSON out──►  TypeScript CLI
                              (profiles, search, recommend, discover,
                               components, motion_plan, creative_plan,
                               video_analyze, visual_audit)
```

### What the creative plan contains

- Project-specific composition
- Typography and palette candidates
- Section order
- Section-level motion
- Component candidates
- Image-generation prompts
- Selected creative direction
- Observed reference cues
- Responsive alternatives
- Evidence limitations
- Persistent cache keys and reuse

```bash
designforge design creative-plan --root . --query "premium architecture studio" --compact
```

The `--compact` option reduces output detail for **token-efficient agent workflows**.

**Python is optional** for core records and CLI functions. Python-powered recommendations require **Python 3.10+**.

---

## Design systems and imagery

### Design system

The `forge-system` skill turns decisions into **design tokens**: typography, palettes with semantic color roles, spacing, and CSS export. Tokens are stored in `.designforge/DESIGN_SYSTEM.json` and linked to the decisions behind them.

```bash
designforge system css --root .
```

### Imagery and image generation

DESIGNFORGE prepares **art-direction prompts** for whatever image-generation tool is available. Prompts can specify:

- Subject and composition
- Lighting
- Material
- Color palette
- Aspect ratio
- Text-safe space
- Mobile cropping
- Authenticity constraints
- Selected creative direction
- Observed visual reference cues

> [!NOTE]
> **The CLI does not generate images.** A host agent or an external image provider performs generation when one is available. Prompts, provenance, crops and missing assets are tracked in `.designforge/ASSETS.json`.

---

## Animation and motion

Supported capabilities:

| Area | Capabilities |
|---|---|
| Imagery | Full-bleed architectural and editorial imagery; focal points and responsive cropping |
| Color and type | Harmonious palettes with semantic color roles; typography hierarchy and spacing |
| Scroll | Scroll-triggered reveals; continuous scroll-scrubbed text masking and fading; sticky storytelling sections |
| Imagery motion | Image parallax and cross-fades |
| Interaction | Hover and navigation transitions |
| Atmosphere | Animated backgrounds; circular galleries |
| 3D | Selective 3D scenes |
| Accessibility and devices | Reduced-motion and mobile alternatives |

Different projects need different levels of motion. A calm architecture portfolio and a kinetic creative studio should not share the same defaults, so **DESIGNFORGE respects the motion preference you select.**

### Component and animation library integration levels

| Level | Libraries |
|---|---|
| **Demonstrated** in the repository | React, Motion, Lenis, Three.js, React Three Fiber, adapted React Bits BlurText, CSS and JavaScript motion |
| **Catalog or conditional candidates** | Skiper UI, Vengeance UI, Animmaster Lib, GSAP / ScrollTrigger |

> [!WARNING]
> Not every external library is bundled or automatically installed. Check each component's license and any entitlements before using it in a project.

---

## Skills catalog

DESIGNFORGE ships **16 skills**. The main `designforge` skill is the entry point: it plans and routes, then loads supporting skills **selectively** rather than loading everything at once.

| Skill | Responsibility |
|---|---|
| `designforge` | Main orchestration, planning and routing |
| `forge-brief` | Vision, questions, creative directions and user decisions |
| `forge-reference` | URL, screenshot, video and description analysis |
| `forge-assets` | Imagery planning, generation prompts, provenance and crops |
| `forge-system` | Design tokens, typography, palettes and CSS export |
| `forge-components` | Component selection and compatibility |
| `forge-motion` | Scroll, text, hover, transitions and motion alternatives |
| `forge-copy` | Website copy, clear CTAs and factual content |
| `forge-review` | Functional code review |
| `forge-seo` | Page-level SEO checks |
| `forge-verify` | Browser verification, fidelity and Lighthouse workflows |
| `forge-3d` | 3D objects and scenes that fit the subject |
| `forge-scout` | Learns from shared links, reactions and fresh gallery entries |
| `forge-color` | Colour themes with guaranteed contrast |
| `forge-plan` | Section-by-section plan; reference, director, builder and critic roles |
| `forge-remix` | One trait each from several sites, rebuilt as a new design |

### Routing model

```mermaid
flowchart LR
    U["User request"] --> M["designforge (router)"]
    M -->|"new site / redesign"| B["forge-brief"]
    M -->|"references supplied"| R["forge-reference"]
    M -->|"imagery needed"| A["forge-assets"]
    M -->|"tokens and type"| S["forge-system"]
    M -->|"components"| C["forge-components"]
    M -->|"motion"| MO["forge-motion"]
    M -->|"copy"| CP["forge-copy"]
    M -->|"review"| RV["forge-review"]
    M -->|"SEO"| SE["forge-seo"]
    M -->|"verify"| V["forge-verify"]
    M -->|"small edit"| L["Lightweight route (no full briefing)"]
```

Which supporting skills load depends on the task. Small edits skip most of them.

---

## Architecture

### System flow

```text
Developer request
       |
       v
Coding agent + DESIGNFORGE skills
       |
       v
TypeScript CLI
       |
       +-----------------------------+
       |                             |
       v                             v
Project records                Python bridge
       |                             |
       |                     Design catalogs
       |                     Recommendations
       |                     Motion planning
       |                     Creative planning
       |                     Video analysis
       |                             |
       +--------------+--------------+
                      |
                      v
              Agent implementation
                      |
                      v
              Browser verification
                      |
                      v
              Feedback & refinement
```

> **Who does what.** The coding agent performs creative interpretation and website implementation. DESIGNFORGE provides instructions, structured data and local tools.

### Layers

```mermaid
flowchart TB
    subgraph L1["Layer 1 - Intent"]
        I["Requests, business requirements, screenshots, reference URLs, videos, feedback"]
    end
    subgraph L2["Layer 2 - Agent skills (instructions)"]
        SK["16 skills: designforge router + forge-brief, reference, assets, system, components, motion, copy, review, seo, verify, 3d, scout, color, remix, plan"]
    end
    subgraph L3["Layer 3 - TypeScript CLI (local tools)"]
        CLI["inspect, init, brief, reference, design, components, system, review, seo, verify, install"]
    end
    subgraph L4["Layer 4 - Data and intelligence"]
        REC[".designforge/ records"]
        PY["Python modules + design catalogs (JSON bridge)"]
    end
    subgraph L5["Layer 5 - Output and checks"]
        IMP["Agent implements the website"]
        VER["Browser verification, review, SEO, Lighthouse (optional)"]
    end
    I --> SK --> CLI
    CLI --> REC
    CLI --> PY
    REC --> IMP
    PY --> IMP
    IMP --> VER
    VER -->|"feedback and refinement"| SK
```

| Layer | Responsibility | Lives in |
|---|---|---|
| Intent | What the developer wants and supplies | Your prompts and files |
| Skills | How the agent should plan, ask, research and route | `.agents/skills/` (source), copied to host directories |
| CLI | Deterministic local operations and records | `src/` |
| Data and intelligence | Catalogs, ranking, planning, persistence | `data/design/`, `tools/design_knowledge/`, `.designforge/` |
| Output and checks | Implementation and verification of rendered behavior | Your project; browser tooling |

Deeper detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Persistent project records

DESIGNFORGE stores decisions in a `.designforge/` folder inside your project. Records are **created as needed**, so you will not see every file immediately.

```text
.designforge/
├── STATE.json
├── BRIEF.json
├── REFERENCES.json
├── ASSETS.json
├── DESIGN_SYSTEM.json
├── runtime.json
├── runtime/
└── cache/
```

| File | Purpose |
|---|---|
| `STATE.json` | Phases, progress, acceptance criteria and decisions |
| `BRIEF.json` | Goals, audience, chosen direction and constraints |
| `REFERENCES.json` | Observations, attribution and conflicts |
| `ASSETS.json` | Image prompts, provenance, crops and missing assets |
| `DESIGN_SYSTEM.json` | Design tokens and linked decisions |
| `runtime.json` | Installed runtime location |
| `runtime/` | Bundled CLI, Python modules and catalogs |
| `cache/` | Reusable creative plans |

---

## CLI reference

Examples (run from your project root):

```bash
designforge inspect --root .
designforge init --root . --mode phased
designforge brief get --root .
designforge reference get --root .
designforge design profile --root . --query "architecture studio"
designforge design creative-plan --root . --query "premium architecture studio" --compact
designforge components select --root .
designforge system css --root .
designforge review code --root .
designforge seo check --root .
designforge verify browser --root .
```

| Command | Purpose |
|---|---|
| `designforge install` | Install skills and bundle the runtime (`--hosts`, `--dry-run`, `--target`, `--force`) |
| `designforge inspect` | Inspect the project |
| `designforge init` | Initialize project records (e.g. `--mode phased`) |
| `designforge brief get` | Read the saved brief |
| `designforge reference get` | Read saved reference records |
| `designforge design profile` | Profile project type and design priorities |
| `designforge design creative-plan` | Build the creative blueprint (`--compact` for smaller output) |
| `designforge components select` | Select compatible component candidates |
| `designforge gate start\|status\|check\|off` | Question gate: what is still unanswered before UI code (Python) |
| `designforge direct` | Turn a request into a design direction (Python) |
| `designforge scaffold` | Write a composed, animated first version (Python) |
| `designforge plan new\|check\|show` | The section-by-section creative plan (Python) |
| `designforge palette` | Colour themes from a brand colour or mood (Python) |
| `designforge render` | Turn a scene drawn in code into an image file (Chrome) |
| `designforge proof` | Check the page in Chrome and return one overview image (Python, Chrome) |
| `designforge learn add\|feedback\|reference\|list` | Lessons and taste kept between projects (Python) |
| `designforge update check` | Is a newer version out |
| `designforge research plan\|visit\|add\|status` | Study live reference sites per aspect before building (Python) |
| `designforge effects list\|add` | Copy ready-made 3D and hover effects into a project (Python) |
| `designforge design slop` | Flag generic AI-made patterns and claims the user never supplied (Python) |
| `designforge install --hooks` | Also add Claude Code hooks that enforce the gate |
| `designforge system css` | Export design tokens as CSS |
| `designforge review code` | Functional code review |
| `designforge seo check` | Page-level SEO checks |
| `designforge verify browser` | Browser verification |

> Optional flags vary by command. Use `designforge <command> --help` for the authoritative list for your version.

### When `designforge` is not on your PATH

After a default install, the CLI is bundled inside your project rather than installed globally. The location is recorded in `.designforge/runtime.json`. Invoke the bundled entry point with Node:

```bash
node <runtime-directory>/dist/cli.js inspect --root .
```

From a local checkout of this repository, use `node dist/cli.js ...` after `npm run build`.

---

## Repository structure

```text
DESIGNFORGE/
├── .agents/skills/
├── src/
├── tools/design_knowledge/
├── data/design/
├── scripts/
├── tests/
├── examples/
├── docs/
├── package.json
├── package-lock.json
├── LICENSE
├── THIRD_PARTY_NOTICES.md
├── PRIVACY.md
├── AGENTS.md
├── CLAUDE.md
└── README.md
```

| Path | Purpose |
|---|---|
| `.agents/skills/` | The 16 DESIGNFORGE skills (instructions for coding agents) |
| `src/` | TypeScript CLI source |
| `tools/design_knowledge/` | Python modules (profiles, search, recommend, discover, components, motion plan, creative plan, video analysis, visual audit) |
| `data/design/` | Local design catalogs used by the Python layer |
| `scripts/` | Build, packaging and maintenance scripts |
| `tests/` | TypeScript and Python tests |
| `examples/` | Demonstration websites |
| `docs/` | Architecture and installation documentation |
| `package.json` / `package-lock.json` | Package metadata and locked dependencies |
| `LICENSE` | Apache License 2.0 |
| `THIRD_PARTY_NOTICES.md` | Third-party attributions and licenses |
| `PRIVACY.md` | Privacy and data-handling statement |
| `AGENTS.md` / `CLAUDE.md` | Instructions for AI agents working on this repository |

---

## Development setup

**Requirements**

| Requirement | Needed for |
|---|---|
| Node.js 22+ and npm | Building and running the CLI |
| Python 3.10+ | Python-powered features (optional for core records and CLI functions) |
| FFmpeg / ffprobe | Video analysis (optional) |
| Chrome / Chromium | Browser verification (optional) |
| Lighthouse CLI | Lighthouse checks (optional) |

```bash
git clone https://github.com/Pearlin-Tech/DESIGNFORGE.git
cd DESIGNFORGE
npm ci
npm run build
node dist/cli.js install --target /path/to/project
```

The root CLI has **zero runtime npm dependencies**. Studio Lab has its own isolated frontend dependencies and is installed separately.

---

## Testing and verification

```bash
npm run build
npm run typecheck
npm test
npm run test:python
npm run test:all
npm pack --dry-run
```

| Command | Purpose |
|---|---|
| `npm run build` | Compile the TypeScript CLI |
| `npm run typecheck` | Type-check without emitting |
| `npm test` | TypeScript tests |
| `npm run test:python` | Python tests |
| `npm run test:all` | Both suites |
| `npm pack --dry-run` | Preview the contents of the npm package |

Browser verification (`designforge verify browser`) and Lighthouse checks need Chrome/Chromium and the Lighthouse CLI respectively. Run production Lighthouse checks yourself against a deployed or locally served build.

---

## Privacy and data handling

DESIGNFORGE is **local-first**.

- **Project reads and writes.** The CLI reads your project and writes records, cache and the bundled runtime inside it (`.designforge/`).
- **Optional local subprocesses.** Python, FFmpeg/ffprobe, Chrome/Chromium and Lighthouse run on your machine when you use the features that need them.
- **External services.** Your **host coding agent** and any **image-generation provider** you use have their own data handling. Reference URLs the agent opens are fetched by the agent, not silently by DESIGNFORGE. Review those providers' terms.

Full statement: [`PRIVACY.md`](PRIVACY.md).

---

## Licensing and attribution

- **Original DESIGNFORGE material** is licensed under the **Apache License 2.0**: see [`LICENSE`](LICENSE).
- **Third-party material retains its applicable licenses**: see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
- Components and libraries referenced by DESIGNFORGE (including adapted React Bits BlurText and catalog candidates such as Skiper UI, Vengeance UI, Animmaster Lib and GSAP) are governed by **their own** licenses and entitlements.

---

## Contributing

Contributions are welcome. Please read:

- [`CONTRIBUTING.md`](CONTRIBUTING.md)
- [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md)

Before opening a pull request, run the full verification suite:

```bash
npm ci
npm run build
npm run typecheck
npm run test:all
```

Useful contributions include live testing on Codex, Claude Code and Cursor, new example websites, reference-catalog improvements and documentation fixes.

---

## Known limitations

DESIGNFORGE aims to be transparent about what it does and does not do today.

| Area | Limitation |
|---|---|
| Interactive questions | Native selectable questions depend on the host; numbered options are the fallback |
| Host verification | Antigravity is the primary tested host. Live discovery and popup behavior on Codex, Claude Code and Cursor still need independent testing |
| Reference access | Some sites, videos or screenshots may be inaccessible to the agent; records mark them as such |
| Python and FFmpeg | Optional. Without them, recommendations and video analysis are unavailable |
| Visual judgment | Design quality needs inspection by the agent or a human; scripted signals are aids, not verdicts |
| Commercial components | Some candidate libraries may require licenses or entitlements |
| Lighthouse | Production Lighthouse checks are optional and run by you |
| Token savings | `--compact` reduces output size, but token savings are not claimed without measured telemetry |
| No image generation | The CLI prepares prompts; it does not generate images |
| Not a scraper | Discovery results are uninspected links until reviewed |

---

## Roadmap

> A direction derived from the limitations above, not a commitment or schedule.

| Area | Item | Status |
|---|---|---|
| Release | Confirm npm publication of `@pearlin/designforge` | Pending |
| Verification | Live host testing on Codex, Claude Code and Cursor | Pending |
| Documentation | Screen recordings for the example websites | Pending |
| Measurement | Measured token telemetry for compact workflows | Pending |
| Examples | Additional example websites across project types | Open |

---

## Project author

**Pearlin Dadhania**

- GitHub: [Pearlin-Tech](https://github.com/Pearlin-Tech)
- Repository: [Pearlin-Tech/DESIGNFORGE](https://github.com/Pearlin-Tech/DESIGNFORGE)

DESIGNFORGE original material is released under the [Apache License 2.0](LICENSE).
