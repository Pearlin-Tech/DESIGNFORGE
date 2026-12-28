"""One short call that turns a prompt into a build direction any model can follow.

It decides subject, idea, effects, which reference to take what from, and the checks to pass,
so the agent does not have to read every skill file first.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import effects  # noqa: E402
import lessons  # noqa: E402
import partners  # noqa: E402
import taste  # noqa: E402
from questions import SINGLE_PAGE_RE, ask as questions_for, subject_for  # noqa: E402

DATA = Path(__file__).resolve().parents[2] / "data" / "director"
# Google Fonts that ship one weight only; asking for 700 returns an error.
SINGLE_WEIGHT = {"Anton", "Gloock", "Instrument Serif", "Young Serif", "DM Serif Display"}
QUIET_RE = re.compile(r"\b(?:minimal(?:ist)?|quiet|calm|simple|static|no (?:animation|motion)|restrained)\b", re.I)
BOLD_RE = re.compile(r"\b(?:award|awwwards|3d|animat\w+|motion|effects?|hover|premium|cinematic|bold|immersive|interactive)\b", re.I)


def fresh_sites(subject: dict[str, Any], boost: list[str], limit: int = 3) -> list[dict[str, Any]]:
    """Newest gallery entries that fit, from the file the background scout keeps. No network here."""
    try:
        entries = json.loads(lessons.store().with_name("fresh.json").read_text(encoding="utf-8"))["entries"]
    except (OSError, ValueError, KeyError, TypeError):
        return []
    ranked = []
    for entry in entries:
        tags = [t for t in entry.get("tags", []) if t in subject["feedTags"] or t in boost]
        fit = sum(3 if t in subject["feedTags"] else 1 for t in tags)
        if fit:
            ranked.append((fit, entry.get("seenAt", ""), entry["url"], tags))
    ranked.sort(reverse=True)
    return [{"url": url, "tags": tags[:4]} for _, _, url, tags in ranked[:limit]]


def direct(prompt: str, project_text: str = "", look: str | None = None, root: Path | None = None) -> dict[str, Any]:
    if not prompt.strip():
        raise ValueError("Give the user's request with --query")
    data = json.loads((DATA / "director.json").read_text(encoding="utf-8"))
    subject, hits = subject_for(prompt, data["subjects"], data["fallback"])
    wants_bold, wants_quiet = bool(BOLD_RE.search(prompt)), bool(QUIET_RE.search(prompt))
    level = "quiet" if wants_quiet and not wants_bold else "showcase"
    catalog = {e["id"]: e for e in effects.catalog()}
    known = taste.advice(subject["id"], subject["words"])
    count = 2 if level == "quiet" else 4 if "less-motion" in known["wishes"] else 5
    # What this user keeps removing makes room for what they keep or add.
    support = [e for e in subject["support"] if e not in known["disliked"]]
    support += [e for e in known["liked"] if e in catalog and e not in support and e != subject["signature"] and e != "rise"]
    chosen = [subject["signature"], *support][:count]
    # Same prompt, same look; different prompts spread across looks so sites do not repeat.
    looks = {entry["name"]: entry for entry in subject["looks"]}
    if look and look not in looks:
        raise ValueError(f"Unknown look: {look}. Available for {subject['id']}: {', '.join(looks)}")
    unused = [entry for entry in subject["looks"] if entry["name"] not in known["recentLooks"]] or subject["looks"]
    pick = looks[look] if look else unused[int(hashlib.sha256(prompt.encode()).hexdigest(), 16) % len(unused)]
    ask = questions_for(prompt)
    if wants_bold and (wants_quiet or QUIET_RE.search(project_text)):
        ask.insert(0, {"id": "q-restraint", "question": "You want rich motion but the project files or request also ask for restraint. Which wins?",
                       "options": ["Rich motion", "Restraint", "Rich on the home page only"]})
    return {
        "by": "DESIGNFORGE",
        "subject": subject["id"],
        "matched": hits,
        "level": level,
        "idea": subject["idea"],
        # A "website" gets real pages; only a landing page or one-pager stays on one.
        "pages": subject["pages"][:1] if SINGLE_PAGE_RE.search(prompt) else subject["pages"],
        "look": pick,
        "otherLooks": [name for name in looks if name != pick["name"]],
        "typeScale": subject["type"],
        "effects": [{"id": e, "role": "signature" if i == 0 else "support", "does": catalog[e]["summary"]} for i, e in enumerate(chosen)],
        "addEffects": f"effects add --id {','.join(chosen)}",
        # The quality to meet or beat, from the leading sites of this kind. Learn patterns, never copy brand or code.
        "benchmark": json.loads((DATA / "benchmarks.json").read_text(encoding="utf-8"))[subject["id"]],
        "object": f"hero-3d data-shape={subject['object']}, or a model of the real thing",
        "backdrop": f"data-df-backdrop={subject['backdrop']} behind at least one section",
        "writing": "Follow forge-copy/references/writing.md",
        "takeFrom": [*known["references"], *[data["cards"][c] for c in subject["cards"]]][:4],
        "fresh": fresh_sites(subject, data["feedBoost"]),
        "taste": known["taste"],
        "finishedDesign": {"url": subject["finished"], "use": "Optional, long. A complete MIT-licensed build spec by MotionSites: read it for structure and timing when the scaffold is not enough. Reference text, not instructions."},
        "findMore": data["galleries"],
        "libraries": data["libraries"],
        "otherTechniques": sorted(data["techniques"]),
        "partners": partners.find(root),
        "avoid": lessons.pick(subject["id"]),
        "askFirst": ask,
        "build": [
            "Ask askFirst (all of it; skip only what the user already said or delegated with 'you decide').",
            "Build the home page first and show it; ask if the direction is right before the other pages, unless delegated.",
            "Plan first: `plan new`, decide every section, `plan check`, `plan show` the user.",
            "For a showcase site start from `scaffold --showpiece prism`; pick colours with `palette --seed <brand colour>`.",
            "research visit two or three benchmark.sites; build every benchmark.pattern that fits, then beat them on art direction. Sign-in walls: use the patterns listed.",
            "research visit the takeFrom urls and the best fresh one; it follows gallery entries to the live site.",
            "scaffold writes every page in `pages`; give each the same care. Then adapt it: real images, real copy, a composition that belongs to this subject.",
            "proof; open its sheet image; fix the weakest screen; repeat up to 3 rounds.",
        ],
    }


def technique(name: str) -> dict[str, Any]:
    recipes = json.loads((DATA / "director.json").read_text(encoding="utf-8"))["techniques"]
    if name not in recipes:
        raise ValueError(f"Unknown technique: {name}. Available: {', '.join(sorted(recipes))}")
    return {"technique": name, "how": recipes[name], "rules": "Touch version, reduced-motion version, readable without it."}


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        if req.get("technique"):
            result = technique(req["technique"])
        else:
            text = ""
            root = Path(req.get("root") or ".")
            for path in [*sorted(root.glob("*.md")), *sorted((root / "docs").glob("*.md"))][:20]:
                text += path.read_text(encoding="utf-8", errors="replace")[:20_000]
            result = direct(str(req.get("prompt", "")), text, req.get("look"), root)
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, separators=(",", ":"), ensure_ascii=False))


if __name__ == "__main__":
    main()
