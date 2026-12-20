# DESIGNFORGE — Release Handoff & External Tester Guide

**Recommended Release Readiness Status:** Ready for **external cross-host beta testing (Milestone 4)**. Core CLI, zero-runtime-dependency architecture, Python creative/video tooling, and all durable visual examples are verified locally. Live **Codex**, **Claude Code**, and **Cursor** sessions plus production **SEO/Lighthouse** runs remain `UNVERIFIED` pending external release testing.

---

## 1. Original `plan.md` Acceptance Checklist

| Requirement | Status | Implementation / Evidence | Remaining Gap |
| --- | --- | --- | --- |
| 1. Planning & state persistence | **Verified** | `inspect`, `init`, `state`, `forge-brief` (`0.2.0`), TS regression tests | — |
| 2. Design intelligence & tokens | **Verified** | `design search`/`recommend`/`profile`/`creative-plan`, `DESIGN_SYSTEM.json`, `--df-*` CSS | — |
| 3. Reference analysis (URL/screenshot/video) | **Verified** | `REFERENCES.json` (15 aspects), `reference compare` (separated traceability/functional/visual), `reference analyze-video` (`ffmpeg`/`ffprobe` + missing-tool fallback) | Live screen-recorded site clip pass optional |
| 4. Design discovery | **Verified** | `reference discover` (Awwwards, Dribbble, Behance, Godly, Land-book, Mobbin; `inspected: false`) | — |
| 5. Component integration | **Demonstrated** | Curated registry + isolated React 19 `examples/studio-lab/` (`motion@12`, `lenis@1.3`, adapted React Bits `BlurText`, `three@0.175` / R3F WebGL 2) | Live `gsap`/commercial packs deferred |
| 6. Code quality (`forge-review`) | **Implemented & tested** | Static functional review workflow + bounded repair rule | — |
| 7. Token efficiency | **Verified (local)** | `--compact` creative plans, persistent SHA-256 cache (`miss → hit → invalidate`), lazy skill references | Paired host token telemetry pending |
| 8. SEO (`forge-seo`) | **Implemented & tested** | Practical page-level checks | Skipped in design-only passes; run at release |
| 9. Lighthouse & visual verification | **Partial** | Headless Chrome CDP (`verify browser`, `continuous-scrub`, `pinned-chapters`) verified | Real `lighthouse` CLI production scores pending |
| 10. Cross-agent compatibility | **Partial** | Canonical `.agents/skills/` (11 skills) + `scripts/install-skills.mjs` (`symlink` & `copy`) verified on disk | Live **Codex / Claude Code / Cursor** sessions `UNVERIFIED` |

---

## 2. Durable Example Websites

| Project | Path | Type / Workflow | Automated Check | Visual Notes |
| --- | --- | --- | --- | --- |
| **Kuroda Studio** (Project A) | `examples/kuro-architecture/index.html` | Short prompt, no references — daylight concrete studio | `PASS` (0 overflow, `kuroRise`, `scroll-parallax`, `reducedMotion`) | Crisp morning concrete reflection-pool hero, warm washi editorial transition |
| **Nocturne Foundry** | `examples/nocturne-foundry/index.html` | Short prompt, no references — dark kinetic type & sound portfolio | `PASS` (0 overflow, `filter-toggle pressed=true`, `nfRise`, `scroll-parallax`) | Distinct indigo-obsidian palette, glass floating pill nav, marquee |
| **Tomas Vela** (Project B) | `examples/tomas-vela/index.html` | Reference-driven (`josesentis.com` + notes) + Index/Orbit toggle + case studies + `#contact` | `PASS` (0 overflow, `orbital-rotate`, `reducedMotion`) | Scannable project-led Index with live hover preview + Q2 contact form |
| **Cala Solène** | `examples/cala-solene/index.html` | Reference-driven (`dwell.au` + notes) — coastal limestone residences | `PASS` (`pinned-chapters plate+chapter`, `scroll-parallax`, `dialog-open`) | Full-bleed travertine arch framing & linen still-life chapter transition |
| **Atelier Voss** | `examples/scrub-atelier/index.html` | Continuous scroll-scrubbed text mask + sticky image cross-fade + subtle dot-field canvas | `PASS` (`continuous-scrub 0.000 → 0.394`, 0 overflow) | Fixed top-bar scrim gives crisp header contrast |
| **Solis Optical** | `examples/studio-lab/` | Isolated React 19 + `motion@12` + `lenis@1.3` + `BlurText` + `three@0.175`/R3F WebGL 2 | `PASS` (`verify-motion.mjs`: 7/7 checks incl. `liveWebGL2` with `--disable-gpu-sandbox`) | Crisp darkroom split composition; clean static poster fallback |

---

## 3. Component Integration Status

- **Working integrations (rendered & verified):** Zero-dep CSS/JS motion patterns (`cala-solene`, `tomas-vela`, `kuro-architecture`, `nocturne-foundry`, `scrub-atelier`); isolated `studio-lab` bundling `react@19`, `motion@12` (MIT), `lenis@1.3` (MIT), adapted React Bits `BlurText` (MIT + Commons Clause), and `three@0.175` + `@react-three/fiber@9.1` (MIT).
- **Catalog-only / deferred:** `gsap` / `ScrollTrigger` (avoided duplicating `motion` scroll engine), Animmaster Lib & pro Skiper UI items (no commercial entitlement established).

---

## 4. Clean Installation for External Testers

```bash
# Default symlink mode (keeps CLI, catalogs, and Python tools resolvable via realpath)
node /path/to/DESIGNFORGE/scripts/install-skills.mjs --target /path/to/target-project

# Copy mode (standalone skill files; keep dist/cli.js on PATH or invoke via absolute path)
node /path/to/DESIGNFORGE/scripts/install-skills.mjs --target /path/to/target-project --mode copy
```

Host skill directories:
- **Antigravity / Codex:** `<target>/.agents/skills/` (shared canonical)
- **Claude Code:** `<target>/.claude/skills/`
- **Cursor:** `<target>/.cursor/skills/`

Resolve the CLI cleanly from symlinked paths using `fs.realpathSync`:
```bash
CLI="$(node -e "const fs=require('fs'),p=require('path'); console.log(p.resolve(fs.realpathSync('.agents/skills/designforge'), '../../../dist/cli.js'))")"
node "$CLI" inspect --root .
```

---

## 5. External Tester Checklist (Milestone 4)

- [ ] Open a fresh **Codex** session in a symlink-installed project and send a normal website request without naming `SKILL.md`. Confirm skill discovery + CLI execution.
- [ ] Repeat in a fresh **Claude Code** session.
- [ ] Repeat in a fresh **Cursor** session.
- [ ] Run `seo check` and `verify lighthouse` against a production build of one example when `lighthouse` CLI is installed.
- [ ] Record paired with/without DESIGNFORGE token telemetry where the host exposes reliable counters.
