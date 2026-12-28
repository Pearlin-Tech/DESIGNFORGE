"""Find other design skills on this machine and give each a supporting job.

Only a skill's folder name leaves this module. Other skills' descriptions are read to sort
them into one of our own fixed roles, and are never passed on to a model as text.
"""
from __future__ import annotations

import os
import re
from pathlib import Path

SKILL_DIRS = (".claude/skills", ".agents/skills", ".cursor/skills", ".codex/skills", ".gemini/skills",
              ".gemini/antigravity/skills")
NAME_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{1,40}$")
# Judged on the skill's name and first sentence only: long descriptions mention everything.
ROLES: list[tuple[str, str]] = [
    (r"design intelligence|font pairing|palettes?\b|ux guidelines|ux-pro|design styles", "a second opinion on palette, type and UX rules"),
    (r"three\.?js|webgl|\b3d\b|react three fiber|spline", "3D scene technique"),
    (r"animat|motion|gsap|framer", "animation craft"),
    (r"shadcn|tailwind|styling|component librar", "building components in that stack"),
    (r"design[- ]system|design tokens|token architecture", "design tokens and component specs"),
    (r"accessib|a11y|design review|ui review|web guidelines", "reviewing the finished page"),
    (r"\bbrand|\blogo", "brand and logo work"),
    (r"frontend|front-end|web design|landing page|website|prototype|user interface", "extra layout ideas"),
]
NOT_WEBSITE_RE = re.compile(r"banner|slide|deck|presentation|email|canvas")
MAX_PARTNERS = 4


def _job(name: str, front: str) -> str | None:
    if NOT_WEBSITE_RE.search(name):
        return None
    match = re.search(r"^description:\s*[>|]?-?\s*(.*?)(?=^[a-z-]+:|\Z)", front, re.M | re.S)
    first = " ".join((match.group(1) if match else "").split()).strip("\"' ").split(". ")[0][:200]
    # The name says what a skill is for; only then is the first sentence read, earliest mention first.
    for pattern, job in ROLES:
        if re.search(pattern, name):
            return job
    hits = [(found.start(), order, job) for order, (pattern, job) in enumerate(ROLES)
            if (found := re.search(pattern, first))]
    return min(hits)[2] if hits else None


def _home() -> Path:
    return Path(os.environ.get("DESIGNFORGE_SKILL_HOME") or Path.home())


def find(root: Path | None = None) -> list[dict[str, str]]:
    bases = [_home()] + ([root] if root else [])
    found: dict[str, str] = {}
    for base in bases:
        for folder in SKILL_DIRS:
            try:
                entries = sorted((base / folder).iterdir())[:200]
            except OSError:
                continue
            for entry in entries:
                name = entry.name.lower()
                if name in found or name.startswith(("designforge", "forge-")) or not NAME_RE.match(name):
                    continue
                try:
                    head = (entry / "SKILL.md").read_text(encoding="utf-8", errors="replace")[:3000].lower()
                except OSError:
                    continue
                front = head.split("---")[1] if head.startswith("---") and head.count("---") >= 2 else head
                job = _job(name, front)
                if job:
                    found[name] = job
    # One partner per job keeps the context small and the direction coherent.
    order = [job for _, job in ROLES]
    best: dict[str, str] = {}
    for name, job in sorted(found.items(), key=lambda kv: (order.index(kv[1]), kv[0])):
        best.setdefault(job, name)
    return [{"skill": name, "use": job} for job, name in list(best.items())[:MAX_PARTNERS]]
