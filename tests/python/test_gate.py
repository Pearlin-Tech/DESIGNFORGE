import json
import subprocess
import sys
import tempfile
import unittest
import os
from pathlib import Path

TOOLS = Path(__file__).resolve().parents[2] / "tools" / "design_knowledge"
sys.path.insert(0, str(TOOLS))
import hook  # noqa: E402
import pipeline  # noqa: E402
import slop  # noqa: E402


def answer_all(root: Path, source: str = "user") -> None:
    decisions = [{"id": q["id"], "answer": q["options"][0], "source": source} for q in pipeline.ask("Build a website for my bakery")]
    (root / ".designforge").mkdir(exist_ok=True)
    (root / ".designforge" / "BRIEF.json").write_text(json.dumps({"decisions": decisions}), encoding="utf-8")


os.environ["DESIGNFORGE_HOME"] = tempfile.mkdtemp(prefix="df-test-home-")


class GateTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name).resolve()

    def tearDown(self):
        self.tmp.cleanup()

    def event(self, name, **extra):
        return hook.handle({"hook_event_name": name, **extra}, self.root)

    def write(self, path="index.html"):
        return self.event("PreToolUse", tool_name="Write", tool_input={"file_path": path})

    def test_small_edit_in_untouched_project_is_not_gated(self):
        self.assertIsNone(self.event("UserPromptSubmit", prompt="fix the button spacing"))
        self.assertIsNone(self.write())
        self.assertFalse((self.root / ".designforge").exists())

    def test_build_request_blocks_ui_until_user_answers(self):
        out = self.event("UserPromptSubmit", prompt="Build a website for my bakery")
        self.assertIn("q-primary-action", out["hookSpecificOutput"]["additionalContext"])
        self.assertEqual(self.write()["hookSpecificOutput"]["permissionDecision"], "deny")
        self.assertIsNone(self.write("notes.md"))

    def test_invented_user_answers_are_rejected(self):
        self.event("UserPromptSubmit", prompt="Build a website for my bakery")
        answer_all(self.root)
        self.assertFalse(pipeline.status(self.root)["uiWritesAllowed"])
        self.assertTrue(pipeline.status(self.root)["problems"])

    def test_assumptions_need_delegation(self):
        self.event("UserPromptSubmit", prompt="Build a website for my bakery")
        answer_all(self.root, "assumption")
        self.assertFalse(pipeline.status(self.root)["uiWritesAllowed"])
        self.event("UserPromptSubmit", prompt="you decide, skip research")
        self.assertIsNone(self.write())

    def test_research_is_required_after_the_questions(self):
        self.event("UserPromptSubmit", prompt="Build a website for my bakery, you decide")
        answer_all(self.root, "assumption")
        self.assertEqual(pipeline.status(self.root)["stage"], "research")
        self.assertIn("research", self.write()["hookSpecificOutput"]["permissionDecisionReason"])

    def test_without_hooks_an_honest_assumption_is_accepted(self):
        pipeline.start(self.root, prompt="Build a website for my bakery")
        answer_all(self.root, "assumption")
        self.assertEqual(pipeline.status(self.root)["openQuestions"], [])

    def test_checkpoint_fires_and_resets_on_user_answer(self):
        pipeline.start(self.root, 2, "Build a website for my bakery")
        self.event("UserPromptSubmit", prompt="you pick everything, skip research")
        answer_all(self.root, "assumption")
        for _ in range(2):
            self.event("PostToolUse", tool_name="Edit", tool_input={"file_path": "index.html"})
        self.assertIn("checkpoint", self.write()["hookSpecificOutput"]["permissionDecisionReason"])
        self.event("PostToolUse", tool_name="AskUserQuestion", tool_response={"answers": {"Next?": "Gallery"}})
        self.assertIsNone(self.write())

    def test_stop_blocks_fabricated_claims_once(self):
        pipeline.start(self.root)
        (self.root / "index.html").write_text("<p>Trusted by 10,000+ customers</p>", encoding="utf-8")
        self.event("PostToolUse", tool_name="Write", tool_input={"file_path": "index.html"})
        self.assertIsNone(self.event("Stop", stop_hook_active=True))
        self.assertEqual(self.event("Stop")["decision"], "block")

    def test_slop_accepts_supplied_facts_and_waivers(self):
        (self.root / ".designforge").mkdir()
        (self.root / ".designforge" / "BRIEF.json").write_text('{"note": "40 projects"}', encoding="utf-8")
        page = self.root / "index.html"
        page.write_text("<p>40 projects</p><!-- designforge-allow: cliche-copy --><p>seamless</p>", encoding="utf-8")
        self.assertEqual(slop.scan(self.root)["findings"], [])
        page.write_text('<h1 class="bg-clip-text">Elevate your brand</h1><p>lorem ipsum</p>', encoding="utf-8")
        rules = {f["rule"] for f in slop.scan(self.root)["findings"]}
        self.assertEqual(rules, {"gradient-text", "cliche-copy", "placeholder-text"})

    def test_hook_process_survives_bad_input(self):
        result = subprocess.run([sys.executable, str(TOOLS / "hook.py")], input="not json",
                                capture_output=True, text=True)
        self.assertEqual((result.returncode, result.stdout), (0, ""))


if __name__ == "__main__":
    unittest.main()
