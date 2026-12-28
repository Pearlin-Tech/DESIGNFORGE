import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools" / "design_knowledge"))
import research  # noqa: E402


def finding(url, aspect="hover"):
    return {"aspect": aspect, "url": url, "observed": "scale on cards", "borrow": "quiet zoom",
            "probe": {"url": url, "fonts": ["Eiko 400"]}}


class ResearchTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        # Findings are remembered for later projects; keep the tests out of the real home folder.
        self.env = mock.patch.dict(os.environ, {"DESIGNFORGE_HOME": self.tmp.name})
        self.env.start()

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def test_plan_gives_sources_for_every_aspect(self):
        result = research.plan(self.root, "portfolio", ["3d", "color"])
        self.assertEqual([t["aspect"] for t in result["tasks"]], ["3d", "color"])
        self.assertTrue(all(t["galleries"] for t in result["tasks"]))
        self.assertTrue(Path(result["probeFile"]).is_file())

    def test_two_live_sites_complete_an_aspect(self):
        research.plan(self.root, "portfolio", ["hover"])
        self.assertFalse(research.add(self.root, finding("https://a.example/"))["complete"])
        done = research.add(self.root, finding("https://b.example/"))
        self.assertTrue(done["complete"])
        self.assertEqual(done["observedFonts"], ["Eiko 400"])

    def test_one_visit_covers_several_aspects(self):
        research.plan(self.root, "portfolio", ["hover", "color"])
        for site in ("https://a.example/", "https://b.example/"):
            research.visit(self.root, site, {"url": site, "fonts": ["Eiko 400"]})
            shared = {"aspects": ["hover", "color"], "url": site, "observed": "x", "borrow": "y"}
            result = research.add(self.root, shared)
        self.assertTrue(result["complete"])

    def test_gallery_pages_and_unmeasured_claims_are_rejected(self):
        with self.assertRaises(ValueError):
            research.add(self.root, finding("https://www.awwwards.com/sites/x"))
        fake = finding("https://a.example/")
        fake["probe"] = {"url": "https://other.example/"}
        with self.assertRaises(ValueError):
            research.add(self.root, fake)


if __name__ == "__main__":
    unittest.main()
