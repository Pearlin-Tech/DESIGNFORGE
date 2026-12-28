"""Deterministic detector for generic "AI-made" design patterns and unsupported claims.

The score is a heuristic count of known patterns. It is not a judgement of visual quality,
and a score of 0 does not replace looking at the rendered page.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

UI_SUFFIXES = {".html", ".htm", ".css", ".scss", ".jsx", ".tsx", ".vue", ".svelte", ".astro"}
SKIP_DIRS = {"node_modules", ".git", ".designforge", "dist", "dist-test", "build", ".next", "coverage", "vendor"}
MAX_FILES = 200
MAX_BYTES = 400_000
ALLOW_RE = re.compile(r"designforge-allow:\s*([\w-]+)")

# (id, weight, regex, what was seen, how to fix)
LOOK_RULES: list[tuple[str, int, str, str, str]] = [
    ("purple-gradient", 12,
     r"gradient\([^;{}]*(?:#(?:8b5cf6|7c3aed|a855f7|9333ea|6366f1|4f46e5)|\b(?:purple|violet|indigo)\b)"
     r"|\bfrom-(?:purple|violet|indigo)-\d+",
     "Purple/indigo gradient", "Take colour from the brand or reference; use a flat ground."),
    ("gradient-text", 8, r"background-clip\s*:\s*text|\bbg-clip-text\b",
     "Gradient-filled text", "Use one solid ink colour and create emphasis with scale or weight."),
    ("default-font", 8, r"font-family\s*:\s*[\"']?(?:Inter|Roboto|Arial|system-ui)\b",
     "Default interface font leads the type", "Choose a display face that suits the subject."),
    ("emoji-icon", 8, "[\U0001F300-\U0001FAFF\u2728\u26A1]",
     "Emoji used as interface decoration", "Remove it or use one consistent icon set."),
    ("glass", 5, r"backdrop-filter\s*:\s*blur|\bbackdrop-blur\b",
     "Frosted-glass panel", "Keep only where content truly scrolls behind it."),
    ("pill-everything", 5, r"border-radius\s*:\s*9{3,}px|\brounded-full\b.*\bpx-\d",
     "Pill-shaped chrome", "Pick a radius that matches the brand."),
    ("three-cards", 6, r"repeat\(\s*3\s*,\s*(?:minmax\([^)]*\)|1fr)\s*\)|\bgrid-cols-3\b",
     "Three equal cards", "Vary the composition to match content priority."),
    ("transition-all", 4, r"transition\s*:\s*all\b|\btransition-all\b",
     "transition: all", "List the properties that animate."),
    ("hover-zoom", 4, r"\bhover:scale-1(?:0[5-9]|1\d)\b|:hover[^{}]*\{[^}]*scale\(\s*1\.(?:0[5-9]|[1-9])",
     "Hover zoom", "Use quieter feedback and give touch users an equivalent."),
    ("cliche-copy", 8,
     r"\b(?:unlock the power|supercharge|revolutioni[sz]e|game.?changing|elevate your|seamless(?:ly)?|"
     r"all-in-one|cutting.edge|in today'?s fast.paced|take .{1,30} to the next level|crafted with passion|"
     r"delve|tapestry|testament to|unleash|empower(?:s|ing)?|harness the|world.class|best.in.class|next.(?:level|generation)|"
     r"state.of.the.art|reimagined?|nestled|unparalleled|one.stop (?:shop|solution)|made simple|at your fingertips|"
     r"say goodbye to|whether you'?re|join thousands|imagine a world|look no further|not just (?:a|an) [^.]{1,40}, it'?s)\b",
     "Stock marketing phrase", "Say the specific thing this business does."),
    ("empty-headline", 8, r"<h[12][^>]*>\s*(?:welcome(?: to)?|our (?:services|products|story|work|mission|features)|about us|why choose us|get started|what we (?:do|offer)|features|services|solutions)\b",
     "Heading that only names the section", "Make the heading say something true about this business."),
    ("side-stripe", 5, r"border-(?:left|right)\s*:\s*[3-9]px\s+solid", "Coloured stripe down the side of a box",
     "Use space, type or a full ground to group instead."),
    ("bounce-easing", 4, r"cubic-bezier\([^)]*,\s*1\.[3-9]\d*\s*,|\banimate-bounce\b", "Bouncy easing",
     "Ease out without overshoot."),
    ("typed-arrow", 4, r">[^<]{2,30}(?:\u2192|&rarr;)\s*</a>", "Arrow typed after link words",
     "Let the hover state show it is a link."),
    ("numbered-eyebrow", 6, r">\s*0\d\s*(?:/|\u2014|-|\.)\s*[A-Z]", "Numbered section label",
     "Drop it unless the numbers mean something to the reader."),
]

# Claims that must be backed by something the user supplied.
CLAIM_RULES: list[tuple[str, str, str]] = [
    ("invented-metric",
     r"\b\d[\d,.]*\s*(?:\+|k\+|m\+|%|x)?\s*(?:happy |satisfied )?"
     r"(?:customers|clients|users|projects|teams|companies|downloads|countries|uptime|satisfaction|faster|awards)\b",
     "Numeric claim"),
    ("invented-rating", r"\b[45]\.\d\s*(?:/\s*5|stars?\b|rating\b)|★{4,}", "Rating"),
    ("invented-proof", r"\b(?:trusted by|as seen in|award.winning|voted (?:the )?best)|(?<!\w)#1(?=\s+[a-z])", "Social proof"),
    ("fake-contact", r"\b555[- .]\d{4}\b|\(555\)|@example\.(?:com|org)\b|\b123 (?:Main|Fake) St", "Placeholder contact detail"),
    ("placeholder-text", r"lorem ipsum|\bjohn doe\b|\bjane doe\b|\bacme (?:inc|corp)", "Placeholder content"),
]


def _visible_text(line: str) -> str:
    return re.sub(r"<[^>]*>", " ", line)


def scan_text(name: str, content: str, supplied: str) -> list[dict[str, Any]]:
    allowed = set(ALLOW_RE.findall(content))
    findings: list[dict[str, Any]] = []
    seen: set[str] = set()
    is_style = Path(name).suffix in {".css", ".scss"}
    supplied_lower = supplied.lower()
    for number, line in enumerate(content.splitlines(), 1):
        for rule, weight, pattern, message, fix in LOOK_RULES:
            if rule in seen or rule in allowed:
                continue
            if re.search(pattern, line, re.I):
                seen.add(rule)
                findings.append({"rule": rule, "severity": "warn", "weight": weight, "file": name,
                                 "line": number, "message": message, "fix": fix})
        if is_style:
            continue
        text = _visible_text(line)
        for rule, pattern, label in CLAIM_RULES:
            if rule in allowed:
                continue
            for match in re.finditer(pattern, text, re.I):
                claim = match.group(0).strip()
                if rule.startswith("invented") and claim.lower() in supplied_lower:
                    continue
                findings.append({
                    "rule": rule, "severity": "error", "weight": 15, "file": name, "line": number,
                    "message": f"{label} not found in the brief or references: \"{claim}\"",
                    "fix": "Ask the user for the real value, or remove it.",
                })
    return findings


def project_files(root: Path) -> list[Path]:
    found: list[Path] = []
    for path in sorted(root.rglob("*")):
        relative = path.relative_to(root)
        if SKIP_DIRS.intersection(relative.parts):
            continue
        if path.suffix.lower() in UI_SUFFIXES and path.is_file() and path.stat().st_size <= MAX_BYTES:
            found.append(path)
            if len(found) >= MAX_FILES:
                break
    return found


def supplied_material(root: Path) -> str:
    parts = []
    for name in ("BRIEF.json", "REFERENCES.json", "ASSETS.json", "ledger.jsonl"):
        try:
            parts.append((root / ".designforge" / name).read_text(encoding="utf-8"))
        except OSError:
            continue
    return "\n".join(parts)


def scan(root: Path, files: list[Path] | None = None) -> dict[str, Any]:
    targets = files if files is not None else project_files(root)
    supplied = supplied_material(root)
    findings: list[dict[str, Any]] = []
    everything = []
    for path in targets:
        try:
            content = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        everything.append(content)
        name = path.relative_to(root).as_posix() if path.is_relative_to(root) else path.name
        findings.extend(scan_text(name, content, supplied))
    joined = "\n".join(everything)
    if files is None and re.search(r"@keyframes|transition\s*:|animation\s*:", joined) \
            and "prefers-reduced-motion" not in joined:
        findings.append({"rule": "no-reduced-motion", "severity": "error", "weight": 10, "file": "(project)",
                         "line": 0, "message": "Motion without a prefers-reduced-motion rule",
                         "fix": "Add a reduced-motion override."})
    weights = {f["rule"]: f["weight"] for f in findings}
    score = min(100, sum(weights.values()))
    return {
        "schemaVersion": 1,
        "filesScanned": len(everything),
        "genericScore": score,
        "verdict": "no-files" if not everything else "clear" if score == 0 else
                   "some-generic-patterns" if score < 30 else "reads-as-generic",
        "errors": sum(f["severity"] == "error" for f in findings),
        "findings": findings,
        "note": "Heuristic source scan. Higher means more generic patterns. Rendered review is still required.",
    }


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        root = Path(req["root"]).resolve()
        if not root.is_dir():
            raise ValueError(f"Project root is not a directory: {root}")
        files = [root / req["entry"]] if req.get("entry") else None
        if files and not files[0].is_file():
            raise ValueError(f"Entry file not found: {req['entry']}")
        result = scan(root, files)
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
