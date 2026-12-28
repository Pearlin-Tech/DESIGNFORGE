from __future__ import annotations

import json
import subprocess
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from tools.design_knowledge.discover import discover_references, load_discovery_sources  # noqa: E402


class TestReferenceDiscovery(unittest.TestCase):
    def test_catalog_covers_all_six_platforms_with_terms_and_fallbacks(self) -> None:
        sources = load_discovery_sources()
        platforms = {s["platform"] for s in sources}
        self.assertEqual(
            platforms,
            {"Awwwards", "Recent (formerly Godly)", "Land-book", "Dribbble", "Behance", "Mobbin"},
        )
        for s in sources:
            self.assertTrue(s["url"].startswith("https://"))
            self.assertTrue(s["limitations"])
            self.assertTrue(s["attributionNote"])
            self.assertTrue(s["manualFallback"])

    def test_ranks_hotel_and_portfolio_differently_and_marks_uninspected(self) -> None:
        hotel = discover_references(
            {
                "schemaVersion": 1,
                "industry": "boutique hotel hospitality",
                "audience": "weekend travelers",
                "style": "editorial warm spacious",
                "aspects": ["photography", "art-direction"],
                "maxResults": 3,
            }
        )
        self.assertFalse(hotel["inspected"])
        self.assertEqual(hotel["sources"][0]["id"], "src-awwwards-hotel")
        for s in hotel["sources"]:
            self.assertFalse(s["inspected"])
            self.assertTrue(s["reason"])
            self.assertTrue(s["manualFallback"])

        portfolio = discover_references(
            {
                "schemaVersion": 1,
                "industry": "portfolio creative studio",
                "audience": "design engineers",
                "style": "expressive interactive dark",
                "aspects": ["motion", "scroll", "interaction"],
                "maxResults": 3,
            }
        )
        top_ids = [s["id"] for s in portfolio["sources"]]
        self.assertIn("src-awwwards-portfolio", top_ids)
        self.assertIn("src-godly-web", top_ids)
        self.assertNotEqual(hotel["sources"][0]["id"], portfolio["sources"][0]["id"])

    def test_determinism_and_stdin_errors(self) -> None:
        req = {
            "schemaVersion": 1,
            "industry": "saas dashboard",
            "aspects": ["navigation", "components"],
            "maxResults": 3,
        }
        self.assertEqual(
            json.dumps(discover_references(req), sort_keys=True),
            json.dumps(discover_references(req), sort_keys=True),
        )
        script = REPO_ROOT / "tools" / "design_knowledge" / "discover.py"
        for bad in ("", "{bad", json.dumps({"schemaVersion": 1, "industry": "  "})):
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
