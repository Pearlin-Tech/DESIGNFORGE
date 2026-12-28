"""Write a composed, animated first version of a page from a director plan.

It gives any model a working composition to adapt instead of a blank file. Copy sits in
`data-df-slot` elements and pictures at assets/*.jpg; `proof` fails until both are real,
so the scaffold cannot be shipped as it is.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any
from urllib.parse import quote_plus

sys.path.insert(0, str(Path(__file__).resolve().parent))
import direct  # noqa: E402
import effects  # noqa: E402
import palette  # noqa: E402
from questions import load_director  # noqa: E402
import taste  # noqa: E402

THREE = "https://cdn.jsdelivr.net/npm/three@0.188.0/"
CTA = '<a class="cta"{magnet} href="{to}" data-df-slot="main action">Main action</a>'
TITLE = ('<h1 data-df-lines><span data-df-slot="headline, line 1">Headline goes</span>'
         '<span data-df-slot="headline, line 2">on two lines</span></h1>')
def img(name: str, extra: str = "") -> str:
    # --focus keeps the subject in frame when a phone crops the picture.
    return f'<img{extra} src="assets/{name}.jpg" style="--focus:50% 50%" alt="" data-df-alt>'


def links(names: list[str], to: str) -> str:
    return "".join(f'<li><a href="{to}" data-img="assets/{n}.jpg" data-df-slot="item name">Item name</a></li>' for n in names)


# Each hero and section has its own composition, so neighbours never look alike.
HEROES = {
    "hero-zoom": lambda: f'<section class="hero" data-df-zoom><div>{img("hero-next", chr(32) + "class=df-zoom-next")}'
                         f'{img("hero", chr(32) + "class=df-zoom-front")}<div class="over fade">{TITLE}{{lead}}</div></div></section>',
    "hero-3d": lambda: f'<section class="hero stage"><div data-df-hero3d data-shape="{{shape}}" data-df-standin tabindex="0" role="img" aria-label="" data-df-alt>'
                       f'{img("hero")}</div><div class="over">{TITLE}{{lead}}</div></section>',
    "circle-reveal": lambda: f'<section class="hero open">{TITLE}<figure data-df-reveal>{img("hero")}</figure><div class="row">{{lead}}</div></section>',
    "before-after": lambda: f'<section class="hero open">{TITLE}<div class="df-compare" data-df-compare="Compare before and after">'
                            f'{img("before")}{img("after")}</div><div class="row">{{lead}}</div></section>',
    "marquee": lambda: f'<section class="hero poster">{img("hero")}<div data-df-marquee aria-hidden="true">'
                       + "".join('<p data-df-slot="names, repeated to fill the row">NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦</p>' for _ in range(2))
                       + f'</div><div class="over">{TITLE}{{lead}}</div></section>',
    "tilt": lambda: f'<section class="hero open">{TITLE}<div class="row">{{lead}}</div><div class="df-tilt screen" data-df-tilt="5">{img("hero")}</div></section>',
}


def section(kind: str, heading: str, to: dict[str, str]) -> str:
    """One home-page section. `to` says which page each kind of link leads to."""
    if kind == "link-preview":
        return f'<section class="band flip">{heading}<ul class="df-titles" data-df-preview>{links([f"item-{i}" for i in range(1, 6)], to["catalog"])}</ul></section>'
    if kind == "rails":
        def row(prefix: str, extra: str, title: str) -> str:
            cards = "".join(f'<li><a href="{to["catalog"]}">{img(f"{prefix}-{i}")}<span class="df-info" data-df-slot="title and length">Title</span></a></li>' for i in range(1, 9))
            return f'<h2 data-df-slot="{title}">Row</h2><div class="df-rails{extra}" data-df-rails><ul>{cards}</ul></div>'
        return (f'<section class="band rows">{row("trend", "", "why these are here")}'
                f'{row("top", " df-top", "top ten heading")}{row("mood", "", "a mood or reason")}</section>')
    if kind == "wall":
        cells = "".join(img(f"wall-{i}") for i in range(1, 16))
        return f'<section class="wallwrap">{heading}<div data-df-wall><div>{cells}</div></div></section>'
    if kind == "tear":
        return (f'<section data-df-tear><div><div class="df-under">{img("tear-under")}<h2 data-df-slot="what is underneath">Underneath</h2></div>'
                '<div class="df-cover"><h2 data-df-slot="what they expect">Before</h2></div></div></section>')
    if kind == "glass":
        return (f'<section class="band pane">{img("glass-ground")}<div data-df-glass>{heading}'
                f'<p data-df-slot="two concrete sentences">Two concrete sentences.</p><a class="cta" href="{to["contact"]}" data-df-slot="action">Action</a></div></section>')
    if kind == "tilt":
        cards = "".join(f'<a class="df-tilt" data-df-tilt href="{to["catalog"]}">{img(f"card-{i}", " data-df-rise")}'
                        '<span class="df-raise" data-df-slot="card name">Card name</span></a>' for i in (1, 2, 3))
        return f'<section class="band split">{heading}<div class="uneven">{cards}</div></section>'
    if kind == "sideways":
        row = "".join(f'<li>{img(f"side-{i}")}<p data-df-slot="caption">Caption</p></li>' for i in range(1, 6))
        return f'<section data-df-side class="flip"><div>{heading}<ul>{row}</ul></div></section>'
    if kind == "sticky-stack":
        return '<div class="df-stack">' + "".join(
            f'<section class="stack-{i}" style="--df-i:{i}"><h2 data-df-slot="point {i + 1}">Point {i + 1}</h2>'
            f'<p data-df-slot="one concrete sentence">One concrete sentence.</p>{img(f"stack-{i + 1}", " data-df-rise")}</section>' for i in range(3)) + "</div>"
    if kind == "depth":
        return f'<section class="band depth" data-df-depth>{img("wide", chr(32) + "data-speed=-0.2")}<div data-speed="0.12">{heading}</div></section>'
    if kind == "accordion":
        strips = "".join(f'<a href="{to["story"]}">{img(f"strip-{i}")}<span data-df-slot="short label">Label</span></a>' for i in range(1, 7))
        return f'<section class="band">{heading}<div class="df-accordion">{strips}</div></section>'
    if kind == "light-words":
        return ('<section class="band flip"><p class="statement" data-df-words data-df-slot="a paragraph the user would say out loud, 30-50 words">'
                'A paragraph the user would say out loud about why this exists, in thirty to fifty plain words.</p></section>')
    rows = "".join('<p data-df-slot="names, repeated to fill the row">NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦ NAME ✦</p>' for _ in range(2))
    return f'<section class="band tight" aria-label="Names"><div data-df-marquee>{rows}</div></section>'


SECTION_KINDS = {"wall", "tear", "glass", "rails", "link-preview", "tilt", "sideways", "sticky-stack", "depth", "accordion", "light-words", "marquee"}


def heading(label: str = " data-df-rise") -> str:
    return f'<h2{label} data-df-slot="section heading: a claim, not a label">Section heading</h2>'


KINDS = [
    ("catalog", r"menu|shop|store|work|project|film|movie|product|service|gallery|lineup|feature|collection|catalog|portfolio|room|class|course|event|writing|blog"),
    ("contact", r"contact|visit|ticket|book|reserv|hire|join|apply|enquir|inquir|quote|order"),
]


def page_list(spec: str, default: list[dict[str, str]]) -> list[dict[str, str]]:
    """Pages the user asked for, e.g. "Menu, Catering, Franchise". "1" or "none" means one page."""
    if not spec.strip():
        return default
    if spec.strip().lower() in ("1", "none", "single", "landing"):
        return default[:1]
    pages = [{"slug": "index", "label": "Home", "kind": "home"}]
    for raw in spec.split(",")[:8]:
        label, _, kind = raw.partition(":")
        label = " ".join(re.sub(r"[^\w &'-]", " ", label).split())[:30]
        slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")
        if not slug or slug in ("home", "index") or any(p["slug"] == slug for p in pages):
            continue
        if kind.strip() not in ("catalog", "story", "contact"):
            kind = next((name for name, pattern in KINDS if re.search(pattern, slug)), "story")
        pages.append({"slug": slug, "label": label, "kind": kind.strip()})
    return pages


def doors(pages: list[dict[str, str]]) -> str:
    """Large picture links from the home page into the rest of the site."""
    tiles = "".join(f'<a href="{p["slug"]}.html">{img("door-" + p["slug"])}<span>{p["label"]}</span></a>' for p in pages[1:])
    return f'<section class="band">{heading()}<div class="df-accordion doors">{tiles}</div></section>'


def inner(page: dict[str, str], to: dict[str, str]) -> list[str]:
    """The body of a page other than home. Each kind is composed differently."""
    name = page["slug"]
    if page["kind"] == "catalog":
        items = "".join(
            f'<article class="item kind-{"ab"[i % 2]}" data-df-tilt>{img(f"{name}-item-{i}", " data-df-rise")}'
            f'<h3 data-df-slot="name of item {i}">Name</h3><p data-df-slot="one honest detail">Detail</p></article>' for i in range(1, 7))
        filters = ('<fieldset class="filters"><legend>Show</legend>'
                   '<label><input type="radio" name="show" id="show-all" checked> All</label>'
                   '<label><input type="radio" name="show" id="show-a"> <span data-df-slot="first group">Group one</span></label>'
                   '<label><input type="radio" name="show" id="show-b"> <span data-df-slot="second group">Group two</span></label></fieldset>')
        row = "".join(f'<li>{img(f"{name}-side-{i}")}<p data-df-slot="caption">Caption</p></li>' for i in range(1, 5))
        return [f'<section class="hero open head">{TITLE}<p data-df-curve data-df-slot="short line for the curve">Short line that bends</p></section>',
                f'<section class="band shelf">{filters}<div class="grid">{items}</div></section>',
                f'<section data-df-side class="flip"><div>{heading("")}<ul>{row}</ul></div></section>']
    if page["kind"] == "story":
        stack = "".join(
            f'<section class="stack-{i}" style="--df-i:{i}"><h2 data-df-slot="chapter {i + 1}">Chapter {i + 1}</h2>'
            f'<p data-df-slot="two concrete sentences">Two concrete sentences.</p>{img(f"{name}-stack-{i + 1}", " data-df-rise")}</section>' for i in range(3))
        return [f'<section class="hero open">{TITLE}<figure data-df-reveal>{img(name + "-hero")}</figure></section>',
                '<section class="band flip"><p class="statement" data-df-words data-df-slot="why this exists, 30-50 words">Why this exists.</p></section>',
                f'<div class="df-stack">{stack}</div>',
                f'<section class="band depth" data-df-depth>{img(name + "-wide", chr(32) + "data-speed=-0.2")}<div data-speed="0.12">{heading()}</div></section>']
    faq = "".join('<details><summary data-df-slot="a real question">Question</summary><p data-df-slot="its answer">Answer</p></details>' for _ in range(3))
    return [f'<section class="hero open head">{TITLE}<p class="intro" data-df-slot="what happens after they write">What happens next.</p>'
            '<a class="cta big" data-df-magnetic data-df-standin href="mailto:" data-df-slot="real email address">email address</a></section>',
            f'<section class="band cols"><div>{heading()}<p data-df-slot="address and opening hours">Address and hours</p></div><div>{faq}</div></section>',
            f'<section class="band depth" data-df-depth>{img(name + "-wide", chr(32) + "data-speed=-0.2")}<div data-speed="0.12">{heading()}</div></section>']


# How to recognise each effect in a finished page.
MARKS = {
    "hero-3d": "data-df-hero3d", "tilt": "data-df-tilt", "orbit": "data-df-orbit", "depth": "data-df-depth", "magnetic": "data-df-magnetic",
    "rising-lines": "data-df-lines", "scramble": "data-df-scramble", "hero-zoom": "data-df-zoom", "circle-reveal": "data-df-reveal",
    "light-words": "data-df-words", "sideways": "data-df-side", "marquee": "data-df-marquee", "link-preview": "data-df-preview",
    "sticky-stack": "df-stack", "film-grain": "df-grain", "before-after": "data-df-compare", "accordion": "df-accordion",
    "rails": "data-df-rails", "image-wall": "data-df-wall", "page-tear": "data-df-tear", "glass": "data-df-glass", "backdrop": "data-df-backdrop", "scroll-film": "data-df-film", "rise": "data-df-rise", "curved-text": "data-df-curve", "logo-menu": "data-df-fan",
}
MODIFIERS = {"rising-lines", "magnetic", "film-grain", "scramble"}
SHOTS = {
    "hero": ("16:9, 2400px", "the one image that explains the site; clear focal point, room for a headline"),
    "hero-next": ("16:9, 2400px", "the scene revealed when the hero zooms through"),
    "before": ("16:9, 2400px", "first state, same framing as after"), "after": ("16:9, 2400px", "final state, same framing as before"),
    "wide": ("16:9, 2400px", "a calm wide scene that survives cropping"), "item": ("4:5, 900px", "one per listed item"),
    "card": ("4:5, 1200px", "three images with different scale: far, near, detail"), "side": ("3:4, 1200px", "a sequence that reads left to right"),
    "stack": ("3:2, 1600px", "one per point, showing the point"), "strip": ("2:3, 1000px", "tall crops that still read when narrow"),
    "door": ("2:3, 1200px", "one per page, showing what is behind it"),
    "wall": ("4:5, 800px", "many different pictures for the wall"), "tear": ("16:9, 2400px", "the scene revealed by the tear"), "glass": ("16:9, 2400px", "a rich scene that reads through frosted glass"),
    "trend": ("16:9, 800px", "one per title"), "top": ("16:9, 800px", "one per ranked title"), "mood": ("16:9, 800px", "one per title in this mood"),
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
  --ground-fallback: {look['ground']}; --pad: clamp(1.25rem, 4vw, 4.5rem); }}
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
.top nav a[aria-current="page"] {{ background-size: 100% 2px; }}
.brand {{ view-transition-name: brand; }}
.head h1 {{ font-size: clamp(3rem, 10vw, 11rem); }}
.head [data-df-curve] {{ margin: 0 calc(var(--pad) * -1); color: var(--df-accent); font-family: var(--display); }}
.intro {{ max-width: 40ch; }}
.big {{ font-size: clamp(1.2rem, 3vw, 2.4rem); margin-bottom: 3rem; }}
.filters {{ display: flex; flex-wrap: wrap; gap: .75rem; border: 0; padding: 0; margin: 0 0 3rem; }}
.filters legend {{ position: absolute; clip-path: inset(50%); }}
.filters label {{ display: flex; align-items: center; min-height: 44px; padding: 0 1.2rem; border: 2px solid; cursor: pointer; transition: background 200ms, color 200ms; }}
.filters input {{ position: absolute; opacity: 0; }}
.filters label:hover, .filters label:has(:checked) {{ background: var(--df-accent); border-color: var(--df-accent); color: var(--on-accent); }}
.filters label:has(:focus-visible) {{ outline: 3px solid var(--df-accent); outline-offset: 4px; }}
.shelf:has(#show-a:checked) .kind-b, .shelf:has(#show-b:checked) .kind-a {{ display: none; }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); gap: clamp(1.5rem, 3vw, 3rem); }}
.item > img {{ width: 100%; aspect-ratio: 4 / 5; object-fit: cover; }}
.item h3 {{ margin: 1rem 0 .2rem; font-family: var(--display); font-size: clamp(1.4rem, 2.4vw, 2.2rem); }}
.item p {{ margin: 0; }}
.item:nth-child(3n+2) {{ margin-top: 4rem; }}
.cols {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr)); gap: 3rem; }}
details {{ border-top: 1px solid; padding: 1.2rem 0; }}
summary {{ cursor: pointer; font-size: 1.3rem; min-height: 44px; }}
.doors > a {{ position: relative; }}
.doors span {{ position: absolute; left: 1rem; bottom: 1rem; padding: .4rem .8rem; background: var(--df-accent); color: var(--on-accent); font-family: var(--display); font-size: 1.4rem; }}
.df-accordion a {{ position: relative; }}
.df-accordion span {{ position: absolute; left: .75rem; bottom: .75rem; color: #fff; text-shadow: 0 1px 8px #000; opacity: 0; transition: opacity 300ms; }}
.df-accordion.doors span {{ opacity: 1; text-shadow: none; color: var(--on-accent); }}
.df-accordion a:hover span, .df-accordion a:focus-visible span {{ opacity: 1; }}
.end nav {{ display: flex; flex-wrap: wrap; gap: 1.5rem; }}
.wallwrap {{ position: relative; }} .wallwrap > h2 {{ position: absolute; z-index: 3; left: var(--pad); bottom: 3rem; max-width: 12ch; color: #fff; text-shadow: 0 2px 30px #000, 0 0 6px #000; }}
.pane {{ position: relative; isolation: isolate; min-height: 100vh; display: grid; align-content: center; color: #fff; }}
.pane > img {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -1; filter: brightness(.6); }}
.pane > div {{ max-width: 38rem; }}
.rows {{ padding-inline: 0; overflow: clip; }}
.rows h2 {{ padding-inline: var(--pad); font-size: clamp(1.6rem, 3vw, 2.8rem); }}
/* A wipe between pages, where the browser supports it; a normal page load where it does not. */
@view-transition {{ navigation: auto; }}
::view-transition-new(root) {{ animation: df-wipe 650ms cubic-bezier(.7, 0, .2, 1) both; }}
::view-transition-old(root) {{ animation: df-leave 650ms ease both; }}
@keyframes df-wipe {{ from {{ clip-path: inset(100% 0 0 0); }} to {{ clip-path: inset(0 0 0 0); }} }}
@keyframes df-leave {{ to {{ opacity: .4; translate: 0 -4vh; }} }}
@media (prefers-reduced-motion: reduce) {{ @view-transition {{ navigation: none; }} .item:nth-child(3n+2) {{ margin-top: 0; }} }}
@media (max-width: 700px) {{
  .top {{ flex-wrap: wrap; }}
  .top nav {{ gap: 1rem; font-size: .95rem; }}
  .item:nth-child(3n+2) {{ margin-top: 0; }}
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


def build(plan: dict[str, Any]) -> tuple[dict[str, str], list[str]]:
    """Every page of the site as {file name: html}, plus the effects they use."""
    chosen = [e["id"] for e in plan["effects"]]
    pages = plan["pages"]
    many = len(pages) > 1
    first = {p["kind"]: f'{p["slug"]}.html' for p in reversed(pages[1:])}
    # A site need not have every kind of page; links fall back to one that exists, then to the footer.
    spare = f'{pages[1]["slug"]}.html' if many else "#contact"
    to = {kind: first.get(kind, "#contact" if kind == "contact" else spare) for kind in ("catalog", "story", "contact")}
    hero = next((e for e in chosen if e in HEROES), "circle-reveal")
    bands = [e for e in chosen if e in SECTION_KINDS and e != hero]
    # A page needs rhythm even when most chosen effects only modify other elements.
    # A long page with a different trick each time: that is what the references do.
    fillers = ["light-words", "tear", "wall", "link-preview", "glass", "sticky-stack", "depth"]
    for extra in fillers:
        if len(bands) < 7 and extra not in bands and plan["level"] != "quiet":
            bands.append(extra)
    order = ["light-words", "rails", "tear", "sideways", "wall", "tilt", "link-preview", "sticky-stack", "glass", "accordion", "depth", "marquee"]
    bands.sort(key=lambda b: order.index(b) if b in order else len(order))
    magnet = " data-df-magnetic" if "magnetic" in chosen else ""
    action = CTA.format(magnet=magnet, to=to["contact"])
    lead = f'<div class="lead"><p data-df-slot="one plain sentence: what this is and for whom">One plain sentence.</p>{action}</div>'
    top = HEROES[hero]().replace("{lead}", lead).replace("{shape}", plan.get("shape", "gem"))
    # A living ground behind the first plain screen, so the page is never a flat fill.
    bands = [b for b in bands]
    if "film-grain" in chosen:
        top = top.replace('class="hero', 'class="hero df-grain', 1)
    label = " data-df-scramble" if "scramble" in chosen else " data-df-rise"
    body = [top, *alternate([section(b, heading(label), to) for b in bands])]
    for i, part in enumerate(body[1:], 1):
        if 'class="band' in part[:30] and "tight" not in part[:30] and "depth" not in part[:30] and "rows" not in part[:40]:
            body[i] = part.replace("<section ", f'<section data-df-backdrop="{plan.get("backdrop", "mesh")}" ', 1)
            break
    if many:
        body.append(doors(pages))
    out = {"index.html": page_html(plan, pages[0], body, hero in ("hero-zoom", "marquee"))}
    for page in pages[1:]:
        parts = inner(page, to)
        out[f'{page["slug"]}.html'] = page_html(plan, page, [parts[0], *alternate(parts[1:])], False)
    every = "".join(out.values())
    used = {effect for effect, mark in MARKS.items() if mark in every}
    used |= {hero, "rise", "rising-lines"}
    return out, sorted(used)


def page_html(plan: dict[str, Any], page: dict[str, str], body: list[str], photo_header: bool) -> str:
    pages = plan["pages"]
    many = len(pages) > 1
    look = plan["look"]
    fonts = "&".join(f"family={quote_plus(f)}" if f in direct.SINGLE_WEIGHT else f"family={quote_plus(f)}:wght@400;700"
                     for f in dict.fromkeys((look["display"], look["text"])))
    current = ' aria-current="page"'
    if many:
        nav = "".join(f'<a href="{p["slug"]}.html"{current if p["slug"] == page["slug"] else ""}>{p["label"]}</a>' for p in pages)
        brand = "index.html"
        contact = next((f'{p["slug"]}.html' for p in pages if p["kind"] == "contact"), "#contact")
    else:
        nav = '<a href="#work" data-df-slot="link">Link</a><a href="#contact" data-df-slot="link">Link</a>'
        brand, contact = "#", "#contact"
        body = [body[0], body[1].replace("class=", 'id="work" class=', 1), *body[2:]]
    joined = chr(10).join(body)
    wanted = {effect for effect, mark in MARKS.items() if mark in joined} | {"rise"}
    files = sorted({f for e in effects.catalog() if e["id"] in wanted for f in e["files"] if f.endswith(".js")})
    importmap = (f'<script type="importmap">{{"imports":{{"three":"{THREE}build/three.module.js","three/addons/":"{THREE}examples/jsm/"}}}}</script>\n'
                 if "data-df-hero3d" in joined else "")
    scripts = "\n".join(f'<script type="module" src="{effects.TARGET}/{f}"></script>' for f in files)
    footer_nav = f'<nav aria-label="Pages">{nav}</nav>' if many else ""
    action = "" if page["kind"] == "contact" else CTA.format(magnet="", to=contact)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title data-df-slot="page title for {page['label']}">Page title</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{fonts}&display=swap">
<link rel="stylesheet" href="{effects.TARGET}/effects.css">
<link rel="stylesheet" href="styles.css">
{importmap}</head>
<body>
<header class="top{" on-photo" if photo_header else ""}"><a class="brand" href="{brand}" data-df-slot="name">Name</a><nav aria-label="Main">{nav}</nav></header>
<main>
{joined}
</main>
<footer class="end" id="contact"><h2 data-df-rise data-df-slot="closing invitation">Closing invitation</h2>{action}<p data-df-slot="real contact details">Contact details</p>{footer_nav}</footer>
{scripts}
</body>
</html>
"""


def shots(html: str) -> list[dict[str, Any]]:
    grouped: dict[str, list[str]] = {}
    for name in dict.fromkeys(re.findall(r"assets/([\w-]+)\.jpg", html)):
        parts = name.split("-")
        # "menu-item-3" and "item-3" are both an "item"; "story-hero" is a "hero".
        key = name if name in SHOTS else next((k for k in SHOTS if k in parts), "item")
        grouped.setdefault(key, []).append(f"assets/{name}.jpg")
    return [{"files": files, "size": SHOTS[k][0], "show": SHOTS[k][1]} for k, files in grouped.items()]


def image_prompt(look: dict[str, str]) -> str:
    """One recipe for every generated picture, so a set reads as one shoot."""
    return (f"[what to show], one clear subject on the side opposite the text, calm empty area for a headline, "
            f"background falling off towards {look['ground']}, highlight {look['accent']}, single light direction, "
            "real lens and material detail, consistent grade across the set, no text, no logos, no interface")


SHOWPIECES = Path(__file__).resolve().parents[2] / "data" / "showpieces"
SHOWPIECE_FILES = {"style.css": "showpiece.css", "scene.js": "showpiece.js"}


def showpiece_home(name: str, plan: dict[str, Any], theme: dict[str, Any]) -> dict[str, str]:
    """A finished, art-directed home page, recoloured and linked to the other pages."""
    folder = SHOWPIECES / name
    if not re.fullmatch(r"[a-z0-9-]+", name) or not (folder / "index.html").is_file():
        raise ValueError(f"Unknown showpiece. Available: {', '.join(sorted(p.name for p in SHOWPIECES.iterdir()))}")
    html = (folder / "index.html").read_text(encoding="utf-8")
    html = html.replace('href="style.css"', 'href="showpiece.css"').replace('src="scene.js"', 'src="showpiece.js"')
    inner_pages = plan["pages"][1:]
    if inner_pages:
        nav = "".join(f'<a href="{p["slug"]}.html">{p["label"]}</a>' for p in inner_pages)
        html = re.sub(r'(<nav aria-label="Main">).*?(</nav>)', lambda m: m[1] + nav + m[2], html, count=1, flags=re.S)
        for kind, old in (("catalog", '<a href="#contact">'), ("contact", 'href="#work"')):
            page = next((p for p in inner_pages if p["kind"] == kind), None)
            if page:
                new = f'<a href="{page["slug"]}.html">' if kind == "catalog" else f'href="{inner_pages[0]["slug"]}.html"'
                html = html.replace(old, new)
    colours = (f"\n:root {{ --ground: {theme['ground']}; --ink: {theme['ink']}; --accent: {theme['accent']}; "
               f"--on-accent: {theme['onAccent']}; --night: {theme['night']}; --on-night: {theme['onNight']}; }}\n")
    return {"index.html": html,
            "showpiece.css": (folder / "style.css").read_text(encoding="utf-8") + colours,
            "showpiece.js": (folder / "scene.js").read_text(encoding="utf-8")}


def scaffold(root: Path, prompt: str, look: str | None = None, pages: str = "", showpiece: str = "",
             seed: str = "") -> dict[str, Any]:
    plan = direct.direct(prompt, look=look)
    plan["pages"] = page_list(pages, plan["pages"])
    subject = next(s for s in load_director()["subjects"] if s["id"] == plan["subject"])
    plan["shape"], plan["backdrop"] = subject["object"], subject["backdrop"]
    home: dict[str, str] = {}
    if showpiece or seed:
        options = palette.themes(seed, mode="light")
        theme = options[int(hashlib.sha256(prompt.encode()).hexdigest(), 16) % len(options)]
        plan["look"] = {**plan["look"], **{k: theme[k] for k in ("name", "ground", "ink", "accent", "surface")}}
        if showpiece:
            plan["look"].update({"display": "Anton", "text": "Instrument Sans"})
            home = showpiece_home(showpiece, plan, theme)
    site, used = build(plan)
    site.update({k: v for k, v in home.items() if k.endswith(".html")})
    for name in [*site, "styles.css", *home]:
        if (root / name).exists():
            raise ValueError(f"{name} already exists; scaffold only starts new sites. Use --root on an empty folder and port from it.")
    effects.add(root, used)  # also enforces the question gate before anything is written
    for name, text in {**site, **home}.items():
        (root / name).write_text(text, encoding="utf-8")
    (root / "styles.css").write_text(css(plan["look"]), encoding="utf-8")
    every = "".join(site.values())
    if home:  # the showpiece has its own scene; the block version's starter is not wanted
        used = sorted(set(used) - ({"hero-3d"} if "data-df-hero3d" not in every else set()))
    steps = []
    if "data-df-hero3d" in every:
        steps.append(f"The hero is a '{plan['shape']}'. Make it this business's own (colour, label, a .glb or data-scene), then remove data-df-standin.")
    taste.record_scaffold(root, plan, used)
    return {
        "by": "DESIGNFORGE",
        "wrote": [*site, "styles.css", effects.TARGET + "/"],
        "subject": plan["subject"], "look": plan["look"], "otherLooks": plan["otherLooks"], "effects": used,
        "images": shots(every), "imagePrompt": image_prompt(plan["look"]), "slotsToFill": every.count("data-df-slot"),
        "next": [
            *steps,
            "Images in this order: the user's own; an image tool with imagePrompt; `render` scenes of your own; free-licence photos you checked. Then set each --focus.",
            "Fill every page: replace each data-df-slot text with real copy and delete the attribute; write alt text where data-df-alt is, then delete it.",
            "Give each page one thing of its own, using what you took from the references.",
            "Run proof (it checks every page), open each sheet, fix the weakest screens, repeat up to 3 times.",
        ],
    }


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        root = Path(req["root"]).resolve()
        if not root.is_dir():
            raise ValueError(f"Project root is not a directory: {root}")
        result = scaffold(root, str(req.get("prompt", "")), req.get("look"), str(req.get("pages") or ""),
                          str(req.get("showpiece") or ""), str(req.get("seed") or ""))
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, separators=(",", ":"), ensure_ascii=False))


if __name__ == "__main__":
    main()
