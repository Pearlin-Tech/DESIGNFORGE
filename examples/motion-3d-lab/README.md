# Optional 3D & React/Motion Integration Guide

This durable showcase demonstrates DESIGNFORGE's progressive-enhancement contract for optional 3D scenes **without** adding heavy dependencies (`three`, `@react-three/fiber`, `motion`, `gsap`, `lenis`) to the core DESIGNFORGE CLI.

## Live Static-Fallback & Procedural 3D-Projection Demo

Open `index.html` in a browser (or run `node dist/cli.js verify browser --root examples/motion-3d-lab`):
- Renders a calm `16:9` poster fallback immediately (`assets/poster-lens.jpg`).
- Enhances progressively to an interactive procedural 3D-projected glass-torus canvas clamped to `devicePixelRatio <= 1.5`.
- Automatically pauses off-screen via `IntersectionObserver`.
- Immediately falls back to the static poster under `@media (prefers-reduced-motion: reduce)` or the explicit **Static fallback** toggle.

## Verified External Component Registry Commands (React / Next.js Apps Only)

Install these only inside a target React/Next.js project — **never** into the root DESIGNFORGE CLI:

| Role | Registry ID | Install Command | License / Entitlement |
| --- | --- | --- | --- |
| Split text entrance | `comp-reactbits-split-text` | `npx shadcn@latest add @react-bits/SplitText-TS-Tailwind` | MIT + Commons Clause (`free`) — verify chosen item |
| Blur text entrance | `comp-reactbits-blur-text` | `npx shadcn@latest add @react-bits/BlurText-TS-Tailwind` | MIT + Commons Clause (`free`) |
| Scroll reveal wrapper | `comp-reactbits-animated-content` | `npx shadcn@latest add @react-bits/AnimatedContent-TS-Tailwind` | MIT + Commons Clause (`free`) |
| Animated CSS nav link | `comp-skiper-css-link` | `npx shadcn add @skiper-ui/skiper40` | Free item; **do not** assume all Skiper UI items are free (`mixed`) |
| Motion presence & config | `comp-motion-config-presence` | `npm install motion` | MIT (`free`) — wrap app in `<MotionConfig reducedMotion="user">` |
| Optional 3D scene | Three.js / R3F | `npm install three @react-three/fiber` | MIT (`free`) — **not installed in this repo** |

## When CSS, SVG, or Ordinary Imagery Is the Better Choice

- **Prefer ordinary imagery + CSS `transform`/`opacity`** for hospitality, editorial, SaaS, e-commerce, and mobile-first sites where fast paint and crisp legibility matter more than real-time 3D shading.
- **Avoid GSAP ScrollTrigger or Lenis** when native `IntersectionObserver`, sticky positioning, and View Transitions achieve the same calm result with zero extra JS weight.
- **Reserve Three.js / R3F** strictly for interactive product configurators, spatial visualizations, or expressive hero centerpieces backed by a matching static poster fallback and explicit `performanceBudget: "standard"` approval.
