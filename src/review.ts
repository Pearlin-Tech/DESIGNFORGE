import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export type ReviewSeverity = "error" | "warn" | "info";

export interface ReviewFinding {
  id: string;
  area:
    | "correctness"
    | "accessibility"
    | "styles"
    | "tokens"
    | "motion"
    | "maintainability"
    | "dependencies"
    | "hygiene";
  severity: ReviewSeverity;
  file: string;
  message: string;
  suggestion: string;
}

export interface CodeReviewReport {
  schemaVersion: 1;
  root: string;
  filesScanned: string[];
  dependencyCount: number;
  findings: ReviewFinding[];
  summary: {
    error: number;
    warn: number;
    info: number;
    passed: boolean;
  };
  boundedRepairRule: string;
}

const SCANNABLE_EXTS = new Set([".html", ".css", ".js", ".mjs", ".ts", ".tsx", ".jsx"]);

export function runCodeReview(root: string): CodeReviewReport {
  const findings: ReviewFinding[] = [];
  const entries = fs.readdirSync(root, { withFileTypes: true });
  const files = entries
    .filter((d) => d.isFile() && SCANNABLE_EXTS.has(path.extname(d.name).toLowerCase()))
    .map((d) => d.name)
    .sort();

  const tokensPath = path.join(root, "tokens.css");
  const definedTokens = new Set<string>();
  if (fs.existsSync(tokensPath)) {
    const tokenCss = fs.readFileSync(tokensPath, "utf8");
    for (const m of tokenCss.matchAll(/(--df-[a-z0-9-]+)\s*:/gi)) {
      definedTokens.add(m[1]!);
    }
  }

  for (const name of files) {
    const fullPath = path.join(root, name);
    const ext = path.extname(name).toLowerCase();
    const content = fs.readFileSync(fullPath, "utf8");
    const lineCount = content.split(/\r?\n/).length;

    if (lineCount > 500 && name !== "tokens.css") {
      findings.push({
        id: "rev-large-file",
        area: "maintainability",
        severity: "info",
        file: name,
        message: `File has ${lineCount} lines.`,
        suggestion: "Consider splitting cohesive sections or components if it continues to grow.",
      });
    }

    if (ext === ".js" || ext === ".mjs") {
      const syntax = spawnSync(process.execPath, ["--check", fullPath], {
        encoding: "utf8",
      });
      if (syntax.status !== 0) {
        findings.push({
          id: "rev-js-syntax",
          area: "correctness",
          severity: "error",
          file: name,
          message: `JavaScript syntax error: ${(syntax.stderr || "").trim().slice(0, 240)}`,
          suggestion: "Fix syntax error and rerun review.",
        });
      }
      if (/\bconsole\.log\s*\(/.test(content)) {
        findings.push({
          id: "rev-console-log",
          area: "hygiene",
          severity: "warn",
          file: name,
          message: "Leftover console.log call found.",
          suggestion: "Remove debug console.log calls before shipping.",
        });
      }
      if (/\beval\s*\(|new\s+Function\s*\(/.test(content)) {
        findings.push({
          id: "rev-dynamic-eval",
          area: "correctness",
          severity: "error",
          file: name,
          message: "Unsafe dynamic code evaluation (eval/new Function) detected.",
          suggestion: "Replace with explicit data mapping or standard functions.",
        });
      }
    }

    if (ext === ".css") {
      const openCount = (content.match(/\{/g) ?? []).length;
      const closeCount = (content.match(/\}/g) ?? []).length;
      if (openCount !== closeCount) {
        findings.push({
          id: "rev-css-braces",
          area: "correctness",
          severity: "error",
          file: name,
          message: `Unbalanced CSS braces (${openCount} open vs ${closeCount} close).`,
          suggestion: "Close or remove the mismatched brace and rerun review.",
        });
      }
      if (/transition\s*:\s*all\b/i.test(content)) {
        findings.push({
          id: "rev-transition-all",
          area: "motion",
          severity: "warn",
          file: name,
          message: '"transition: all" detected.',
          suggestion: "List explicit compositor-safe properties (transform, opacity, border-color, color).",
        });
      }
      if (definedTokens.size > 0 && name !== "tokens.css") {
        const missing = new Set<string>();
        for (const m of content.matchAll(/var\(\s*(--df-[a-z0-9-]+)\s*\)/gi)) {
          if (!definedTokens.has(m[1]!)) missing.add(m[1]!);
        }
        if (missing.size > 0) {
          findings.push({
            id: "rev-missing-tokens",
            area: "tokens",
            severity: "error",
            file: name,
            message: `Undefined --df-* token(s): ${[...missing].sort().join(", ")}.`,
            suggestion: "Export updated tokens.css or fix the custom property names.",
          });
        }
      }
      if (name !== "tokens.css" && /animation|transition/i.test(content) && !/prefers-reduced-motion/i.test(content)) {
        findings.push({
          id: "rev-css-prm",
          area: "accessibility",
          severity: "warn",
          file: name,
          message: "CSS uses transitions/animations without a local @media (prefers-reduced-motion: reduce) block.",
          suggestion: "Add a reduced-motion rule (or confirm tokens.css covers every animated property).",
        });
      }
    }

    if (ext === ".html") {
      // Duplicate IDs
      const seenIds = new Set<string>();
      const dupIds = new Set<string>();
      for (const m of content.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
        const id = m[1]!;
        if (seenIds.has(id)) dupIds.add(id);
        seenIds.add(id);
      }
      if (dupIds.size > 0) {
        findings.push({
          id: "rev-duplicate-id",
          area: "correctness",
          severity: "error",
          file: name,
          message: `Duplicate HTML id attribute(s): ${[...dupIds].sort().join(", ")}.`,
          suggestion: "Ensure every id attribute in HTML is unique.",
        });
      }

      // Dialog accessible name
      for (const m of content.matchAll(/<dialog\b[^>]*>/gi)) {
        const tag = m[0];
        if (!/\baria-label(?:ledby)?\s*=/i.test(tag)) {
          findings.push({
            id: "rev-dialog-label",
            area: "accessibility",
            severity: "warn",
            file: name,
            message: "<dialog> element lacks aria-label or aria-labelledby.",
            suggestion: "Label every dialog for screen readers.",
          });
        }
      }

      // Inline styles count
      const inlineStyles = (content.match(/\bstyle\s*=\s*["']/gi) ?? []).length;
      if (inlineStyles > 3) {
        findings.push({
          id: "rev-inline-styles",
          area: "styles",
          severity: "info",
          file: name,
          message: `Found ${inlineStyles} inline style attributes.`,
          suggestion: "Move repeated visual rules into stylesheet classes using --df-* tokens.",
        });
      }

      // Button missing explicit type inside forms
      for (const m of content.matchAll(/<form\b[\s\S]*?<\/form>/gi)) {
        for (const b of m[0].matchAll(/<button\b[^>]*>/gi)) {
          if (!/\btype\s*=/i.test(b[0])) {
            findings.push({
              id: "rev-button-type",
              area: "correctness",
              severity: "warn",
              file: name,
              message: "Button inside <form> lacks explicit type attribute.",
              suggestion: 'Add type="button" or type="submit".',
            });
            break;
          }
        }
      }
    }
  }

  // Package.json dependency check
  let dependencyCount = 0;
  const pkgPath = path.join(root, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
        dependencies?: Record<string, string>;
      };
      const deps = pkg.dependencies && typeof pkg.dependencies === "object" ? Object.keys(pkg.dependencies) : [];
      dependencyCount = deps.length;
      if (dependencyCount > 20) {
        findings.push({
          id: "rev-dep-count",
          area: "dependencies",
          severity: "info",
          file: "package.json",
          message: `${dependencyCount} runtime dependencies declared.`,
          suggestion: "Audit whether all runtime packages are actively used.",
        });
      }
    } catch {
      findings.push({
        id: "rev-pkg-json",
        area: "correctness",
        severity: "error",
        file: "package.json",
        message: "Malformed package.json.",
        suggestion: "Fix JSON syntax in package.json.",
      });
    }
  }

  let error = 0;
  let warn = 0;
  let info = 0;
  for (const f of findings) {
    if (f.severity === "error") error++;
    else if (f.severity === "warn") warn++;
    else info++;
  }

  return {
    schemaVersion: 1,
    root,
    filesScanned: files,
    dependencyCount,
    findings,
    summary: { error, warn, info, passed: error === 0 },
    boundedRepairRule: "Maximum 3 repair rounds per failing error; rerun relevant tests and review after each edit.",
  };
}
