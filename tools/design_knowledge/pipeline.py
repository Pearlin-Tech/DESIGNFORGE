"""Pipeline gate: which design questions are still open, and may UI code be written yet.

An instruction in a skill file can be forgotten. This module derives the answer from
files on disk, so hooks and the CLI give the same result after compaction or a new session.
"""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import research  # noqa: E402

STATE_DIR = ".designforge"
CONFIG_FILE = "pipeline.json"
LEDGER_FILE = "ledger.jsonl"
DEFAULT_CHECKPOINT_EVERY = 8
BATCH_SIZE = 4  # AskUserQuestion accepts at most four questions

QUESTIONS: list[dict[str, Any]] = [
    {"id": "q-audience", "question": "Who is this site mainly for?",
     "options": ["New customers comparing options", "Existing customers or members", "Recruiters, clients or press"]},
    {"id": "q-primary-action", "question": "What is the one thing a visitor should do?",
     "options": ["Contact or book", "Buy or sign up", "Browse the work or catalog"]},
    {"id": "q-direction", "question": "Which visual direction should lead?",
     "options": ["Image-led editorial", "Typography-led poster", "Product or interface demo"]},
    {"id": "q-assets", "question": "What real material can be used (photos, logo, copy, numbers, quotes)?",
     "options": ["I will supply real assets", "Use labelled concept imagery", "Text-only for now"]},
    {"id": "q-sections", "question": "Which pages or sections are required?",
     "options": ["One focused landing page", "A few pages (home, work, contact)", "Full multi-page site"]},
    {"id": "q-motion", "question": "How much motion do you want?",
     "options": ["Almost none", "Subtle reveals and feedback", "Expressive scroll storytelling"]},
]

# Slots an existing codebase can legitimately answer without the user.
CODEBASE_ANSWERABLE = {"q-assets", "q-sections"}

DELEGATION_RE = re.compile(
    r"\b(you (?:pick|choose|decide)|your (?:choice|call)|up to you|skip (?:the )?questions|"
    r"don'?t ask|no questions|just build|use your (?:own )?judge?ment|surprise me)\b",
    re.I,
)
SKIP_RESEARCH_RE = re.compile(r"\b(?:skip (?:the )?research|no research|just build)\b", re.I)
CHOICE_REPLY_RE = re.compile(r"^[\s\d,.;:)\-a-d]{1,40}$", re.I)


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def read_json(path: Path) -> dict[str, Any] | None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def load_config(root: Path) -> dict[str, Any] | None:
    return read_json(root / STATE_DIR / CONFIG_FILE)


def save_config(root: Path, config: dict[str, Any]) -> None:
    folder = root / STATE_DIR
    folder.mkdir(parents=True, exist_ok=True)
    ignore = folder / ".gitignore"
    if not ignore.exists():
        ignore.write_text(f"{LEDGER_FILE}\n{CONFIG_FILE}\n", encoding="utf-8")
    (folder / CONFIG_FILE).write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")


def start(root: Path, checkpoint_every: int | None = None) -> dict[str, Any]:
    config = load_config(root) or {"editsSinceUser": 0, "dirtyFiles": [], "startedAt": now_iso()}
    config["enforce"] = True
    config["checkpointEvery"] = checkpoint_every or config.get("checkpointEvery", DEFAULT_CHECKPOINT_EVERY)
    save_config(root, config)
    return config


def stop(root: Path) -> dict[str, Any]:
    config = load_config(root) or {}
    config["enforce"] = False
    save_config(root, config)
    return config


def record_user_words(root: Path, text: str) -> None:
    """Append what the user actually said. Stays local; used to check 'source: user' claims."""
    folder = root / STATE_DIR
    folder.mkdir(parents=True, exist_ok=True)
    with (folder / LEDGER_FILE).open("a", encoding="utf-8") as handle:
        handle.write(json.dumps({"at": now_iso(), "text": text[:1000]}) + "\n")


def read_ledger(root: Path) -> list[str] | None:
    """None means no hook is recording, so user claims cannot be checked."""
    try:
        lines = (root / STATE_DIR / LEDGER_FILE).read_text(encoding="utf-8").splitlines()
    except OSError:
        return None
    texts = []
    for line in lines:
        try:
            texts.append(str(json.loads(line)["text"]))
        except (ValueError, KeyError, TypeError):
            continue
    return texts


# Words too common to show that the user said anything about an answer.
STOPWORDS = {"with", "will", "want", "this", "that", "only", "make", "build", "website", "some", "from", "have"}


def _words(text: str) -> set[str]:
    return set(re.findall(r"[^\W_]{4,}", text.lower())) - STOPWORDS


def _user_claim_supported(answer: str, ledger: list[str]) -> bool:
    wanted = _words(answer)
    for said in ledger:
        if CHOICE_REPLY_RE.match(said.strip()) or DELEGATION_RE.search(said):
            return True
        if wanted & _words(said) or (answer.strip() and answer.strip().lower() in said.lower()):
            return True
    return False


def open_questions(root: Path) -> tuple[list[dict[str, Any]], list[str]]:
    brief = read_json(root / STATE_DIR / "BRIEF.json") or {}
    decisions = {
        d["id"]: d for d in brief.get("decisions", [])
        if isinstance(d, dict) and isinstance(d.get("id"), str)
    }
    ledger = read_ledger(root)
    delegated = bool(ledger) and any(DELEGATION_RE.search(t) for t in ledger or [])
    missing: list[dict[str, Any]] = []
    problems: list[str] = []
    for question in QUESTIONS:
        qid = question["id"]
        decision = decisions.get(qid)
        answer = str(decision.get("answer", "")).strip() if decision else ""
        source = decision.get("source") if decision else None
        ok = False
        if answer and source == "codebase":
            ok = qid in CODEBASE_ANSWERABLE
            if not ok:
                problems.append(f"{qid}: only the user can answer this; 'codebase' is not accepted.")
        elif answer and source == "user":
            ok = ledger is None or _user_claim_supported(answer, ledger)
            if not ok:
                problems.append(f"{qid}: recorded as the user's answer, but nothing the user said supports it.")
        elif answer and source == "assumption":
            ok = delegated
            if not ok:
                problems.append(f"{qid}: an assumption is accepted only after the user delegates the choice.")
        if not ok:
            missing.append(question)
    return missing, problems


def status(root: Path) -> dict[str, Any]:
    config = load_config(root) or {}
    missing, problems = open_questions(root)
    edits = int(config.get("editsSinceUser", 0))
    every = int(config.get("checkpointEvery", DEFAULT_CHECKPOINT_EVERY))
    study = research.status(root)
    skipped = any(SKIP_RESEARCH_RE.search(t) for t in read_ledger(root) or [])
    needs_research = not (study["complete"] or skipped)
    stage = "brief" if missing else "research" if needs_research else "build"
    return {
        "schemaVersion": 1,
        "enforced": bool(config.get("enforce")),
        "stage": stage,
        "uiWritesAllowed": stage == "build",
        "research": {"planned": study["planned"], "missingAspects": study["missingAspects"]},
        "openQuestions": missing,
        "askNow": missing[:BATCH_SIZE],
        "problems": problems,
        "editsSinceUser": edits,
        "checkpointEvery": every,
        "checkpointDue": every > 0 and edits >= every,
        "userWordsRecorded": read_ledger(root) is not None,
    }


def describe(state: dict[str, Any]) -> str:
    if state["openQuestions"]:
        lines = [
            f"DESIGNFORGE gate: stage=brief. {len(state['openQuestions'])} question(s) are unanswered, "
            "so do not write UI code yet.",
            "Ask these now (AskUserQuestion if available, otherwise numbered options). "
            "Tailor the wording and options to this project, then stop and wait:",
        ]
        for q in state["askNow"]:
            lines.append(f"- [{q['id']}] {q['question']} Options: " + " | ".join(q["options"]))
        lines.append(
            "Save each reply in .designforge/BRIEF.json decisions[] using that id, with source 'user' "
            "('assumption' only if the user told you to decide). Never invent an answer."
        )
    elif state["stage"] == "research":
        missing = ", ".join(state["research"]["missingAspects"])
        lines = [
            "DESIGNFORGE gate: stage=research. Questions are answered; study live references before writing UI code.",
            f"Still needed: {missing}." if state["research"]["planned"] else
            "Run `designforge research plan --industry <type>` (add 3d to --aspects when the brief wants it).",
            "Follow gallery entries to the live sites, measure them with the probe, and save each with "
            "`research add`. If browsing is unavailable, tell the user; only they can say 'skip research'.",
        ]
    else:
        lines = [
            "DESIGNFORGE gate: stage=build. Core questions are answered. Follow BRIEF.json; "
            "do not invent facts, numbers, quotes or client names. Ask when something consequential is unknown.",
            "Run `designforge design slop` after UI changes and `verify browser` before claiming completion.",
        ]
    lines.extend(f"Problem: {p}" for p in state["problems"])
    return "\n".join(lines)


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        root = Path(req["root"]).resolve()
        action = req.get("action", "status")
        if action == "start":
            start(root, req.get("checkpointEvery"))
        elif action == "stop":
            stop(root)
        elif action != "status":
            raise ValueError(f"Unknown action: {action}")
        state = status(root)
        state["instruction"] = describe(state)
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(state, indent=2))


if __name__ == "__main__":
    main()
