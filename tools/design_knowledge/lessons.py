"""Lessons that carry between projects. Plain text on this machine; no model is trained.

Failed quality checks and user corrections are saved once, counted when they recur,
and the most repeated ones are handed to the next build.
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path
from typing import Any

LIMIT = 200
SEED = [
    {"text": "Briefs that ask for restraint produced a flat film site; when the prompt wants motion, ask which wins.", "tags": ["film", "motion"], "count": 2},
    {"text": "Do not give every section the same heading, eyebrow number and card row; change scale and composition.", "tags": ["any"], "count": 2},
    {"text": "Look at the page in a browser before calling it done.", "tags": ["any"], "count": 2},
]


def store() -> Path:
    return Path(os.environ.get("DESIGNFORGE_HOME") or Path.home() / ".designforge") / "lessons.json"


def load() -> list[dict[str, Any]]:
    try:
        data = json.loads(store().read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def add(text: str, tags: list[str] | None = None) -> dict[str, Any]:
    text = " ".join(text.split())[:240]
    if len(text) < 8:
        raise ValueError("A lesson needs a short sentence")
    entries = load()
    key = re.sub(r"\W+", " ", text.lower()).strip()
    for entry in entries:
        if re.sub(r"\W+", " ", entry["text"].lower()).strip() == key:
            entry["count"] += 1
            break
    else:
        entry = {"text": text, "tags": tags or ["any"], "count": 1}
        entries.append(entry)
    entries.sort(key=lambda e: -e["count"])
    store().parent.mkdir(parents=True, exist_ok=True)
    store().write_text(json.dumps(entries[:LIMIT], indent=1) + "\n", encoding="utf-8")
    return entry


def pick(subject: str, limit: int = 5) -> list[str]:
    pool = [e for e in load() + SEED if {"any", subject} & set(e.get("tags", []))]
    pool.sort(key=lambda e: -e["count"])
    return list(dict.fromkeys(e["text"] for e in pool))[:limit]


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        if req.get("action") == "add":
            result: dict[str, Any] = {"saved": add(str(req.get("text", "")), req.get("tags") or None)}
        else:
            result = {"lessons": load(), "store": str(store())}
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
