import tempfile
import unittest

from tools.design_knowledge.creative_plan import build_creative_plan


class TestCreativePlan(unittest.TestCase):
    def test_hospitality_vs_portfolio_produce_distinct_compact_plans(self):
        hotel = build_creative_plan(
            {"query": "coastal limestone boutique hotel", "projectTypes": ["hospitality"], "budget": "low"}
        )
        portfolio = build_creative_plan(
            {"query": "expressive dark kinetic portfolio", "projectTypes": ["portfolio"], "budget": "standard"}
        )
        self.assertEqual(hotel["projectTypes"], ["hospitality"])
        self.assertEqual(portfolio["projectTypes"], ["portfolio"])
        self.assertNotEqual(hotel["imagePrompt"]["palette"], portfolio["imagePrompt"]["palette"])
        self.assertEqual(hotel["motionChoreography"]["scrollMode"], "viewport-triggered")
        self.assertEqual(portfolio["motionChoreography"]["scrollMode"], "continuous-scroll-scrubbed")
        self.assertIn("inferred-default", hotel["evidenceAndLimits"]["timingSource"])

    def test_motion_none_disables_scroll_scrubbing(self):
        plan = build_creative_plan(
            {
                "query": "minimalist portfolio",
                "brief": {"motionPreference": "none"},
                "budget": "standard",
            }
        )
        self.assertEqual(plan["motionChoreography"]["scrollMode"], "none")

    def test_persistent_cache_hit_invalidation_and_personalized_image_prompt(self):
        with tempfile.TemporaryDirectory() as tmp:
            req = {
                "query": "coastal limestone hotel",
                "projectTypes": ["hospitality"],
                "cacheDir": tmp,
                "brief": {
                    "project": {"goal": "Private Menorca cliffside house"},
                    "chosenDirection": {"id": "dir-travertine", "summary": "Cinematic Travertine"},
                    "updatedAt": "2026-12-20T05:00:00.000Z",
                },
                "references": {
                    "updatedAt": "2026-12-20T05:00:00.000Z",
                    "references": [
                        {
                            "id": "ref-dwell",
                            "sourceType": "url",
                            "accessStatus": "partial",
                            "inspectionMethod": "browser",
                            "governs": ["photography", "typography"],
                            "observations": [
                                {"aspect": "photography", "detail": "Full-bleed misty golden-hour frame"}
                            ],
                        }
                    ],
                },
            }
            first = build_creative_plan(req)
            self.assertEqual(first["cacheStatus"], "miss")
            self.assertEqual(first["imagePrompt"]["selectedDirection"], "Cinematic Travertine")
            self.assertEqual(first["imagePrompt"]["referenceIds"], ["ref-dwell"])
            self.assertIn("Full-bleed misty golden-hour frame", first["imagePrompt"]["observedVisualCues"])

            second = build_creative_plan(req)
            self.assertEqual(second["cacheStatus"], "hit")
            self.assertEqual(second["cacheKey"], first["cacheKey"])

            changed = dict(req, query="dark expressive portfolio", projectTypes=["portfolio"])
            third = build_creative_plan(changed)
            self.assertEqual(third["cacheStatus"], "miss")
            self.assertNotEqual(third["cacheKey"], first["cacheKey"])

            # Invalidate when reference observations change even without bumping updatedAt.
            obs_changed = {
                **req,
                "references": {
                    "updatedAt": req["references"]["updatedAt"],
                    "references": [
                        {
                            **req["references"]["references"][0],
                            "observations": [{"aspect": "photography", "detail": "Crisp overcast concrete facade"}],
                        }
                    ],
                },
            }
            fourth = build_creative_plan(obs_changed)
            self.assertEqual(fourth["cacheStatus"], "miss")
            self.assertNotEqual(fourth["cacheKey"], first["cacheKey"])

            # Invalidate when brand constraints change even without bumping updatedAt.
            brand_changed = {
                **req,
                "brief": {
                    **req["brief"],
                    "project": {
                        **req["brief"]["project"],
                        "existingBrand": {"preserveColors": True, "preserveFonts": True, "notes": "Locked navy"},
                    },
                },
            }
            fifth = build_creative_plan(brand_changed)
            self.assertEqual(fifth["cacheStatus"], "miss")
            self.assertNotEqual(fifth["cacheKey"], first["cacheKey"])

            # Invalidate when direction details change with the SAME ID and unchanged timestamps.
            same_id_changed = {
                **req,
                "brief": {
                    **req["brief"],
                    "chosenDirection": {"id": "dir-travertine", "summary": "Dark Monolith Travertine"},
                },
            }
            sixth = build_creative_plan(same_id_changed)
            self.assertEqual(sixth["cacheStatus"], "miss")
            self.assertNotEqual(sixth["cacheKey"], first["cacheKey"])


if __name__ == "__main__":
    unittest.main()
