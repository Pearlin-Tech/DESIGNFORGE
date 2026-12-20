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

    def test_direction_comparison_3d_eval_evidence_stages_and_feedback(self):
        plan = build_creative_plan(
            {
                "query": "expressive creative studio",
                "projectTypes": ["portfolio"],
                "framework": "react",
                "brief": {"motionPreference": "expressive"},
                "feedback": "The hero looks great but later sections feel generic and the 3D scene looks flat",
            }
        )
        self.assertGreaterEqual(len(plan["directionComparison"]["candidates"]), 2)
        self.assertEqual(len(plan["directionComparison"]["criteria"]), 8)
        self.assertTrue(plan["threeDEvaluation"]["recommended"])
        self.assertEqual(plan["threeDEvaluation"]["engine"], "react-three-fiber")
        self.assertEqual(plan["referenceEvidenceStages"]["installedComponents"], [])
        self.assertIn("narrative", plan["feedbackRefinement"]["affectedSections"])
        self.assertIn("spatial-study", plan["feedbackRefinement"]["affectedSections"])
        self.assertFalse(plan["feedbackRefinement"]["reusableLessonCandidate"]["optIn"])
        self.assertIsNone(plan["feedbackRefinement"]["reusableLessonCandidate"]["draft"])

        consented = build_creative_plan(
            {
                "query": "expressive creative studio",
                "projectTypes": ["portfolio"],
                "feedback": "The text reveals feel too fast",
                "consentForLessons": True,
            }
        )
        self.assertTrue(consented["feedbackRefinement"]["reusableLessonCandidate"]["optIn"])
        self.assertIsNotNone(consented["feedbackRefinement"]["reusableLessonCandidate"]["draft"])

    def test_site_architecture_single_vs_multipage_and_cache_invalidation(self):
        with tempfile.TemporaryDirectory() as tmp:
            portfolio = build_creative_plan(
                {"query": "solo design portfolio", "projectTypes": ["portfolio"], "cacheDir": tmp}
            )
            self.assertEqual(portfolio["siteArchitecture"]["structure"], "single-page")

            saas = build_creative_plan(
                {"query": "analytics SaaS platform", "projectTypes": ["saas"], "cacheDir": tmp}
            )
            self.assertEqual(saas["siteArchitecture"]["structure"], "multi-page")
            self.assertGreaterEqual(len(saas["siteArchitecture"]["pages"]), 3)
            self.assertNotEqual(saas["cacheKey"], portfolio["cacheKey"])

            # Explicit multi-page scope invalidates cache even on portfolio type
            multi_port = build_creative_plan(
                {
                    "query": "solo design portfolio",
                    "projectTypes": ["portfolio"],
                    "brief": {"scope": {"pages": ["index.html", "work.html"]}},
                    "cacheDir": tmp,
                }
            )
            self.assertEqual(multi_port["siteArchitecture"]["structure"], "multi-page")
            self.assertNotEqual(multi_port["cacheKey"], portfolio["cacheKey"])

    def test_explicit_pages_override_saas_and_ecommerce_defaults_with_valid_routes(self):
        saas_pages = [
            "index.html",
            "solutions.html",
            "security.html",
            "customers.html",
            "docs.html",
            "privacy.html",
            "contact.html",
            "contact.html",  # duplicate should be reported in constraints
        ]
        saas = build_creative_plan(
            {
                "query": "enterprise compliance SaaS platform",
                "projectTypes": ["saas"],
                "brief": {"scope": {"pages": saas_pages}},
                "references": {
                    "references": [
                        {
                            "id": "ref-site",
                            "sourceType": "url",
                            "accessStatus": "partial",
                            "inspectionMethod": "browser",
                            "governs": ["photography", "layout", "scroll"],
                            "observations": [
                                {"aspect": "photography", "detail": "Full-bleed architectural opening"},
                                {"aspect": "scroll", "detail": "Sticky narrative sequence"},
                            ],
                        }
                    ]
                },
            }
        )
        arch = saas["siteArchitecture"]
        self.assertTrue(arch["explicitPagesApplied"])
        routes = [p["route"] for p in arch["pages"]]
        # All 7 unique explicit pages preserved; default /features and /pricing not injected.
        self.assertEqual(
            routes,
            ["/", "/solutions", "/security", "/customers", "/docs", "/privacy", "/contact"],
        )
        self.assertNotIn("/features", routes)
        self.assertNotIn("/pricing", routes)
        self.assertTrue(any("Deduplicated" in c for c in arch["constraints"]))
        self.assertTrue(any("7 routes" in c for c in arch["constraints"]))

        # Every nav target and user journey route points to a valid planned route.
        valid_set = set(routes)
        for nav in arch["navigation"]:
            self.assertIn(nav["target"], valid_set)
        for journey in arch["userJourneys"]:
            self.assertIn(journey["entry"], valid_set)
            self.assertIn(journey["targetRoute"], valid_set)
            for r in journey["routes"]:
                self.assertIn(r, valid_set)

        # pageExperience covers every planned page and keeps privacy/contact calm.
        exp_routes = [p["route"] for p in saas["pageExperience"]]
        self.assertEqual(exp_routes, routes)
        home_exp = saas["pageExperience"][0]
        self.assertTrue(any(sec.get("referenceTraits") for sec in home_exp["sections"]))
        privacy_exp = next(p for p in saas["pageExperience"] if p["route"] == "/privacy")
        self.assertTrue(all(sec["scrollBehavior"] == "static" for sec in privacy_exp["sections"]))

        # E-commerce explicit single-page override stays single-page and skips default /shop /product.
        ecom = build_creative_plan(
            {
                "query": "limited ceramic drop ecommerce",
                "projectTypes": ["ecommerce"],
                "brief": {"scope": {"pages": ["index.html"]}},
            }
        )
        self.assertEqual(ecom["siteArchitecture"]["structure"], "single-page")
        self.assertEqual([p["route"] for p in ecom["siteArchitecture"]["pages"]], ["/"])
        self.assertTrue(ecom["siteArchitecture"]["explicitPagesApplied"])

    def test_reference_traits_reject_unverified_motion_from_screenshots_and_uninspected_videos(self):
        plan = build_creative_plan(
            {
                "query": "editorial studio portfolio",
                "projectTypes": ["portfolio"],
                "references": {
                    "references": [
                        {
                            "id": "ref-shot",
                            "sourceType": "screenshot",
                            "accessStatus": "inspected",
                            "inspectionMethod": "image-read",
                            "governs": ["photography", "motion", "scroll"],
                            "observations": [
                                {"aspect": "photography", "detail": "Crisp monolith lighting"},
                                {"aspect": "motion", "detail": "Claimed parallax from screenshot"},
                                {"aspect": "scroll", "detail": "Claimed scrub from screenshot"},
                            ],
                        },
                        {
                            "id": "ref-vid-notes",
                            "sourceType": "video",
                            "accessStatus": "partial",
                            "inspectionMethod": "user-notes",
                            "governs": ["motion"],
                            "observations": [
                                {"aspect": "motion", "detail": "User noted smooth reveal"},
                            ],
                        },
                        {
                            "id": "ref-vid-frames",
                            "sourceType": "video",
                            "accessStatus": "inspected",
                            "inspectionMethod": "video-frames",
                            "governs": ["motion"],
                            "observations": [
                                {"aspect": "motion", "detail": "Observed 520ms crossfade"},
                            ],
                        },
                    ]
                },
            }
        )
        all_traits = [
            t
            for page in plan["pageExperience"]
            for sec in page["sections"]
            for t in sec.get("referenceTraits", [])
        ]
        # Screenshot photography is allowed; screenshot motion/scroll and uninspected video motion are excluded.
        self.assertTrue(any(t["referenceId"] == "ref-shot" and t["aspect"] == "photography" and t["evidenceType"] == "observed" for t in all_traits))
        self.assertFalse(any(t["referenceId"] == "ref-shot" and t["aspect"] in ("motion", "scroll") for t in all_traits))
        self.assertFalse(any(t["referenceId"] == "ref-vid-notes" and t["aspect"] == "motion" for t in all_traits))
        self.assertTrue(any(t["referenceId"] == "ref-vid-frames" and t["aspect"] == "motion" and t["evidenceType"] == "observed" for t in all_traits))


if __name__ == "__main__":
    unittest.main()
