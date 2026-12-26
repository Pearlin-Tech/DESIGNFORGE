# Ready-made effects

The user should not have to ask for 3D or hover detail. When `q-motion` allows motion, choose for them, say what you chose, and ask only if the choice would change the direction.

```bash
node <cli> effects list
node <cli> effects add --id hero-3d,tilt --root <project-path>
```

If the CLI is not built (plugin install), copy the files and snippets from `<this-skill>/../../../data/effects/` instead.

`add` copies plain JS and CSS into `designforge-effects/` and returns the HTML snippet for each. In React or Next.js, treat the files as reference implementations and port them to components with the same guards.

## Choosing

| Subject | Signature effect | Support |
| --- | --- | --- |
| Physical product with a `.glb` model | `hero-3d` with `data-model` | `magnetic` on the main action |
| Studio, developer or creative portfolio | `hero-3d` or `orbit` | `tilt` on project cards |
| SaaS or developer tool | the real product screen with `tilt` | `magnetic` |
| Hospitality or architecture | `depth` with real photography | none |
| Shop or catalog | `tilt` on product cards | none |

## Rules
- One signature effect per page and at most one supporting effect. More reads as a demo.
- Match form to subject: `rings` for systems and audio, `sculpt` for craft and material, `knot` for connected services. If none fits the subject, use a real model or photography.
- Always give `hero-3d` a poster image and a label. Set `--df-accent` from the brand.
- Keep the headline and main action outside the canvas and readable without it.
- Check in a real browser at desktop and mobile widths. A `<canvas>` in the page does not prove the scene rendered.
