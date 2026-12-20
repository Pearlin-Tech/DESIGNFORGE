"""Unit tests for deterministic motion choreography planning and image crop suitability."""
from __future__ import annotations

import unittest

from tools.design_knowledge import SCHEMA_VERSION
from tools.design_knowledge.motion_plan import check_image_crops, plan_motion_and_crops


class TestMotionPlanAndCrops(unittest.TestCase):
    def test_portfolio_expressive_plan_includes_orbital_text_and_3d_gated_by_budget(self) -> None:
        base = {
            "schemaVersion": SCHEMA_VERSION,
            "projectTypes": ["portfolio"],
            "brief": {"motionPreference": "expressive"},
            "references": {
                "references": [
                    {
                        "id": "ref-shot",
                        "sourceType": "screenshot",
                        "accessStatus": "inspected",
                        "inspectionMethod": "image-read",
                        "governs": ["motion"],
                    }
                ]
            },
        }
        std = plan_motion_and_crops({**base, "performanceBudget": "standard"})
        cats_std = {s["category"] for s in std["sequences"]}
        self.assertIn("circular-orbital-gallery", cats_std)
        self.assertIn("text-mask-stagger", cats_std)
        self.assertIn("selective-3d-scene", cats_std)
        self.assertEqual(std["timingSource"], "inferred-default")

        low = plan_motion_and_crops({**base, "performanceBudget": "low"})
        cats_low = {s["category"] for s in low["sequences"]}
        self.assertNotIn("selective-3d-scene", cats_low)
        for seq in low["sequences"]:
            for key in (
                "purpose",
                "trigger",
                "targets",
                "initialState",
                "finalState",
                "sequence",
                "duration",
                "easing",
                "reducedMotionFallback",
                "touchAlternative",
                "keyboardAlternative",
                "performanceConsiderations",
            ):
                self.assertTrue(seq.get(key), f"Missing {key} on {seq['id']}")

    def test_video_frames_without_timing_values_stays_inferred(self) -> None:
        plan = plan_motion_and_crops(
            {
                "schemaVersion": SCHEMA_VERSION,
                "projectTypes": ["hospitality"],
                "references": {
                    "references": [
                        {
                            "id": "ref-vid-vague",
                            "sourceType": "video",
                            "accessStatus": "inspected",
                            "inspectionMethod": "video-frames",
                            "governs": ["motion", "scroll"],
                            "observations": [
                                {"aspect": "scroll", "detail": "Calm cross-fade between rooms", "confidence": "medium"}
                            ],
                        }
                    ]
                },
            }
        )
        self.assertEqual(plan["timingSource"], "inferred-default")
        self.assertTrue(plan["warnings"])
        pinned = next(s for s in plan["sequences"] if s["category"] == "pinned-scroll-narrative")
        self.assertEqual(pinned["referenceIds"], ["ref-vid-vague"])
        self.assertEqual(pinned["timingSource"], "inferred-default")

    def test_video_frames_with_specific_timing_and_easing_marks_observed(self) -> None:
        plan = plan_motion_and_crops(
            {
                "schemaVersion": SCHEMA_VERSION,
                "projectTypes": ["hospitality"],
                "references": {
                    "references": [
                        {
                            "id": "ref-vid-measured",
                            "sourceType": "video",
                            "accessStatus": "inspected",
                            "inspectionMethod": "video-frames",
                            "governs": ["scroll"],
                            "observations": [
                                {
                                    "aspect": "scroll",
                                    "detail": "Chapter plate cross-fades over 480ms with cubic-bezier(0.25, 0.1, 0.25, 1)",
                                    "confidence": "high",
                                }
                            ],
                        }
                    ]
                },
            }
        )
        self.assertEqual(plan["timingSource"], "observed-video")
        pinned = next(s for s in plan["sequences"] if s["category"] == "pinned-scroll-narrative")
        self.assertEqual(pinned["timingSource"], "observed-video")
        self.assertEqual(pinned["easingSource"], "observed-video")
        self.assertTrue(pinned["observedEvidence"])
        # Hover sequence does NOT govern scroll, so it must stay inferred-default with empty referenceIds
        hover = next(s for s in plan["sequences"] if s["category"] == "hover-press")
        self.assertEqual(hover["timingSource"], "inferred-default")
        self.assertEqual(hover["referenceIds"], [])

    def test_motion_none_returns_only_static_hover_press_entry(self) -> None:
        plan = plan_motion_and_crops(
            {
                "schemaVersion": SCHEMA_VERSION,
                "projectTypes": ["portfolio"],
                "brief": {"motionPreference": "none"},
            }
        )
        self.assertEqual(len(plan["sequences"]), 1)
        self.assertEqual(plan["sequences"][0]["duration"], "0ms")

    def test_image_crop_suitability_flags_heavy_crop_and_intentional_circle(self) -> None:
        crops = check_image_crops(
            [
                {"id": "clean-hero", "aspectRatio": "16:9", "targetRatio": "16:9"},
                {"id": "bad-stretch", "aspectRatio": "4:3", "targetRatio": "21:9"},
                {"id": "circle-plate", "aspectRatio": "16:9", "targetRatio": "1:1", "cropShape": "circle"},
            ]
        )
        by_id = {c["id"]: c for c in crops}
        self.assertEqual(by_id["clean-hero"]["status"], "clean")
        self.assertEqual(by_id["bad-stretch"]["status"], "heavy-crop")
        self.assertEqual(by_id["circle-plate"]["status"], "circular-mask-intentional")


if __name__ == "__main__":
    unittest.main()
