import json
import subprocess
import sys
import unittest
from pathlib import Path

from tools.design_knowledge.visual_audit import audit_design

SCRIPT = Path(__file__).resolve().parents[2] / "tools" / "design_knowledge" / "visual_audit.py"


class VisualAuditTests(unittest.TestCase):
    def test_prompts_are_contextual_and_rendering_is_unverified(self):
        result = audit_design("<h1>Work</h1>", "body { font-family: Inter; transition: all 200ms; }")
        kinds = {item["kind"] for item in result["findings"]}
        self.assertIn("type", kinds)
        self.assertIn("motion-properties", kinds)
        self.assertEqual(result["renderedReview"], "UNVERIFIED")
        self.assertTrue(all("whenItFits" in item for item in result["findings"]))

    def test_empty_input_does_not_claim_visual_pass(self):
        result = audit_design("", "")
        self.assertEqual(result["findings"], [])
        self.assertEqual(result["renderedReview"], "UNVERIFIED")

    def test_visual_patterns_generate_questions(self):
        result = audit_design(
            "<p>Testimonial</p>",
            "a { background: radial-gradient(red, blue); backdrop-filter: blur(4px); grid-template-columns: repeat(3, 1fr); }",
        )
        kinds = {item["kind"] for item in result["findings"]}
        self.assertTrue({"gradient", "glass", "grid", "testimonial"} <= kinds)

    def test_extended_signals_and_reference_linkage(self):
        html = """
        <section>
          <h2>Supercharge your workflow ✨</h2>
          <p>Starter / Team / Enterprise pricing with lorem ipsum placeholder screenshot — one — two — three.</p>
          <ul><li>✓ Fast</li><li>✓ Clean</li><li>✓ Simple</li></ul>
          <div class="wb-dots"></div><pre><code>$ demo</code></pre>
        </section>
        """
        css = """
        .a { color: purple; background: repeating-linear-gradient(45deg, #000, #000 4px, transparent 4px, transparent 8px); border-color: magenta; grid-auto-flow: dense; border-radius: 32px; }
        .x { color: cyan; }
        .b { border-radius: 2rem; }
        .c { border-radius: 28px; }
        .d { border-radius: 24px; }
        .card:hover { transform: scale(1.12); }
        .tile:hover { transform: rotate(4deg); }
        .pill:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.2); }
        """
        refs = {"references": [{"id": "ref-brand", "governs": ["color", "layout", "copy"]}]}
        result = audit_design(html, css, references=refs)
        kinds = {item["kind"] for item in result["findings"]}
        self.assertTrue(
            {
                "rainbow-palette",
                "decorative-stripes",
                "bento-grid",
                "excessive-radius",
                "decorative-symbols",
                "repetitive-checkmarks",
                "generic-terminal-mockup",
                "fake-product-proof",
                "pricing-template",
                "marketing-cliche",
                "excessive-em-dashes",
                "purposeless-hover",
                "repeated-hover-effects",
            }
            <= kinds
        )
        rainbow = next(f for f in result["findings"] if f["kind"] == "rainbow-palette")
        self.assertEqual(rainbow["referenceIds"], ["ref-brand"])

    def test_stdin_json_bridge_mode(self):
        proc = subprocess.run(
            [sys.executable, str(SCRIPT)],
            input=json.dumps({"html": "<h1>Elevate your craft</h1>", "css": ""}),
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        data = json.loads(proc.stdout)
        self.assertEqual(data["renderedReview"], "UNVERIFIED")
        self.assertIn("marketing-cliche", {f["kind"] for f in data["findings"]})


if __name__ == "__main__":
    unittest.main()
