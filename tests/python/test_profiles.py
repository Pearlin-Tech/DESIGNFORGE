"""Unit tests for project-aware profiles, precedence tiers, and video/static reference honesty."""

from __future__ import annotations

import json
import subprocess
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from tools.design_knowledge import SCHEMA_VERSION
from tools.design_knowledge.profiles import resolve_project_profile
from tools.design_knowledge.recommend import recommend_design

SCRIPT = REPO_ROOT / "tools" / "design_knowledge" / "profiles.py"


class TestProjectProfiles(unittest.TestCase):
    def test_all_seven_categories_produce_distinct_guidance(self) -> None:
        categories = (
            "portfolio",
            "saas",
            "ecommerce",
            "hospitality",
            "agency",
            "dashboard",
            "editorial",
        )
        hierarchies: set[str] = set()
        for cat in categories:
            res = resolve_project_profile({"schemaVersion": SCHEMA_VERSION, "projectTypes": [cat]})
            self.assertEqual(res["projectTypes"], [cat])
            self.assertFalse(res["isMixed"])
            self.assertFalse(res["isCustom"])
            self.assertTrue(res["guidance"]["userGoals"])
            self.assertTrue(res["guidance"]["primaryActions"])
            self.assertTrue(res["guidance"]["motion"]["scroll"])
            self.assertTrue(res["guidance"]["motion"]["text"])
            self.assertTrue(res["guidance"]["motion"]["container"])
            self.assertTrue(res["guidance"]["motion"]["page"])
            hierarchies.add(res["guidance"]["visualHierarchy"])
        self.assertEqual(len(hierarchies), 7)

    def test_mixed_categories_merge_guidance_and_keep_higher_motion_default(self) -> None:
        res = resolve_project_profile(
            {"schemaVersion": SCHEMA_VERSION, "projectTypes": ["hospitality", "portfolio"]}
        )
        self.assertTrue(res["isMixed"])
        self.assertEqual(res["projectTypes"], ["hospitality", "portfolio"])
        self.assertEqual(res["guidance"]["motion"]["defaultLevel"], "standard")
        self.assertIn("Blend secondary emphasis", res["guidance"]["visualHierarchy"])

    def test_ambiguous_request_returns_custom_with_clarifying_questions(self) -> None:
        res = resolve_project_profile(
            {"schemaVersion": SCHEMA_VERSION, "query": "make something cool and nice"}
        )
        self.assertTrue(res["isCustom"])
        self.assertTrue(res["ambiguous"])
        self.assertGreaterEqual(len(res["clarifyingQuestions"]), 3)

    def test_developer_reference_overrides_generic_and_distinguishes_video_vs_screenshot(self) -> None:
        base_brief = {
            "project": {
                "goal": "Build a creative portfolio website",
                "audience": "Design directors",
                "primaryAction": "View case studies",
                "existingBrand": {"preserveColors": False, "preserveFonts": False, "notes": ""},
            },
            "motionPreference": "standard",
            "densityPreference": "spacious",
            "missingAssets": [],
        }
        static_refs = {
            "references": [
                {
                    "id": "ref-shot",
                    "sourceType": "screenshot",
                    "accessStatus": "inspected",
                    "inspectionMethod": "image-read",
                    "governs": ["typography", "motion"],
                    "observations": [{"aspect": "typography", "detail": "Crisp grotesk", "confidence": "high"}],
                    "unavailable": [],
                }
            ]
        }
        video_refs = {
            "references": [
                {
                    "id": "ref-vid",
                    "sourceType": "video",
                    "accessStatus": "inspected",
                    "inspectionMethod": "video-frames",
                    "governs": ["motion"],
                    "observations": [{"aspect": "motion", "detail": "Scroll reveal stagger", "confidence": "medium"}],
                    "unavailable": [],
                }
            ]
        }

        r_static = recommend_design(
            {
                "schemaVersion": SCHEMA_VERSION,
                "brief": base_brief,
                "references": static_refs,
                "existingDesignFiles": ["styles.css"],
            }
        )
        self.assertEqual(r_static["decisionPrecedence"][0]["tier"], 1)
        self.assertEqual(r_static["decisionPrecedence"][1]["tier"], 2)
        self.assertTrue(r_static["decisionPrecedence"][1]["active"])
        self.assertTrue(r_static["recommendations"]["typography"][0]["overridesGeneric"])
        self.assertEqual(r_static["recommendations"]["typography"][0]["precedenceTier"], 2)
        self.assertIn("no timing inferred", r_static["recommendations"]["motion"][0]["observedVsInferred"])
        self.assertEqual(r_static["unobservedMotion"][0]["status"], "static_reference")

        r_video = recommend_design(
            {
                "schemaVersion": SCHEMA_VERSION,
                "brief": base_brief,
                "references": video_refs,
            }
        )
        self.assertEqual(r_video["unobservedMotion"], [])
        self.assertIn("video-frames inspected", r_video["recommendations"]["motion"][0]["observedVsInferred"])

    def test_cli_stdin_validation_errors(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(SCRIPT)],
            input="{bad json",
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertNotEqual(proc.returncode, 0)
        err = json.loads(proc.stderr)
        self.assertIn("error", err)


if __name__ == "__main__":
    unittest.main()
