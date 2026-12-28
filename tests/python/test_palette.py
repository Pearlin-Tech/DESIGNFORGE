import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools" / "design_knowledge"))
import palette  # noqa: E402


class PaletteTests(unittest.TestCase):
    def test_every_scheme_mode_and_hue_is_readable(self):
        for hue in range(0, 360, 15):
            for scheme in palette.SCHEMES:
                for mode in palette.MODES:
                    t = palette.theme(hue, scheme, mode)
                    name = t["name"]
                    self.assertGreaterEqual(palette.contrast(t["ground"], t["ink"]), 4.5, name)
                    self.assertGreaterEqual(palette.contrast(t["night"], t["onNight"]), 7, name)
                    self.assertGreaterEqual(palette.contrast(t["accent"], t["onAccent"]), 4.5, name)
                    self.assertGreaterEqual(palette.contrast(t["accent"], t["ground"]), 2.9, name)

    def test_a_brand_colour_drives_the_theme_and_input_is_checked(self):
        first = palette.themes("#0a7d4f")
        self.assertEqual(first, palette.themes("#0a7d4f"))
        self.assertEqual(len(first), 6)
        self.assertLess(abs(palette.hue_of("#0a7d4f") - 155), 15)
        with self.assertRaises(ValueError):
            palette.themes("red")


if __name__ == "__main__":
    unittest.main()
