"""Work out what to ask before building: only what the request leaves open, usually 5 to 8.

No imports from the rest of the pipeline, so the gate, the director and the hooks can all use it.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

DATA = Path(__file__).resolve().parents[2] / "data" / "director" / "director.json"
MAX_QUESTIONS = 8
BATCH_SIZE = 4  # AskUserQuestion accepts at most four at a time
SINGLE_PAGE_RE = re.compile(r"\b(?:landing|single|one)[ -]?pag(?:e|er)\b", re.I)

# subject: (what the 3D could be, the detail only this kind of site needs)
SPECIFIC: dict[str, tuple[list[str], str, list[str]]] = {
    "film": (["Posters on a turning ring", "A film reel or projector object", "Frames floating in depth"],
             "Where do the films come from, and can visitors play them?", ["I have a movie API", "Sample titles for now", "Links to other services"]),
    "portfolio": (["A toy made from your tools", "Your work floating as objects", "Your name in 3D"],
                  "Which work should lead, and what was your part in it?", ["2 to 3 case studies", "A grid of many projects", "I will send the list"]),
    "product": (["The product itself, turning and opening", "Its ingredients or materials", "The packaging"],
                "How do people buy?", ["Checkout on this site", "Link to a shop", "Enquiry only"]),
    "travel": (["The signature dish or drink", "Ingredients gathering on scroll", "The building or room"],
               "Do visitors need to book, order or just find you?", ["Book a table or room", "Order online", "Address and hours only"]),
    "architecture": (["A building that assembles", "Floors lifting apart", "A material study"],
                     "What should a project page prove?", ["Finished photography", "Drawings to built", "Process and materials"]),
    "event": (["Letters or discs in a tunnel", "A stage object", "A ticket that turns"],
              "What are the date, place and ticket situation?", ["I will give them now", "Not announced yet", "Free entry"]),
    "software": (["The real interface on tilted planes", "A diagram of how it works", "An abstract product object"],
                 "Can you show the real product?", ["Yes, I have screenshots", "A simple demo to build", "Not yet"]),
    "local": (["The tool or result of your craft", "The shopfront or space", "Before and after objects"],
              "How should customers reach you?", ["Call or message", "Book a time", "Visit the address"]),
}


def load_director() -> dict[str, Any]:
    return json.loads(DATA.read_text(encoding="utf-8"))


def subject_for(prompt: str, subjects: list[dict[str, Any]], fallback: str) -> tuple[dict[str, Any], list[str]]:
    # Whole words only, first mention weighs most: "screening room" must not become a hotel.
    words = re.findall(r"[a-z0-9]+", prompt.lower())
    best, hits, top = None, [], 0.0
    for subject in subjects:
        found = [w for w in subject["words"] if w in words]
        score = sum(1 + 1 / (1 + words.index(w)) for w in found)
        if score > top:
            best, hits, top = subject, found, score
    return best or next(s for s in subjects if s["id"] == fallback), hits


def ask(prompt: str) -> list[dict[str, Any]]:
    """Questions for this request, most consequential first. Each has ready-made choices."""
    data = load_director()
    subject, hits = subject_for(prompt, data["subjects"], data["fallback"])
    objects, detail, detail_options = SPECIFIC[subject["id"]]
    pages = ", ".join(p["label"] for p in subject["pages"][1:])
    said = lambda pattern: bool(re.search(pattern, prompt, re.I))
    out: list[dict[str, Any]] = []

    def add(qid: str, question: str, options: list[str], skip: bool = False) -> None:
        if not skip:
            out.append({"id": qid, "question": question, "options": options})

    add("q-subject", "What is the website for, in a sentence?", ["A business or service", "A person's work", "A product or app"], bool(hits))
    add("q-primary-action", "Who is it for, and what is the one thing they should do?",
        ["Contact or enquire", "Buy, book or sign up", "Browse the work or catalogue"])
    add("q-pages", "Which pages do you need? Say your own if these are wrong.",
        [f"Home plus {pages}", "One landing page", "I will list the pages"], bool(SINGLE_PAGE_RE.search(prompt)) or said(r"\bpages?\b\s*(?::|such as|like|including)"))
    add("q-assets", "What real material do you have: photos, video, logo, 3D model, text?",
        ["I will add files to the project", "Draw or generate concept visuals", "Text only for now"])
    add("q-content", detail, detail_options)
    add("q-3d", "What should be 3D or move the most?", objects, said(r"\bno (?:3d|animation|motion)\b"))
    add("q-direction", "Which look and energy?",
        [f"{look['name'].title()}: {look['ground']} with {look['accent']}" for look in subject["looks"]][:3],
        said(r"\b(?:minimal|dark mode|light theme|brand colou?rs?)\b"))
    add("q-brand", "Is there a name, brand colours or fonts to keep?", ["Yes, I will send them", "Only a name", "No, create them"],
        said(r"\b(?:called|named)\b|\bi'?m [A-Z]"))
    add("q-inspiration", "Any website or reel whose feel you want?", ["I will paste links", "Surprise me", "Same field, but better"],
        said(r"https?://"))
    return out[:MAX_QUESTIONS]
