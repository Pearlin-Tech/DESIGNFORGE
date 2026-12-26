# DESIGNFORGE — Visual Reference Discovery & Asset Planning

> Companion to [plan.md](../plan.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [ROADMAP.md](./ROADMAP.md), [REFERENCE-PLAN.md](./REFERENCE-PLAN.md), and [DESIGN-SYSTEM-PLAN.md](./DESIGN-SYSTEM-PLAN.md).

## 1. Visual Reference Sources (Access, Terms & Attribution)

DESIGNFORGE separates **discovery** (finding relevant links with reasons) from **inspection** (recording only what a host tool actually viewed). All automated scraping that violates platform terms is disallowed.

| Source | What It Offers | Documented Access Methods | Limitations & Terms | Attribution & Fallback |
| --- | --- | --- | --- | --- |
| **[Awwwards](https://www.awwwards.com/)** | Award-winning agency, portfolio, editorial, and experimental web design. | Public website browsing; community MCP/third-party tools exist (verify independently). | No public self-serve REST API. Terms restrict unauthorized bulk reproduction and commercial harvesting. | Credit site/creator and link source URL. When live browsing is blocked/unavailable, ask the developer to supply screenshots or clips. |
| **[Recent, formerly Godly](https://recent.design/)** | Motion-rich, typographic, and interactive websites with video previews. | Public website browsing. | No public official REST API. Anti-bot protections may block headless access. | Link the specific site and creator. Request keyframe screenshots or a user-provided clip when playback is unavailable. |
| **[Land-book](https://land-book.com/)** | Curated landing pages, SaaS marketing sites, and portfolios organized by style and industry. | Public website browsing. | No public official REST API. Automated harvesting restricted. | Credit the curated website URL. Fall back to manual URL/screenshot input when unavailable. |
| **[Dribbble](https://dribbble.com/)** | Visual shots, UI explorations, brand palettes, and micro-interaction snippets. | Official Dribbble API (restricted app scopes). | **Official API Terms prohibit scraping, copying, saving, or storing Dribbble data.** Rate-limit circumvention terminates access. | Store link + high-level principles only when developer supplies a shot; never cache or mirror Dribbble media. |
| **[Behance](https://www.behance.net/)** | Long-form brand identity, photography direction, typography, and case-study layouts. | Public website browsing (legacy standalone open REST API tightened/deprecated under Adobe terms). | Adobe product terms restrict any available API access to non-commercial use and disallow unauthorized harvesting. | Credit the designer/project URL and extract principles only; use manual screenshots/notes when unavailable. |
| **[Mobbin](https://mobbin.com/)** | Real-world mobile and web app UX flows, navigation, forms, and component states. | Official REST API and native MCP integration (Team & Enterprise plans, Bearer API key). | Gated by Team/Enterprise plan. Terms prohibit reselling, competing repositories, or standalone content archiving. | Internal/project reference only; without an authorized plan, ask the developer for screenshots of the relevant flow. |

## 2. Whole-Experience Reference Analysis

`REFERENCES.json` supports 15 aspects covering both visual structure and interaction:

- **Structure & hierarchy:** `layout`, `spacing`, `navigation`, `components`, `overall`
- **Imagery & art direction:** `photography`, `art-direction`, `color`
- **Content & voice:** `typography`, `copy`
- **Behavior & motion:** `scroll`, `motion`, `interaction`, `responsive`, `reduced-motion`

**Strict separation:**
- Record only traits actually viewed by the host tool in `observations[]`.
- Place unverified font names, pixel measurements, and eyeballed hexes in `assumptions[]`.
- Place unseen breakpoints, scroll/hover states, and video timings in `unavailable[]`.
- Static screenshots **never** establish animation timing or easing.

## 3. Visual Asset Planning (`.designforge/ASSETS.json`)

Every required image slot tracks:
- `purpose`, `subject`, `composition`, `lighting`, `aspectRatio`, `crop`, `placement`, `altText`
- `status`: `"existing"` | `"licensed-stock"` | `"ai-generated"` | `"missing"`
- `sourceType`: `"user-supplied"` | `"stock"` | `"ai-generated"` | `"pending"`
- `locator` (`null` when missing), `license`, `attributionNote`, `prompt`, `provenance`
- `depictsRealSubject` (`false` mandatory for `ai-generated` assets so synthetic images are never presented as real client/property/product photography)
- `referenceIds[]` (cross-checked against `.designforge/REFERENCES.json`)

When an image-generation tool is available, generate bespoke non-deceptive imagery (e.g., abstract editorial artwork, geometric studies, mood backgrounds) and record the exact prompt + output path. When unavailable, keep `status: "missing"`, `locator: null`, and store a ready-to-use prompt.
