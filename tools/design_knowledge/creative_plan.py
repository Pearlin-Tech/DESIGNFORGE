"""Compact, deterministic creative-plan generator (stdlib-only Python).

Combines existing project profiles, design recommendations, motion choreography,
and component selection into one token-efficient JSON plan so coding agents get
a cohesive blueprint in a single CLI call.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from tools.design_knowledge.components import select_components
from tools.design_knowledge.motion_plan import plan_motion_and_crops
from tools.design_knowledge.profiles import resolve_project_profile
from tools.design_knowledge.recommend import recommend_design

IMAGE_PROMPT_DEFAULTS = {
    "hospitality": {
        "subject": "Serene architectural courtyard or limestone threshold with natural textures",
        "lighting": "Soft diffused golden-hour or overcast morning daylight",
        "palette": "Warm bone, travertine limestone, olive shadow, muted dusk sky",
        "focalPoint": "Right-of-center architectural opening or material still life",
        "textSafeSpace": "Calm uncluttered lower-left or left third for editorial serif headline",
        "mobileCrop": "Center-right vertical crop preserving primary architectural opening",
        "authenticityNote": "Mark AI-generated mood studies clearly; never present as authentic client property photos.",
    },
    "portfolio": {
        "subject": "Minimalist sculptural artifact (anodized aluminum, optical glass, or basalt) on matte dark ground",
        "lighting": "Controlled diffused rim lighting with subtle warm-cool contrast",
        "palette": "Deep obsidian charcoal, slate indigo, restrained warm amber or pale silver highlight",
        "focalPoint": "Center-right object silhouette with crisp negative-space margin",
        "textSafeSpace": "Clean dark left third or top band for high-contrast display typography",
        "mobileCrop": "Centered square or 4:5 crop isolating object geometry",
        "authenticityNote": "Mark conceptual studio renders clearly as art studies.",
    },
    "saas": {
        "subject": "Tactile abstract product hardware or clean daylight workspace geometry",
        "lighting": "Even diffused studio lighting with gentle shadow falloff",
        "palette": "Neutral off-white or deep graphite canvas with single brand accent",
        "focalPoint": "Right-aligned focal frame matching UI aspect ratio",
        "textSafeSpace": "Uncluttered left column with >=7:1 ink contrast",
        "mobileCrop": "Top-aligned 16:10 crop keeping main subject legible above fold",
        "authenticityNote": "Never fabricate fake customer screenshots or dashboard metrics.",
    },
}


def _rank_references(references: dict[str, Any] | None) -> list[dict[str, Any]]:
    if not isinstance(references, dict):
        return []
    items = references.get("references")
    if not isinstance(items, list):
        return []
    ranked: list[dict[str, Any]] = []
    for ref in items:
        if not isinstance(ref, dict):
            continue
        method = str(ref.get("inspectionMethod") or "")
        access = str(ref.get("accessStatus") or "unavailable")
        score = 0
        if access == "inspected":
            score += 4
        elif access == "partial":
            score += 2
        if method == "video-frames":
            score += 4
        elif method == "browser":
            score += 3
        elif method == "screenshot":
            score += 2
        elif method == "user-notes":
            score += 1
        governs = ref.get("governs") or []
        score += min(len(governs), 3)
        ranked.append(
            {
                "id": ref.get("id"),
                "sourceType": ref.get("sourceType"),
                "accessStatus": access,
                "inspectionMethod": method,
                "governs": governs,
                "priorityScore": score,
            }
        )
    ranked.sort(key=lambda r: (-r["priorityScore"], str(r["id"] or "")))
    return ranked


def _section_motion_plan(scroll_mode: str, motion_level: str) -> list[dict[str, str]]:
    if motion_level == "none":
        return [
            {"section": "all", "motion": "none", "fallback": "Static rendering; instant focus ring and color feedback only."}
        ]
    return [
        {
            "section": "hero",
            "motion": "One-shot headline rise + clamped <=6% background parallax" if scroll_mode != "viewport-triggered" else "Quiet fade/rise entrance",
            "mobile": "Reduced parallax offset; instant legible copy",
            "reducedMotion": "opacity: 1, transform: none immediately",
        },
        {
            "section": "narrative",
            "motion": "Continuous scroll-scrubbed clip-path text unmask + sticky image cross-fade" if scroll_mode == "continuous-scroll-scrubbed" else "One-shot viewport reveal on entry",
            "mobile": "Stack text cleanly; keep imagery legible without sticky trapping",
            "reducedMotion": "Full text visible with clip-path: none",
        },
        {
            "section": "gallery-cards",
            "motion": "Compositor-safe hover border/tint + keyboard :focus-visible ring",
            "mobile": ":active tap state with >=44px controls; never hide text behind hover",
            "reducedMotion": "Instant border/color swap",
        },
    ]


def _evaluate_directions(
    brief: dict[str, Any] | None,
    primary_type: str,
    motion_level: str,
    budget: str,
    has_inspected_ref: bool,
) -> dict[str, Any]:
    """Compare 2-3 viable directions using consistent criteria without overriding locked choices."""
    offered = (brief or {}).get("directionsOffered") if isinstance(brief, dict) else None
    chosen = (brief or {}).get("chosenDirection") if isinstance(brief, dict) else None
    chosen_id = chosen.get("id") if isinstance(chosen, dict) else None

    if isinstance(offered, list) and len(offered) >= 2:
        candidates = [
            {
                "id": d.get("id"),
                "name": d.get("name"),
                "summary": d.get("summary"),
                "motion": d.get("motion"),
                "tradeoffs": d.get("tradeoffs"),
            }
            for d in offered[:3]
            if isinstance(d, dict)
        ]
    elif primary_type == "hospitality":
        candidates = [
            {"id": "dir-editorial-arch", "name": "Editorial Monograph & Pinned Story", "summary": "Full-bleed daylight photography, calm serif display, sticky image/text philosophy narrative.", "motion": "restrained-coordinated", "tradeoffs": "Strong calm identity; requires high-res photography."},
            {"id": "dir-ledger-index", "name": "Architectural Ledger & Index", "summary": "Warm bone paper ground with hairline project ledger and hover-preview plates.", "motion": "subtle", "tradeoffs": "Fastest scanning; quieter emotional pacing."},
            {"id": "dir-immersive-dusk", "name": "Atmospheric Dusk Sequence", "summary": "Deep mineral surfaces shifting toward warm travertine with continuous scroll crossfades.", "motion": "standard", "tradeoffs": "High drama; stricter contrast QA needed."},
        ]
    else:
        candidates = [
            {"id": "dir-editorial-index", "name": "Project-Led Editorial Index", "summary": "Scannable project rows with live image preview plate and focused case-study dialogs.", "motion": "subtle", "tradeoffs": "Immediate clarity; moderate visual drama."},
            {"id": "dir-spatial-stage", "name": "Spatial Stage & Selective 3D", "summary": "High-contrast obsidian stage with scroll-linked surface shift, tactile hover previews, and optional WebGL study.", "motion": "expressive", "tradeoffs": "Memorable identity; requires GPU fallback and off-screen pause."},
            {"id": "dir-orbital-browser", "name": "Orbital Gallery Toggle", "summary": "Toggleable Index/Orbit project browser preserving keyboard, wheel, and mobile grid access.", "motion": "expressive", "tradeoffs": "Playful signature interaction; extra motion QA."},
        ]

    criteria = [
        "requirementAlignment",
        "identityAndOriginality",
        "imagerySuitability",
        "typographyColorCoherence",
        "sectionContinuity",
        "interactionQuality",
        "accessibilityAndMobile",
        "performanceAndComplexity",
    ]
    comparisons: list[dict[str, Any]] = []
    for idx, cand in enumerate(candidates):
        is_chosen = bool(chosen_id and cand.get("id") == chosen_id)
        is_expressive = str(cand.get("motion", "")).lower() in ("expressive", "standard")
        perf_score = 4 if budget == "low" and is_expressive else 5 if not is_expressive else 4
        scores = {
            "requirementAlignment": 5 if is_chosen else (4 if idx == 0 else 4),
            "identityAndOriginality": 5 if is_expressive else 4,
            "imagerySuitability": 5 if has_inspected_ref or idx == 0 else 4,
            "typographyColorCoherence": 4,
            "sectionContinuity": 5 if idx in (0, 1) else 4,
            "interactionQuality": 5 if is_expressive and motion_level != "none" else 4,
            "accessibilityAndMobile": 5 if not is_expressive else 4,
            "performanceAndComplexity": perf_score,
        }
        total = sum(scores.values())
        comparisons.append({
            **cand,
            "scores": scores,
            "totalScore": total,
            "selected": is_chosen,
        })

    if chosen_id:
        recommended_id = chosen_id
        rationale = f"Preserving approved direction '{chosen_id}' from BRIEF.json."
    else:
        best = max(comparisons, key=lambda c: c["totalScore"])
        recommended_id = best.get("id")
        rationale = f"'{best.get('name')}' scored highest ({best['totalScore']}/{len(criteria)*5}) across brief fit, section continuity, and budget."

    return {
        "criteria": criteria,
        "candidates": comparisons,
        "recommendedId": recommended_id,
        "lockedByBrief": bool(chosen_id),
        "rationale": rationale,
    }


def _evaluate_three_d(primary_type: str, motion_level: str, budget: str, framework: str) -> dict[str, Any]:
    """Evaluate whether selective 3D genuinely improves the project vs. CSS/SVG/imagery."""
    worthy_type = primary_type in ("portfolio", "agency")
    allowed = worthy_type and motion_level == "expressive" and budget != "low"
    engine = (
        "react-three-fiber"
        if allowed and framework in ("react", "nextjs", "vite-react")
        else "three-or-webgl2"
        if allowed
        else "css-svg-imagery"
    )
    return {
        "recommended": allowed,
        "engine": engine,
        "reason": (
            "Interactive spatial/optical showcase benefits from real geometry and lighting when paired with a static poster fallback."
            if allowed
            else "CSS transforms, SVG, and art-directed photography deliver sharper paint, legibility, and reliability for this project."
        ),
        "requirements": [
            "scenePurpose",
            "cameraFramingAndResponsiveSize",
            "lightingAndMaterials",
            "dprClampMax1_5",
            "offScreenPause",
            "contextLossFallback",
            "staticPosterFallback",
            "reducedMotionStatic",
            "keyboardAndTouchAlternatives",
        ] if allowed else [],
        "verificationNote": "A <canvas> element alone does not prove a scene rendered; inspect live WebGL frame or mark GPU rendering UNVERIFIED.",
    }


def _build_reference_evidence_stages(
    ranked_refs: list[dict[str, Any]],
    comp: dict[str, Any],
) -> dict[str, Any]:
    """Keep the 5 evidence stages strictly separated."""
    discovered = [r["id"] for r in ranked_refs if r.get("accessStatus") == "unavailable"]
    inspected = [r["id"] for r in ranked_refs if r.get("accessStatus") in ("inspected", "partial")]
    selected_traits = [
        {"referenceId": r["id"], "governs": r.get("governs", []), "method": r.get("inspectionMethod")}
        for r in ranked_refs
        if r.get("accessStatus") in ("inspected", "partial")
    ]
    return {
        "discoveredOnly": discovered,
        "inspected": inspected,
        "selectedTraits": selected_traits,
        "installedComponents": [],  # Never populated from catalog membership alone
        "catalogCandidates": [c.get("id") for c in (comp.get("selected") or [])[:4]],
        "verifiedBehavior": [],  # Populated only after browser verification
        "rule": "Never claim installation or visual verification from catalog membership alone.",
    }


FEEDBACK_RULES: list[tuple[tuple[str, ...], list[str], list[str], list[str]]] = [
    (
        ("hero looks great", "later sections", "below the fold", "feel generic", "after scrolling"),
        ["narrative", "showcase", "closing"],
        ["Vary section composition and background tone below the hero", "Pair narrative copy with art-directed imagery and purposeful scroll pacing", "Remove repeated uniform card grids"],
        ["scroll-mid", "scroll-end", "mobile"],
    ),
    (
        ("background change", "scroll background", "color transition"),
        ["narrative", "showcase"],
        ["Add progressive section surface/background transitions tied to scroll progress", "Verify >=4.5:1 foreground contrast across every intermediate tone"],
        ["desktop", "scroll-mid", "scroll-end"],
    ),
    (
        ("too fast", "slow down", "text reveal"),
        ["hero", "narrative"],
        ["Extend reveal duration/scrub range or widen scroll window", "Keep text legible under reduced motion and without JS", "Mark exact timing as inferred-default unless backed by video"],
        ["scroll-mid", "scroll-reverse", "reduced-motion"],
    ),
    (
        ("hover", "gallery"),
        ["showcase"],
        ["Replace generic lift with deliberate image preview or subtle scale/border transition", "Mirror hover behavior on keyboard :focus-visible and touch tap"],
        ["hover", "focus", "mobile"],
    ),
    (
        ("3d", "flat", "webgl", "scene"),
        ["spatial-study"],
        ["Refine key/rim lighting contrast, roughness/metalness separation, and camera framing", "Keep static poster fallback synchronized with the updated study"],
        ["desktop", "webgl-fallback", "reduced-motion"],
    ),
    (
        ("template", "cookie-cutter", "generic"),
        ["hero", "narrative", "showcase"],
        ["Break default split-hero + 3-card rhythm", "Re-examine typography scale, line breaks, and section-to-section contrast against brief and references"],
        ["desktop", "scroll-mid", "mobile"],
    ),
]


def _normalize_route(raw: str) -> str:
    cleaned = raw.strip().replace("\\", "/")
    if not cleaned:
        return "/"
    if cleaned in ("index.html", "/index.html", "index", "/index", "/"):
        return "/"
    no_ext = cleaned[:-5] if cleaned.lower().endswith(".html") else cleaned
    if not no_ext.startswith("/"):
        no_ext = f"/{no_ext}"
    while "//" in no_ext:
        no_ext = no_ext.replace("//", "/")
    return no_ext.rstrip("/") or "/"


def _route_title(route: str, raw: str) -> str:
    if route == "/":
        return "Home"
    slug = route.strip("/").split("/")[-1] or raw
    return slug.replace("-", " ").replace("_", " ").title()


def _sections_for_page(route: str, primary_type: str, default_sections: list[str]) -> list[str]:
    if route == "/":
        return list(default_sections) if default_sections else ["Hero", "Overview", "Primary Action", "Footer"]
    slug = route.lower()
    if any(k in slug for k in ("pricing", "plan")):
        return ["Page Intro", "Plan Comparison", "FAQ", "Footer"]
    if any(k in slug for k in ("contact", "inquire", "book")):
        return ["Page Intro", "Inquiry Form", "Response Expectations", "Footer"]
    if any(k in slug for k in ("about", "studio", "story", "team")):
        return ["Page Intro", "Story & Principles", "Capabilities", "Footer"]
    if any(k in slug for k in ("work", "project", "portfolio", "case", "gallery", "shop", "catalog")):
        return ["Page Intro", "Filters & Index", "Showcase Grid", "Footer"]
    if any(k in slug for k in ("product", "detail")):
        return ["Media Gallery", "Specifications", "Primary Action", "Related Items"]
    if any(k in slug for k in ("legal", "privacy", "terms", "policy")):
        return ["Document Header", "Policy Content", "Footer"]
    return ["Page Intro", f"{_route_title(route, route)} Overview", "Details", "Primary Action", "Footer"]


def _plan_site_architecture(
    primary_type: str,
    brief: dict[str, Any] | None,
    motion_level: str,
    sections: list[str],
) -> dict[str, Any]:
    """Plan single-page vs. multi-page architecture; explicit brief pages always take precedence."""
    scope_pages = ((brief or {}).get("scope") or {}).get("pages") if isinstance(brief, dict) else None
    raw_explicit = [str(p).strip() for p in (scope_pages or []) if str(p).strip()]
    primary_action = (
        ((brief or {}).get("project") or {}).get("primaryAction")
        if isinstance(brief, dict)
        else None
    ) or "Complete primary visitor action"

    constraints: list[str] = []
    explicit_pages: list[dict[str, str]] = []
    seen_routes: set[str] = set()
    for raw in raw_explicit:
        route = _normalize_route(raw)
        if route in seen_routes:
            constraints.append(f"Deduplicated repeated requested page '{raw}' -> '{route}'.")
            continue
        seen_routes.add(route)
        explicit_pages.append({"raw": raw, "route": route, "title": _route_title(route, raw)})

    if explicit_pages:
        structure = "multi-page" if len(explicit_pages) > 1 else "single-page"
        rationale = (
            f"Honoring all {len(explicit_pages)} explicit user-supplied page(s) in BRIEF.json scope.pages."
        )
        pages = [
            {
                "route": item["route"],
                "title": item["title"],
                "purpose": (
                    "Cohesive landing narrative from opening focal point to primary action"
                    if item["route"] == "/" and structure == "single-page"
                    else f"Dedicated route for {item['title']} (requested as '{item['raw']}')"
                ),
                "primaryAction": primary_action,
                "contentDepth": (
                    "concise"
                    if any(k in item["route"] for k in ("contact", "legal", "privacy", "terms"))
                    else "moderate"
                ),
                "sections": _sections_for_page(item["route"], primary_type, sections),
                "source": "explicit-brief",
            }
            for item in explicit_pages
        ]
    elif primary_type in ("saas", "ecommerce", "dashboard"):
        structure = "multi-page"
        rationale = f"'{primary_type}' projects benefit from dedicated routes separating overview, depth, and action."
        if primary_type == "ecommerce":
            pages = [
                {"route": "/", "title": "Home", "purpose": "Hero, featured collections, value story", "primaryAction": "Browse collection", "contentDepth": "moderate", "sections": ["Hero", "Featured Collections", "Editorial Story", "Footer"], "source": "profile-default"},
                {"route": "/shop", "title": "Catalog", "purpose": "Filterable product listing", "primaryAction": "Select product", "contentDepth": "deep", "sections": ["Filters", "Product Grid", "Pagination", "Footer"], "source": "profile-default"},
                {"route": "/product", "title": "Product Detail", "purpose": "Specs, photography, add to cart", "primaryAction": "Add to cart", "contentDepth": "deep", "sections": ["Gallery", "Specs & Options", "Related Items", "Footer"], "source": "profile-default"},
                {"route": "/about", "title": "About & Policies", "purpose": "Craft, shipping, returns", "primaryAction": "Contact support", "contentDepth": "concise", "sections": ["Story", "Shipping & Returns", "Contact", "Footer"], "source": "profile-default"},
            ]
        elif primary_type == "saas":
            pages = [
                {"route": "/", "title": "Overview", "purpose": "Positioning, proof, core workflow", "primaryAction": primary_action, "contentDepth": "moderate", "sections": ["Hero", "Product Demo", "Capabilities", "Pricing Preview", "CTA"], "source": "profile-default"},
                {"route": "/features", "title": "Product", "purpose": "Deep feature walkthrough", "primaryAction": "Start trial / book demo", "contentDepth": "deep", "sections": ["Workflow Story", "Feature Matrix", "Integrations", "Footer"], "source": "profile-default"},
                {"route": "/pricing", "title": "Pricing", "purpose": "Transparent plans & FAQ", "primaryAction": "Choose plan", "contentDepth": "moderate", "sections": ["Plan Comparison", "FAQ", "Footer"], "source": "profile-default"},
                {"route": "/contact", "title": "Contact", "purpose": "Demo or sales inquiry", "primaryAction": "Submit inquiry", "contentDepth": "concise", "sections": ["Inquiry Form", "Response Expectations", "Footer"], "source": "profile-default"},
            ]
        else:
            pages = [
                {"route": "/", "title": "Overview", "purpose": "Key metrics and summary view", "primaryAction": primary_action, "contentDepth": "moderate", "sections": sections or ["Overview", "Metrics", "Activity", "Footer"], "source": "profile-default"},
            ]
            structure = "single-page"
    else:
        structure = "single-page"
        rationale = f"A focused single-page flow best serves '{primary_type}' visitors without unnecessary route hops."
        pages = [
            {
                "route": "/",
                "title": "Home",
                "purpose": "Cohesive narrative from opening focal point to primary action",
                "primaryAction": primary_action,
                "contentDepth": "moderate",
                "sections": list(sections) if sections else ["Hero", "Narrative", "Showcase", "Contact", "Footer"],
                "source": "profile-default",
            }
        ]

    valid_routes = [p["route"] for p in pages]
    if structure == "multi-page":
        nav = [{"label": p["title"], "target": p["route"], "kind": "route"} for p in pages]
        if len(nav) > 6:
            constraints.append(f"Primary navigation lists all {len(nav)} routes; consider grouping secondary links in the footer.")
    else:
        home_sections = pages[0]["sections"]
        nav = [
            {
                "label": s.split(" ")[0].strip(),
                "target": f"#{''.join(ch for ch in s.lower().split(' ')[0] if ch.isalnum() or ch == '-') or 'section'}",
                "kind": "anchor",
            }
            for s in home_sections[:5]
        ]

    last_route = valid_routes[-1]
    contact_route = next((r for r in valid_routes if any(k in r for k in ("contact", "inquire", "book"))), last_route)
    journeys = [
        {
            "name": "Primary conversion",
            "entry": valid_routes[0],
            "targetRoute": contact_route,
            "routes": [valid_routes[0]] if contact_route == valid_routes[0] else [valid_routes[0], contact_route],
            "steps": [pages[0]["title"], "Evaluate details", primary_action],
            "conversion": primary_action,
        },
    ]
    if len(valid_routes) > 1:
        detail_route = next((r for r in valid_routes[1:] if r != contact_route), valid_routes[1])
        journeys.append({
            "name": "Content exploration",
            "entry": valid_routes[0],
            "targetRoute": detail_route,
            "routes": [valid_routes[0], detail_route],
            "steps": [pages[0]["title"], _route_title(detail_route, detail_route), "Proceed to primary action"],
            "conversion": primary_action,
        })
    elif primary_type in ("portfolio", "agency", "hospitality"):
        journeys.append({
            "name": "Visual exploration",
            "entry": valid_routes[0],
            "targetRoute": valid_routes[0],
            "routes": [valid_routes[0]],
            "steps": ["Hero", "Preview / Gallery / Rooms", "Open detail dialog or inquiry"],
            "conversion": "Open study or request dates",
        })

    transitions = (
        "none"
        if motion_level == "none"
        else ("view-transitions-or-crossfade" if structure == "multi-page" else "anchor-smooth-scroll-and-dialog-fade")
    )
    return {
        "structure": structure,
        "explicitPagesApplied": bool(explicit_pages),
        "constraints": constraints,
        "rationale": rationale,
        "pages": pages,
        "navigation": nav,
        "userJourneys": journeys,
        "reusableComponents": [
            "site-header",
            "hero-opening",
            "narrative-band",
            "showcase-preview",
            "detail-dialog",
            "inquiry-form",
            "site-footer",
        ],
        "pageTransitions": transitions,
    }


def _map_feedback(feedback_text: str | None, consent_for_lessons: bool = False) -> dict[str, Any] | None:
    if not feedback_text or not feedback_text.strip():
        return None
    lower = feedback_text.lower()
    affected: list[str] = []
    updates: list[str] = []
    verify_states: list[str] = []
    for keywords, sections, actions, states in FEEDBACK_RULES:
        if any(k in lower for k in keywords):
            for s in sections:
                if s not in affected:
                    affected.append(s)
            for a in actions:
                if a not in updates:
                    updates.append(a)
            for v in states:
                if v not in verify_states:
                    verify_states.append(v)
    if not affected:
        affected = ["active-section"]
        updates = ["Inspect the referenced section, update only affected tokens/layout/motion, and record rationale"]
        verify_states = ["desktop", "mobile"]
    return {
        "feedback": feedback_text.strip(),
        "source": "user",
        "affectedSections": affected,
        "preserveApproved": [
            "Approved brand colors and locked typography unless explicitly changed",
            "Passing unrelated sections and verified accessibility fallbacks",
        ],
        "suggestedUpdates": updates,
        "verifyStates": verify_states,
        "reusableLessonCandidate": {
            "optIn": consent_for_lessons,
            "requiresUserConsent": True,
            "draft": (
                f"Sanitized lesson candidate from feedback affecting {', '.join(affected)} — review before saving globally."
                if consent_for_lessons
                else None
            ),
        },
        "scopeNote": "Project-specific refinement only; does not retrain the underlying model or require paid AI services.",
    }


MOTION_TRAIT_ASPECTS = {"motion", "scroll", "interaction", "hover"}


def _reference_traits_for_role(references: dict[str, Any] | None, role: str) -> list[dict[str, str]]:
    if not isinstance(references, dict):
        return []
    role_aspects = {
        "opening": {"photography", "art-direction", "typography", "layout", "color"},
        "narrative": {"scroll", "motion", "typography", "spacing", "art-direction", "color"},
        "showcase": {"interaction", "layout", "photography", "motion", "hover"},
        "closing": {"typography", "spacing", "color", "interaction"},
    }.get(role, set())
    matched: list[dict[str, str]] = []
    for ref in references.get("references") or []:
        if not isinstance(ref, dict) or ref.get("accessStatus") not in ("inspected", "partial"):
            continue
        source_type = str(ref.get("sourceType") or "")
        method = str(ref.get("inspectionMethod") or "")
        if method == "none":
            continue
        ref_id = str(ref.get("id") or "")
        for obs in ref.get("observations") or []:
            if not isinstance(obs, dict):
                continue
            aspect = str(obs.get("aspect") or "")
            if aspect not in role_aspects:
                continue
            # Static screenshots cannot establish motion/scroll/interaction timing or triggers.
            if source_type == "screenshot" and aspect in MOTION_TRAIT_ASPECTS:
                continue
            # Videos without video-frames inspection cannot establish observed motion traits.
            if source_type == "video" and aspect in MOTION_TRAIT_ASPECTS and method != "video-frames":
                continue
            evidence_type = "user-notes" if method == "user-notes" else "observed"
            matched.append({
                "referenceId": ref_id,
                "aspect": aspect,
                "trait": str(obs.get("detail") or ""),
                "evidenceType": evidence_type,
            })
            if len(matched) >= 3:
                return matched
    return matched


def _section_experience(
    sections: list[str],
    motion_level: str,
    scroll_mode: str,
    ref_ids: list[str],
    allow_3d: bool,
    references: dict[str, Any] | None = None,
    page_route: str = "/",
) -> list[dict[str, Any]]:
    """Produce an actionable section plan adapted per role and page."""
    result: list[dict[str, Any]] = []
    is_quiet_page = any(k in page_route.lower() for k in ("legal", "privacy", "terms", "policy", "contact"))
    for idx, section in enumerate(sections):
        label = section.lower()
        if any(word in label for word in ("hero", "featured story", "positioning")):
            role = "opening"
            purpose = "Establish identity, value, and unmistakable primary action within the first viewport."
            focal_point = "Primary headline paired with art-directed focal visual"
            typo = "Display serif/grotesk tight tracking, deliberate line breaks, calm kicker"
            bg_transition = "Opening canvas setting the primary tone"
            image_dir = "Full-bleed or cleanly framed 16:9 visual with text-safe negative space"
            scroll_beh = "clamped-parallax" if scroll_mode != "none" else "static"
            text_sync = "One-shot readable entrance (opacity/translateY)" if motion_level != "none" else "Static"
            interaction = "Clear primary CTA + subtle pointer/focus response"
            use_3d = False
            verify = "Verify hero framing, legibility, and entrance on desktop 1440px and mobile 390px"
        elif any(word in label for word in ("work", "project", "collection", "gallery", "room", "catalog", "shop", "showcase")):
            role = "showcase"
            purpose = "Help visitors evaluate real craft, projects, or spaces quickly without hover-only barriers."
            focal_point = "Consistent aspect-ratio preview plate paired with structured index/grid"
            typo = "Clear project titles, restrained metadata tags, scannable outcomes"
            bg_transition = "Distinct surface shift from preceding opening/narrative band"
            image_dir = "Unified lighting and aspect ratio; label conceptual mood plates honestly"
            scroll_beh = "viewport-triggered" if motion_level != "none" else "static"
            text_sync = "Optional subtle stagger; preview plate crossfades on hover/focus" if motion_level != "none" else "Static"
            interaction = "Hover & keyboard-focus image preview; tap-to-open study dialog on touch"
            use_3d = allow_3d and not is_quiet_page
            verify = "Test hover, :focus-visible, touch selection, image aspect drift, and modal dismissal"
        elif any(word in label for word in ("contact", "footer", "inquiry", "faq", "policy", "legal", "document", "terms", "privacy")):
            role = "closing"
            purpose = "Convert intent or present essential policies clearly with zero clutter."
            focal_point = "Clear action heading beside clean, accessible form or readable text column"
            typo = "Direct heading, comfortable form labels, calm footer metadata"
            bg_transition = "Quiet grounded closing surface separating from showcase above"
            image_dir = "No competing photography required; rely on typography and hairline rhythm"
            scroll_beh = "static"
            text_sync = "Static legible controls"
            interaction = "Instant focus rings, validation messages, and honest confirmation state"
            use_3d = False
            verify = "Verify form keyboard tab order, contrast, tap target size, and confirmation feedback"
        else:
            role = "narrative"
            purpose = "Deepen understanding and visual pacing after the hero without repeating generic cards."
            focal_point = "Asymmetric text-and-visual composition with generous negative space"
            typo = "Editorial statement heading paired with <=65ch body measure"
            bg_transition = "Intentional tone or material shift transitioning smoothly from neighbor"
            image_dir = "Art-directed architectural/material plate cropped for both desktop and mobile"
            scroll_beh = "continuous-scroll-scrubbed" if scroll_mode == "continuous-scroll-scrubbed" and not is_quiet_page else ("viewport-triggered" if motion_level != "none" and not is_quiet_page else "static")
            text_sync = "Reversible scroll-progress text mask synced with sticky/changing image" if scroll_beh == "continuous-scroll-scrubbed" else ("One-shot reveal on entry" if scroll_beh == "viewport-triggered" else "Static")
            interaction = "Scroll-linked reading rhythm; calm link underline hover" if scroll_beh != "static" else "Static readable copy; calm link underline"
            use_3d = False
            verify = "Sample forward AND reverse scroll at 0%, 50%, 100%; verify JS-off and reduced motion"
        if motion_level == "none" or is_quiet_page and role != "closing":
            if motion_level == "none":
                interaction = "Static content; immediate state changes"
                scroll_beh = "static"
                text_sync = "Static"
                use_3d = False
        traits = _reference_traits_for_role(references, role)
        result.append({
            "page": page_route,
            "section": section,
            "role": role,
            "purpose": purpose,
            "focalPoint": focal_point,
            "typographyAndSpacing": typo,
            "backgroundTransition": bg_transition,
            "imageDirection": image_dir,
            "scrollBehavior": scroll_beh,
            "textSynchronization": text_sync,
            "interaction": interaction,
            "use3d": use_3d,
            "supportedBy": sorted({t["referenceId"] for t in traits}) or (ref_ids if ref_ids else ["brief-and-profile"]),
            "referenceTraits": traits,
            "fallback": "Readable static content, keyboard access and touch-friendly layout",
            "verify": verify,
        })
        if idx == 0:
            continue
    return result


def _build_page_experience(
    site_arch: dict[str, Any],
    motion_level: str,
    scroll_mode: str,
    ref_ids: list[str],
    allow_3d: bool,
    references: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    page_plans: list[dict[str, Any]] = []
    for page in site_arch.get("pages") or []:
        route = str(page.get("route") or "/")
        page_plans.append({
            "route": route,
            "title": page.get("title"),
            "primaryAction": page.get("primaryAction"),
            "contentDepth": page.get("contentDepth"),
            "sections": _section_experience(
                page.get("sections") or [],
                motion_level,
                scroll_mode,
                ref_ids,
                allow_3d,
                references=references,
                page_route=route,
            ),
        })
    return page_plans


def _personalize_image_prompt(
    prompt_defaults: dict[str, str],
    query: str,
    brief: dict[str, Any] | None,
    references: dict[str, Any] | None,
) -> dict[str, Any]:
    chosen = (brief or {}).get("chosenDirection") if isinstance(brief, dict) else None
    project = (brief or {}).get("project") if isinstance(brief, dict) else None
    goal = (project or {}).get("goal") or query
    direction_name = (chosen or {}).get("summary") or (chosen or {}).get("id")
    ref_ids: list[str] = []
    observed_cues: list[str] = []
    if isinstance(references, dict):
        for ref in references.get("references") or []:
            if not isinstance(ref, dict):
                continue
            if ref.get("accessStatus") in ("inspected", "partial"):
                if ref.get("id"):
                    ref_ids.append(str(ref["id"]))
                for obs in ref.get("observations") or []:
                    if isinstance(obs, dict) and obs.get("aspect") in ("photography", "art-direction", "color", "layout"):
                        detail = str(obs.get("detail") or "").strip()
                        if detail and len(observed_cues) < 3:
                            observed_cues.append(detail)
    return {
        "aspectRatio": "16:9",
        "dimensions": "1344x756",
        **prompt_defaults,
        "projectContext": goal,
        "selectedDirection": direction_name,
        "referenceIds": ref_ids,
        "observedVisualCues": observed_cues,
        "instruction": "Adapt the subject to the actual brief, selected direction, and inspected reference cues; confirm image rights and authenticity before generation.",
    }


def build_creative_plan(request: dict[str, Any]) -> dict[str, Any]:
    query = str(request.get("query") or "").strip()
    requested_types = request.get("projectTypes") or []
    budget = str(request.get("budget") or "standard")
    allow_paid = bool(request.get("allowPaid", False))
    brief = request.get("brief") if isinstance(request.get("brief"), dict) else None
    references = request.get("references") if isinstance(request.get("references"), dict) else None
    installed_deps = request.get("installedDependencies") or []
    framework = str(request.get("framework") or "html")
    feedback_text = str(request.get("feedback") or "").strip() or None
    consent_for_lessons = request.get("consentForLessons") is True
    compact = request.get("compact") is True
    cache_dir_raw = request.get("cacheDir")
    cache_dir = Path(cache_dir_raw).expanduser().resolve() if isinstance(cache_dir_raw, str) and cache_dir_raw.strip() else None

    ranked_refs = _rank_references(references)
    existing_brand = ((brief or {}).get("project") or {}).get("existingBrand") if isinstance(brief, dict) else None
    obs_digest = [
        {
            "id": ref.get("id"),
            "obs": [str(o.get("detail") or "") for o in (ref.get("observations") or []) if isinstance(o, dict)],
        }
        for ref in ((references or {}).get("references") or [])
        if isinstance(ref, dict)
    ] if isinstance(references, dict) else []
    chosen_dir = (brief or {}).get("chosenDirection") if isinstance(brief, dict) else None
    chosen_id = chosen_dir.get("id") if isinstance(chosen_dir, dict) else None
    matching_dir = next(
        (d for d in ((brief or {}).get("directionsOffered") or []) if isinstance(d, dict) and d.get("id") == chosen_id),
        None,
    ) if isinstance(brief, dict) else None
    cache_source = json.dumps(
        {
            "plannerRevision": 5,
            "q": query,
            "t": requested_types,
            "b": budget,
            "p": allow_paid,
            "framework": framework,
            "feedback": feedback_text,
            "consentForLessons": consent_for_lessons,
            "scopePages": ((brief or {}).get("scope") or {}).get("pages") if isinstance(brief, dict) else None,
            "compact": compact,
            "briefUpdated": (brief or {}).get("updatedAt"),
            "existingBrand": existing_brand,
            "chosenDirection": chosen_dir,
            "matchingDirection": matching_dir,
            "motionPref": (brief or {}).get("motionPreference"),
            "refsUpdated": (references or {}).get("updatedAt"),
            "obs": obs_digest,
            "r": ranked_refs,
        },
        sort_keys=True,
    )
    cache_key = hashlib.sha256(cache_source.encode("utf-8")).hexdigest()[:16]

    if cache_dir is not None:
        cache_file = cache_dir / f"creative-plan-{cache_key}.json"
        if cache_file.is_file():
            try:
                cached = json.loads(cache_file.read_text(encoding="utf-8"))
                if isinstance(cached, dict) and cached.get("cacheKey") == cache_key:
                    cached["cacheStatus"] = "hit"
                    return cached
            except Exception:
                pass

    profile = resolve_project_profile(
        {
            "schemaVersion": 1,
            "query": query or (brief or {}).get("project", {}).get("goal", ""),
            "brief": brief,
            "references": references,
            "projectTypes": requested_types,
        }
    )
    primary_type = (profile.get("projectTypes") or ["custom"])[0]
    prompt_defaults = IMAGE_PROMPT_DEFAULTS.get(primary_type, IMAGE_PROMPT_DEFAULTS["portfolio"])

    recs = recommend_design(
        {
            "schemaVersion": 1,
            "query": query,
            "brief": brief,
            "references": references,
            "projectTypes": requested_types,
            "budget": budget,
            "allowPaid": allow_paid,
            "limit": 2,
        }
    )

    motion_level = (
        (brief or {}).get("motionPreference")
        or profile.get("guidance", {}).get("motion", {}).get("defaultLevel")
        or "standard"
    )
    motion = plan_motion_and_crops(
        {
            "schemaVersion": 1,
            "query": query,
            "projectTypes": profile.get("projectTypes", []),
            "brief": brief,
            "references": references,
            "budget": budget,
        }
    )

    comp = select_components(
        {
            "schemaVersion": 1,
            "query": query,
            "framework": str(request.get("framework") or "html"),
            "brief": brief,
            "references": references,
            "budget": budget,
            "allowPaid": allow_paid,
            "installedDependencies": installed_deps,
            "limit": 3,
        }
    )

    # Explicitly distinguish viewport-triggered vs. continuous scroll-scrubbed effects.
    scroll_mode = (
        "none"
        if motion_level == "none"
        else "continuous-scroll-scrubbed"
        if motion_level in ("standard", "expressive") and budget != "low"
        else "viewport-triggered"
    )

    inspected_ref_ids = [r["id"] for r in ranked_refs if r.get("accessStatus") in ("inspected", "partial") and r.get("id")]
    direction_eval = _evaluate_directions(brief, primary_type, motion_level, budget, bool(inspected_ref_ids))
    three_d_eval = _evaluate_three_d(primary_type, motion_level, budget, framework)
    evidence_stages = _build_reference_evidence_stages(ranked_refs, comp)
    feedback_refinement = _map_feedback(feedback_text, consent_for_lessons)
    sections_list = profile.get("guidance", {}).get("pageStructure", [])
    site_arch = _plan_site_architecture(primary_type, brief, motion_level, sections_list)

    page_experience = _build_page_experience(
        site_arch,
        motion_level,
        scroll_mode,
        inspected_ref_ids,
        bool(three_d_eval["recommended"]),
        references,
    )
    primary_page_sections = page_experience[0]["sections"] if page_experience else []

    plan = {
        "schemaVersion": 1,
        "cacheKey": cache_key,
        "cacheStatus": "miss",
        "query": query,
        "projectTypes": profile.get("projectTypes", []),
        "motionPreference": motion_level,
        "budget": budget,
        "siteArchitecture": site_arch,
        "pageExperience": page_experience,
        "rankedReferences": ranked_refs,
        "referenceEvidenceStages": evidence_stages,
        "directionComparison": direction_eval,
        "threeDEvaluation": three_d_eval,
        "feedbackRefinement": feedback_refinement,
        "composition": {
            "primaryLayout": (recs.get("recommendations", {}).get("layouts") or [{}])[0].get("id"),
            "fullBleedHero": primary_type in ("hospitality", "portfolio", "editorial", "agency"),
            "hierarchy": profile.get("guidance", {}).get("visualHierarchy"),
        },
        "typographyAndColor": {
            "typographyId": (recs.get("recommendations", {}).get("typography") or [{}])[0].get("id"),
            "paletteId": (recs.get("recommendations", {}).get("palettes") or [{}])[0].get("id"),
            "direction": profile.get("guidance", {}).get("typographyAndCopy"),
            "colorGuidance": profile.get("guidance", {}).get("colorAndSpacing"),
        },
        "sections": site_arch["pages"][0]["sections"] if site_arch.get("pages") else sections_list,
        "sectionExperience": primary_page_sections,
        "motionChoreography": {
            "scrollMode": scroll_mode,
            "distinction": "viewport-triggered fires once on entry; continuous-scroll-scrubbed ties opacity/clip-path/transform directly to scroll progress (0..1).",
            "sectionMotion": _section_motion_plan(scroll_mode, motion_level),
            "sequencesCount": len(motion.get("sequences", [])),
            "sequences": motion.get("sequences", [])[:4],
            "reducedMotion": "Render final legible state immediately with transforms/parallax disabled.",
        },
        "components": {
            "selected": [
                {
                    "id": c.get("id"),
                    "name": c.get("name"),
                    "entryType": c.get("entryType"),
                    "category": c.get("category"),
                    "accessTier": (c.get("source") or {}).get("accessTier"),
                    "installCommand": c.get("installCommand"),
                }
                for c in (comp.get("selected") or [])[:4]
            ],
            "deferredCount": len(comp.get("deferred") or []),
            "note": "Catalog selection only — verify live installation and entitlement before claiming integration.",
        },
        "imagePrompt": _personalize_image_prompt(prompt_defaults, query, brief, references),
        "responsiveAndAccessibility": profile.get("guidance", {}).get("responsiveAndAccessibility"),
        "evidenceAndLimits": {
            "precedenceTiers": profile.get("precedenceTiers", []),
            "timingSource": "inferred-default (unless backed by video-frames observations)",
            "assumptions": [
                "No external pages scraped by Python; host agent inspects permitted URLs/screenshots/videos.",
                "Visual fidelity stays UNVERIFIED until rendered screenshots are reviewed.",
            ],
        },
    }
    output = compact_creative_plan(plan) if compact else plan
    if cache_dir is not None:
        try:
            cache_dir.mkdir(parents=True, exist_ok=True)
            cache_file = cache_dir / f"creative-plan-{cache_key}.json"
            cache_file.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")
        except Exception:
            pass
    return output


def compact_creative_plan(plan: dict[str, Any]) -> dict[str, Any]:
    """Keep actionable decisions and evidence limits for low-context sessions."""
    result = dict(plan)
    compact_keys = ("page", "section", "role", "backgroundTransition", "scrollBehavior", "interaction", "use3d", "supportedBy")
    result["sectionExperience"] = [
        {key: item[key] for key in compact_keys if key in item}
        for item in plan.get("sectionExperience", [])
    ]
    result["pageExperience"] = [
        {
            "route": page.get("route"),
            "title": page.get("title"),
            "sections": [
                {key: item[key] for key in compact_keys if key in item}
                for item in (page.get("sections") or [])
            ],
        }
        for page in plan.get("pageExperience", [])
    ]
    if isinstance(plan.get("directionComparison"), dict):
        result["directionComparison"] = {
            "recommendedId": plan["directionComparison"].get("recommendedId"),
            "lockedByBrief": plan["directionComparison"].get("lockedByBrief"),
            "rationale": plan["directionComparison"].get("rationale"),
            "candidates": [
                {"id": c.get("id"), "name": c.get("name"), "totalScore": c.get("totalScore"), "selected": c.get("selected")}
                for c in (plan["directionComparison"].get("candidates") or [])
            ],
        }
    motion = dict(plan["motionChoreography"])
    motion["sequences"] = [
        {key: seq[key] for key in (
            "id", "purpose", "trigger", "targets", "sequence", "duration",
            "easing", "referenceIds", "timingSource", "reducedMotionFallback",
            "touchAlternative", "keyboardAlternative"
        ) if key in seq}
        for seq in motion["sequences"]
    ]
    result["motionChoreography"] = motion
    result["components"] = {
        **plan["components"],
        "selected": [
            {key: c[key] for key in ("id", "name", "category", "accessTier") if key in c}
            for c in plan["components"]["selected"]
        ],
    }
    return result


def main() -> int:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
        if not isinstance(payload, dict):
            raise ValueError("Input JSON must be an object")
        result = build_creative_plan(payload)
        sys.stdout.write(json.dumps(result, indent=2) + "\n")
        return 0
    except Exception as exc:
        sys.stderr.write(f"Error: {exc}\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
