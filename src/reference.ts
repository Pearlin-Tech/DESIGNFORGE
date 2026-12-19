import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { STATE_DIR } from "./state.js";

export const REFERENCES_FILE = "REFERENCES.json";
export const REFERENCES_RELATIVE_PATH = `${STATE_DIR}/${REFERENCES_FILE}`;
export const REFERENCES_SCHEMA_VERSION = 1;

export type ReferenceAspect =
  | "layout"
  | "navigation"
  | "typography"
  | "spacing"
  | "color"
  | "motion"
  | "copy"
  | "interaction"
  | "components"
  | "overall"
  | "photography"
  | "art-direction"
  | "scroll"
  | "responsive"
  | "reduced-motion";

export type ReferenceSourceType = "screenshot" | "url" | "video" | "description";
export type ReferenceAccessStatus = "inspected" | "partial" | "unavailable";
export type ReferenceInspectionMethod =
  | "image-read"
  | "browser"
  | "video-frames"
  | "user-notes"
  | "none";
export type ObservationConfidence = "high" | "medium" | "low";
export type ConflictResolutionStatus = "user" | "pending";

export const REFERENCE_ASPECTS: readonly ReferenceAspect[] = [
  "layout",
  "navigation",
  "typography",
  "spacing",
  "color",
  "motion",
  "copy",
  "interaction",
  "components",
  "overall",
  "photography",
  "art-direction",
  "scroll",
  "responsive",
  "reduced-motion",
];
export const REFERENCE_SOURCE_TYPES: readonly ReferenceSourceType[] = [
  "screenshot",
  "url",
  "video",
  "description",
];
export const REFERENCE_ACCESS_STATUSES: readonly ReferenceAccessStatus[] = [
  "inspected",
  "partial",
  "unavailable",
];
export const REFERENCE_INSPECTION_METHODS: readonly ReferenceInspectionMethod[] = [
  "image-read",
  "browser",
  "video-frames",
  "user-notes",
  "none",
];
export const OBSERVATION_CONFIDENCES: readonly ObservationConfidence[] = [
  "high",
  "medium",
  "low",
];
export const CONFLICT_RESOLUTION_STATUSES: readonly ConflictResolutionStatus[] = [
  "user",
  "pending",
];

const ALLOWED_METHODS_BY_SOURCE: Record<ReferenceSourceType, readonly ReferenceInspectionMethod[]> = {
  screenshot: ["image-read", "user-notes", "none"],
  url: ["browser", "image-read", "user-notes", "none"],
  video: ["video-frames", "user-notes", "none"],
  description: ["user-notes", "none"],
};

export interface ReferenceAttribution {
  title: string;
  creator: string | null;
  sourceUrl: string | null;
  usageNote: string;
}

export interface ReferenceObservation {
  aspect: ReferenceAspect;
  detail: string;
  confidence: ObservationConfidence;
}

export interface ReferenceEntry {
  id: string;
  sourceType: ReferenceSourceType;
  locator: string;
  governs: ReferenceAspect[];
  accessStatus: ReferenceAccessStatus;
  inspectionMethod: ReferenceInspectionMethod;
  attribution: ReferenceAttribution;
  observations: ReferenceObservation[];
  assumptions: string[];
  unavailable: string[];
  recordedAt: string;
}

export interface ReferenceConflict {
  id: string;
  aspect: ReferenceAspect;
  referenceIds: string[];
  resolution: string;
  resolvedBy: ConflictResolutionStatus;
}

export interface DesignForgeReferences {
  schemaVersion: 1;
  references: ReferenceEntry[];
  conflicts: ReferenceConflict[];
  createdAt: string;
  updatedAt: string;
}

const ROOT_KEYS = new Set(["schemaVersion", "references", "conflicts", "createdAt", "updatedAt"]);
const ENTRY_KEYS = new Set([
  "id",
  "sourceType",
  "locator",
  "governs",
  "accessStatus",
  "inspectionMethod",
  "attribution",
  "observations",
  "assumptions",
  "unavailable",
  "recordedAt",
]);
const ATTRIBUTION_KEYS = new Set(["title", "creator", "sourceUrl", "usageNote"]);
const OBSERVATION_KEYS = new Set(["aspect", "detail", "confidence"]);
const CONFLICT_KEYS = new Set(["id", "aspect", "referenceIds", "resolution", "resolvedBy"]);

const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function getReferencesPath(root: string): string {
  return path.join(root, STATE_DIR, REFERENCES_FILE);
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
    if (!allowed.has(key)) {
      errors.push(`${label} contains unknown property "${key}"`);
    }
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

export type ReferencesValidationResult =
  | { ok: true; value: DesignForgeReferences }
  | { ok: false; errors: string[] };

export function validateReferences(raw: unknown): ReferencesValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
    return { ok: false, errors: ["References document must be a JSON object"] };
  }

  checkAllowedKeys(raw, ROOT_KEYS, "references", errors);

  if (raw.schemaVersion !== REFERENCES_SCHEMA_VERSION) {
    errors.push(`references.schemaVersion must be ${REFERENCES_SCHEMA_VERSION}`);
  }

  const references: ReferenceEntry[] = [];
  const refIds = new Set<string>();

  if (!Array.isArray(raw.references)) {
    errors.push("references.references must be an array");
  } else {
    for (let i = 0; i < raw.references.length; i++) {
      const rRaw = raw.references[i];
      const label = `references.references[${i}]`;
      if (!isPlainObject(rRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(rRaw, ENTRY_KEYS, label, errors);

      const id = readNonEmptyString(rRaw, "id", label, errors);
      if (id) {
        if (refIds.has(id)) {
          errors.push(`${label}.id "${id}" is duplicated`);
        } else {
          refIds.add(id);
        }
      }

      const sourceTypeVal = rRaw.sourceType;
      let sourceType: ReferenceSourceType | null = null;
      if (
        typeof sourceTypeVal !== "string" ||
        !REFERENCE_SOURCE_TYPES.includes(sourceTypeVal as ReferenceSourceType)
      ) {
        errors.push(`${label}.sourceType must be one of: ${REFERENCE_SOURCE_TYPES.join(", ")}`);
      } else {
        sourceType = sourceTypeVal as ReferenceSourceType;
      }

      const locator = readNonEmptyString(rRaw, "locator", label, errors);

      const governs: ReferenceAspect[] = [];
      const seenAspects = new Set<string>();
      if (!Array.isArray(rRaw.governs) || rRaw.governs.length === 0) {
        errors.push(`${label}.governs must be a non-empty array of reference aspects`);
      } else {
        for (let j = 0; j < rRaw.governs.length; j++) {
          const aspectVal = rRaw.governs[j];
          if (
            typeof aspectVal !== "string" ||
            !REFERENCE_ASPECTS.includes(aspectVal as ReferenceAspect)
          ) {
            errors.push(
              `${label}.governs[${j}] must be one of: ${REFERENCE_ASPECTS.join(", ")}`,
            );
          } else if (seenAspects.has(aspectVal)) {
            errors.push(`${label}.governs[${j}] "${aspectVal}" is duplicated`);
          } else {
            seenAspects.add(aspectVal);
            governs.push(aspectVal as ReferenceAspect);
          }
        }
      }

      const accessVal = rRaw.accessStatus;
      let accessStatus: ReferenceAccessStatus | null = null;
      if (
        typeof accessVal !== "string" ||
        !REFERENCE_ACCESS_STATUSES.includes(accessVal as ReferenceAccessStatus)
      ) {
        errors.push(`${label}.accessStatus must be one of: ${REFERENCE_ACCESS_STATUSES.join(", ")}`);
      } else {
        accessStatus = accessVal as ReferenceAccessStatus;
      }

      const methodVal = rRaw.inspectionMethod;
      let inspectionMethod: ReferenceInspectionMethod | null = null;
      if (
        typeof methodVal !== "string" ||
        !REFERENCE_INSPECTION_METHODS.includes(methodVal as ReferenceInspectionMethod)
      ) {
        errors.push(
          `${label}.inspectionMethod must be one of: ${REFERENCE_INSPECTION_METHODS.join(", ")}`,
        );
      } else {
        inspectionMethod = methodVal as ReferenceInspectionMethod;
      }

      // Source/method compatibility checks
      if (sourceType && inspectionMethod) {
        const allowedMethods = ALLOWED_METHODS_BY_SOURCE[sourceType];
        if (!allowedMethods.includes(inspectionMethod)) {
          errors.push(
            `${label}.inspectionMethod "${inspectionMethod}" is not valid for sourceType "${sourceType}" (allowed: ${allowedMethods.join(", ")})`,
          );
        }
      }

      // Attribution
      let attribution: ReferenceAttribution = {
        title: "",
        creator: null,
        sourceUrl: null,
        usageNote: "",
      };
      if (!isPlainObject(rRaw.attribution)) {
        errors.push(`${label}.attribution must be an object`);
      } else {
        checkAllowedKeys(rRaw.attribution, ATTRIBUTION_KEYS, `${label}.attribution`, errors);
        attribution = {
          title: readNonEmptyString(rRaw.attribution, "title", `${label}.attribution`, errors),
          creator: readNullableString(rRaw.attribution, "creator", `${label}.attribution`, errors),
          sourceUrl: readNullableString(rRaw.attribution, "sourceUrl", `${label}.attribution`, errors),
          usageNote: readNonEmptyString(rRaw.attribution, "usageNote", `${label}.attribution`, errors),
        };
      }

      // Observations
      const observations: ReferenceObservation[] = [];
      if (!Array.isArray(rRaw.observations)) {
        errors.push(`${label}.observations must be an array`);
      } else {
        for (let j = 0; j < rRaw.observations.length; j++) {
          const oRaw = rRaw.observations[j];
          const oLabel = `${label}.observations[${j}]`;
          if (!isPlainObject(oRaw)) {
            errors.push(`${oLabel} must be an object`);
            continue;
          }
          checkAllowedKeys(oRaw, OBSERVATION_KEYS, oLabel, errors);

          const aspectVal = oRaw.aspect;
          let aspect: ReferenceAspect = "overall";
          if (
            typeof aspectVal !== "string" ||
            !REFERENCE_ASPECTS.includes(aspectVal as ReferenceAspect)
          ) {
            errors.push(`${oLabel}.aspect must be one of: ${REFERENCE_ASPECTS.join(", ")}`);
          } else {
            aspect = aspectVal as ReferenceAspect;
          }

          const detail = readNonEmptyString(oRaw, "detail", oLabel, errors);

          const confVal = oRaw.confidence;
          let confidence: ObservationConfidence = "medium";
          if (
            typeof confVal !== "string" ||
            !OBSERVATION_CONFIDENCES.includes(confVal as ObservationConfidence)
          ) {
            errors.push(`${oLabel}.confidence must be one of: ${OBSERVATION_CONFIDENCES.join(", ")}`);
          } else {
            confidence = confVal as ObservationConfidence;
          }

          observations.push({ aspect, detail, confidence });
        }
      }

      const assumptions = readStringArray(rRaw, "assumptions", label, errors);
      const unavailable = readStringArray(rRaw, "unavailable", label, errors);
      const recordedAt = readTimestamp(rRaw, "recordedAt", label, errors);

      // Honesty invariants coupling accessStatus, inspectionMethod, observations, unavailable
      if (accessStatus === "unavailable") {
        if (inspectionMethod !== null && inspectionMethod !== "none") {
          errors.push(
            `${label}.inspectionMethod must be "none" when accessStatus is "unavailable" (got "${inspectionMethod}")`,
          );
        }
        if (Array.isArray(rRaw.observations) && observations.length > 0) {
          errors.push(
            `${label}.observations must be empty when accessStatus is "unavailable"`,
          );
        }
        if (Array.isArray(rRaw.unavailable) && unavailable.length === 0) {
          errors.push(
            `${label}.unavailable must contain at least one reason when accessStatus is "unavailable"`,
          );
        }
      } else if (accessStatus === "partial") {
        if (inspectionMethod === "none") {
          errors.push(
            `${label}.inspectionMethod cannot be "none" when accessStatus is "partial"`,
          );
        }
        if (Array.isArray(rRaw.observations) && observations.length === 0) {
          errors.push(
            `${label}.observations must contain at least one observation when accessStatus is "partial"`,
          );
        }
        if (Array.isArray(rRaw.unavailable) && unavailable.length === 0) {
          errors.push(
            `${label}.unavailable must contain at least one reason when accessStatus is "partial"`,
          );
        }
      } else if (accessStatus === "inspected") {
        if (inspectionMethod === "none") {
          errors.push(
            `${label}.inspectionMethod cannot be "none" when accessStatus is "inspected"`,
          );
        }
        if (Array.isArray(rRaw.observations) && observations.length === 0) {
          errors.push(
            `${label}.observations must contain at least one observation when accessStatus is "inspected"`,
          );
        }
      }

      references.push({
        id,
        sourceType: sourceType ?? "description",
        locator,
        governs,
        accessStatus: accessStatus ?? "unavailable",
        inspectionMethod: inspectionMethod ?? "none",
        attribution,
        observations,
        assumptions,
        unavailable,
        recordedAt,
      });
    }
  }

  // Conflicts
  const conflicts: ReferenceConflict[] = [];
  const conflictIds = new Set<string>();
  if (!Array.isArray(raw.conflicts)) {
    errors.push("references.conflicts must be an array");
  } else {
    for (let i = 0; i < raw.conflicts.length; i++) {
      const cRaw = raw.conflicts[i];
      const label = `references.conflicts[${i}]`;
      if (!isPlainObject(cRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(cRaw, CONFLICT_KEYS, label, errors);

      const id = readNonEmptyString(cRaw, "id", label, errors);
      if (id) {
        if (conflictIds.has(id)) {
          errors.push(`${label}.id "${id}" is duplicated`);
        } else {
          conflictIds.add(id);
        }
      }

      const aspectVal = cRaw.aspect;
      let aspect: ReferenceAspect = "overall";
      if (
        typeof aspectVal !== "string" ||
        !REFERENCE_ASPECTS.includes(aspectVal as ReferenceAspect)
      ) {
        errors.push(`${label}.aspect must be one of: ${REFERENCE_ASPECTS.join(", ")}`);
      } else {
        aspect = aspectVal as ReferenceAspect;
      }

      const referenceIds: string[] = [];
      const seenRefIds = new Set<string>();
      if (!Array.isArray(cRaw.referenceIds) || cRaw.referenceIds.length < 2) {
        errors.push(`${label}.referenceIds must contain at least 2 distinct reference IDs`);
      } else {
        for (let j = 0; j < cRaw.referenceIds.length; j++) {
          const rid = cRaw.referenceIds[j];
          if (typeof rid !== "string" || rid.trim().length === 0) {
            errors.push(`${label}.referenceIds[${j}] must be a non-empty string`);
          } else if (seenRefIds.has(rid)) {
            errors.push(`${label}.referenceIds[${j}] "${rid}" is duplicated`);
          } else if (!refIds.has(rid)) {
            errors.push(`${label}.referenceIds[${j}] "${rid}" does not match any reference id`);
          } else {
            seenRefIds.add(rid);
            referenceIds.push(rid);
          }
        }
      }

      const resolvedByVal = cRaw.resolvedBy;
      let resolvedBy: ConflictResolutionStatus = "pending";
      if (
        typeof resolvedByVal !== "string" ||
        !CONFLICT_RESOLUTION_STATUSES.includes(resolvedByVal as ConflictResolutionStatus)
      ) {
        errors.push(
          `${label}.resolvedBy must be one of: ${CONFLICT_RESOLUTION_STATUSES.join(", ")}`,
        );
      } else {
        resolvedBy = resolvedByVal as ConflictResolutionStatus;
      }

      const resolutionVal = cRaw.resolution;
      if (typeof resolutionVal !== "string") {
        errors.push(`${label}.resolution must be a string`);
      } else if (resolvedBy === "user" && resolutionVal.trim().length === 0) {
        errors.push(`${label}.resolution must be a non-empty string when resolvedBy is "user"`);
      }

      conflicts.push({
        id,
        aspect,
        referenceIds,
        resolution: typeof resolutionVal === "string" ? resolutionVal : "",
        resolvedBy,
      });
    }
  }

  const createdAt = readTimestamp(raw, "createdAt", "references", errors);
  const updatedAt = readTimestamp(raw, "updatedAt", "references", errors);
  if (createdAt && updatedAt && Date.parse(updatedAt) < Date.parse(createdAt)) {
    errors.push("references.updatedAt must not be earlier than references.createdAt");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      schemaVersion: REFERENCES_SCHEMA_VERSION,
      references,
      conflicts,
      createdAt,
      updatedAt,
    },
  };
}

export function validateReferencesUpdate(
  previous: DesignForgeReferences,
  next: DesignForgeReferences,
): string[] {
  const errors: string[] = [];

  if (next.schemaVersion !== previous.schemaVersion) {
    errors.push(
      `Cannot change references.schemaVersion from ${previous.schemaVersion} to ${next.schemaVersion}`,
    );
  }
  if (next.createdAt !== previous.createdAt) {
    errors.push("Cannot modify references.createdAt on update");
  }
  if (Date.parse(next.updatedAt) < Date.parse(previous.updatedAt)) {
    errors.push("references.updatedAt must not move backward from the existing references file");
  }

  return errors;
}

export type ReadReferencesResult =
  | { status: "missing"; path: string }
  | { status: "invalid"; path: string; errors: string[] }
  | { status: "ok"; path: string; references: DesignForgeReferences };

export function readReferences(root: string): ReadReferencesResult {
  const refsPath = getReferencesPath(root);
  let text: string;
  try {
    text = fs.readFileSync(refsPath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { status: "missing", path: refsPath };
    }
    const message = err instanceof Error ? err.message : String(err);
    return {
      status: "invalid",
      path: refsPath,
      errors: [`Unable to read references file: ${message}`],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      status: "invalid",
      path: refsPath,
      errors: [`Invalid JSON in ${REFERENCES_RELATIVE_PATH}: ${message}`],
    };
  }

  const result = validateReferences(parsed);
  if (!result.ok) {
    return { status: "invalid", path: refsPath, errors: result.errors };
  }
  return { status: "ok", path: refsPath, references: result.value };
}

export function writeReferencesAtomic(root: string, doc: DesignForgeReferences): string {
  const dir = path.join(root, STATE_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const refsPath = getReferencesPath(root);
  const tmpName = `.${REFERENCES_FILE}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  const tmpPath = path.join(dir, tmpName);
  const content = `${JSON.stringify(doc, null, 2)}\n`;
  try {
    fs.writeFileSync(tmpPath, content, { encoding: "utf8", flag: "wx" });
    fs.renameSync(tmpPath, refsPath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors if temp file was never created.
    }
    throw err;
  }
  return refsPath;
}

export function formatReferencesSummary(
  doc: DesignForgeReferences,
  issueCodes: readonly string[] = [],
): string {
  const inspected = doc.references.filter((r) => r.accessStatus === "inspected").length;
  const partial = doc.references.filter((r) => r.accessStatus === "partial").length;
  const unavailable = doc.references.filter((r) => r.accessStatus === "unavailable").length;
  const pendingConflicts = doc.conflicts.filter((c) => c.resolvedBy === "pending").length;
  const lines = [
    `References: ${doc.references.length} total (${inspected} inspected, ${partial} partial, ${unavailable} unavailable)`,
    `Conflicts: ${doc.conflicts.length} total (${pendingConflicts} pending)`,
  ];
  if (issueCodes.length > 0) {
    lines.push(`Cross-file issues (${issueCodes.length}): ${issueCodes.join(", ")}`);
  }
  return lines.join("\n");
}
