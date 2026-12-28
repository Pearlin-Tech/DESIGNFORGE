import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools" / "design_knowledge"))
import plan  # noqa: E402


def filled(data, scrolls=("pinned-scrub", "horizontal", "reveal", "stack")):
    data["bigIdea"] = "Every section is one hour of the same night at the bakery."
    for page in data["pages"]:
        for i, section in enumerate(page["sections"]):
            section.update({f: f"decided {f}" for f in plan.FIELDS})
            section["scroll"] = scrolls[i % len(scrolls)]
            section["reference"] = {"url": f"https://site{i % 4}.example/", "take": "how the headline crosses the film"}
            section["source"] = {"from": "own"}
    return data


class PlanTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def save(self, data):
        (self.root / plan.PLAN).write_text(json.dumps(data), encoding="utf-8")

    def test_a_new_plan_is_open_and_fails_until_decided(self):
        result = plan.new(self.root, "website for my bakery")
        self.assertGreaterEqual(result["sections"], 8)
        self.assertFalse(plan.check(self.root)["ready"])
        with self.assertRaises(ValueError):
            plan.new(self.root, "again")

    def test_a_decided_varied_plan_passes_and_repetition_does_not(self):
        plan.new(self.root, "website for my bakery")
        self.save(filled(plan.load(self.root)))
        self.assertEqual(plan.check(self.root)["problems"], [])
        self.assertIn("scroll: horizontal", plan.show(self.root)["summary"])
        self.save(filled(plan.load(self.root), scrolls=("reveal",)))
        self.assertTrue(any("same scroll" in p for p in plan.check(self.root)["problems"]))

    def test_copied_code_needs_its_licence(self):
        plan.new(self.root, "movie website")
        data = filled(plan.load(self.root))
        data["pages"][0]["sections"][0]["source"] = {"from": "React Bits", "url": "https://reactbits.dev/x"}
        self.save(data)
        self.assertTrue(any("licence" in p for p in plan.check(self.root)["problems"]))


if __name__ == "__main__":
    unittest.main()
