from __future__ import annotations

import json
import subprocess
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from tools.design_knowledge.search import load_catalogs, search_catalogs  # noqa: E402


class TestDesignSearch(unittest.TestCase):
    def test_catalogs_load_with_unique_ids_and_motion_metadata(self) -> None:
        catalogs = load_catalogs()
        self.assertEqual(set(catalogs.keys()), {"typography", "layouts", "palettes", "motion"})
        for domain, entries in catalogs.items():
            self.assertGreaterEqual(len(entries), 4, f"{domain} should have curated entries")
            ids = [entry["id"] for entry in entries]
            self.assertEqual(len(ids), len(set(ids)), f"Duplicate IDs in {domain}")

        required_motion_fields = {
            "effectCategory",
            "frameworks",
            "dependencies",
            "reducedMotionFallback",
            "touchAlternative",
            "source",
            "performanceCost",
            "requiresGpu",
        }
        for entry in catalogs["motion"]:
            self.assertTrue(required_motion_fields.issubset(entry.keys()))
            source = entry["source"]
            self.assertTrue(source["url"].startswith("https://"))
            self.assertIn(source["accessTier"], {"original", "free", "mixed", "paid"})
            self.assertTrue(source["license"])

    def test_hotel_vs_dashboard_produce_distinct_results(self) -> None:
        hotel = search_catalogs(
            {
                "schemaVersion": 1,
                "query": "boutique coastal hotel booking editorial warm",
                "densityPreference": "spacious",
                "motionPreference": "subtle",
                "maxResults": 2,
            }
        )
        dashboard = search_catalogs(
            {
                "schemaVersion": 1,
                "query": "dense saas analytics ops dashboard table metrics",
                "densityPreference": "dense",
                "motionPreference": "none",
                "maxResults": 2,
            }
        )

        self.assertNotEqual(
            hotel["results"]["typography"][0]["id"],
            dashboard["results"]["typography"][0]["id"],
        )
        self.assertNotEqual(
            hotel["results"]["layouts"][0]["id"],
            dashboard["results"]["layouts"][0]["id"],
        )
        self.assertNotEqual(
            hotel["results"]["palettes"][0]["id"],
            dashboard["results"]["palettes"][0]["id"],
        )
        self.assertEqual(hotel["results"]["typography"][0]["id"], "type-editorial-serif-sans")
        self.assertEqual(hotel["results"]["layouts"][0]["id"], "layout-editorial-image-led")
        self.assertEqual(hotel["results"]["palettes"][0]["id"], "palette-coastal-limestone")
        self.assertEqual(dashboard["results"]["typography"][0]["id"], "type-dashboard-tabular-sans")
        self.assertEqual(dashboard["results"]["layouts"][0]["id"], "layout-dense-ops-dashboard")
        self.assertEqual(dashboard["results"]["motion"][0]["id"], "motion-static-restrained")

    def test_deterministic_output_and_effect_category_filtering(self) -> None:
        req = {
            "schemaVersion": 1,
            "query": "hover button interactive react",
            "domains": ["motion"],
            "framework": "nextjs",
            "effectCategory": "hover",
            "motionPreference": "standard",
            "maxResults": 3,
        }
        first = json.dumps(search_catalogs(req), sort_keys=True)
        second = json.dumps(search_catalogs(req), sort_keys=True)
        self.assertEqual(first, second)

        parsed = json.loads(first)
        self.assertEqual(list(parsed["results"].keys()), ["motion"])
        self.assertEqual(parsed["results"]["motion"][0]["effectCategory"], "hover")

    def test_cli_stdin_validation_errors(self) -> None:
        script = REPO_ROOT / "tools" / "design_knowledge" / "search.py"
        bad_payloads = [
            "",
            "{not json",
            json.dumps({"schemaVersion": 2, "query": "hotel"}),
            json.dumps({"schemaVersion": 1, "query": "   "}),
            json.dumps({"schemaVersion": 1, "query": "hotel", "domains": ["unknown"]}),
            json.dumps({"schemaVersion": 1, "query": "hotel", "performanceBudget": "ultra"}),
        ]
        for payload in bad_payloads:
            proc = subprocess.run(
                [sys.executable, str(script)],
                input=payload,
                text=True,
                capture_output=True,
                check=False,
            )
            self.assertNotEqual(proc.returncode, 0, f"Expected failure for {payload!r}")
            err = json.loads(proc.stderr)
            self.assertIn("error", err)


if __name__ == "__main__":
    unittest.main()
