import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, "..", "..");
const SKILLS_ROOT = path.join(REPO_ROOT, ".agents", "skills");

const SKILL_SPECS = [
  { name: "forge-3d", references: [] },
  { name: "forge-color", references: [] },
  { name: "forge-plan", references: ["references/roles.md"] },
  { name: "forge-remix", references: [] },
  { name: "forge-scout", references: [] },
  {
    name: "designforge",
    references: [
      "references/workflow.md",
      "references/verification.md",
      "references/commands.md",
      "references/full-workflow.md",
      "references/lean-build.md",
    ],
  },
  {
    name: "forge-brief",
    references: ["references/directions.md"],
  },
  {
    name: "forge-reference",
    references: ["references/extraction.md"],
  },
  {
    name: "forge-system",
    references: ["references/tokens.md"],
  },
  {
    name: "forge-components",
    references: ["references/registry.md"],
  },
  {
    name: "forge-motion",
    references: ["references/motion-rules.md"],
  },
  {
    name: "forge-assets",
    references: ["references/asset-schema.md"],
  },
  {
    name: "forge-verify",
    references: ["references/checklist.md"],
  },
  {
    name: "forge-review",
    references: ["references/rubric.md"],
  },
  {
    name: "forge-seo",
    references: ["references/seo-checklist.md"],
  },
] as const;

const PORTABLE_FRONTMATTER_KEYS = new Set([
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
]);

function parseFrontmatter(markdown: string): { keys: string[]; fields: Map<string, string>; body: string } {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  assert.ok(match, "SKILL.md must start with YAML frontmatter delimited by ---");
  const rawYaml = match[1]!;
  const body = match[2]!;

  const keys: string[] = [];
  const fields = new Map<string, string>();
  const lines = rawYaml.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.trim() === "" || line.startsWith(" ") || line.startsWith("\t")) continue;
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    assert.ok(kv, `Invalid top-level frontmatter line: "${line}"`);
    const key = kv[1]!;
    const rest = kv[2]!.trim();
    keys.push(key);

    if (rest === ">-" || rest === ">" || rest === "|-" || rest === "|") {
      const blockLines: string[] = [];
      while (i + 1 < lines.length && (lines[i + 1]!.startsWith(" ") || lines[i + 1]!.trim() === "")) {
        i++;
        blockLines.push(lines[i]!.trim());
      }
      fields.set(key, blockLines.join(" ").trim());
    } else {
      fields.set(key, rest.replace(/^["']|["']$/g, ""));
    }
  }

  return { keys, fields, body };
}

function extractRelativeMarkdownLinks(markdown: string): string[] {
  const links: string[] = [];
  const re = /\[[^\]]*\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown)) !== null) {
    const target = m[1]!.split("#")[0]!.trim();
    if (!target || /^(https?:|mailto:|file:)/.test(target)) continue;
    links.push(target);
  }
  return links;
}

describe("DESIGNFORGE skills", () => {
  it("contains all ten skills with expected reference files", () => {
    for (const spec of SKILL_SPECS) {
      const skillDir = path.join(SKILLS_ROOT, spec.name);
      assert.equal(fs.existsSync(path.join(skillDir, "SKILL.md")), true, `Missing ${spec.name}/SKILL.md`);
      for (const ref of spec.references) {
        assert.equal(fs.existsSync(path.join(skillDir, ref)), true, `Missing ${spec.name}/${ref}`);
      }
    }
  });

  it("uses valid, portable Agent Skills frontmatter for every skill", () => {
    for (const spec of SKILL_SPECS) {
      const skillMd = path.join(SKILLS_ROOT, spec.name, "SKILL.md");
      const { keys, fields } = parseFrontmatter(fs.readFileSync(skillMd, "utf8"));

      for (const key of keys) {
        assert.equal(
          PORTABLE_FRONTMATTER_KEYS.has(key),
          true,
          `Non-portable frontmatter key "${key}" found in ${spec.name}/SKILL.md`,
        );
      }

      const name = fields.get("name");
      assert.equal(name, spec.name);
      assert.match(name!, /^[a-z0-9-]+$/);
      assert.ok(name!.length <= 64);

      const description = fields.get("description") ?? "";
      assert.ok(description.length > 0, `${spec.name} description must not be empty`);
      assert.ok(description.length <= 1024, `${spec.name} description exceeds 1024 chars`);
    }
  });

  it("keeps every SKILL.md concise and resolves all relative links across files", () => {
    for (const spec of SKILL_SPECS) {
      const skillDir = path.join(SKILLS_ROOT, spec.name);
      const skillMd = path.join(skillDir, "SKILL.md");
      const skillContent = fs.readFileSync(skillMd, "utf8");
      const lineCount = skillContent.split(/\r?\n/).length;
      assert.ok(lineCount <= 150, `${spec.name}/SKILL.md exceeds 150 lines (${lineCount})`);

      const filesToCheck = [skillMd, ...spec.references.map((r) => path.join(skillDir, r))];
      for (const file of filesToCheck) {
        const content = fs.readFileSync(file, "utf8");
        assert.ok(content.trim().length > 0, `${file} must not be empty`);
        for (const link of extractRelativeMarkdownLinks(content)) {
          const resolved = path.resolve(path.dirname(file), link);
          assert.equal(
            fs.existsSync(resolved),
            true,
            `Broken relative link "${link}" in ${path.relative(REPO_ROOT, file)}`,
          );
        }
      }
    }
  });

  it("wires designforge router to forge-brief, forge-reference, and real CLI commands", () => {
    const dfDir = path.join(SKILLS_ROOT, "designforge");
    // Commands and the long workflow live in references/ so activating the skill stays cheap.
    const dfSkill = ["SKILL.md", "references/commands.md", "references/full-workflow.md"]
      .map((file) => fs.readFileSync(path.join(dfDir, file), "utf8"))
      .join("\n");
    const workflow = fs.readFileSync(path.join(dfDir, "references", "workflow.md"), "utf8");
    const verification = fs.readFileSync(path.join(dfDir, "references", "verification.md"), "utf8");
    const briefSkill = fs.readFileSync(path.join(SKILLS_ROOT, "forge-brief", "SKILL.md"), "utf8");
    const briefRef = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-brief", "references", "directions.md"),
      "utf8",
    );
    const refSkill = fs.readFileSync(path.join(SKILLS_ROOT, "forge-reference", "SKILL.md"), "utf8");
    const refRef = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-reference", "references", "extraction.md"),
      "utf8",
    );

    // Relative CLI path resolves to compiled dist/cli.js for every skill
    for (const spec of SKILL_SPECS) {
      const resolvedCli = path.resolve(SKILLS_ROOT, spec.name, "../../../dist/cli.js");
      assert.equal(resolvedCli, path.join(REPO_ROOT, "dist", "cli.js"));
      assert.equal(fs.existsSync(resolvedCli), true);
    }

    // Main router references all real CLI subcommands and both specialists
    assert.match(dfSkill, /inspect --root/);
    assert.match(dfSkill, /init --root/);
    assert.match(dfSkill, /state get --root/);
    assert.match(dfSkill, /state update --root .* --file/);
    assert.match(dfSkill, /brief get --root/);
    assert.match(dfSkill, /brief update --root .* --file/);
    assert.match(dfSkill, /reference get --root/);
    assert.match(dfSkill, /reference update --root .* --file/);
    assert.match(dfSkill, /design search/);
    assert.match(dfSkill, /design recommend/);
    assert.match(dfSkill, /system get --root/);
    assert.match(dfSkill, /system update --root .* --file/);
    assert.match(dfSkill, /system css --root/);
    assert.match(dfSkill, /components select --root/);
    assert.match(dfSkill, /reference discover/);
    assert.match(dfSkill, /assets get --root/);
    assert.match(dfSkill, /assets update --root .* --file/);
    assert.match(dfSkill, /review code --root/);
    assert.match(dfSkill, /seo check --root/);
    assert.match(dfSkill, /verify browser --root/);
    assert.match(dfSkill, /verify lighthouse --root/);
    assert.match(dfSkill, /reference compare --root/);
    assert.match(dfSkill, /metrics summary --root/);
    assert.match(dfSkill, /\.\.\/forge-reference\/SKILL\.md/);
    assert.match(dfSkill, /\.\.\/forge-brief\/SKILL\.md/);
    assert.match(dfSkill, /\.\.\/forge-system\/SKILL\.md/);
    assert.match(dfSkill, /\.\.\/forge-components\/SKILL\.md/);
    assert.match(dfSkill, /\.\.\/forge-motion\/SKILL\.md/);
    assert.match(dfSkill, /\.\.\/forge-assets\/SKILL\.md/);
    assert.match(dfSkill, /\.\.\/forge-review\/SKILL\.md/);
    assert.match(dfSkill, /\.\.\/forge-seo\/SKILL\.md/);
    assert.match(dfSkill, /\.\.\/forge-verify\/SKILL\.md/);

    // Workflow & verification invariants
    assert.match(workflow, /REFERENCES\.json/);
    assert.match(workflow, /BRIEF\.json/);
    assert.match(workflow, /design recommend/);
    assert.match(workflow, /schemaVersion/);
    assert.match(workflow, /pending.*in_progress/);
    assert.match(verification, /PASS/);
    assert.match(verification, /UNVERIFIED/);
    assert.match(verification, /at least one/i);

    // Specialist skill invariants
    assert.match(briefSkill, /brief get/);
    assert.match(briefSkill, /brief update/);
    assert.match(briefRef, /selectedBy/);
    assert.match(briefRef, /confirmed/);
    assert.match(refSkill, /reference get/);
    assert.match(refSkill, /reference update/);
    assert.match(refRef, /inspectionMethod/);
    assert.match(refRef, /unavailable/);

    const sysSkill = fs.readFileSync(path.join(SKILLS_ROOT, "forge-system", "SKILL.md"), "utf8");
    const sysRef = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-system", "references", "tokens.md"),
      "utf8",
    );
    assert.match(sysSkill, /system get/);
    assert.match(sysSkill, /system update/);
    assert.match(sysSkill, /system css/);
    assert.match(sysRef, /observed-video/);
    assert.match(sysRef, /prefers-reduced-motion/);

    const compSkill = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-components", "SKILL.md"),
      "utf8",
    );
    const compRef = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-components", "references", "registry.md"),
      "utf8",
    );
    const motionSkill = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-motion", "SKILL.md"),
      "utf8",
    );
    const motionRef = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-motion", "references", "motion-rules.md"),
      "utf8",
    );
    assert.match(compSkill, /components select/);
    assert.match(compRef, /verified_component/);
    assert.match(compRef, /source_pointer/);
    assert.match(motionSkill, /prefers-reduced-motion/);
    assert.match(motionRef, /transition: all/);

    const assetsSkill = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-assets", "SKILL.md"),
      "utf8",
    );
    const assetsRef = fs.readFileSync(
      path.join(SKILLS_ROOT, "forge-assets", "references", "asset-schema.md"),
      "utf8",
    );
    assert.match(assetsSkill, /assets get/);
    assert.match(assetsSkill, /assets update/);
    assert.match(assetsRef, /depictsRealSubject/);
  });
});
