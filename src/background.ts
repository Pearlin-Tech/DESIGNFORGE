import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO_ROOT } from "./designKnowledge.js";

/**
 * Work that needs the network but no model: is there a newer version, and which sites did design
 * galleries publish lately. It runs in a detached process, so it costs the agent no time or tokens.
 * Only public files are downloaded; nothing about the user or project is sent.
 */

const PACKAGE = "@pearlin/designforge";
const DAY = 86_400_000;
const VERSION_RE = /^\d+\.\d+\.\d+$/;
const MAX_FEED_BYTES = 1_000_000;

export interface Feed {
  gallery: string;
  url: string;
}

/** Official RSS feeds that tag their entries. Entry pages are followed one at a time, when an agent picks one. */
export const FEEDS: readonly Feed[] = [
  { gallery: "onepagelove.com", url: "https://onepagelove.com/feed" },
  { gallery: "minimal.gallery", url: "https://minimal.gallery/feed/" },
];

export interface FreshEntry {
  url: string;
  tags: string[];
  seenAt: string;
}

export interface UpdateNotice {
  required: true;
  installed: string;
  latest: string;
  tell: string;
  command: string;
}

const homeDir = (): string => process.env.DESIGNFORGE_HOME || path.join(os.homedir(), ".designforge");
const versionFile = (): string => path.join(homeDir(), "version.json");
const freshFile = (): string => path.join(homeDir(), "fresh.json");

export function isOffline(): boolean {
  return process.env.DESIGNFORGE_OFFLINE === "1" || Boolean(process.env.CI) || Boolean(process.env.NODE_TEST_CONTEXT);
}

function readJson(file: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function writeJson(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(value, null, 1)}\n`, "utf8");
  fs.renameSync(temp, file);
}

const isStale = (at: unknown, maxAge: number): boolean => !(typeof at === "string" && Date.now() - Date.parse(at) < maxAge);

async function download(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "designforge" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > MAX_FEED_BYTES) throw new Error("Response too large");
  return text;
}

export function installedVersion(): string {
  return String(readJson(path.join(REPO_ROOT, "package.json")).version ?? "0.0.0");
}

export function isNewer(candidate: string, current: string): boolean {
  if (!VERSION_RE.test(candidate)) return false;
  const a = candidate.split(".").map(Number);
  const b = current.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! > (b[i] ?? 0);
  return false;
}

export async function refreshVersion(): Promise<void> {
  // Written first, so a slow or failing registry is asked once a day and not on every command.
  const known = readJson(versionFile());
  writeJson(versionFile(), { ...known, checkedAt: new Date().toISOString() });
  const latest = (JSON.parse(await download(`https://registry.npmjs.org/${PACKAGE}/latest`)) as { version?: unknown }).version;
  if (typeof latest === "string" && VERSION_RE.test(latest)) {
    writeJson(versionFile(), { checkedAt: new Date().toISOString(), latest });
  }
}

/** What to tell the user when npm has a newer version than the copy that is running. */
export function updateNotice(root: string): UpdateNotice | null {
  const latest = String(readJson(versionFile()).latest ?? "");
  const installed = installedVersion();
  if (!isNewer(latest, installed)) return null;
  const manifest = readJson(path.join(root, ".designforge", "runtime.json"));
  const hosts = Array.isArray(manifest.hosts) ? manifest.hosts.filter((h) => /^[a-z]+$/.test(String(h))) : [];
  const command = [
    `npx --yes ${PACKAGE}@${latest} install`,
    hosts.length > 0 ? `--hosts ${hosts.join(",")}` : "--hosts <antigravity|codex|claude|cursor>",
    ...(manifest.hooks === true ? ["--hooks"] : []),
    "--force",
  ].join(" ");
  return {
    required: true,
    installed,
    latest,
    tell:
      `Before any design work, tell the user: DesignForge ${latest} is out and this project has ${installed}. ` +
      "Ask to update now, and run the command only after they agree. It replaces the DesignForge skill folders; project files stay.",
    command,
  };
}

const unescapeXml = (s: string): string =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;|&#0?38;/g, "&").trim();

/**
 * Keep the entry address and its category words. Titles and descriptions are dropped on purpose:
 * text written by strangers must not reach a model as if it were ours.
 */
export function parseFeed(xml: string, gallery: string, now: string): FreshEntry[] {
  const entries: FreshEntry[] = [];
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const link = unescapeXml(item!.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "");
    let url: URL;
    try {
      url = new URL(link);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || url.hostname.replace(/^www\./, "") !== gallery) continue;
    const tags = [...item!.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/g)]
      .map((m) => unescapeXml(m[1]!).toLowerCase())
      .filter((tag) => /^[a-z0-9 .&()/-]{2,30}$/.test(tag));
    entries.push({ url: `${url.origin}${url.pathname}`, tags: [...new Set(tags)].slice(0, 16), seenAt: now });
  }
  return entries;
}

export async function refreshFresh(): Promise<number> {
  const old = readJson(freshFile());
  const now = new Date().toISOString();
  writeJson(freshFile(), { ...old, checkedAt: now });
  const found = await Promise.all(
    FEEDS.map((feed) => download(feed.url).then((xml) => parseFeed(xml, feed.gallery, now)).catch(() => [])),
  );
  const seen = new Map<string, FreshEntry>();
  const kept = (Array.isArray(old.entries) ? old.entries : []) as FreshEntry[];
  // Earlier entries win, so seenAt stays the day a site was first seen.
  for (const entry of [...kept, ...found.flat()]) if (!seen.has(entry.url)) seen.set(entry.url, entry);
  const entries = [...seen.values()]
    .filter((entry) => !isStale(entry.seenAt, 180 * DAY))
    .sort((a, b) => b.seenAt.localeCompare(a.seenAt))
    .slice(0, 300);
  writeJson(freshFile(), { checkedAt: now, entries });
  return entries.length;
}

export async function runBackground(force = false): Promise<void> {
  if (isOffline()) return;
  await Promise.allSettled([
    force || isStale(readJson(versionFile()).checkedAt, DAY) ? refreshVersion() : null,
    force || isStale(readJson(freshFile()).checkedAt, 3 * DAY) ? refreshFresh() : null,
  ]);
}

/** Start the refresh in its own process when something is due. Never waits, never fails the command. */
export function startBackground(): void {
  if (isOffline()) return;
  if (!isStale(readJson(versionFile()).checkedAt, DAY) && !isStale(readJson(freshFile()).checkedAt, 3 * DAY)) return;
  try {
    const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), "cli.js");
    const child = spawn(process.execPath, [cli, "update", "refresh"], { detached: true, stdio: "ignore", windowsHide: true });
    child.on("error", () => undefined);
    child.unref();
  } catch {
    // A missed refresh is retried by the next command.
  }
}

const SOCIAL_RE =
  /(?:^|\.)(?:x|twitter|facebook|instagram|linkedin|pinterest|tumblr|youtube|threads|bsky|github|google|apple|medium|t)\.(?:com|net|app|co|me)$/;

/** A gallery entry page links to the site it features; return that site. */
export async function liveSiteFrom(entryUrl: string): Promise<string> {
  const gallery = new URL(entryUrl).hostname.replace(/^www\./, "");
  if (!FEEDS.some((feed) => feed.gallery === gallery)) return entryUrl;
  const html = await download(entryUrl);
  for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="(https?:\/\/[^"]+)"/g)) {
    const link = new URL(unescapeXml(href!));
    const host = link.hostname.replace(/^www\./, "");
    if (host === gallery || host.endsWith(`.${gallery}`) || SOCIAL_RE.test(host)) continue;
    link.searchParams.delete("ref");
    return link.href;
  }
  throw new Error(`No live site was found on ${entryUrl}. Open it in a browser tool and use the site it features.`);
}
