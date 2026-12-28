"""Judge what `proof` measured in the browser, and remember what failed.

These are floor checks for a page that moves, reacts and is not broken. Passing them does not
make a design good; the agent and the user still have to look at the sheet image.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lessons  # noqa: E402

FLOORS = {"showcase": {"moved": 6, "live": 0.5, "hover": 6, "heading": 7.0},
          "quiet": {"moved": 0, "live": 0.0, "hover": 2, "heading": 3.0}}
NEEDED = ("width", "screens", "movedOnScroll", "liveScreens", "hoverRules", "emptyControls", "overflowX",
          "biggestHeadingVw", "images", "media", "brokenImages", "unfilled")


def judge(seen: dict[str, Any], level: str = "showcase", remember: bool = True) -> dict[str, Any]:
    if level not in FLOORS:
        raise ValueError("level must be showcase or quiet")
    desk, phone, still = seen.get("desktop"), seen.get("mobile"), seen.get("reduced")
    for name, m in (("desktop", desk), ("mobile", phone)):
        missing = [k for k in NEEDED if not isinstance(m, dict) or k not in m]
        if missing:
            raise ValueError(f"{name} is not a proof.js result; missing: {', '.join(missing)}")
    floor, errors = FLOORS[level], seen.get("consoleErrors") or []
    pixels = seen.get("readability") or {}
    hard, blank = pixels.get("unreadable") or [], pixels.get("blank") or []
    where = lambda item: f"{item['view']} at {round(item['at'] * 100)}%"
    calm = not still or still["movedOnScroll"] <= max(3, desk["movedOnScroll"] * 0.25)
    checks = [
        ("unfilled", desk["unfilled"] == 0, f"{desk['unfilled']} scaffold slots or alt texts still to write", "Replace scaffold text with real copy and write alt text"),
        ("broken-images", desk["brokenImages"] == 0, f"{desk['brokenImages']} images fail to load", "Create or collect the missing images"),
        ("imagery", desk["images"] + desk["media"] > 0, "No imagery at all", "Add real or generated imagery"),
        ("script-errors", not errors, "; ".join(errors), "Fix the script error"),
        ("overflow", not desk["overflowX"] and not phone["overflowX"], "Page scrolls sideways" + (" on phones" if phone["overflowX"] else ""), "Fix the element wider than the screen"),
        ("empty-controls", desk["emptyControls"] + phone["emptyControls"] == 0, f"{max(desk['emptyControls'], phone['emptyControls'])} buttons or links render empty", "Check icon size and padding"),
        ("scroll-motion", desk["movedOnScroll"] >= floor["moved"], f"Only {desk['movedOnScroll']} elements change while scrolling", "Add the signature scroll effect and section reveals"),
        ("dead-screens", desk["liveScreens"] >= desk["screens"] * floor["live"], f"Only {desk['liveScreens']} of {desk['screens']} screens have anything moving", "Spread motion down the page, not only in the hero"),
        ("hover", desk["hoverRules"] >= floor["hover"], f"Only {desk['hoverRules']} hover rules", "Give cards, links and buttons distinct hover and focus feedback"),
        ("headline-scale", desk["biggestHeadingVw"] >= floor["heading"], f"Largest heading is {desk['biggestHeadingVw']}vw", "Make one headline carry the composition"),
        ("readability", not hard, "Text is hard to read: " + "; ".join(f"'{t['text']}' ({where(t)}, {t['contrast']}:1)" for t in hard[:4]), "Put a scrim behind text on photos, or change the colour or position"),
        ("blank-screen", not blank, "Empty screen: " + "; ".join(where(b) for b in blank[:4]), "Check pinned sections and reveals that never show"),
        ("reduced-motion", calm, "Page still animates with reduced motion on", "Add a prefers-reduced-motion version"),
    ]
    failures = [{"check": c, "problem": p, "fix": f} for c, ok, p, f in checks if not ok]
    if remember and not desk["unfilled"]:
        for failure in failures:
            # Unfilled slots are normal mid-build, not something to learn from.
            if failure["check"] not in ("unfilled", "script-errors"):
                lessons.add(f"{failure['check']}: {failure['fix']}", ["any"])
    verdict = "PASS" if not failures else f"{len(failures)} to fix"
    return {"report": f"DESIGNFORGE proof: {verdict} ({len(checks) - len(failures)}/{len(checks)} checks)",
            "pass": not failures, "failures": failures, "checked": len(checks),
            "next": "Fix these, then run proof again." if failures else
            "Floor checks pass. Now open the sheet image: is the weakest screen still generic, empty or repetitive? Fix it."}


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        result = judge(req, req.get("level") or "showcase")
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
