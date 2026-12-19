from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from tools.design_knowledge.recommend import recommend_design  # noqa: E402


class TestDesignRecommend(unittest.TestCase):
    def test_hotel_with_static_reference_and_missing_assets(self) -> None:
        brief = {
            "project": {
                "goal": "Launch a boutique coastal hotel booking website",
                "audience": "Weekend travelers",
                "primaryAction": "Book a room directly",
                "existingBrand": {"preserveColors": False, "preserveFonts": False, "notes": ""},
            },
            "voiceAndTone": ["editorial", "warm", "calm"],
            "motionPreference": "subtle",
            "densityPreference": "spacious",
            "missingAssets": [
                {
                    "id": "asset-rooms",
                    "item": "Room photography",
                    "impact": "Blocks final hero and gallery visuals",
                    "blocking": True,
                }
            ],
        }
        references = {
            "references": [
                {
                    "id": "ref-nav",
                    "sourceType": "screenshot",
                    "governs": ["navigation", "motion"],
                    "accessStatus": "inspected",
                    "inspectionMethod": "image-read",
                    "observations": [
                        {"aspect": "navigation", "detail": "Minimal editorial single-row header"}
                    ],
                }
            ]
        }

        out = recommend_design(
            {
                "schemaVersion": 1,
                "brief": brief,
                "references": references,
                "framework": "nextjs",
                "maxPerDomain": 2,
            }
        )

        self.assertEqual(out["recommendations"]["typography"][0]["id"], "type-editorial-serif-sans")
        self.assertEqual(out["recommendations"]["layouts"][0]["id"], "layout-editorial-image-led")
        self.assertIn("ref-nav", out["recommendations"]["layouts"][0]["referenceIds"])
        self.assertEqual(len(out["missingAssets"]), 1)
        self.assertEqual(out["missingAssets"][0]["id"], "asset-rooms")
        self.assertTrue(
            any(m["motionLevel"] in ("none", "subtle") for m in out["recommendations"]["motion"])
        )
        self.assertEqual(out["unobservedMotion"][0]["status"], "static_reference")
        self.assertIn(
            "restrained-default",
            out["recommendations"]["motion"][0]["observedVsInferred"],
        )

    def test_brand_constraints_override_generic_recommendations(self) -> None:
        brief = {
            "project": {
                "goal": "Refresh analytics dashboard",
                "audience": "Operations analysts",
                "primaryAction": "Review daily alerts",
                "existingBrand": {
                    "preserveColors": True,
                    "preserveFonts": True,
                    "notes": "Strict corporate design system",
                },
            },
            "motionPreference": "none",
            "densityPreference": "dense",
            "missingAssets": [],
        }

        out = recommend_design({"schemaVersion": 1, "brief": brief, "framework": "react"})
        self.assertEqual(out["brandOverrides"]["colors"], "preserve_existing")
        self.assertEqual(out["brandOverrides"]["typography"], "preserve_existing")
        self.assertEqual(out["recommendations"]["palettes"], [])
        self.assertEqual(out["recommendations"]["typography"], [])
        self.assertGreaterEqual(len(out["recommendations"]["layouts"]), 1)
        self.assertTrue(any("preserveColors=true" in w for w in out["warnings"]))
        self.assertTrue(any("preserveFonts=true" in w for w in out["warnings"]))

    def test_hover_video_reference_yields_compatible_candidate_and_touch_alternative(self) -> None:
        references = {
            "references": [
                {
                    "id": "ref-hover-clip",
                    "sourceType": "video",
                    "governs": ["motion", "interaction"],
                    "accessStatus": "inspected",
                    "inspectionMethod": "video-frames",
                    "observations": [
                        {"aspect": "motion", "detail": "Crisp hover button tactile interaction"}
                    ],
                }
            ]
        }

        out = recommend_design(
            {
                "schemaVersion": 1,
                "query": "hover button interactive react cta",
                "references": references,
                "framework": "nextjs",
                "motionPreference": "standard",
                "maxPerDomain": 3,
            }
        )

        motion_recs = out["recommendations"]["motion"]
        self.assertGreaterEqual(len(motion_recs), 1)
        self.assertEqual(out["unobservedMotion"], [])
        hover_match = next(
            (m for m in motion_recs if m["effectCategory"] == "hover"),
            None,
        )
        self.assertIsNotNone(hover_match)
        assert hover_match is not None
        self.assertIn("ref-hover-clip", hover_match["referenceIds"])
        self.assertTrue(hover_match["touchAlternative"])
        self.assertTrue(hover_match["reducedMotionFallback"])
        self.assertIn("aligned-with-observed-reference", hover_match["observedVsInferred"])

    def test_paid_only_and_heavy_webgl_are_deferred_with_free_fallbacks(self) -> None:
        out = recommend_design(
            {
                "schemaVersion": 1,
                "query": "animmaster text pack webgl shader background expressive react",
                "framework": "nextjs",
                "motionPreference": "expressive",
                "performanceBudget": "low",
                "allowPaid": False,
                "maxPerDomain": 3,
            }
        )

        deferred_ids = {item["id"] for item in out["deferredMotion"]}
        self.assertIn("motion-animmaster-text-pack", deferred_ids)
        self.assertIn("motion-reactbits-webgl-background", deferred_ids)
        for deferred in out["deferredMotion"]:
            self.assertIsNotNone(deferred["fallback"])
            self.assertTrue(deferred["fallback"]["id"])

        rec_ids = {item["id"] for item in out["recommendations"]["motion"]}
        self.assertNotIn("motion-animmaster-text-pack", rec_ids)
        self.assertNotIn("motion-reactbits-webgl-background", rec_ids)
        self.assertTrue(
            any(m["motionLevel"] in ("none", "subtle") for m in out["recommendations"]["motion"])
        )

    def test_deterministic_output(self) -> None:
        req = {
            "schemaVersion": 1,
            "query": "coffee roaster editorial warm",
            "framework": "html",
            "motionPreference": "subtle",
            "densityPreference": "spacious",
        }
        self.assertEqual(
            json.dumps(recommend_design(req), sort_keys=True),
            json.dumps(recommend_design(req), sort_keys=True),
        )

    def test_no_motion_and_framework_constraints_are_respected(self) -> None:
        out = recommend_design({
            "schemaVersion": 1,
            "query": "creative studio expressive skiper hover animation",
            "framework": "html",
            "motionPreference": "none",
            "maxPerDomain": 10,
        })
        self.assertTrue(out["recommendations"]["motion"])
        self.assertTrue(all(m["motionLevel"] == "none" for m in out["recommendations"]["motion"]))
        compatible = recommend_design({
            "schemaVersion": 1,
            "query": "creative studio expressive skiper hover animation",
            "framework": "html",
            "motionPreference": "expressive",
            "maxPerDomain": 10,
        })
        self.assertTrue(all("html" in m["frameworks"] for m in compatible["recommendations"]["motion"]))

    def test_rejects_empty_query_without_brief(self) -> None:
        with self.assertRaises(ValueError):
            recommend_design({"schemaVersion": 1})


if __name__ == "__main__":
    unittest.main()
