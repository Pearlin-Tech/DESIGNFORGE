# Third-Party Notices & Attribution

This document tracks upstream references, adapted patterns, optional dependencies, and external platform terms referenced by DESIGNFORGE. The core DESIGNFORGE CLI has **zero runtime npm dependencies** and uses **Python standard library modules only**.

> **Licensing Boundary:** DESIGNFORGE's own original code, documentation, and local catalogs are licensed under the **Apache License 2.0** (`Copyright 2026 Pearlin Dadhania`; see [LICENSE](./LICENSE)). Nothing in this repository relicenses third-party projects, adapted patterns, or external assets under Apache 2.0 — each remains subject to its own upstream license and notices below.

## Adapted or Referenced Patterns

| Project / Source | Usage in DESIGNFORGE | Upstream License & Conditions |
| --- | --- | --- |
| **React Bits — BlurText** (`https://reactbits.dev/text-animations/blur-text`) | `examples/studio-lab/src/components/BlurText.tsx` is **independently adapted** from the documented `BlurText` pattern (not installed via shadcn CLI). Also referenced as a catalog pointer in `data/design/components.json`. | MIT + Commons Clause (verify per item; do not redistribute as a component library). |
| **Motion** (`https://motion.dev/`) | Installed only in the isolated `examples/studio-lab/` showcase (`motion@^12.0.0`). Referenced in `data/design/components.json`. | MIT |
| **Lenis** (`https://lenis.dev/`) | Installed only in the isolated `examples/studio-lab/` showcase (`lenis@^1.3.0`). | MIT |
| **Three.js / React Three Fiber** (`https://threejs.org/`, `https://r3f.docs.pmnd.rs/`) | Installed only in the isolated `examples/studio-lab/` showcase (`three@^0.175.0`, `@react-three/fiber@^9.1.0`). | MIT |
| **Ponytail** by DietrichGebert (`https://github.com/DietrichGebert/ponytail`) | `.agents/skills/designforge/references/lean-build.md` is an adapted, reworded version of its decision order. | MIT, Copyright (c) 2026 DietrichGebert |
| **MotionSites claude-skill** (`https://github.com/Motionsites-AI/claude-skill`) | No files are bundled. `data/director/director.json` links to a few of its MIT-licensed build specs at a pinned commit; the scoring step and image recipe were informed by its public guidance. Its Web Builder `examples/` and `media/` are not MIT and are neither linked nor copied. | MIT for the linked files, Copyright (c) 2026 MotionSites |
| **taste-skill** (Leonxlnx) and **Impeccable** (pbakaus) | Their published lists of AI tells informed `forge-review/references/ai-tells.md`, `slop.py` and the layout checks. No files or code copied. | MIT; Apache-2.0 |
| **React / Vite / TypeScript** | Dev/build tooling (`typescript`, `@types/node` in root; `react`, `vite` only in `examples/studio-lab/`). | MIT / Apache-2.0 |

## Catalog-Only Pointers (No Source Code Bundled)

DESIGNFORGE catalogs link to external sources as discovery pointers only. No third-party source code from these sources is copied into this repository:

- **Skiper UI** (`https://skiper-ui.com/`): Mixed free and paid items. Verify entitlement and license per item before use.
- **Vengeance UI** (`https://www.vengenceui.com/`): Verify license and dependencies per item before use.
- **Animate UI, UIverse, Forge UI, UI Lora, GetLayers, MotionSites**: linked as places to look. Check plan and licence per item.
- **Google Fonts**: `scaffold` links fonts from Google's servers. Self-host them if visitors' privacy rules require it.
- **Component libraries** (`data/director/libraries.json`: React Bits, Magic UI, UIverse, Vengeance UI, Codrops, Three.js, Lenis, Animate UI, GSAP): linked, not bundled. Each project that copies a component must follow that licence.
- **Animmaster Lib** (`https://animmasterlib.dev/`): Commercial one-time paid pack. Never install or copy without established developer entitlement.
- **GSAP / ScrollTrigger** (`https://gsap.com/`): Not bundled or installed. Review GSAP commercial licensing terms before adding to a target project.
- **FFmpeg / ffprobe** (`https://ffmpeg.org/`): Optional external system binaries invoked only when present for `reference analyze-video`. Not bundled in DESIGNFORGE or its npm package.

## External Inspiration Platforms

`reference discover` returns curated manual browse links only (`inspected: false`) and never scrapes these services:

- **Awwwards**, **Recent (formerly Godly)**, **Land-book**, **Dribbble**, **Behance**, **Mobbin** — Subject to each platform's terms of service. Credit original creators and extract high-level principles only.

## Generated Conceptual Imagery

Images under `examples/*/assets/` were AI-generated strictly as **conceptual mood studies** (`depictsRealSubject: false` in `ASSETS.json`). They are not authentic photographs of real clients, products, or properties. Owner should confirm whether these example images should be included under the chosen content license before public release.

## Owner Note

Copyright holder and Apache-2.0 license are finalized for `Pearlin Dadhania`. Before sharing `examples/*/assets/` externally, confirm desired content licensing for those AI-generated conceptual images.
