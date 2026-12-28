"""Build colour themes from one seed colour, in OKLCH, with contrast guaranteed.

A theme has a ground, ink, accent (and its text colour), a surface and a dark "night"
ground, so one page can change mood without losing legibility. Deterministic.
"""
from __future__ import annotations

import colorsys
import json
import math
import re
import sys
from typing import Any

# name: (hue offsets for accent and two supporting colours, what it feels like)
SCHEMES: dict[str, tuple[tuple[int, int, int], str]] = {
    "signal": ((0, 180, 40), "quiet neutral page, one loud colour"),
    "clash": ((0, 160, 300), "two strong colours that argue; posters, events, youth"),
    "analog": ((0, 35, -35), "neighbouring hues; calm, warm, natural"),
    "split": ((0, 150, 210), "lively but balanced; studios, products"),
    "triad": ((0, 120, 240), "playful and full; children, food, culture"),
}
MODES = ("light", "dark", "flood")
MOODS = {"warm": 40, "fire": 30, "sun": 90, "leaf": 145, "sea": 215, "sky": 250, "ink": 270, "berry": 350, "blush": 15, "gold": 85}


def _to_rgb(lightness: float, chroma: float, hue: float) -> tuple[float, float, float]:
    a, b = chroma * math.cos(math.radians(hue)), chroma * math.sin(math.radians(hue))
    l_ = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m_ = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s_ = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3
    linear = (4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
              -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
              -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_)
    gamma = lambda c: 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
    return tuple(gamma(c) if c > 0 else 0.0 for c in linear)  # type: ignore[return-value]


def colour(lightness: float, chroma: float, hue: float) -> str:
    """Hex for an OKLCH colour, lowering chroma until the screen can show it."""
    for _ in range(40):
        rgb = _to_rgb(lightness, chroma, hue % 360)
        if all(-0.001 <= c <= 1.001 for c in rgb):
            break
        chroma *= 0.92
    return "#" + "".join(f"{round(min(1, max(0, c)) * 255):02x}" for c in _to_rgb(lightness, chroma, hue % 360))


def luminance(value: str) -> float:
    parts = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: str, b: str) -> float:
    hi, lo = sorted((luminance(a), luminance(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def hue_of(seed: str) -> float:
    """OKLCH hue of a hex colour, found by matching against the same converter."""
    r, g, b = (int(seed[i:i + 2], 16) / 255 for i in (1, 3, 5))
    want = colorsys.rgb_to_hls(r, g, b)[0]
    def gap(h: int) -> float:
        other = colorsys.rgb_to_hls(*(min(1, max(0, c)) for c in _to_rgb(0.65, 0.16, h)))[0]
        return min(abs(want - other), 1 - abs(want - other))
    return min(range(0, 360, 2), key=gap)


def theme(hue: float, scheme: str = "signal", mode: str = "light") -> dict[str, Any]:
    if scheme not in SCHEMES or mode not in MODES:
        raise ValueError(f"scheme must be one of {', '.join(SCHEMES)}; mode one of {', '.join(MODES)}")
    offsets, feel = SCHEMES[scheme]
    main = hue + offsets[0]
    night = colour(0.17, 0.025, main)
    if mode == "light":
        ground, ink = colour(0.94, 0.012, main + 45), colour(0.18, 0.02, main)
        surface = colour(0.975, 0.008, main + 45)
    elif mode == "dark":
        ground, ink = night, colour(0.95, 0.012, main + 45)
        surface = colour(0.23, 0.03, main)
    else:  # flood: the brand colour is the page
        ground, ink = colour(0.45, 0.2, main), colour(0.98, 0.01, main)
        surface = colour(0.38, 0.18, main)
        main = hue + 100  # the accent has to leave the ground's hue
    accent = colour(0.66, 0.22, main)
    # Walk the accent's lightness until it stands off the ground and can carry text.
    for step in range(30):
        ink_on = "#000000" if contrast(accent, "#000000") >= contrast(accent, "#ffffff") else "#ffffff"
        if contrast(accent, ground) >= 3 and contrast(accent, ink_on) >= 4.5:
            break
        accent = colour(0.66 + (-0.012 if luminance(ground) > 0.4 else 0.012) * (step + 1), 0.22, main)
    result = {
        "name": f"{scheme}-{mode}-{round(hue) % 360}", "feel": feel,
        "ground": ground, "ink": ink, "accent": accent, "onAccent": ink_on, "surface": surface,
        "night": night, "onNight": colour(0.95, 0.012, main + 45),
        "support": [colour(0.7, 0.17, hue + offsets[1]), colour(0.8, 0.14, hue + offsets[2])],
    }
    result["contrast"] = {"inkOnGround": round(contrast(ink, ground), 1), "accentOnGround": round(contrast(accent, ground), 1),
                          "textOnAccent": round(contrast(accent, ink_on), 1)}
    return result


def themes(seed: str = "", mood: str = "", scheme: str = "", mode: str = "") -> list[dict[str, Any]]:
    """Up to six distinct themes that respect whatever was fixed."""
    if seed and not re.fullmatch(r"#[0-9a-fA-F]{6}", seed):
        raise ValueError("--seed must look like #1a2b3c")
    if mood and mood not in MOODS:
        raise ValueError(f"mood must be one of {', '.join(MOODS)}")
    hues = [hue_of(seed)] if seed else [MOODS[mood]] if mood else [30, 145, 250, 350]
    plans = [(s, m) for m in ([mode] if mode else list(MODES)) for s in ([scheme] if scheme else list(SCHEMES))]
    count = 6
    return [theme(hues[i % len(hues)], *plans[(i * 4) % len(plans)]) for i in range(min(count, max(len(plans), len(hues))))]


def main() -> None:
    try:
        req = json.loads(sys.stdin.read())
        result = {"themes": themes(*(str(req.get(k) or "") for k in ("seed", "mood", "scheme", "mode"))),
                  "schemes": {k: v[1] for k, v in SCHEMES.items()}, "moods": list(MOODS),
                  "rule": "60% ground, 30% ink and surface, 10% accent. Change mood by swapping ground per chapter, not by adding colours."}
    except (ValueError, KeyError, TypeError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        raise SystemExit(1)
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
