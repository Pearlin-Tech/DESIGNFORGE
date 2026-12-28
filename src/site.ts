import fs from "node:fs";
import path from "node:path";

export interface LinkReport {
  /** Local pages reachable from the entry page, entry first. */
  pages: string[];
  broken: Array<{ page: string; href: string }>;
  /** 3D models in the project with no source and licence recorded in a CREDITS.md. */
  uncredited: string[];
  /** Links that go nowhere: href="#" or a bare mailto:. */
  empty: Array<{ page: string; href: string }>;
}

const MAX_PAGES = 8;
const SKIP_DIRS = new Set(["node_modules", ".git", ".designforge", ".agents", "dist"]);
const HREF_RE = /<a\b[^>]*?\shref\s*=\s*["']([^"']*)["']/gi;

/** A model someone else made needs its source and licence written down before it ships. */
export function uncreditedModels(root: string): string[] {
  const models: string[] = [];
  let credits = "";
  const walk = (dir: string, depth: number): void => {
    if (depth > 3 || models.length > 50) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(full, depth + 1);
      } else if (/\.(?:glb|gltf)$/i.test(entry.name)) models.push(entry.name);
      else if (/^credits\.md$/i.test(entry.name)) credits += fs.readFileSync(full, "utf8");
    }
  };
  walk(path.resolve(root), 0);
  return models.filter((name) => !credits.includes(name));
}

/** Follow the local links of a static site so that every page gets checked, not only the first. */
export function crawlSite(root: string, entry = "index.html"): LinkReport {
  const report: LinkReport = { pages: [], broken: [], empty: [], uncredited: uncreditedModels(root) };
  const queue = [entry];
  const base = path.resolve(root);
  while (queue.length > 0 && report.pages.length < MAX_PAGES) {
    const page = queue.shift()!;
    if (report.pages.includes(page)) continue;
    let html: string;
    try {
      html = fs.readFileSync(path.join(base, page), "utf8");
    } catch {
      continue;
    }
    report.pages.push(page);
    for (const [, raw] of html.matchAll(HREF_RE)) {
      const href = raw!.trim();
      if (href === "#" || /^mailto:\s*$/i.test(href)) {
        report.empty.push({ page, href });
        continue;
      }
      if (!href || href.startsWith("#") || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) continue;
      const file = href.split(/[?#]/)[0]!;
      if (!file) continue;
      const target = path.resolve(base, file.startsWith("/") ? `.${file}` : path.join(path.dirname(page), file));
      if (target !== base && !target.startsWith(base + path.sep)) continue;
      const resolved = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, "index.html") : target;
      if (!fs.existsSync(resolved)) report.broken.push({ page, href });
      else if (/\.html?$/i.test(resolved)) queue.push(path.relative(base, resolved).split(path.sep).join("/"));
    }
  }
  return report;
}
