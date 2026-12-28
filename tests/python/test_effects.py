import sys
import tempfile
import unittest
import os
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools" / "design_knowledge"))
import effects  # noqa: E402
import pipeline  # noqa: E402


os.environ["DESIGNFORGE_HOME"] = tempfile.mkdtemp(prefix="df-test-home-")


class EffectsTests(unittest.TestCase):
    def test_every_catalog_file_exists(self):
        for entry in effects.catalog():
            for name in entry["files"]:
                self.assertTrue((effects.EFFECTS_DIR / name).is_file(), name)

    def test_add_copies_and_never_overwrites_by_default(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.assertIn("designforge-effects/tilt.js", effects.add(root, ["tilt"])["copied"])
            (root / "designforge-effects" / "tilt.js").write_text("mine", encoding="utf-8")
            self.assertIn("designforge-effects/tilt.js", effects.add(root, ["tilt"])["kept"])
            self.assertEqual((root / "designforge-effects" / "tilt.js").read_text(encoding="utf-8"), "mine")

    def test_add_respects_the_question_gate_and_rejects_unknown_ids(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with self.assertRaises(ValueError):
                effects.add(root, ["../x"])
            pipeline.start(root)
            with self.assertRaises(ValueError):
                effects.add(root, ["tilt"])


if __name__ == "__main__":
    unittest.main()
