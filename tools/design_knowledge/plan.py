"""The section-by-section creative plan, written before any code and checked before building.

`new` lays out the story for this kind of site with every decision left open; `check` refuses
a plan that is vague, repetitive or untraceable; `show` prints it for the user to approve.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
from questions import SINGLE_PAGE_RE, load_director, subject_for  # noqa: E402

PLAN = Path(".designforge") / "PLAN.json"
OPEN = "TODO"
SCROLL = ["pinned-scrub", "horizontal", "stack", "reveal", "zoom-through", "parallax", "word-by-word", "tear-or-wipe",
          "3d-choreography", "rows", "drag", "marquee", "still"]
FIELDS = ("purpose", "content", "composition", "scroll", "motion", "hover", "preview", "asset")
# What each part of the page has to do, in order. The planner decides how.
ARCS: dict[str, list[str]] = {
    "film": ["billboard: one title that sells itself", "the reason to stay tonight", "browse rows", "one film up close", "a ranked or curated list", "mood entry point", "what you saved", "closing screen"],
    "product": ["the product, alone and large", "the moment of use", "taken apart", "materials up close", "variants", "proof from real buyers", "how to buy", "closing screen"],
    "travel": ["arrival: the place itself", "what it feels like at a certain hour", "rooms or dishes", "how it is made or run", "around the area", "practical facts", "reserve", "closing screen"],
    "software": ["the product working", "the problem in one picture", "capability one, shown", "capability two, shown", "how it connects", "proof", "pricing or start", "closing screen"],
    "portfolio": ["who, in one unforgettable screen", "the point of view", "strongest work", "more work", "how they work", "tools and range", "the person", "closing screen"],
    "architecture": ["one building, huge", "the idea behind it", "drawing to built", "project index", "materials", "the studio", "enquiry", "closing screen"],
    "event": ["name, date, place", "the feeling", "lineup", "headline act up close", "schedule", "getting there", "tickets", "closing screen"],
    "local": ["what and where", "the craft at work", "services", "before and after", "the people", "proof", "book or call", "closing screen"],
}


def new(root: Path, prompt: str) -> dict[str, Any]:
    if not prompt.strip():
        raise ValueError("Give the user's request with --query")
    director = load_director()
    subject, _ = subject_for(prompt, director["subjects"], director["fallback"])
    pages = subject["pages"][:1] if SINGLE_PAGE_RE.search(prompt) else subject["pages"]
    blank = {**{field: OPEN for field in FIELDS}, "reference": {"url": OPEN, "take": OPEN},
             "source": {"from": OPEN, "url": OPEN, "licence": OPEN}}
    plan = {"request": prompt, "subject": subject["id"], "bigIdea": OPEN, "pages": [
        {"page": page["slug"], "sections": [{"id": f"{page['slug']}-{i + 1}", "job": job, **json.loads(json.dumps(blank))}
                                            for i, job in enumerate(ARCS[subject["id"]] if page["kind"] == "home" else
                                                                    ["open the page with its own idea", "the main content", "close and lead onward"])]}
        for page in pages]}
    target = root / PLAN
    if target.exists():
        raise ValueError(f"{PLAN} already exists; edit it or remove it first")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(plan, indent=1) + "\n", encoding="utf-8")
    return {"by": "DESIGNFORGE", "wrote": str(PLAN), "sections": sum(len(p["sections"]) for p in plan["pages"]),
            "fill": f"Every {OPEN}. scroll is one of: {', '.join(SCROLL)}.",
            "guide": "Each section: what it must make the visitor feel or do; the layout; how it moves with scroll; what moves on its own; "
                     "what happens on hover; one small preview (thumbnail on hover, peek of what is next, live count, mini player, cursor label); "
                     "the picture or model; which reference it learns from; where the code comes from ('own' or a library and its licence)."}


def load(root: Path) -> dict[str, Any]:
    try:
        return json.loads((root / PLAN).read_text(encoding="utf-8"))
    except OSError as exc:
        raise ValueError(f"No {PLAN}. Run `plan new` first.") from exc


def check(root: Path) -> dict[str, Any]:
    plan = load(root)
    problems: list[str] = []
    references: set[str] = set()
    if plan.get("bigIdea", OPEN) == OPEN or len(str(plan.get("bigIdea", ""))) < 30:
        problems.append("bigIdea: say in a full sentence the one idea the whole site is built around")
    for page in plan.get("pages", []):
        previous, seen = "", []
        for section in page.get("sections", []):
            name = section.get("id", "?")
            empty = [f for f in FIELDS if str(section.get(f, OPEN)).strip() in ("", OPEN)]
            if empty:
                problems.append(f"{name}: undecided {', '.join(empty)}")
                continue
            scroll = section["scroll"]
            if scroll not in SCROLL:
                problems.append(f"{name}: scroll must be one of {', '.join(SCROLL)}")
            elif scroll == previous:
                problems.append(f"{name}: same scroll behaviour as the section above ({scroll})")
            previous = scroll
            seen.append(scroll)
            url = str((section.get("reference") or {}).get("url", ""))
            if not re.match(r"https?://[^\s]+\.[^\s]+", url) or len(str((section.get("reference") or {}).get("take", ""))) < 12:
                problems.append(f"{name}: name the reference url and exactly what you take from it")
            else:
                references.add(url.split("/")[2].removeprefix("www."))
            source = section.get("source") or {}
            if str(source.get("from", OPEN)) in ("", OPEN):
                problems.append(f"{name}: source.from is 'own' or the library the code comes from")
            elif str(source["from"]).lower() != "own" and (not str(source.get("url", "")).startswith("http") or source.get("licence") in (None, "", OPEN)):
                problems.append(f"{name}: copied code needs its page url and licence")
            for field in ("hover", "preview"):
                if str(section[field]).lower() in ("none", "no", "-"):
                    problems.append(f"{name}: give it a {field}")
        if page.get("page") == "index" and seen and len(set(seen)) < 4:
            problems.append(f"index: only {len(set(seen))} kinds of scroll behaviour; use at least 4")
    if len(references) < 3:
        problems.append(f"Only {len(references)} reference site(s); learn from at least 3")
    return {"by": "DESIGNFORGE", "ready": not problems, "problems": problems[:25], "references": sorted(references),
            "next": "Show `plan show` to the user, then build section by section." if not problems else "Fix these before any code."}


def show(root: Path) -> dict[str, Any]:
    plan = load(root)
    lines = [f"Idea: {plan.get('bigIdea')}"]
    for page in plan.get("pages", []):
        lines.append(f"\n{page.get('page')}")
        for s in page.get("sections", []):
            lines.append(f"- {s.get('job')}: {s.get('composition')} | scroll: {s.get('scroll')} | hover: {s.get('hover')} | preview: {s.get('preview')}")
    return {"by": "DESIGNFORGE", "summary": "\n".join(lines)}


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        root = Path(req["root"]).resolve()
        action = req.get("action", "check")
        result = new(root, str(req.get("prompt", ""))) if action == "new" else show(root) if action == "show" else check(root)
    except (ValueError, KeyError, TypeError, OSError, IndexError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
