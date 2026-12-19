import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { readReferences, REFERENCES_RELATIVE_PATH } from "./reference.js";
import { STATE_DIR } from "./state.js";

export const ASSETS_FILE = "ASSETS.json";
export const ASSETS_RELATIVE_PATH = `${STATE_DIR}/${ASSETS_FILE}`;
export const ASSETS_SCHEMA_VERSION = 1;

export type AssetStatus = "existing" | "licensed-stock" | "ai-generated" | "missing";
export type AssetSourceType = "user-supplied" | "stock" | "ai-generated" | "pending";

export const ASSET_STATUSES: readonly AssetStatus[] = [
  "existing",
  "licensed-stock",
  "ai-generated",
  "missing",
];
export const ASSET_SOURCE_TYPES: readonly AssetSourceType[] = [
  "user-supplied",
  "stock",
  "ai-generated",
  "pending",
];

export interface ArtDirectionBrief {
  summary: string;
  mood: string;
  avoid: string[];
  providerStrategy: string;
}

export interface VisualAssetEntry {
  id: string;
  slot: string;
  purpose: string;
  subject: string;
  visualConcept?: string;
  composition: string;
  framing?: string;
  lighting: string;
  materials?: string;
  colorPalette?: string[];
  aspectRatio: string;
  crop: string;
  responsiveCrop?: string;
  placement: string;
  altText: string;
  status: AssetStatus;
  sourceType: AssetSourceType;
  locator: string | null;
  license: string;
  attributionNote: string;
  prompt: string | null;
  provenance: string;
  provider?: string;
  depictsRealSubject: boolean;
  referenceIds: string[];
}

export interface DesignForgeAssets {
  schemaVersion: 1;
  artDirection?: ArtDirectionBrief;
  assets: VisualAssetEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AssetCrossFileIssue {
  code: "references_missing" | "references_invalid" | "unresolved_reference";
  message: string;
  referenceId?: string;
}

const ROOT_KEYS = new Set(["schemaVersion", "artDirection", "assets", "createdAt", "updatedAt"]);
const ART_DIRECTION_KEYS = new Set(["summary", "mood", "avoid", "providerStrategy"]);
const ASSET_KEYS = new Set([
  "id",
  "slot",
  "purpose",
  "subject",
  "visualConcept",
  "composition",
  "framing",
  "lighting",
  "materials",
  "colorPalette",
  "aspectRatio",
  "crop",
  "responsiveCrop",
  "placement",
  "altText",
  "status",
  "sourceType",
  "locator",
  "license",
  "attributionNote",
  "prompt",
  "provenance",
  "provider",
  "depictsRealSubject",
  "referenceIds",
]);

const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function getAssetsPath(root: string): string {
  return path.join(root, STATE_DIR, ASSETS_FILE);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkAllowedKeys(
  obj: Record<string, unknown>,
  allowed: Set<string>,
  label: string,
  errors: string[],
): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) errors.push(`${label} contains unknown property "${key}"`);
  }
}

function readNonEmptyString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string {
  const value = obj[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${label}.${key} must be a non-empty string`);
    return "";
  }
  return value;
}

function readNullableString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string | null {
  const value = obj[key];
  if (value === null) return null;
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${label}.${key} must be a non-empty string or null`);
    return null;
  }
  return value;
}

function readBoolean(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): boolean {
  const value = obj[key];
  if (typeof value !== "boolean") {
    errors.push(`${label}.${key} must be a boolean`);
    return false;
  }
  return value;
}

function readStringArray(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string[] {
  const value = obj[key];
  if (!Array.isArray(value)) {
    errors.push(`${label}.${key} must be an array of strings`);
    return [];
  }
  const out: string[] = [];
  for (let i = 0; i < value.length; i++) {
    const item = value[i];
    if (typeof item !== "string" || item.trim().length === 0) {
      errors.push(`${label}.${key}[${i}] must be a non-empty string`);
    } else {
      out.push(item);
    }
  }
  return out;
}

function readTimestamp(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string {
  const value = obj[key];
  if (typeof value !== "string" || !ISO_TIMESTAMP_RE.test(value) || Number.isNaN(Date.parse(value))) {
    errors.push(`${label}.${key} must be a valid ISO-8601 timestamp`);
    return "";
  }
  return value;
}

function readOptionalNonEmptyString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string | undefined {
  if (!(key in obj) || obj[key] === undefined) return undefined;
  const value = obj[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${label}.${key} must be a non-empty string when provided`);
    return undefined;
  }
  return value;
}

function readOptionalStringArray(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string[] | undefined {
  if (!(key in obj) || obj[key] === undefined) return undefined;
  return readStringArray(obj, key, label, errors);
}

export type AssetsValidationResult =
  | { ok: true; value: DesignForgeAssets }
  | { ok: false; errors: string[] };

export function validateAssets(raw: unknown): AssetsValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
    return { ok: false, errors: ["Assets document must be a JSON object"] };
  }
  checkAllowedKeys(raw, ROOT_KEYS, "assets", errors);

  if (raw.schemaVersion !== ASSETS_SCHEMA_VERSION) {
    errors.push(`assets.schemaVersion must be ${ASSETS_SCHEMA_VERSION}`);
  }

  let artDirection: ArtDirectionBrief | undefined;
  if ("artDirection" in raw && raw.artDirection !== undefined) {
    if (!isPlainObject(raw.artDirection)) {
      errors.push("assets.artDirection must be an object when provided");
    } else {
      checkAllowedKeys(raw.artDirection, ART_DIRECTION_KEYS, "assets.artDirection", errors);
      artDirection = {
        summary: readNonEmptyString(raw.artDirection, "summary", "assets.artDirection", errors),
        mood: readNonEmptyString(raw.artDirection, "mood", "assets.artDirection", errors),
        avoid: readStringArray(raw.artDirection, "avoid", "assets.artDirection", errors),
        providerStrategy: readNonEmptyString(
          raw.artDirection,
          "providerStrategy",
          "assets.artDirection",
          errors,
        ),
      };
    }
  }

  const assets: VisualAssetEntry[] = [];
  const ids = new Set<string>();

  if (!Array.isArray(raw.assets)) {
    errors.push("assets.assets must be an array");
  } else {
    for (let i = 0; i < raw.assets.length; i++) {
      const aRaw = raw.assets[i];
      const label = `assets.assets[${i}]`;
      if (!isPlainObject(aRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(aRaw, ASSET_KEYS, label, errors);

      const id = readNonEmptyString(aRaw, "id", label, errors);
      if (id) {
        if (ids.has(id)) errors.push(`${label}.id "${id}" is duplicated`);
        else ids.add(id);
      }

      const statusVal = aRaw.status;
      let status: AssetStatus | null = null;
      if (typeof statusVal !== "string" || !ASSET_STATUSES.includes(statusVal as AssetStatus)) {
        errors.push(`${label}.status must be one of: ${ASSET_STATUSES.join(", ")}`);
      } else {
        status = statusVal as AssetStatus;
      }

      const sourceVal = aRaw.sourceType;
      let sourceType: AssetSourceType | null = null;
      if (
        typeof sourceVal !== "string" ||
        !ASSET_SOURCE_TYPES.includes(sourceVal as AssetSourceType)
      ) {
        errors.push(`${label}.sourceType must be one of: ${ASSET_SOURCE_TYPES.join(", ")}`);
      } else {
        sourceType = sourceVal as AssetSourceType;
      }

      const locator = readNullableString(aRaw, "locator", label, errors);
      const prompt = readNullableString(aRaw, "prompt", label, errors);
      const depictsRealSubject = readBoolean(aRaw, "depictsRealSubject", label, errors);

      // Honesty & provenance invariants
      if (status === "missing") {
        if (locator !== null) {
          errors.push(`${label}.locator must be null when status is "missing"`);
        }
        if (!prompt) {
          errors.push(`${label}.prompt must provide a ready-to-use prompt when status is "missing"`);
        }
      } else if (status === "ai-generated") {
        if (sourceType !== "ai-generated") {
          errors.push(`${label}.sourceType must be "ai-generated" when status is "ai-generated"`);
        }
        if (!locator) {
          errors.push(`${label}.locator is required when status is "ai-generated"`);
        }
        if (!prompt) {
          errors.push(`${label}.prompt is required when status is "ai-generated"`);
        }
        if (depictsRealSubject) {
          errors.push(
            `${label}.depictsRealSubject must be false for "ai-generated" assets (never present AI images as real product or property photos)`,
          );
        }
      } else if (status === "existing" || status === "licensed-stock") {
        if (!locator) {
          errors.push(`${label}.locator is required when status is "${status}"`);
        }
      }

      const visualConcept = readOptionalNonEmptyString(aRaw, "visualConcept", label, errors);
      const framing = readOptionalNonEmptyString(aRaw, "framing", label, errors);
      const materials = readOptionalNonEmptyString(aRaw, "materials", label, errors);
      const colorPalette = readOptionalStringArray(aRaw, "colorPalette", label, errors);
      const responsiveCrop = readOptionalNonEmptyString(aRaw, "responsiveCrop", label, errors);
      const provider = readOptionalNonEmptyString(aRaw, "provider", label, errors);

      assets.push({
        id,
        slot: readNonEmptyString(aRaw, "slot", label, errors),
        purpose: readNonEmptyString(aRaw, "purpose", label, errors),
        subject: readNonEmptyString(aRaw, "subject", label, errors),
        ...(visualConcept !== undefined ? { visualConcept } : {}),
        composition: readNonEmptyString(aRaw, "composition", label, errors),
        ...(framing !== undefined ? { framing } : {}),
        lighting: readNonEmptyString(aRaw, "lighting", label, errors),
        ...(materials !== undefined ? { materials } : {}),
        ...(colorPalette !== undefined ? { colorPalette } : {}),
        aspectRatio: readNonEmptyString(aRaw, "aspectRatio", label, errors),
        crop: readNonEmptyString(aRaw, "crop", label, errors),
        ...(responsiveCrop !== undefined ? { responsiveCrop } : {}),
        placement: readNonEmptyString(aRaw, "placement", label, errors),
        altText: readNonEmptyString(aRaw, "altText", label, errors),
        status: status ?? "missing",
        sourceType: sourceType ?? "pending",
        locator,
        license: readNonEmptyString(aRaw, "license", label, errors),
        attributionNote: readNonEmptyString(aRaw, "attributionNote", label, errors),
        prompt,
        provenance: readNonEmptyString(aRaw, "provenance", label, errors),
        ...(provider !== undefined ? { provider } : {}),
        depictsRealSubject,
        referenceIds: readStringArray(aRaw, "referenceIds", label, errors),
      });
    }
  }

  const createdAt = readTimestamp(raw, "createdAt", "assets", errors);
  const updatedAt = readTimestamp(raw, "updatedAt", "assets", errors);
  if (createdAt && updatedAt && Date.parse(updatedAt) < Date.parse(createdAt)) {
    errors.push("assets.updatedAt must not be earlier than assets.createdAt");
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      schemaVersion: ASSETS_SCHEMA_VERSION,
      ...(artDirection !== undefined ? { artDirection } : {}),
      assets,
      createdAt,
      updatedAt,
    },
  };
}

export function validateAssetsUpdate(
  previous: DesignForgeAssets,
  next: DesignForgeAssets,
): string[] {
  const errors: string[] = [];
  if (next.schemaVersion !== previous.schemaVersion) {
    errors.push(
      `Cannot change assets.schemaVersion from ${previous.schemaVersion} to ${next.schemaVersion}`,
    );
  }
  if (next.createdAt !== previous.createdAt) {
    errors.push("Cannot modify assets.createdAt on update");
  }
  if (Date.parse(next.updatedAt) < Date.parse(previous.updatedAt)) {
    errors.push("assets.updatedAt must not move backward from the existing assets file");
  }
  return errors;
}

export function checkAssetsReferenceLinks(
  root: string,
  doc: DesignForgeAssets,
): AssetCrossFileIssue[] {
  const refIds = new Set<string>();
  for (const asset of doc.assets) {
    for (const id of asset.referenceIds) refIds.add(id);
  }
  if (refIds.size === 0) return [];

  const refsResult = readReferences(root);
  if (refsResult.status === "missing") {
    return [
      {
        code: "references_missing",
        message: `${ASSETS_RELATIVE_PATH} links reference IDs, but ${REFERENCES_RELATIVE_PATH} does not exist yet`,
      },
    ];
  }
  if (refsResult.status === "invalid") {
    return [
      {
        code: "references_invalid",
        message: `${REFERENCES_RELATIVE_PATH} failed validation: ${refsResult.errors.join("; ")}`,
      },
    ];
  }

  const known = new Set(refsResult.references.references.map((r) => r.id));
  const issues: AssetCrossFileIssue[] = [];
  for (const id of refIds) {
    if (!known.has(id)) {
      issues.push({
        code: "unresolved_reference",
        referenceId: id,
        message: `Asset reference "${id}" was not found in ${REFERENCES_RELATIVE_PATH}`,
      });
    }
  }
  return issues;
}

export function formatAssetsSummary(
  doc: DesignForgeAssets,
  warnings: AssetCrossFileIssue[],
): string {
  const counts = { existing: 0, "licensed-stock": 0, "ai-generated": 0, missing: 0 };
  for (const asset of doc.assets) counts[asset.status]++;
  const lines = [
    `Assets: ${doc.assets.length} total (${counts.existing} existing, ${counts["licensed-stock"]} stock, ${counts["ai-generated"]} ai-generated, ${counts.missing} missing)`,
  ];
  if (doc.artDirection) {
    lines.push(`Art direction: ${doc.artDirection.summary} (provider: ${doc.artDirection.providerStrategy})`);
  }
  if (warnings.length > 0) {
    lines.push(`Cross-file issues (${warnings.length}): ${warnings.map((w) => w.code).join(", ")}`);
  }
  return lines.join("\n");
}

export type ReadAssetsResult =
  | { status: "missing"; path: string }
  | { status: "invalid"; path: string; errors: string[] }
  | { status: "ok"; path: string; assets: DesignForgeAssets };

export function readAssets(root: string): ReadAssetsResult {
  const filePath = getAssetsPath(root);
  let text: string;
  try {
    text = fs.readFileSync(filePath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return { status: "missing", path: filePath };
    const message = err instanceof Error ? err.message : String(err);
    return {
      status: "invalid",
      path: filePath,
      errors: [`Unable to read assets file: ${message}`],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      status: "invalid",
      path: filePath,
      errors: [`Invalid JSON in ${ASSETS_RELATIVE_PATH}: ${message}`],
    };
  }

  const result = validateAssets(parsed);
  if (!result.ok) return { status: "invalid", path: filePath, errors: result.errors };
  return { status: "ok", path: filePath, assets: result.value };
}

export function writeAssetsAtomic(root: string, doc: DesignForgeAssets): string {
  const dir = path.join(root, STATE_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = getAssetsPath(root);
  const tmpName = `.${ASSETS_FILE}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  const tmpPath = path.join(dir, tmpName);
  const content = `${JSON.stringify(doc, null, 2)}\n`;
  try {
    fs.writeFileSync(tmpPath, content, { encoding: "utf8", flag: "wx" });
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors.
    }
    throw err;
  }
  return filePath;
}
