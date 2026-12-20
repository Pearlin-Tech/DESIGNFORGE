# Solis Optical — Isolated React + 3D Studio Lab

Isolated React 19 + Vite 6 + TypeScript showcase proving real package integration **without** adding runtime dependencies to the root DESIGNFORGE CLI.

## Installed Packages

| Package | Version | License | Role |
| --- | --- | --- | --- |
| `react` / `react-dom` | `^19.0.0` | MIT | UI runtime |
| `motion` | `^12.0.0` | MIT | `<MotionConfig reducedMotion="user">`, `useScroll`, `useTransform`, `whileInView` |
| `lenis` | `^1.3.0` | MIT | Smooth wheel scrolling (bypassed under `prefers-reduced-motion` or `Static view`) |
| `three` | `^0.175.0` | MIT | Real WebGL 2 PBR optical torus knot scene |
| `@react-three/fiber` | `^9.1.0` | MIT | React renderer for Three.js (`frameloop={inView ? "always" : "never"}`, DPR `[1, 1.5]`) |

## Component Provenance

- **`src/components/BlurText.tsx`**: **Adapted independently** from the documented React Bits `BlurText` pattern ([reactbits.dev/text-animations/blur-text](https://reactbits.dev/text-animations/blur-text), upstream license: **MIT + Commons Clause** — no redistribution as a component library). Not installed via `npx shadcn` CLI because `studio-lab` is a minimal Vite app without Tailwind. Preserves semantic heading text via `aria-label` and bypasses animation under reduced motion.
- **`src/components/GlassSculptureScene.tsx`**: Original DESIGNFORGE R3F wrapper performing a WebGL 2 capability probe (`three@0.175` requires WebGL 2), pausing off-screen via `IntersectionObserver` + `frameloop="never"`, handling `webglcontextlost`/`webglcontextrestored`, and reporting actual live vs. fallback state to the visible caption.
- **Rejected candidates**: `gsap` / `ScrollTrigger` (avoided duplicating scroll orchestration handled by `motion`); Animmaster Lib & pro Skiper UI items (no commercial entitlement).

## Commands

```bash
npm --prefix examples/studio-lab install
npm --prefix examples/studio-lab run build
node examples/studio-lab/verify-motion.mjs
```
