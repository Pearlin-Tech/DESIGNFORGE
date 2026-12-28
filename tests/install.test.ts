import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

const CLI = path.resolve(process.cwd(), "dist", "cli.js");

function runCli(args: string[], cwd?: string): { status: number; stdout: string; stderr: string } {
  try {
    const stdout = execFileSync(process.execPath, [CLI, ...args], {
      cwd: cwd ?? process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return {
      status: e.status ?? 1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? "",
    };
  }
}

describe("DESIGNFORGE CLI — install", () => {
  it("bundles standalone runtime in copy mode, preserves user skills, and skips on repeat run", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-install-test-"));
    try {
      // Seed an existing custom user skill in Claude dir
      const customSkill = path.join(tmp, ".claude", "skills", "my-custom-skill");
      fs.mkdirSync(customSkill, { recursive: true });
      fs.writeFileSync(path.join(customSkill, "SKILL.md"), "# User skill\n", "utf8");

      const first = runCli(["install", "--target", tmp, "--mode", "copy", "--hosts", "claude"]);
      assert.equal(first.status, 0, first.stderr);
      const report1 = JSON.parse(first.stdout);
      assert.equal(report1.mode, "copy");
      assert.equal(report1.skillsCount, 16);
      assert.equal(fs.existsSync(path.join(tmp, ".claude", "agents", "creative-director.md")), true);
      assert.equal(report1.runtime.mode, "bundled");
      assert.deepEqual(Object.keys(report1.hosts), ["claude"]);
      assert.equal(fs.existsSync(path.join(tmp, ".agents", "skills")), false);
      assert.equal(fs.existsSync(path.join(tmp, ".cursor", "skills")), false);
      assert.equal(fs.existsSync(path.join(tmp, ".designforge", "runtime", "dist", "cli.js")), true);
      assert.equal(fs.existsSync(path.join(tmp, ".designforge", "runtime", "data", "design", "layouts.json")), true);
      assert.equal(fs.existsSync(path.join(tmp, ".designforge", "runtime", "tools", "design_knowledge", "creative_plan.py")), true);
      assert.equal(fs.existsSync(path.join(tmp, ".designforge", "runtime.json")), true);
      assert.equal(fs.existsSync(path.join(customSkill, "SKILL.md")), true);

      // Repeat install skips existing skills without overwriting
      const second = runCli(["install", "--target", tmp, "--mode", "copy", "--hosts", "claude"]);
      assert.equal(second.status, 0, second.stderr);
      const report2 = JSON.parse(second.stdout);
      assert.deepEqual(report2.hosts.claude.installed, []);
      assert.equal(report2.hosts.claude.skipped.length, 16);
      assert.equal(fs.existsSync(path.join(customSkill, "SKILL.md")), true);

      // Standalone bundled CLI works directly from target project
      const bundledCli = path.join(tmp, ".designforge", "runtime", "dist", "cli.js");
      const inspectOut = execFileSync(process.execPath, [bundledCli, "inspect", "--root", tmp], {
        cwd: tmp,
        encoding: "utf8",
      });
      const inspectJson = JSON.parse(inspectOut);
      assert.equal(typeof inspectJson.framework, "string");
      assert.equal(inspectJson.state.exists, false);

      // Missing Python fails gracefully with clear diagnostic while core commands still work
      let pyErr = "";
      try {
        execFileSync(
          process.execPath,
          [bundledCli, "design", "search", "--query", "hotel", "--python", "/nonexistent/python3"],
          { cwd: tmp, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
        );
      } catch (err) {
        pyErr = String((err as { stderr?: string }).stderr ?? "");
      }
      assert.match(pyErr, /Python runtime/i);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("supports dry-run and returns exit code 2 for invalid host or mode", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-install-dry-"));
    try {
      const dry = runCli(["install", "--target", tmp, "--hosts", "cursor", "--dry-run"]);
      assert.equal(dry.status, 0, dry.stderr);
      const report = JSON.parse(dry.stdout);
      assert.equal(report.dryRun, true);
      assert.equal(fs.existsSync(path.join(tmp, ".designforge")), false);
      const missingHost = runCli(["install", "--target", tmp]);
      assert.equal(missingHost.status, 2);
      assert.match(missingHost.stderr, /specify --hosts/);

      const badHost = runCli(["install", "--target", tmp, "--hosts", "unknownhost"]);
      assert.equal(badHost.status, 2);

      const badMode = runCli(["install", "--target", tmp, "--mode", "invalid"]);
      assert.equal(badMode.status, 2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe("DESIGNFORGE CLI — install --hooks", () => {
  it("merges gate hooks once, keeps user hooks, and reports outdated skills", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-hooks-test-"));
    try {
      const settingsPath = path.join(tmp, ".claude", "settings.json");
      fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
      const userHook = { hooks: [{ type: "command", command: "echo mine" }] };
      fs.writeFileSync(settingsPath, JSON.stringify({ model: "x", hooks: { Stop: [userHook] } }), "utf8");

      const args = ["install", "--target", tmp, "--hosts", "claude", "--hooks"];
      const first = runCli(args);
      assert.equal(first.status, 0, first.stderr);
      const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
      assert.equal(settings.model, "x");
      assert.deepEqual(settings.hooks.Stop[0], userHook);
      assert.equal(settings.hooks.Stop.length, 2);

      fs.appendFileSync(path.join(tmp, ".claude", "skills", "forge-brief", "SKILL.md"), "old\n", "utf8");
      const second = JSON.parse(runCli(args).stdout);
      assert.deepEqual(second.hooks.added, []);
      assert.deepEqual(second.hosts.claude.outdated, ["forge-brief"]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("writes nothing when the settings file is not valid JSON", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-hooks-bad-"));
    try {
      fs.mkdirSync(path.join(tmp, ".claude"), { recursive: true });
      fs.writeFileSync(path.join(tmp, ".claude", "settings.json"), "{ nope", "utf8");
      const result = runCli(["install", "--target", tmp, "--hosts", "claude", "--hooks"]);
      assert.equal(result.status, 1);
      assert.equal(fs.existsSync(path.join(tmp, ".claude", "skills")), false);
      assert.equal(fs.existsSync(path.join(tmp, ".designforge")), false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe("DESIGNFORGE CLI — AGENTS.md rules", () => {
  it("adds one marked block for hosts without hooks and keeps the user's text", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-rules-"));
    try {
      const rules = path.join(tmp, "AGENTS.md");
      fs.writeFileSync(rules, "# Mine\n", "utf8");
      const args = ["install", "--target", tmp, "--hosts", "antigravity"];
      assert.equal(runCli(args).status, 0);
      const once = fs.readFileSync(rules, "utf8");
      assert.match(once, /^# Mine\n/);
      assert.match(once, /\.agents\/skills\/designforge\/SKILL\.md/);
      assert.equal(runCli(args).status, 0);
      assert.equal(fs.readFileSync(rules, "utf8"), once);

      // The bundled copy must be able to start a site on its own.
      const cli = path.join(tmp, ".designforge", "runtime", "dist", "cli.js");
      const plan = JSON.parse(
        execFileSync(process.execPath, [cli, "direct", "--query", "make a movie site"], { cwd: tmp, encoding: "utf8" }),
      );
      assert.equal(plan.subject, "film");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("leaves AGENTS.md alone for a Claude-only install", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-rules-claude-"));
    try {
      assert.equal(runCli(["install", "--target", tmp, "--hosts", "claude"]).status, 0);
      assert.equal(fs.existsSync(path.join(tmp, "AGENTS.md")), false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
