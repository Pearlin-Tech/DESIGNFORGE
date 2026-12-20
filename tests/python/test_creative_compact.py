import json
import unittest

from tools.design_knowledge.creative_plan import build_creative_plan


class CompactCreativePlanTests(unittest.TestCase):
    def test_compact_preserves_decisions_and_limits_detail(self):
        request = {"query": "coastal boutique hotel", "projectTypes": ["hospitality"]}
        full = build_creative_plan(request)
        compact = build_creative_plan({**request, "compact": True})
        self.assertEqual(full["composition"], compact["composition"])
        self.assertEqual(full["imagePrompt"], compact["imagePrompt"])
        self.assertEqual(full["motionChoreography"]["scrollMode"], compact["motionChoreography"]["scrollMode"])
        self.assertEqual(full["evidenceAndLimits"], compact["evidenceAndLimits"])
        self.assertLessEqual(len(json.dumps(compact)), len(json.dumps(full)))
        self.assertEqual(compact["imagePrompt"]["projectContext"], request["query"])

    def test_default_remains_full_and_deterministic(self):
        request = {"query": "architecture portfolio"}
        self.assertEqual(build_creative_plan(request), build_creative_plan(request))
