"""List and copy the ready-made interaction and 3D effects into a project."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipeline  # noqa: E402

EFFECTS_DIR = Path(__file__).resolve().parents[2] / "data" / "effects"
TARGET = "designforge-effects"


def catalog() -> list[dict[str, Any]]:
    return json.loads((EFFECTS_DIR / "effects.json").read_text(encoding="utf-8"))["entries"]


def add(root: Path, ids: list[str], force: bool = False) -> dict[str, Any]:
    entries = {e["id"]: e for e in catalog()}
    unknown = [i for i in ids if i not in entries]
    if not ids or unknown:
        raise ValueError(f"Unknown effect(s): {', '.join(unknown) or '(none given)'}. Available: {', '.join(entries)}")
    state = pipeline.status(root)
    if state["enforced"] and not state["uiWritesAllowed"]:
        raise ValueError("The question gate is open. Answer its questions before adding effects (see gate status).")
    folder = root / TARGET
    folder.mkdir(exist_ok=True)
    copied, kept = [], []
    for name in sorted({f for i in ids for f in entries[i]["files"]}):
        destination = folder / name
        if destination.exists() and not force:
            kept.append(f"{TARGET}/{name}")
            continue
        shutil.copyfile(EFFECTS_DIR / name, destination)
        copied.append(f"{TARGET}/{name}")
    stylesheet = f'<link rel="stylesheet" href="{TARGET}/effects.css">'
    return {
        "schemaVersion": 1,
        "copied": copied,
        "kept": kept,
        "stylesheet": stylesheet if any("effects.css" in entries[i]["files"] for i in ids) else None,
        "snippets": {i: entries[i]["html"] for i in ids},
    }


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        if req.get("action") == "add":
            root = Path(req["root"]).resolve()
            if not root.is_dir():
                raise ValueError(f"Project root is not a directory: {root}")
            result = add(root, req.get("ids", []), bool(req.get("force")))
        else:
            keys = ("id", "summary", "bestFor", "dependency", "options")
            result = {"schemaVersion": 1, "effects": [{k: e[k] for k in keys} for e in catalog()]}
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
