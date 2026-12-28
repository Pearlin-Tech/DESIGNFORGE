# Ready-made effects

The user should not have to ask for 3D or hover detail. Unless `q-direction` is quiet, choose for them, say what you chose, and ask only if the choice would change the direction.

```bash
node <cli> effects list
node <cli> effects add --id hero-3d,tilt --root <project-path>
```

If the CLI is not built (plugin install), copy the files and snippets from `<this-skill>/../../../data/effects/` instead.

`add` copies plain JS and CSS into `designforge-effects/` and returns the HTML snippet for each. In React or Next.js, treat the files as reference implementations and port them to components with the same guards.

## Choosing

`node <cli> direct --query "<request>"` picks a set for the subject. To choose by hand: one signature (`hero-3d`, `hero-zoom`, `scroll-film`, `circle-reveal`, `before-after`, `marquee` or `orbit`), then two to four quieter ones from `effects list`. Effects that need something special come as recipes: `node <cli> direct --technique <name>`.

## Rules
- One signature effect per page; the rest support it. Never two that fight for the same moment.
- Match form to subject: `rings` for systems and audio, `sculpt` for craft and material, `knot` for connected services. If none fits the subject, use a real model or photography.
- Always give `hero-3d` a poster image and a label. Set `--df-accent` from the brand.
- Keep the headline and main action outside the canvas and readable without it.
- Check in a real browser at desktop and mobile widths. A `<canvas>` in the page does not prove the scene rendered.
