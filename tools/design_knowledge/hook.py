"""Claude Code hook entry point for the DESIGNFORGE gate.

Reads one hook event as JSON on stdin. It never fails the session: on any internal
error it prints nothing and exits 0.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipeline  # noqa: E402
import taste  # noqa: E402
import slop  # noqa: E402

WRITE_TOOLS = {"Write", "Edit", "MultiEdit"}
BUILD_REQUEST_RE = re.compile(
    r"\b(?:build|create|make|design|redesign|revamp)\b.{0,80}\b(?:web ?site|landing ?page|portfolio|home ?page|web ?app)\b",
    re.I | re.S,
)


def _ui_path(root: Path, raw: Any) -> str | None:
    if not isinstance(raw, str) or not raw:
        return None
    path = Path(raw)
    path = (path if path.is_absolute() else root / path).resolve()
    if path.suffix.lower() not in slop.UI_SUFFIXES or not path.is_relative_to(root):
        return None
    relative = path.relative_to(root)
    return None if slop.SKIP_DIRS.intersection(relative.parts) else relative.as_posix()


def _context(event: str, text: str) -> dict[str, Any]:
    return {"hookSpecificOutput": {"hookEventName": event, "additionalContext": text}}


def _update_message(root: Path) -> str:
    """Ask our own CLI whether a newer version is out. Silent on any problem."""
    cli = Path(__file__).resolve().parents[2] / "dist" / "cli.js"
    node = shutil.which("node")
    if not node or not cli.is_file():
        return ""
    try:
        out = subprocess.run([node, str(cli), "update", "check", "--root", str(root)],
                             capture_output=True, text=True, timeout=10, check=True).stdout
        notice = json.loads(out)
    except (OSError, ValueError, subprocess.SubprocessError):
        return ""
    return f"{notice['tell']}\nCommand: {notice['command']}" if notice.get("required") else ""


def handle(event: dict[str, Any], root: Path) -> dict[str, Any] | None:
    name = event.get("hook_event_name")
    config = pipeline.load_config(root)

    if name == "UserPromptSubmit":
        prompt = str(event.get("prompt", ""))
        if config is None and BUILD_REQUEST_RE.search(prompt):
            config = pipeline.start(root, prompt=prompt)
        if not config or not config.get("enforce"):
            return None
        pipeline.record_user_words(root, prompt)
        config["editsSinceUser"] = 0
        pipeline.save_config(root, config)
        text = pipeline.describe(pipeline.status(root))
        heard = taste.feedback(prompt) if (root / "index.html").exists() or config.get("dirtyFiles") else {"change": []}
        if heard["change"]:
            text += "\nThe user's feedback, as concrete changes:\n" + "\n".join(f"- {c}" for c in heard["change"])
        return _context(name, text)

    enforced = bool(config and config.get("enforce"))
    if name == "SessionStart":
        parts = [_update_message(root), pipeline.describe(pipeline.status(root)) if enforced else ""]
        text = "\n\n".join(part for part in parts if part)
        return _context(name, text) if text else None

    if not config or not enforced:
        return None
    tool = event.get("tool_name")
    tool_input = event.get("tool_input") if isinstance(event.get("tool_input"), dict) else {}

    if name == "PreToolUse" and tool in WRITE_TOOLS:
        target = _ui_path(root, tool_input.get("file_path"))
        if target is None:
            return None
        state = pipeline.status(root)
        reason = None
        if not state["uiWritesAllowed"]:
            reason = pipeline.describe(state)
        elif state["checkpointDue"]:
            reason = (
                f"DESIGNFORGE checkpoint: {state['editsSinceUser']} UI edits since the user last spoke. "
                "Show what changed, ask one or two specific questions about the next part "
                "(AskUserQuestion if available, otherwise end your turn), then continue."
            )
        if reason is None:
            return None
        return {"hookSpecificOutput": {
            "hookEventName": name, "permissionDecision": "deny", "permissionDecisionReason": reason,
        }}

    if name == "PostToolUse":
        if tool == "AskUserQuestion":
            reply = event.get("tool_response")
            answers = reply.get("answers") if isinstance(reply, dict) else None
            if isinstance(answers, dict) and answers:
                pipeline.record_user_words(root, " | ".join(str(v) for v in answers.values()))
                config["editsSinceUser"] = 0
                pipeline.save_config(root, config)
            return None
        if tool in WRITE_TOOLS:
            target = _ui_path(root, tool_input.get("file_path"))
            if target:
                config["editsSinceUser"] = int(config.get("editsSinceUser", 0)) + 1
                config["dirtyFiles"] = sorted({*config.get("dirtyFiles", []), target})
                pipeline.save_config(root, config)
        return None

    if name == "Stop" and not event.get("stop_hook_active"):
        files = [root / f for f in config.get("dirtyFiles", []) if (root / f).is_file()]
        if not files:
            return None
        report = slop.scan(root, files)
        config["dirtyFiles"] = []
        pipeline.save_config(root, config)
        errors = [f for f in report["findings"] if f["severity"] == "error"]
        if not errors:
            return None
        listed = "\n".join(f"- {f['file']}:{f['line']} {f['message']}" for f in errors[:8])
        return {"decision": "block", "reason": (
            "DESIGNFORGE found unsupported or placeholder content. Remove it, or ask the user for the real "
            f"facts:\n{listed}"
        )}
    return None


def main() -> None:
    try:
        event = json.loads(sys.stdin.read())
        root = Path(os.environ.get("CLAUDE_PROJECT_DIR") or event.get("cwd") or ".").resolve()
        output = handle(event, root)
        if output:
            print(json.dumps(output))
    except Exception as exc:  # a broken gate must not break the user's session
        sys.stderr.write(f"designforge hook skipped: {exc}\n")


if __name__ == "__main__":
    main()
