import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(MODULE_DIR, "..");

export const PYTHON_TOOL_SCRIPTS = {
  search: path.join(REPO_ROOT, "tools", "design_knowledge", "search.py"),
  recommend: path.join(REPO_ROOT, "tools", "design_knowledge", "recommend.py"),
  components: path.join(REPO_ROOT, "tools", "design_knowledge", "components.py"),
  discover: path.join(REPO_ROOT, "tools", "design_knowledge", "discover.py"),
  profiles: path.join(REPO_ROOT, "tools", "design_knowledge", "profiles.py"),
  visualAudit: path.join(REPO_ROOT, "tools", "design_knowledge", "visual_audit.py"),
  motionPlan: path.join(REPO_ROOT, "tools", "design_knowledge", "motion_plan.py"),
  videoAnalyze: path.join(REPO_ROOT, "tools", "design_knowledge", "video_analyze.py"),
  creativePlan: path.join(REPO_ROOT, "tools", "design_knowledge", "creative_plan.py"),
  pipeline: path.join(REPO_ROOT, "tools", "design_knowledge", "pipeline.py"),
  slop: path.join(REPO_ROOT, "tools", "design_knowledge", "slop.py"),
  direct: path.join(REPO_ROOT, "tools", "design_knowledge", "direct.py"),
  scaffold: path.join(REPO_ROOT, "tools", "design_knowledge", "scaffold.py"),
  plan: path.join(REPO_ROOT, "tools", "design_knowledge", "plan.py"),
  palette: path.join(REPO_ROOT, "tools", "design_knowledge", "palette.py"),
  taste: path.join(REPO_ROOT, "tools", "design_knowledge", "taste.py"),
  lessons: path.join(REPO_ROOT, "tools", "design_knowledge", "lessons.py"),
  proof: path.join(REPO_ROOT, "tools", "design_knowledge", "proof.py"),
  research: path.join(REPO_ROOT, "tools", "design_knowledge", "research.py"),
  effects: path.join(REPO_ROOT, "tools", "design_knowledge", "effects.py"),
} as const;

export type DesignKnowledgeTool = keyof typeof PYTHON_TOOL_SCRIPTS;

export interface InvokePythonOptions {
  pythonBin?: string;
  timeoutMs?: number;
}

export function resolvePythonBinary(explicit?: string): string {
  if (explicit && explicit.trim().length > 0) return explicit.trim();
  const envBin = process.env.DESIGNFORGE_PYTHON;
  if (envBin && envBin.trim().length > 0) return envBin.trim();
  return process.platform === "win32" ? "python" : "python3";
}

export function invokeDesignKnowledge(
  tool: DesignKnowledgeTool,
  request: Record<string, unknown>,
  options: InvokePythonOptions = {},
): unknown {
  const scriptPath = PYTHON_TOOL_SCRIPTS[tool];
  if (!fs.existsSync(scriptPath)) {
    throw new Error(`Python design-knowledge script not found at ${scriptPath}`);
  }

  const pythonBin = resolvePythonBinary(options.pythonBin);
  const result = spawnSync(pythonBin, [scriptPath], {
    input: `${JSON.stringify(request)}\n`,
    encoding: "utf8",
    timeout: options.timeoutMs ?? 10_000,
    maxBuffer: 2 * 1024 * 1024,
  });

  if (result.error) {
    const code = (result.error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "EACCES") {
      throw new Error(
        `Python runtime "${pythonBin}" was not found or is not executable. Install Python 3.10+ or pass --python <path>. Core brief, reference, and state commands still work without Python.`,
      );
    }
    throw new Error(
      `Failed to invoke Python design-knowledge tool ("${pythonBin}"): ${result.error.message}. Core brief, reference, and state commands still work without Python.`,
    );
  }

  if (result.status !== 0) {
    const stderrText = (result.stderr ?? "").trim();
    let detail = stderrText || `exit code ${result.status}`;
    if (stderrText) {
      try {
        const parsedErr = JSON.parse(stderrText) as { error?: unknown };
        if (typeof parsedErr.error === "string" && parsedErr.error.length > 0) {
          detail = parsedErr.error;
        }
      } catch {
        // Keep raw stderr diagnostic.
      }
    }
    throw new Error(`Design-knowledge tool "${tool}" failed: ${detail}`);
  }

  const stdoutText = (result.stdout ?? "").trim();
  if (!stdoutText) {
    throw new Error(`Design-knowledge tool "${tool}" returned empty stdout`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stdoutText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Design-knowledge tool "${tool}" returned invalid JSON: ${message}`);
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`Design-knowledge tool "${tool}" returned a non-object JSON payload`);
  }

  return parsed;
}
