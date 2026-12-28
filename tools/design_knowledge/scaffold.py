"""Write a composed, animated first version of a page from a director plan.

It gives any model a working composition to adapt instead of a blank file. Copy sits in
`data-df-slot` elements and pictures at assets/*.jpg; `proof` fails until both are real,
so the scaffold cannot be shipped as it is.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any
from urllib.parse import quote_plus

sys.path.insert(0, str(Path(__file__).resolve().parent))
import direct  # noqa: E402
import effects  # noqa: E402
import taste  # noqa: E402

THREE = "https://cdn.jsdelivr.net/npm/three@0.188.0/"
CTA = '<a class="cta"{magnet} href="#contact" data-df-slot="main action">Main action</a>'
TITLE = ('<h1 data-df-lines><span data-df-slot="headline, line 1">Headline goes</span>'
         '<span data-df-slot="headline, line 2">on two lines</span></h1>')


def img(name: str, extra: str = "") -> str:
    # --focus keeps the subject in frame when a phone crops the picture.
    return f'<img{extra} src="assets/{name}.jpg" style="--focus:50% 50%" alt="" data-df-alt>'


def links(names: list[str]) -> str:
    return "".join(f'<li><a href="#" data-img="assets/{n}.jpg" data-df-slot="item name">Item name</a></li>' for n in names)


# Each hero and section has its own composition, so neighbours never look alike.
HEROES = {
    "hero-zoom": lambda: f'<section class="hero" data-df-zoom><div>{img("hero-next", chr(32) + "class=df-zoom-next")}'
                         f'{img("hero", chr(32) + "class=df-zoom-front")}<div class="over fade">{TITLE}{{lead}}</div></div></section>',
    "hero-3d": lambda: f'<section class="hero stage"><div data-df-hero3d data-shape="sculpt" tabindex="0" role="img" aria-label="" data-df-alt>'
                       f'{img("hero")}</div><div class="over">{TITLE}{{lead}}</div></section>',
    "circle-reveal": lambda: f'<section class="hero open">{TITLE}<figure data-df-reveal>{img("hero")}</figure><div class="row">{{lead}}</div></section>',
    "before-after": lambda: f'<section class="hero open">{TITLE}<div class="df-compare" data-df-compare="Compare before and after">'
                            f'{img("before")}{img("after")}</div><div class="row">{{lead}}</div></section>',
    "marquee": lambda: f'<section class="hero poster">{img("hero")}<div data-df-marquee aria-hidden="true">'
                       + "".join('<p data-df-slot="names, repeated to fill the row">NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦</p>' for _ in range(2))
                       + f'</div><div class="over">{TITLE}{{lead}}</div></section>',
    "tilt": lambda: f'<section class="hero open">{TITLE}<div class="row">{{lead}}</div><div class="df-tilt screen" data-df-tilt="5">{img("hero")}</div></section>',
}
SECTIONS = {
    "link-preview": lambda h: f'<section class="band flip">{h}<ul class="df-titles" data-df-preview>{links(["item-1", "item-2", "item-3", "item-4", "item-5"])}</ul></section>',
    "tilt": lambda h: '<section class="band split">' + h + '<div class="uneven">' + "".join(
        f'<a class="df-tilt" data-df-tilt href="#">{img(f"card-{i}", " data-df-rise")}<span class="df-raise" data-df-slot="card name">Card name</span></a>' for i in (1, 2, 3)) + "</div></section>",
    "sideways": lambda h: '<section data-df-side class="flip"><div>' + h + "<ul>" + "".join(
        f'<li>{img(f"side-{i}")}<p data-df-slot="caption">Caption</p></li>' for i in range(1, 6)) + "</ul></div></section>",
    "sticky-stack": lambda h: '<div class="df-stack">' + "".join(
        f'<section class="stack-{i}" style="--df-i:{i}"><h2 data-df-slot="point {i + 1}">Point {i + 1}</h2>'
        f'<p data-df-slot="one concrete sentence">One concrete sentence.</p>{img(f"stack-{i + 1}", " data-df-rise")}</section>' for i in range(3)) + "</div>",
    "depth": lambda h: f'<section class="band depth" data-df-depth>{img("wide", chr(32) + "data-speed=-0.2")}<div data-speed="0.12">{h}</div></section>',
    "accordion": lambda h: '<section class="band">' + h + '<div class="df-accordion">' + "".join(
        f'<a href="#">{img(f"strip-{i}")}</a>' for i in range(1, 7)) + "</div></section>",
    "light-words": lambda h: '<section class="band flip"><p class="statement" data-df-words data-df-slot="a paragraph the user would say out loud, 30-50 words">'
                             'A paragraph the user would say out loud about why this exists, in thirty to fifty plain words.</p></section>',
    "marquee": lambda h: '<section class="band tight" aria-label="Names"><div data-df-marquee>' + "".join(
        '<p data-df-slot="names, repeated to fill the row">NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦</p>' for _ in range(2)) + "</div></section>",
}
# How to recognise each effect in a finished page.
MARKS = {
    "hero-3d": "data-df-hero3d", "tilt": "data-df-tilt", "orbit": "data-df-orbit", "depth": "data-df-depth", "magnetic": "data-df-magnetic",
    "rising-lines": "data-df-lines", "scramble": "data-df-scramble", "hero-zoom": "data-df-zoom", "circle-reveal": "data-df-reveal",
    "light-words": "data-df-words", "sideways": "data-df-side", "marquee": "data-df-marquee", "link-preview": "data-df-preview",
    "sticky-stack": "df-stack", "film-grain": "df-grain", "before-after": "data-df-compare", "accordion": "df-accordion",
    "scroll-film": "data-df-film", "rise": "data-df-rise", "curved-text": "data-df-curve", "logo-menu": "data-df-fan",
}
MODIFIERS = {"rising-lines", "magnetic", "film-grain", "scramble"}
SHOTS = {
    "hero": ("16:9, 2400px", "the one image that explains the site; clear focal point, room for a headline"),
    "hero-next": ("16:9, 2400px", "the scene revealed when the hero zooms through"),
    "before": ("16:9, 2400px", "first state, same framing as after"), "after": ("16:9, 2400px", "final state, same framing as before"),
    "wide": ("16:9, 2400px", "a calm wide scene that survives cropping"), "item": ("4:5, 900px", "one per listed item"),
    "card": ("4:5, 1200px", "three images with different scale: far, near, detail"), "side": ("3:4, 1200px", "a sequence that reads left to right"),
    "stack": ("3:2, 1600px", "one per point, showing the point"), "strip": ("2:3, 1000px", "tall crops that still read when narrow"),
}


def ink_on(colour: str) -> str:
    return "#000000" if contrast(colour, "#000000") >= contrast(colour, "#ffffff") else "#ffffff"


def contrast(a: str, b: str) -> float:
    def light(h: str) -> float:
        parts = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        r, g, bl = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl
    hi, lo = sorted((light(a), light(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def css(look: dict[str, str]) -> str:
    return f""":root {{ --ground: {look['ground']}; --ink: {look['ink']}; --df-accent: {look['accent']}; --on-accent: {ink_on(look['accent'])};
  --df-surface: {look['surface']}; --display: "{look['display']}", sans-serif; --text: "{look['text']}", sans-serif;
  --pad: clamp(1.25rem, 4vw, 4.5rem); }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; background: var(--ground); color: var(--ink); font: 400 clamp(1rem, .95rem + .3vw, 1.25rem)/1.5 var(--text); overflow-x: clip; }}
img {{ max-width: 100%; object-position: var(--focus, 50% 50%); }}
h1, h2 {{ font-family: var(--display); font-weight: {400 if look['display'] in direct.SINGLE_WEIGHT else 700}; margin: 0; line-height: .92; letter-spacing: -.02em; text-wrap: balance; overflow-wrap: anywhere; }}
h1 {{ font-size: clamp(3rem, 12vw, 13rem); }}
h2 {{ font-size: clamp(2.2rem, 6.5vw, 6.5rem); }}
a {{ color: inherit; }}
:focus-visible {{ outline: 3px solid var(--df-accent); outline-offset: 4px; }}
.top {{ position: absolute; z-index: 5; inset: 0 0 auto; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1.25rem var(--pad); }}
.on-photo {{ color: #fff; background: linear-gradient(rgb(0 0 0 / .55), transparent); }}
.top a {{ text-decoration: none; padding: .7rem 0; }}
.top nav {{ display: flex; gap: clamp(1rem, 3vw, 2.5rem); }}
.top nav a {{ background: linear-gradient(currentColor, currentColor) 0 80% / 0 2px no-repeat; transition: background-size 300ms; }}
.top nav a:hover, .top nav a:focus-visible {{ background-size: 100% 2px; }}
.brand {{ font-family: var(--display); font-size: 1.4rem; transition: letter-spacing 300ms; }}
.brand:hover, .brand:focus-visible {{ letter-spacing: .08em; }}
.cta {{ display: inline-block; padding: 1rem 1.6rem; background: var(--df-accent); color: var(--on-accent); text-decoration: none; font-weight: 600; transition: background 200ms, color 200ms; }}
.cta:hover, .cta:focus-visible {{ background: var(--ink); color: var(--ground); }}
.hero {{ position: relative; }}
.over {{ position: absolute; z-index: 2; inset: auto 0 0; padding: var(--pad); display: grid; gap: 1.5rem; }}
[data-df-zoom] .over, .poster .over {{ color: #fff; background: linear-gradient(transparent, rgb(0 0 0 / .72)); padding-top: 30vh; }}
.fade {{ opacity: calc(1 - var(--df-p, 0) * 2.2); }}
.lead {{ display: flex; flex-wrap: wrap; gap: 1.5rem 3rem; align-items: center; justify-content: space-between; }}
.lead p {{ margin: 0; max-width: 34ch; }}
.stage {{ height: 100svh; --df-hero-height: 100svh; }}
.stage .over {{ pointer-events: none; }} .stage .over a {{ pointer-events: auto; }}
.open {{ padding: 7.5rem var(--pad) 0; }}
.open figure, .open .df-compare, .open .screen {{ margin: 2rem 0; }}
.open img {{ max-height: 86vh; object-fit: cover; }}
.poster {{ min-height: 100svh; overflow: hidden; background: #000; }}
.poster > img {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .55; }}
.poster [data-df-marquee] {{ position: relative; padding-top: 11vh; color: var(--df-accent); font-family: var(--display); }}
.band {{ padding: clamp(5rem, 12vw, 11rem) var(--pad); }}
.band > h2, .split > h2 {{ margin-bottom: 3rem; max-width: 14ch; }}
.tight {{ padding-inline: 0; font-family: var(--display); background: var(--df-accent); color: var(--on-accent); }}
.flip {{ background: var(--ink); color: var(--ground); }}
.statement {{ font-family: var(--display); font-size: clamp(1.8rem, 4.6vw, 4.6rem); line-height: 1.12; margin: 0; max-width: 22ch; }}
.df-titles a {{ font-family: var(--display); font-size: clamp(2.2rem, 8vw, 8rem); line-height: 1; border-top: 1px solid; }}
.uneven {{ display: grid; grid-template-columns: 1.4fr 1fr; gap: clamp(1rem, 3vw, 3rem); align-items: end; }}
.uneven img {{ aspect-ratio: 4 / 5; object-fit: cover; transition: filter 400ms, scale 600ms cubic-bezier(.2, .7, .2, 1); }}
.uneven a:hover img, .uneven a:focus-visible img {{ filter: saturate(1.25) contrast(1.05); scale: 1.03; }}
.uneven > :nth-child(3) img {{ aspect-ratio: 16 / 9; }}
.uneven > :nth-child(2) {{ margin-top: 30%; }} .uneven > :nth-child(3) {{ grid-column: 1 / -1; width: 82%; justify-self: end; }}
.df-raise {{ background: var(--df-accent); color: var(--on-accent); padding: .4rem .8rem; }}
[data-df-side] h2 {{ position: absolute; z-index: 2; top: 1.5rem; left: var(--pad); font-size: clamp(1.6rem, 4vw, 3.5rem); }}
[data-df-side] p {{ margin: .8rem 0 0; }}
.df-stack > section {{ display: grid; grid-template-columns: 1fr 1fr; gap: 1rem 3rem; align-content: start; padding: 1.5rem var(--pad) 4rem; border-top: 1px solid; }}
.df-stack img {{ grid-column: 2; grid-row: 1 / 3; width: 100%; height: 56vh; object-fit: cover; }}
.stack-1 {{ --df-surface: var(--ink); color: var(--ground); }} .stack-2 {{ --df-surface: var(--df-accent); color: var(--on-accent); }}
.depth {{ position: relative; min-height: 110vh; overflow: hidden; display: grid; align-items: end; color: #fff; }}
.depth > img {{ position: absolute; inset: -20% 0; width: 100%; height: 140%; object-fit: cover; filter: brightness(.7); }}
.depth > div {{ position: relative; }}
.end {{ padding: clamp(5rem, 12vw, 11rem) var(--pad) 2.5rem; background: var(--df-surface); display: grid; gap: 2.5rem; justify-items: start; }}
@media (max-width: 700px) {{
  .top nav a:not(:last-child) {{ display: none; }}
  .uneven, .df-stack > section {{ grid-template-columns: 1fr; }}
  .uneven > * {{ margin: 0 !important; width: auto !important; grid-column: auto !important; }}
  .depth {{ min-height: 78vh; }}
  .df-stack img {{ grid-column: 1; grid-row: auto; height: 34vh; }}
}}
"""


def alternate(bands: list[str]) -> list[str]:
    """Never leave two plain sections on the same ground next to each other."""
    dark = False
    result = []
    for band in bands:
        plain = 'class="band' in band[:30] and "tight" not in band[:30] and "depth" not in band[:30] or "data-df-side" in band[:30]
        if plain:
            band = band.replace(" flip", "", 1).replace('class="flip"', 'class=""', 1)
            if not dark:
                band = band.replace('class="', 'class="flip ', 1)
            dark = not dark
        else:
            dark = False
        result.append(band)
    return result


def build(plan: dict[str, Any]) -> tuple[str, list[str]]:
    chosen = [e["id"] for e in plan["effects"]]
    hero = next((e for e in chosen if e in HEROES), "circle-reveal")
    bands = [e for e in chosen if e in SECTIONS and e != hero]
    # A page needs rhythm even when most chosen effects only modify other elements.
    fillers = ["light-words", "link-preview", "depth"]
    turn = len(plan["look"]["name"]) % 3
    for extra in fillers[turn:] + fillers[:turn]:
        if len(bands) < 3 and extra not in bands and plan["level"] != "quiet":
            bands.append(extra)
    magnet = " data-df-magnetic" if "magnetic" in chosen else ""
    lead = '<div class="lead"><p data-df-slot="one plain sentence: what this is and for whom">One plain sentence.</p>' + CTA.format(magnet=magnet) + "</div>"
    top = HEROES[hero]().replace("{lead}", lead)
    if "film-grain" in chosen:
        top = top.replace('class="hero', 'class="hero df-grain', 1)
    label = " data-df-scramble" if "scramble" in chosen else ""
    body = [top] + [SECTIONS[b](f'<h2{label or " data-df-rise"} data-df-slot="section heading: a claim, not a label">Section heading</h2>') for b in bands]
    body = [top, *alternate(body[1:])]
    body[1] = body[1].replace('class=', 'id="work" class=', 1)
    used = [hero, *bands, "rising-lines", "rise", *[c for c in chosen if c in MODIFIERS]]
    look = plan["look"]
    fonts = "&".join(f"family={quote_plus(f)}:wght@400;700" if f not in direct.SINGLE_WEIGHT else f"family={quote_plus(f)}"
                     for f in dict.fromkeys((look["display"], look["text"])))
    files = {f for e in effects.catalog() if e["id"] in used for f in e["files"] if f.endswith(".js")}
    head = f'<script type="importmap">{{"imports":{{"three":"{THREE}build/three.module.js","three/addons/":"{THREE}examples/jsm/"}}}}</script>\n' if hero == "hero-3d" else ""
    scripts = "\n".join(f'<script type="module" src="{effects.TARGET}/{f}"></script>' for f in sorted(files))
    html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title data-df-slot="page title">Page title</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{fonts}&display=swap">
<link rel="stylesheet" href="{effects.TARGET}/effects.css">
<link rel="stylesheet" href="styles.css">
{head}</head>
<body>
<header class="top{" on-photo" if hero in ("hero-zoom", "marquee") else ""}"><a class="brand" href="#" data-df-slot="name">Name</a><nav aria-label="Main"><a href="#work" data-df-slot="link">Link</a><a href="#contact" data-df-slot="link">Link</a></nav></header>
<main>
{chr(10).join(body)}
</main>
<footer class="end" id="contact"><h2 data-df-rise data-df-slot="closing invitation">Closing invitation</h2>{CTA.format(magnet=magnet)}<p data-df-slot="real contact details">Contact details</p></footer>
{scripts}
</body>
</html>
"""
    return html, sorted(set(used))


def shots(html: str) -> list[dict[str, Any]]:
    import re
    grouped: dict[str, list[str]] = {}
    for name in dict.fromkeys(re.findall(r"assets/([\w-]+)\.jpg", html)):
        key = name if name in SHOTS else name.rsplit("-", 1)[0]
        grouped.setdefault(key, []).append(f"assets/{name}.jpg")
    return [{"files": files, "size": SHOTS[k][0], "show": SHOTS[k][1]} for k, files in grouped.items()]


def image_prompt(look: dict[str, str]) -> str:
    """One recipe for every generated picture, so a set reads as one shoot."""
    return (f"[what to show], one clear subject on the side opposite the text, calm empty area for a headline, "
            f"background falling off towards {look['ground']}, highlight {look['accent']}, single light direction, "
            "real lens and material detail, consistent grade across the set, no text, no logos, no interface")


def scaffold(root: Path, prompt: str, look: str | None = None) -> dict[str, Any]:
    for name in ("index.html", "styles.css"):
        if (root / name).exists():
            raise ValueError(f"{name} already exists; scaffold only starts new pages. Use --root on an empty folder and port from it.")
    plan = direct.direct(prompt, look=look)
    html, used = build(plan)
    effects.add(root, used)  # also enforces the question gate before anything is written
    (root / "index.html").write_text(html, encoding="utf-8")
    (root / "styles.css").write_text(css(plan["look"]), encoding="utf-8")
    taste.record_scaffold(root, plan, used)
    steps = []
    if "hero-3d" in used:
        steps.append("The 3D shape is a stand-in: load a real .glb with data-model, or build this subject's own object from Three.js primitives in hero-3d.js.")
    return {
        "by": "DESIGNFORGE",
        "wrote": ["index.html", "styles.css", effects.TARGET + "/"],
        "subject": plan["subject"], "look": plan["look"], "otherLooks": plan["otherLooks"], "effects": used,
        "images": shots(html), "imagePrompt": image_prompt(plan["look"]), "slotsToFill": html.count("data-df-slot"),
        "next": [
            *steps,
            "Images in this order: the user's own; an image tool with imagePrompt; free-licence photos you checked. Then set each --focus so phones keep the subject.",
            "Replace each data-df-slot text with real copy, then delete the attribute. Fill data-df-alt images' alt text and delete that attribute.",
            "Change at least the hero composition or one section so it belongs to this subject, using what you took from the references.",
            "Run proof, open the one sheet image it returns, fix the weakest screen, repeat up to 3 times.",
        ],
    }


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        root = Path(req["root"]).resolve()
        if not root.is_dir():
            raise ValueError(f"Project root is not a directory: {root}")
        result = scaffold(root, str(req.get("prompt", "")), req.get("look"))
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, separators=(",", ":"), ensure_ascii=False))


if __name__ == "__main__":
    main()
