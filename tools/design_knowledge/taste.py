"""Learn this user's taste from what they do. No model, no network, no stored prompts.

Three signals, all kept in ~/.designforge/taste.json:
- outcomes:   which scaffolded effects and look were still there when the page passed `proof`
- wishes:     how often the user asked for slower, bolder, darker... (counts, never their words)
- references: sites that were studied, with the idea taken from them
`direct` reads all three, so each project starts closer to what this user ends up keeping.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lessons  # noqa: E402

SCAFFOLD_RECORD = Path(".designforge") / "scaffold.json"
MAX_PROJECTS, MAX_REFERENCES = 60, 200

# wish: (what the user says, what to change now, what to remember for the next site)
WISHES: dict[str, tuple[str, str, str]] = {
    "slower": (r"\btoo fast\b|\bslow(?:er| it| down)\b|\bcalmer\b", "Multiply animation durations by 1.5 and lengthen pinned sections by a third; keep the order.", "prefers slower motion"),
    "faster": (r"\btoo slow\b|\b(?:faster|snappier|speed (?:it )?up)\b|\blag", "Cut durations by a third, stagger by 60ms, and remove work done on every scroll frame.", "prefers quick motion"),
    "less-motion": (r"\btoo (?:much|many) (?:animation|motion|effect|movement)|\bless (?:animation|motion|movement)|\bfewer (?:animation|effect)s?\b|\bdistracting\b", "Keep the signature effect and hover feedback; remove the weakest supporting effect from every other section.", "prefers fewer effects"),
    "more-motion": (r"\bmore (?:animation|motion|effect|hover|3d|movement)|\btoo static\b|\b(?:feels?|looks?) (?:static|dead|flat)\b|\bnot (?:moving|animated)\b", "Add a scroll effect to each still section and distinct hover feedback to every card and link.", "wants more motion and 3D"),
    "bolder": (r"\b(?:boring|plain|generic|basic|bland|template|bad|ugly|garbage)\b|\b(?:bolder|more (?:creative|premium|unique|interesting))\b", "Change the hero composition, not its details: one image or object at full size, headline twice as large, one section on the accent colour.", "finds safe layouts boring"),
    "simpler": (r"\btoo (?:busy|cluttered|crowded|loud)\b|\b(?:simpler|cleaner|minimal)\b", "Remove one element from every section and double the space around the rest.", "prefers open, simple sections"),
    "bigger-type": (r"\b(?:text|font|heading|headline|title)s?\b.{0,20}\b(?:bigger|larger|small)\b|\bbigger (?:text|font|heading|headline|title)", "Scale headings up 30% and body text to at least 18px.", "wants larger text"),
    "darker": (r"\bdark(?:er)? (?:mode|theme|background|version)\b|\bmake it dark(?:er)?\b", "Swap ground and ink, then recheck every photo and button for contrast.", "likes dark pages"),
    "lighter": (r"\blight(?:er)? (?:mode|theme|background|version)\b|\bmake it (?:light|bright)(?:er)?\b|\btoo dark\b", "Move to a light ground with dark ink and brighter imagery.", "likes light pages"),
    "more-color": (r"\bmore colou?r(?:ful|s)?\b|\bcolou?rless\b", "Give two sections their own full-colour ground from the accent family.", "likes strong colour"),
    "better-images": (r"\b(?:better|real|different|higher quality) (?:images?|photos?|pictures?)\b|\b(?:images?|photos?|pictures?)\b.{0,25}\b(?:bad|fake|blurry|ugly|low quality)\b", "Replace the images as one set with a shared light and colour grade before touching the layout.", "judges sites by their images"),
}
OPPOSITE = {"slower": "faster", "less-motion": "more-motion", "bolder": "simpler", "darker": "lighter"}


def store() -> Path:
    return lessons.store().with_name("taste.json")


def load() -> dict[str, Any]:
    try:
        data = json.loads(store().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {}
    data = data if isinstance(data, dict) else {}
    return {"outcomes": data.get("outcomes") or {}, "wishes": data.get("wishes") or {}, "references": data.get("references") or []}


def save(data: dict[str, Any]) -> None:
    store().parent.mkdir(parents=True, exist_ok=True)
    store().write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")


def record_scaffold(root: Path, plan: dict[str, Any], used: list[str]) -> None:
    path = root / SCAFFOLD_RECORD
    path.parent.mkdir(parents=True, exist_ok=True)
    record = {"subject": plan["subject"], "look": plan["look"]["name"], "effects": used, "ground": plan["look"]["ground"]}
    path.write_text(json.dumps(record) + "\n", encoding="utf-8")


def record_outcome(root: Path, marks: dict[str, str]) -> None:
    """After a page passes: compare it with what was scaffolded. `marks` maps effect id to its HTML mark."""
    try:
        started = json.loads((root / SCAFFOLD_RECORD).read_text(encoding="utf-8"))
        html = "\n".join(p.read_text(encoding="utf-8", errors="replace") for p in sorted(root.glob("*.html"))[:12])
        styles = (root / "styles.css").read_text(encoding="utf-8", errors="replace") if (root / "styles.css").is_file() else ""
    except (OSError, ValueError):
        return
    present = {effect for effect, mark in marks.items() if mark in html}
    offered = set(started.get("effects", []))
    data = load()
    # Keyed by project, so passing proof ten times still counts once. The path itself is not stored.
    key = hashlib.sha256(str(root).encode()).hexdigest()[:16]
    data["outcomes"].pop(key, None)
    data["outcomes"][key] = {
        "subject": started.get("subject"), "look": started.get("look"), "on": date.today().isoformat(),
        "keptLook": str(started.get("ground", "")).lower() in styles.lower(),
        "kept": sorted(offered & present), "dropped": sorted(offered - present), "added": sorted(present - offered),
    }
    data["outcomes"] = dict(list(data["outcomes"].items())[-MAX_PROJECTS:])
    save(data)


def feedback(text: str) -> dict[str, Any]:
    """Turn a plain complaint into concrete changes, and count it for next time."""
    heard = [wish for wish, (pattern, _, _) in WISHES.items() if re.search(pattern, text, re.I)]
    if heard:
        data = load()
        for wish in heard:
            data["wishes"][wish] = int(data["wishes"].get(wish, 0)) + 1
        save(data)
    return {
        "heard": heard,
        "change": [WISHES[w][1] for w in heard],
        "next": "Change only what was asked, run proof, look at the sheet." if heard else
        "No known pattern. Name the part they mean, change that part only, and save a rule with learn add if it should apply to every site.",
    }


def add_reference(url: str, idea: str, tags: list[str]) -> dict[str, Any]:
    if urlparse(url).scheme not in ("http", "https") or not urlparse(url).hostname:
        raise ValueError("A reference needs an http(s) --url")
    idea = " ".join(idea.split())[:180]
    if len(idea) < 8:
        raise ValueError("Say in --text what is worth borrowing")
    data = load()
    previous = next((r for r in data["references"] if r["url"] == url), None)
    data["references"] = [r for r in data["references"] if r["url"] != url]
    entry = {"url": url, "take": idea, "tags": sorted({*tags, *(previous["tags"] if previous else [])})}
    data["references"] = [*data["references"], entry][-MAX_REFERENCES:]
    save(data)
    return entry


def advice(subject: str, subject_words: list[str]) -> dict[str, Any]:
    """What `direct` should change for this user."""
    data = load()
    outcomes = list(data["outcomes"].values())
    score: Counter[str] = Counter()
    for outcome in outcomes:
        score.update(outcome.get("kept", []))
        score.update(outcome.get("added", []) * 2)  # added by hand: the clearest sign of liking it
        score.subtract(outcome.get("dropped", []) * 2)
    wishes = data["wishes"]
    net = {w: n - int(wishes.get(OPPOSITE.get(w, ""), 0)) for w, n in wishes.items() if w in WISHES}
    for a, b in OPPOSITE.items():
        if b in net:
            net[b] = int(wishes.get(b, 0)) - int(wishes.get(a, 0))
    wanted = [w for w, n in sorted(net.items(), key=lambda kv: -kv[1]) if n > 0][:4]
    words = {subject, *subject_words}
    fitting = [r for r in reversed(data["references"]) if words & set(r.get("tags", []))]
    return {
        "disliked": {e for e, n in score.items() if n <= -3},
        "liked": [e for e, n in score.most_common() if n >= 3],
        "recentLooks": [o["look"] for o in outcomes[-3:] if o.get("subject") == subject],
        "wishes": wanted,
        "taste": [WISHES[w][2] for w in wanted],
        "references": [{"url": r["url"], "take": r["take"]} for r in fitting[:2]],
    }


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        if req.get("action") == "reference":
            result: dict[str, Any] = {"saved": add_reference(str(req.get("url", "")), str(req.get("text", "")), list(req.get("tags") or []))}
        else:
            if not str(req.get("text", "")).strip():
                raise ValueError("Give the user's words with --text")
            result = feedback(str(req["text"]))
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
