import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools" / "design_knowledge"))
import direct  # noqa: E402
import scaffold  # noqa: E402
import taste  # noqa: E402

PROMPT = "movie website with 3d and hover effects"


class TasteTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name).resolve()
        self.env = mock.patch.dict(os.environ, {"DESIGNFORGE_HOME": str(self.home), "DESIGNFORGE_SKILL_HOME": str(self.home)})
        self.env.start()

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def project(self, name):
        root = self.home / name
        root.mkdir()
        scaffold.scaffold(root, PROMPT)
        return root

    def test_complaints_become_changes_and_are_remembered(self):
        result = taste.feedback("this looks boring and the text is too small")
        self.assertEqual(result["heard"], ["bolder", "bigger-type"])
        self.assertIn("wants larger text", direct.direct(PROMPT)["taste"])
        self.assertEqual(taste.feedback("fix the login bug")["heard"], [])
        self.assertNotIn("login", taste.store().read_text(encoding="utf-8"))

    def test_an_opposite_wish_cancels(self):
        taste.feedback("too fast")
        taste.feedback("now it is too slow")
        self.assertEqual(direct.direct(PROMPT)["taste"], [])

    def test_effects_the_user_keeps_removing_stop_being_offered(self):
        before = direct.direct(PROMPT)
        self.assertIn("link-preview", [e["id"] for e in before["effects"]])
        for name in ("one", "two"):
            root = self.project(name)
            html = (root / "index.html").read_text(encoding="utf-8")
            (root / "index.html").write_text(html.replace("data-df-preview", "data-old"), encoding="utf-8")
            taste.record_outcome(root, scaffold.MARKS)
            taste.record_outcome(root, scaffold.MARKS)  # passing proof again must not count twice
        self.assertEqual(len(taste.load()["outcomes"]), 2)
        after = direct.direct(PROMPT)
        self.assertNotIn("link-preview", [e["id"] for e in after["effects"]])
        self.assertNotIn(after["look"]["name"], [o["look"] for o in taste.load()["outcomes"].values()])

    def test_saved_references_return_for_the_same_kind_of_site(self):
        taste.add_reference("https://a.example/", "headline crosses the footage", ["film"])
        self.assertEqual(direct.direct(PROMPT)["takeFrom"][0]["url"], "https://a.example/")
        self.assertNotIn("https://a.example/", [c["url"] for c in direct.direct("bakery site")["takeFrom"]])
        with self.assertRaises(ValueError):
            taste.add_reference("file:///etc/passwd", "borrow this idea", [])

    def test_fresh_sites_are_matched_by_the_galleries_own_tags(self):
        entries = [{"url": "https://onepagelove.com/a", "tags": ["video", "animations"], "seenAt": "2026-12-28"},
                   {"url": "https://onepagelove.com/b", "tags": ["curriculum vitae"], "seenAt": "2026-12-28"}]
        (self.home / "fresh.json").write_text(json.dumps({"entries": entries}), encoding="utf-8")
        self.assertEqual([f["url"] for f in direct.direct(PROMPT)["fresh"]], ["https://onepagelove.com/a"])


if __name__ == "__main__":
    unittest.main()
