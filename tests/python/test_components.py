from __future__ import annotations

import json
import subprocess
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from tools.design_knowledge.components import (  # noqa: E402
    COMPONENT_CATEGORIES,
    load_component_catalog,
    select_components,
)


class TestComponentSelection(unittest.TestCase):
    def test_catalog_covers_all_categories_and_distinguishes_entry_types(self) -> None:
        entries = load_component_catalog()
        ids = [e["id"] for e in entries]
        self.assertEqual(len(ids), len(set(ids)))

        categories = {e["category"] for e in entries}
        self.assertEqual(categories, set(COMPONENT_CATEGORIES))

        entry_types = {e["entryType"] for e in entries}
        self.assertEqual(entry_types, {"verified_component", "source_pointer"})

        required = {
            "id",
            "name",
            "entryType",
            "category",
            "motionLevel",
            "frameworks",
            "dependencies",
            "performanceCost",
            "requiresGpu",
            "touchAlternative",
            "reducedMotionFallback",
            "source",
        }
        for entry in entries:
            self.assertTrue(required.issubset(entry.keys()))
            self.assertTrue(entry["source"]["url"].startswith("https://"))
            self.assertIn(entry["source"]["accessTier"], {"original", "free", "mixed", "paid"})
            self.assertTrue(entry["reducedMotionFallback"])
            self.assertTrue(entry["touchAlternative"])

    def test_html_hotel_gets_zero_dep_patterns_and_defers_react_and_paid(self) -> None:
        brief = {
            "project": {
                "goal": "Boutique coastal hotel booking website",
                "audience": "Weekend travelers",
                "primaryAction": "Check room availability",
                "existingBrand": {"preserveColors": False, "preserveFonts": False, "notes": ""},
            },
            "motionPreference": "subtle",
        }
        references = {
            "references": [
                {
                    "id": "ref-header",
                    "sourceType": "screenshot",
                    "governs": ["navigation", "layout", "motion"],
                    "accessStatus": "inspected",
                    "inspectionMethod": "image-read",
                    "observations": [{"aspect": "navigation", "detail": "Single-row header"}],
                }
            ]
        }
        ds = {"motion": {"level": "subtle", "timingSource": "inferred-default"}}

        out = select_components(
            {
                "schemaVersion": 1,
                "brief": brief,
                "references": references,
                "designSystem": ds,
                "framework": "html",
                "performanceBudget": "low",
                "allowPaid": False,
            }
        )

        # Every selected item supports plain html and is free/original
        for cat, items in out["selections"].items():
            self.assertGreaterEqual(len(items), 1, f"Expected fallback for {cat}")
            for item in items:
                self.assertIn("html", item["frameworks"])
                self.assertEqual(item["dependencies"], [])
                self.assertNotEqual(item["source"]["accessTier"], "paid")

        # Static screenshot motion reference must be flagged and never inferred as observed
        self.assertEqual(out["unobservedMotion"][0]["status"], "static_reference")
        self.assertIn("restrained-default", out["selections"]["scroll-reveal"][0]["observedVsInferred"])

        # Paid Animmaster & React components must be deferred with HTML fallbacks
        deferred_ids = {d["id"] for d in out["deferred"]}
        self.assertIn("comp-animmaster-kinetic-text", deferred_ids)
        self.assertIn("comp-reactbits-split-text", deferred_ids)
        self.assertIn("comp-shadcn-button", deferred_ids)
        for d in out["deferred"]:
            self.assertIsNotNone(d["fallback"])

    def test_nextjs_expressive_portfolio_reuses_installed_motion_dep(self) -> None:
        out = select_components(
            {
                "schemaVersion": 1,
                "query": "expressive portfolio headline scroll reveal carousel page transition",
                "framework": "nextjs",
                "installedDependencies": ["motion", "tailwindcss", "clsx", "tailwind-merge"],
                "motionLevel": "standard",
                "performanceBudget": "standard",
                "allowPaid": False,
                "references": {
                    "references": [
                        {
                            "id": "ref-motion-clip",
                            "sourceType": "video",
                            "governs": ["motion", "interaction"],
                            "accessStatus": "inspected",
                            "inspectionMethod": "video-frames",
                            "observations": [{"aspect": "motion", "detail": "Smooth headline blur reveal"}],
                        }
                    ]
                },
            }
        )

        headlines = out["selections"]["animated-headline"]
        self.assertEqual(headlines[0]["id"], "comp-reactbits-blur-text")
        self.assertTrue(headlines[0]["reusesExistingDep"])
        self.assertIn("ref-motion-clip", headlines[0]["referenceIds"])
        self.assertIn("aligned-with-observed-reference", headlines[0]["observedVsInferred"])
        self.assertEqual(out["unobservedMotion"], [])

        transitions = out["selections"]["page-transition"]
        self.assertEqual(transitions[0]["id"], "comp-motion-config-presence")
        self.assertTrue(transitions[0]["reusesExistingDep"])

    def test_motion_none_selects_static_button_and_defers_animations(self) -> None:
        out = select_components(
            {
                "schemaVersion": 1,
                "query": "button headline scroll reveal",
                "framework": "nextjs",
                "motionLevel": "none",
                "performanceBudget": "low",
            }
        )
        self.assertEqual(out["selections"]["button-hover-press"][0]["id"], "comp-static-button-control")
        deferred_ids = {d["id"] for d in out["deferred"]}
        self.assertIn("comp-css-button-feedback", deferred_ids)
        self.assertIn("comp-reactbits-split-text", deferred_ids)
        self.assertIn("comp-reactbits-webgl-pointer", deferred_ids)

    def test_category_filter_determinism_and_stdin_errors(self) -> None:
        req = {
            "schemaVersion": 1,
            "query": "button hover",
            "category": "button-hover-press",
            "framework": "nextjs",
        }
        self.assertEqual(
            json.dumps(select_components(req), sort_keys=True),
            json.dumps(select_components(req), sort_keys=True),
        )
        self.assertEqual(list(select_components(req)["selections"].keys()), ["button-hover-press"])

        script = REPO_ROOT / "tools" / "design_knowledge" / "components.py"
        for bad in ("", "{bad", json.dumps({"schemaVersion": 1, "query": "btn", "category": "nope"})):
            proc = subprocess.run(
                [sys.executable, str(script)],
                input=bad,
                text=True,
                capture_output=True,
                check=False,
            )
            self.assertNotEqual(proc.returncode, 0)
            self.assertIn("error", json.loads(proc.stderr))


if __name__ == "__main__":
    unittest.main()
