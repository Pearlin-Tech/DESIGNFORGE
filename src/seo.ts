import fs from "node:fs";
import path from "node:path";
import { readBrief } from "./brief.js";

export type CheckSeverity = "pass" | "warn" | "fail" | "unverified";

export interface SeoFinding {
  id: string;
  category:
    | "title"
    | "description"
    | "canonical"
    | "headings"
    | "landmarks"
    | "links"
    | "images"
    | "structured-data"
    | "indexability"
    | "content-hygiene"
    | "intent";
  severity: CheckSeverity;
  file: string;
  message: string;
  recommendation?: string;
}

export interface SeoPageReport {
  file: string;
  title: string | null;
  description: string | null;
  canonical: string | null;
  robots: string | null;
  lang: string | null;
  h1Count: number;
  structuredDataCount: number;
  imageCount: number;
  imagesMissingAlt: number;
  internalLinkCount: number;
  brokenInternalLinks: string[];
  findings: SeoFinding[];
}

export interface SeoReport {
  schemaVersion: 1;
  root: string;
  pages: SeoPageReport[];
  robotsTxt: { exists: boolean; hasSitemapHint: boolean };
  sitemapXml: { exists: boolean; urlCount: number };
  summary: {
    pagesChecked: number;
    pass: number;
    warn: number;
    fail: number;
    unverified: number;
  };
  limitations: string[];
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const m = tag.match(re);
  if (!m) return null;
  return (m[1] ?? m[2] ?? m[3] ?? "").trim();
}

function checkHtmlPage(root: string, fileName: string, siteUrl: string | null): SeoPageReport {
  const filePath = path.join(root, fileName);
  const html = fs.readFileSync(filePath, "utf8");
  const findings: SeoFinding[] = [];

  // <html lang="...">
  const htmlTagMatch = html.match(/<html\b[^>]*>/i);
  const lang = htmlTagMatch ? extractAttr(htmlTagMatch[0], "lang") : null;
  if (!lang) {
    findings.push({
      id: "seo-html-lang",
      category: "landmarks",
      severity: "warn",
      file: fileName,
      message: "Missing lang attribute on <html> element.",
      recommendation: 'Add lang="en" (or the page language) to <html>.',
    });
  } else {
    findings.push({
      id: "seo-html-lang",
      category: "landmarks",
      severity: "pass",
      file: fileName,
      message: `Document declares lang="${lang}".`,
    });
  }

  // Viewport
  const hasViewport = /<meta\b[^>]*name\s*=\s*["']viewport["'][^>]*>/i.test(html);
  findings.push({
    id: "seo-viewport",
    category: "landmarks",
    severity: hasViewport ? "pass" : "fail",
    file: fileName,
    message: hasViewport ? "Viewport meta tag present." : "Missing responsive viewport meta tag.",
  });

  // <title>
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]!) : null;
  if (!title) {
    findings.push({
      id: "seo-title",
      category: "title",
      severity: "fail",
      file: fileName,
      message: "Missing or empty <title> element.",
      recommendation: "Add a unique descriptive title (roughly 30-60 characters).",
    });
  } else if (title.length < 15 || title.length > 65) {
    findings.push({
      id: "seo-title",
      category: "title",
      severity: "warn",
      file: fileName,
      message: `<title> length is ${title.length} chars ("${title}"). Aim for ~30-60 characters.`,
    });
  } else {
    findings.push({
      id: "seo-title",
      category: "title",
      severity: "pass",
      file: fileName,
      message: `<title> present (${title.length} chars).`,
    });
  }

  // <meta name="description">
  let description: string | null = null;
  let robots: string | null = null;
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    const name = extractAttr(tag, "name")?.toLowerCase();
    if (name === "description") description = extractAttr(tag, "content");
    if (name === "robots") robots = extractAttr(tag, "content");
  }
  if (!description) {
    findings.push({
      id: "seo-description",
      category: "description",
      severity: "warn",
      file: fileName,
      message: 'Missing <meta name="description">.',
      recommendation: "Add a concise page summary (70-160 characters) matching real page intent.",
    });
  } else if (description.length < 50 || description.length > 165) {
    findings.push({
      id: "seo-description",
      category: "description",
      severity: "warn",
      file: fileName,
      message: `Meta description length is ${description.length} chars. Aim for ~70-160 characters.`,
    });
  } else {
    findings.push({
      id: "seo-description",
      category: "description",
      severity: "pass",
      file: fileName,
      message: `Meta description present (${description.length} chars).`,
    });
  }

  // Indexability
  if (robots && /\bnoindex\b/i.test(robots)) {
    findings.push({
      id: "seo-robots-meta",
      category: "indexability",
      severity: "warn",
      file: fileName,
      message: `Page sets robots="${robots}" (will not be indexed). Confirm this is intentional.`,
    });
  }

  // Canonical
  let canonical: string | null = null;
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of linkTags) {
    const rel = extractAttr(tag, "rel")?.toLowerCase();
    if (rel === "canonical") canonical = extractAttr(tag, "href");
  }
  if (!canonical) {
    findings.push({
      id: "seo-canonical",
      category: "canonical",
      severity: "warn",
      file: fileName,
      message: "Missing canonical URL (<link rel=\"canonical\">). Not fabricated because no production origin was confirmed.",
      recommendation: siteUrl
        ? `Set canonical href to the verified production URL under ${siteUrl}.`
        : "Set canonical href once the real production domain is confirmed.",
    });
  } else if (!/^https?:\/\//i.test(canonical)) {
    findings.push({
      id: "seo-canonical",
      category: "canonical",
      severity: "warn",
      file: fileName,
      message: `Canonical href "${canonical}" is not an absolute http(s) URL.`,
    });
  } else {
    findings.push({
      id: "seo-canonical",
      category: "canonical",
      severity: "pass",
      file: fileName,
      message: `Canonical URL set to ${canonical}.`,
    });
  }

  // Semantic headings
  const headingMatches = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)];
  const levels = headingMatches.map((m) => Number(m[1]));
  const h1Count = levels.filter((lvl) => lvl === 1).length;
  if (h1Count === 0) {
    findings.push({
      id: "seo-h1",
      category: "headings",
      severity: "fail",
      file: fileName,
      message: "No <h1> heading found.",
    });
  } else if (h1Count > 1) {
    findings.push({
      id: "seo-h1",
      category: "headings",
      severity: "warn",
      file: fileName,
      message: `Found ${h1Count} <h1> headings; prefer one clear primary <h1> per page.`,
    });
  } else {
    findings.push({
      id: "seo-h1",
      category: "headings",
      severity: "pass",
      file: fileName,
      message: "Exactly one <h1> heading present.",
    });
  }
  let skipped = false;
  for (let i = 1; i < levels.length; i++) {
    if (levels[i]! - levels[i - 1]! > 1) {
      skipped = true;
      findings.push({
        id: "seo-heading-order",
        category: "headings",
        severity: "warn",
        file: fileName,
        message: `Heading level jumped from <h${levels[i - 1]}> to <h${levels[i]}>.`,
      });
      break;
    }
  }
  if (!skipped && levels.length >= 2) {
    findings.push({
      id: "seo-heading-order",
      category: "headings",
      severity: "pass",
      file: fileName,
      message: "Heading outline does not skip levels.",
    });
  }

  // Landmarks
  const hasMain = /<main\b/i.test(html);
  const hasHeader = /<header\b/i.test(html);
  const hasFooter = /<footer\b/i.test(html);
  findings.push({
    id: "seo-landmarks",
    category: "landmarks",
    severity: hasMain && hasHeader && hasFooter ? "pass" : "warn",
    file: fileName,
    message:
      hasMain && hasHeader && hasFooter
        ? "Semantic <header>, <main>, and <footer> landmarks present."
        : `Missing semantic landmark(s): ${[!hasHeader ? "<header>" : "", !hasMain ? "<main>" : "", !hasFooter ? "<footer>" : ""].filter(Boolean).join(", ")}.`,
  });

  // Images alt text
  const imgTags = html.match(/<img\b[^>]*>/gi) ?? [];
  let imagesMissingAlt = 0;
  for (const tag of imgTags) {
    const alt = extractAttr(tag, "alt");
    if (alt === null || alt.length === 0) imagesMissingAlt++;
  }
  if (imgTags.length > 0) {
    findings.push({
      id: "seo-img-alt",
      category: "images",
      severity: imagesMissingAlt === 0 ? "pass" : "fail",
      file: fileName,
      message:
        imagesMissingAlt === 0
          ? `All ${imgTags.length} <img> element(s) include non-empty alt text.`
          : `${imagesMissingAlt} of ${imgTags.length} <img> element(s) missing alt text.`,
    });
  }

  // Internal links & anchors
  const ids = new Set<string>();
  for (const m of html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
    ids.add(m[1]!);
  }
  const anchorTags = html.match(/<a\b[^>]*>/gi) ?? [];
  let internalLinkCount = 0;
  const brokenInternalLinks: string[] = [];
  for (const tag of anchorTags) {
    const href = extractAttr(tag, "href");
    if (!href || /^(https?:|mailto:|tel:|javascript:)/i.test(href)) continue;
    internalLinkCount++;
    if (href.startsWith("#")) {
      const target = href.slice(1);
      if (target && !ids.has(target)) brokenInternalLinks.push(href);
    } else {
      const cleanRel = href.split("#")[0]!.split("?")[0]!;
      if (cleanRel && !fs.existsSync(path.join(root, cleanRel))) {
        brokenInternalLinks.push(href);
      }
    }
  }
  findings.push({
    id: "seo-internal-links",
    category: "links",
    severity: brokenInternalLinks.length === 0 ? "pass" : "fail",
    file: fileName,
    message:
      brokenInternalLinks.length === 0
        ? `All ${internalLinkCount} internal link(s) resolve cleanly.`
        : `Broken internal link(s): ${brokenInternalLinks.join(", ")}.`,
  });

  // Structured data JSON-LD
  const ldMatches = [
    ...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
  ];
  if (ldMatches.length === 0) {
    findings.push({
      id: "seo-json-ld",
      category: "structured-data",
      severity: "warn",
      file: fileName,
      message: "No JSON-LD structured data present. Add only verified factual schema (never fabricated addresses, ratings, or pricing).",
    });
  } else {
    let invalidCount = 0;
    for (const m of ldMatches) {
      try {
        const parsed = JSON.parse(m[1]!.trim()) as Record<string, unknown>;
        if (!parsed || typeof parsed !== "object" || !parsed["@context"] || !parsed["@type"]) {
          invalidCount++;
        }
      } catch {
        invalidCount++;
      }
    }
    findings.push({
      id: "seo-json-ld",
      category: "structured-data",
      severity: invalidCount === 0 ? "pass" : "fail",
      file: fileName,
      message:
        invalidCount === 0
          ? `${ldMatches.length} valid JSON-LD structured data block(s) found.`
          : `${invalidCount} of ${ldMatches.length} JSON-LD block(s) invalid or missing @context/@type.`,
    });
  }

  // Content hygiene
  if (/lorem ipsum/i.test(html)) {
    findings.push({
      id: "seo-placeholder-copy",
      category: "content-hygiene",
      severity: "fail",
      file: fileName,
      message: 'Placeholder "Lorem ipsum" copy detected.',
    });
  }

  // Brief intent check
  const briefResult = readBrief(root);
  if (briefResult.status === "ok" && briefResult.brief.project.primaryAction) {
    findings.push({
      id: "seo-intent",
      category: "intent",
      severity: "pass",
      file: fileName,
      message: `Primary intent from BRIEF.json: "${briefResult.brief.project.primaryAction}". Confirm title and H1 align with this goal.`,
    });
  }

  return {
    file: fileName,
    title,
    description,
    canonical,
    robots,
    lang,
    h1Count,
    structuredDataCount: ldMatches.length,
    imageCount: imgTags.length,
    imagesMissingAlt,
    internalLinkCount,
    brokenInternalLinks,
    findings,
  };
}

export function runSeoCheck(
  root: string,
  options: { entry?: string; siteUrl?: string } = {},
): SeoReport {
  const htmlFiles = options.entry
    ? [options.entry]
    : fs
        .readdirSync(root, { withFileTypes: true })
        .filter((d) => d.isFile() && d.name.toLowerCase().endsWith(".html"))
        .map((d) => d.name)
        .sort();

  if (htmlFiles.length === 0) {
    throw new Error(`No HTML entry files found at ${root}`);
  }
  for (const f of htmlFiles) {
    if (!fs.existsSync(path.join(root, f))) {
      throw new Error(`HTML entry file not found: ${path.join(root, f)}`);
    }
  }

  const pages = htmlFiles.map((f) => checkHtmlPage(root, f, options.siteUrl ?? null));

  const robotsPath = path.join(root, "robots.txt");
  const robotsExists = fs.existsSync(robotsPath);
  const robotsContent = robotsExists ? fs.readFileSync(robotsPath, "utf8") : "";
  const robotsHasSitemap = /^sitemap:/im.test(robotsContent);

  const sitemapPath = path.join(root, "sitemap.xml");
  const sitemapExists = fs.existsSync(sitemapPath);
  const sitemapContent = sitemapExists ? fs.readFileSync(sitemapPath, "utf8") : "";
  const sitemapUrlCount = (sitemapContent.match(/<loc>/gi) ?? []).length;

  let pass = 0;
  let warn = 0;
  let fail = 0;
  let unverified = 0;
  for (const page of pages) {
    for (const f of page.findings) {
      if (f.severity === "pass") pass++;
      else if (f.severity === "warn") warn++;
      else if (f.severity === "fail") fail++;
      else unverified++;
    }
  }

  return {
    schemaVersion: 1,
    root,
    pages,
    robotsTxt: { exists: robotsExists, hasSitemapHint: robotsHasSitemap },
    sitemapXml: { exists: sitemapExists, urlCount: sitemapUrlCount },
    summary: { pagesChecked: pages.length, pass, warn, fail, unverified },
    limitations: [
      "Static HTML inspection only; does not verify live search indexing, external backlinks, or client-side JS-injected meta tags.",
      "Does not auto-generate fabricated business addresses, ratings, or canonical domains.",
    ],
  };
}
