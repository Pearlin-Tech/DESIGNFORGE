import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  readReferences,
  REFERENCE_ASPECTS,
  REFERENCES_RELATIVE_PATH,
  type DesignForgeReferences,
  type ReferenceAspect,
} from "./reference.js";
import { PLANNING_MODES, STATE_DIR, type PlanningMode } from "./state.js";

export const BRIEF_FILE = "BRIEF.json";
export const BRIEF_RELATIVE_PATH = `${STATE_DIR}/${BRIEF_FILE}`;
export const BRIEF_SCHEMA_VERSION = 1;
export { REFERENCE_ASPECTS, REFERENCES_RELATIVE_PATH, type ReferenceAspect };

export type BriefStatus = "draft" | "confirmed";
export type MotionPreference = "none" | "subtle" | "standard" | "expressive" | "unspecified";
export type DensityPreference = "spacious" | "standard" | "dense" | "unspecified";
export type DecisionSource = "user" | "codebase" | "assumption";
export type DirectionSelectionSource = "user" | "existing-brand" | "default-assumption";

export const BRIEF_STATUSES: readonly BriefStatus[] = ["draft", "confirmed"];
export const MOTION_PREFERENCES: readonly MotionPreference[] = [
  "none",
  "subtle",
  "standard",
  "expressive",
  "unspecified",
];
export const DENSITY_PREFERENCES: readonly DensityPreference[] = [
  "spacious",
  "standard",
  "dense",
  "unspecified",
];
export const DECISION_SOURCES: readonly DecisionSource[] = ["user", "codebase", "assumption"];
export const DIRECTION_SELECTION_SOURCES: readonly DirectionSelectionSource[] = [
  "user",
  "existing-brand",
  "default-assumption",
];

export interface ExistingBrand {
  preserveColors: boolean;
  preserveFonts: boolean;
  notes: string;
}

export interface BriefProject {
  goal: string;
  audience: string | null;
  primaryAction: string | null;
  constraints: string[];
  existingBrand: ExistingBrand;
}

export interface BriefScope {
  mode: PlanningMode;
  pages: string[];
}

export interface DesignDirection {
  id: string;
  name: string;
  summary: string;
  layout: string;
  typography: string;
  palette: string;
  motion: string;
  tradeoffs: string;
}

export interface ChosenDirection {
  id: string | null;
  summary: string;
  rationale: string;
  selectedBy: DirectionSelectionSource;
}

export interface BriefReferenceLink {
  id: string;
  governs: ReferenceAspect[];
}

export interface MissingAsset {
  id: string;
  item: string;
  impact: string;
  blocking: boolean;
}

export interface BriefAssumption {
  id: string;
  statement: string;
  revisable: boolean;
}

export interface BriefDecision {
  id: string;
  question: string;
  answer: string;
  source: DecisionSource;
  recordedAt: string;
}

export interface DesignForgeBrief {
  schemaVersion: 1;
  status: BriefStatus;
  project: BriefProject;
  scope: BriefScope;
  voiceAndTone: string[];
  motionPreference: MotionPreference;
  densityPreference: DensityPreference;
  directionsOffered: DesignDirection[];
  chosenDirection: ChosenDirection | null;
  references: BriefReferenceLink[];
  missingAssets: MissingAsset[];
  assumptions: BriefAssumption[];
  decisions: BriefDecision[];
  createdAt: string;
  updatedAt: string;
}

export interface BriefCrossFileIssue {
  code:
    | "references_missing"
    | "references_invalid"
    | "brief_invalid"
    | "unresolved_reference"
    | "governs_mismatch"
    | "pending_conflict";
  message: string;
  referenceId?: string;
}

const ROOT_KEYS = new Set([
  "schemaVersion",
  "status",
  "project",
  "scope",
  "voiceAndTone",
  "motionPreference",
  "densityPreference",
  "directionsOffered",
  "chosenDirection",
  "references",
  "missingAssets",
  "assumptions",
  "decisions",
  "createdAt",
  "updatedAt",
]);
const PROJECT_KEYS = new Set(["goal", "audience", "primaryAction", "constraints", "existingBrand"]);
const BRAND_KEYS = new Set(["preserveColors", "preserveFonts", "notes"]);
const SCOPE_KEYS = new Set(["mode", "pages"]);
const DIRECTION_KEYS = new Set([
  "id",
  "name",
  "summary",
  "layout",
  "typography",
  "palette",
  "motion",
  "tradeoffs",
]);
const CHOSEN_DIRECTION_KEYS = new Set(["id", "summary", "rationale", "selectedBy"]);
const REF_LINK_KEYS = new Set(["id", "governs"]);
const MISSING_ASSET_KEYS = new Set(["id", "item", "impact", "blocking"]);
const ASSUMPTION_KEYS = new Set(["id", "statement", "revisable"]);
const DECISION_KEYS = new Set(["id", "question", "answer", "source", "recordedAt"]);

const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function getBriefPath(root: string): string {
  return path.join(root, STATE_DIR, BRIEF_FILE);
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

export type BriefValidationResult =
  | { ok: true; value: DesignForgeBrief }
  | { ok: false; errors: string[] };

export function validateBrief(raw: unknown): BriefValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
    return { ok: false, errors: ["Brief must be a JSON object"] };
  }

  checkAllowedKeys(raw, ROOT_KEYS, "brief", errors);

  if (raw.schemaVersion !== BRIEF_SCHEMA_VERSION) {
    errors.push(`brief.schemaVersion must be ${BRIEF_SCHEMA_VERSION}`);
  }

  const statusVal = raw.status;
  let status: BriefStatus = "draft";
  if (typeof statusVal !== "string" || !BRIEF_STATUSES.includes(statusVal as BriefStatus)) {
    errors.push(`brief.status must be one of: ${BRIEF_STATUSES.join(", ")}`);
  } else {
    status = statusVal as BriefStatus;
  }

  // project
  let project: BriefProject = {
    goal: "",
    audience: null,
    primaryAction: null,
    constraints: [],
    existingBrand: { preserveColors: false, preserveFonts: false, notes: "" },
  };
  if (!isPlainObject(raw.project)) {
    errors.push("brief.project must be an object");
  } else {
    checkAllowedKeys(raw.project, PROJECT_KEYS, "brief.project", errors);
    const goal = readNonEmptyString(raw.project, "goal", "brief.project", errors);
    const audience = readNullableString(raw.project, "audience", "brief.project", errors);
    const primaryAction = readNullableString(raw.project, "primaryAction", "brief.project", errors);
    const constraints = readStringArray(raw.project, "constraints", "brief.project", errors);

    if (status === "confirmed") {
      if (audience === null && raw.project.audience === null) {
        errors.push("brief.project.audience is required when brief.status is confirmed");
      }
      if (primaryAction === null && raw.project.primaryAction === null) {
        errors.push("brief.project.primaryAction is required when brief.status is confirmed");
      }
    }

    let existingBrand: ExistingBrand = { preserveColors: false, preserveFonts: false, notes: "" };
    if (!isPlainObject(raw.project.existingBrand)) {
      errors.push("brief.project.existingBrand must be an object");
    } else {
      checkAllowedKeys(raw.project.existingBrand, BRAND_KEYS, "brief.project.existingBrand", errors);
      const preserveColors = readBoolean(
        raw.project.existingBrand,
        "preserveColors",
        "brief.project.existingBrand",
        errors,
      );
      const preserveFonts = readBoolean(
        raw.project.existingBrand,
        "preserveFonts",
        "brief.project.existingBrand",
        errors,
      );
      const notesVal = raw.project.existingBrand.notes;
      if (typeof notesVal !== "string") {
        errors.push("brief.project.existingBrand.notes must be a string");
      }
      existingBrand = {
        preserveColors,
        preserveFonts,
        notes: typeof notesVal === "string" ? notesVal : "",
      };
    }

    project = { goal, audience, primaryAction, constraints, existingBrand };
  }

  // scope
  let scope: BriefScope = { mode: "phased", pages: [] };
  if (!isPlainObject(raw.scope)) {
    errors.push("brief.scope must be an object");
  } else {
    checkAllowedKeys(raw.scope, SCOPE_KEYS, "brief.scope", errors);
    const modeVal = raw.scope.mode;
    let mode: PlanningMode = "phased";
    if (typeof modeVal !== "string" || !PLANNING_MODES.includes(modeVal as PlanningMode)) {
      errors.push(`brief.scope.mode must be one of: ${PLANNING_MODES.join(", ")}`);
    } else {
      mode = modeVal as PlanningMode;
    }
    const pages = readStringArray(raw.scope, "pages", "brief.scope", errors);
    scope = { mode, pages };
  }

  const voiceAndTone = readStringArray(raw, "voiceAndTone", "brief", errors);

  const motionVal = raw.motionPreference;
  if (typeof motionVal !== "string" || !MOTION_PREFERENCES.includes(motionVal as MotionPreference)) {
    errors.push(`brief.motionPreference must be one of: ${MOTION_PREFERENCES.join(", ")}`);
  }

  const densityVal = raw.densityPreference;
  if (
    typeof densityVal !== "string" ||
    !DENSITY_PREFERENCES.includes(densityVal as DensityPreference)
  ) {
    errors.push(`brief.densityPreference must be one of: ${DENSITY_PREFERENCES.join(", ")}`);
  }

  // directionsOffered
  const directionsOffered: DesignDirection[] = [];
  const directionIds = new Set<string>();
  if (!Array.isArray(raw.directionsOffered)) {
    errors.push("brief.directionsOffered must be an array");
  } else {
    for (let i = 0; i < raw.directionsOffered.length; i++) {
      const dRaw = raw.directionsOffered[i];
      const label = `brief.directionsOffered[${i}]`;
      if (!isPlainObject(dRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(dRaw, DIRECTION_KEYS, label, errors);
      const id = readNonEmptyString(dRaw, "id", label, errors);
      if (id) {
        if (directionIds.has(id)) {
          errors.push(`${label}.id "${id}" is duplicated`);
        } else {
          directionIds.add(id);
        }
      }
      directionsOffered.push({
        id,
        name: readNonEmptyString(dRaw, "name", label, errors),
        summary: readNonEmptyString(dRaw, "summary", label, errors),
        layout: readNonEmptyString(dRaw, "layout", label, errors),
        typography: readNonEmptyString(dRaw, "typography", label, errors),
        palette: readNonEmptyString(dRaw, "palette", label, errors),
        motion: readNonEmptyString(dRaw, "motion", label, errors),
        tradeoffs: readNonEmptyString(dRaw, "tradeoffs", label, errors),
      });
    }
  }

  // chosenDirection
  let chosenDirection: ChosenDirection | null = null;
  if (raw.chosenDirection === null) {
    if (status === "confirmed") {
      errors.push("brief.chosenDirection is required when brief.status is confirmed");
    }
  } else if (!isPlainObject(raw.chosenDirection)) {
    errors.push("brief.chosenDirection must be an object or null");
  } else {
    checkAllowedKeys(raw.chosenDirection, CHOSEN_DIRECTION_KEYS, "brief.chosenDirection", errors);
    const id = readNullableString(raw.chosenDirection, "id", "brief.chosenDirection", errors);
    if (id !== null && !directionIds.has(id)) {
      errors.push(`brief.chosenDirection.id "${id}" does not match any entry in directionsOffered`);
    }
    const summary = readNonEmptyString(
      raw.chosenDirection,
      "summary",
      "brief.chosenDirection",
      errors,
    );
    const rationale = readNonEmptyString(
      raw.chosenDirection,
      "rationale",
      "brief.chosenDirection",
      errors,
    );
    const selectedByVal = raw.chosenDirection.selectedBy;
    let selectedBy: DirectionSelectionSource = "user";
    if (
      typeof selectedByVal !== "string" ||
      !DIRECTION_SELECTION_SOURCES.includes(selectedByVal as DirectionSelectionSource)
    ) {
      errors.push(
        `brief.chosenDirection.selectedBy must be one of: ${DIRECTION_SELECTION_SOURCES.join(", ")}`,
      );
    } else {
      selectedBy = selectedByVal as DirectionSelectionSource;
    }
    chosenDirection = { id, summary, rationale, selectedBy };
  }

  // references
  const references: BriefReferenceLink[] = [];
  const refIds = new Set<string>();
  if (!Array.isArray(raw.references)) {
    errors.push("brief.references must be an array");
  } else {
    for (let i = 0; i < raw.references.length; i++) {
      const rRaw = raw.references[i];
      const label = `brief.references[${i}]`;
      if (!isPlainObject(rRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(rRaw, REF_LINK_KEYS, label, errors);
      const id = readNonEmptyString(rRaw, "id", label, errors);
      if (id) {
        if (refIds.has(id)) {
          errors.push(`${label}.id "${id}" is duplicated`);
        } else {
          refIds.add(id);
        }
      }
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
      references.push({ id, governs });
    }
  }

  // missingAssets
  const missingAssets: MissingAsset[] = [];
  const assetIds = new Set<string>();
  if (!Array.isArray(raw.missingAssets)) {
    errors.push("brief.missingAssets must be an array");
  } else {
    for (let i = 0; i < raw.missingAssets.length; i++) {
      const aRaw = raw.missingAssets[i];
      const label = `brief.missingAssets[${i}]`;
      if (!isPlainObject(aRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(aRaw, MISSING_ASSET_KEYS, label, errors);
      const id = readNonEmptyString(aRaw, "id", label, errors);
      if (id) {
        if (assetIds.has(id)) {
          errors.push(`${label}.id "${id}" is duplicated`);
        } else {
          assetIds.add(id);
        }
      }
      missingAssets.push({
        id,
        item: readNonEmptyString(aRaw, "item", label, errors),
        impact: readNonEmptyString(aRaw, "impact", label, errors),
        blocking: readBoolean(aRaw, "blocking", label, errors),
      });
    }
  }

  // assumptions
  const assumptions: BriefAssumption[] = [];
  const assumptionIds = new Set<string>();
  if (!Array.isArray(raw.assumptions)) {
    errors.push("brief.assumptions must be an array");
  } else {
    for (let i = 0; i < raw.assumptions.length; i++) {
      const aRaw = raw.assumptions[i];
      const label = `brief.assumptions[${i}]`;
      if (!isPlainObject(aRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(aRaw, ASSUMPTION_KEYS, label, errors);
      const id = readNonEmptyString(aRaw, "id", label, errors);
      if (id) {
        if (assumptionIds.has(id)) {
          errors.push(`${label}.id "${id}" is duplicated`);
        } else {
          assumptionIds.add(id);
        }
      }
      assumptions.push({
        id,
        statement: readNonEmptyString(aRaw, "statement", label, errors),
        revisable: readBoolean(aRaw, "revisable", label, errors),
      });
    }
  }

  // decisions
  const decisions: BriefDecision[] = [];
  const decisionIds = new Set<string>();
  if (!Array.isArray(raw.decisions)) {
    errors.push("brief.decisions must be an array");
  } else {
    for (let i = 0; i < raw.decisions.length; i++) {
      const dRaw = raw.decisions[i];
      const label = `brief.decisions[${i}]`;
      if (!isPlainObject(dRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(dRaw, DECISION_KEYS, label, errors);
      const id = readNonEmptyString(dRaw, "id", label, errors);
      if (id) {
        if (decisionIds.has(id)) {
          errors.push(`${label}.id "${id}" is duplicated`);
        } else {
          decisionIds.add(id);
        }
      }
      const sourceVal = dRaw.source;
      let source: DecisionSource = "user";
      if (
        typeof sourceVal !== "string" ||
        !DECISION_SOURCES.includes(sourceVal as DecisionSource)
      ) {
        errors.push(`${label}.source must be one of: ${DECISION_SOURCES.join(", ")}`);
      } else {
        source = sourceVal as DecisionSource;
      }
      decisions.push({
        id,
        question: readNonEmptyString(dRaw, "question", label, errors),
        answer: readNonEmptyString(dRaw, "answer", label, errors),
        source,
        recordedAt: readTimestamp(dRaw, "recordedAt", label, errors),
      });
    }
  }

  const createdAt = readTimestamp(raw, "createdAt", "brief", errors);
  const updatedAt = readTimestamp(raw, "updatedAt", "brief", errors);
  if (createdAt && updatedAt && Date.parse(updatedAt) < Date.parse(createdAt)) {
    errors.push("brief.updatedAt must not be earlier than brief.createdAt");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      schemaVersion: BRIEF_SCHEMA_VERSION,
      status,
      project,
      scope,
      voiceAndTone,
      motionPreference: motionVal as MotionPreference,
      densityPreference: densityVal as DensityPreference,
      directionsOffered,
      chosenDirection,
      references,
      missingAssets,
      assumptions,
      decisions,
      createdAt,
      updatedAt,
    },
  };
}

export function validateBriefUpdate(
  previous: DesignForgeBrief,
  next: DesignForgeBrief,
): string[] {
  const errors: string[] = [];

  if (next.schemaVersion !== previous.schemaVersion) {
    errors.push(
      `Cannot change brief.schemaVersion from ${previous.schemaVersion} to ${next.schemaVersion}`,
    );
  }
  if (next.createdAt !== previous.createdAt) {
    errors.push("Cannot modify brief.createdAt on update");
  }
  if (Date.parse(next.updatedAt) < Date.parse(previous.updatedAt)) {
    errors.push("brief.updatedAt must not move backward from the existing brief");
  }

  return errors;
}

function sameSortedStrings(a: readonly string[], b: readonly string[]): boolean {
  const sa = [...a].sort();
  const sb = [...b].sort();
  if (sa.length !== sb.length) return false;
  return sa.every((val, idx) => val === sb[idx]);
}

function compareBriefAndReferences(
  brief: DesignForgeBrief,
  refs: DesignForgeReferences,
): BriefCrossFileIssue[] {
  const issues: BriefCrossFileIssue[] = [];
  const refMap = new Map<string, string[]>();
  for (const item of refs.references) {
    refMap.set(item.id, item.governs);
  }

  const briefRefIds = new Set<string>();
  for (const link of brief.references) {
    briefRefIds.add(link.id);
    const refGoverns = refMap.get(link.id);
    if (!refGoverns) {
      issues.push({
        code: "unresolved_reference",
        referenceId: link.id,
        message: `Reference "${link.id}" was not found in ${REFERENCES_RELATIVE_PATH}`,
      });
      continue;
    }
    if (!sameSortedStrings(link.governs, refGoverns)) {
      issues.push({
        code: "governs_mismatch",
        referenceId: link.id,
        message: `Reference "${link.id}" governs [${[...link.governs].sort().join(", ")}] in ${BRIEF_RELATIVE_PATH}, but [${[...refGoverns].sort().join(", ")}] in ${REFERENCES_RELATIVE_PATH}`,
      });
    }
  }

  for (const conflict of refs.conflicts) {
    if (conflict.resolvedBy !== "pending") continue;
    const matchingId = conflict.referenceIds.find((id) => briefRefIds.has(id));
    if (matchingId) {
      issues.push({
        code: "pending_conflict",
        referenceId: matchingId,
        message: `Pending reference conflict "${conflict.id}" affects aspect "${conflict.aspect}" (${conflict.referenceIds.join(", ")})`,
      });
    }
  }

  return issues;
}

export function checkBriefReferenceLinks(
  root: string,
  brief: DesignForgeBrief,
): BriefCrossFileIssue[] {
  const refsResult = readReferences(root);
  if (refsResult.status === "missing") {
    return brief.references.map((link) => ({
      code: "references_missing",
      referenceId: link.id,
      message: `Reference "${link.id}" is linked in ${BRIEF_RELATIVE_PATH}, but ${REFERENCES_RELATIVE_PATH} does not exist yet`,
    }));
  }
  if (refsResult.status === "invalid") {
    return [
      {
        code: "references_invalid",
        message: `${REFERENCES_RELATIVE_PATH} failed validation: ${refsResult.errors.join("; ")}`,
      },
    ];
  }
  return compareBriefAndReferences(brief, refsResult.references);
}

export function checkReferencesBriefLinks(
  root: string,
  refs: DesignForgeReferences,
): { briefStatus: BriefStatus | null; issues: BriefCrossFileIssue[] } {
  const briefResult = readBrief(root);
  if (briefResult.status === "missing") {
    return { briefStatus: null, issues: [] };
  }
  if (briefResult.status === "invalid") {
    return {
      briefStatus: null,
      issues: [
        {
          code: "brief_invalid",
          message: `${BRIEF_RELATIVE_PATH} failed validation: ${briefResult.errors.join("; ")}`,
        },
      ],
    };
  }
  return {
    briefStatus: briefResult.brief.status,
    issues: compareBriefAndReferences(briefResult.brief, refs),
  };
}

export function formatBriefSummary(
  brief: DesignForgeBrief,
  issues: BriefCrossFileIssue[],
): string {
  const lines: string[] = [
    `Status: ${brief.status} | Mode: ${brief.scope.mode} | Pages: ${brief.scope.pages.length > 0 ? brief.scope.pages.join(", ") : "unspecified"}`,
    `Goal: ${brief.project.goal}`,
    `Audience: ${brief.project.audience ?? "unspecified"} | Primary action: ${brief.project.primaryAction ?? "unspecified"}`,
    `Direction: ${brief.chosenDirection ? `${brief.chosenDirection.summary} (${brief.chosenDirection.selectedBy})` : "open (not yet chosen)"}`,
    `Preferences: motion=${brief.motionPreference}, density=${brief.densityPreference}`,
    `Counts: ${brief.decisions.length} decisions, ${brief.assumptions.length} assumptions, ${brief.missingAssets.length} missing assets, ${brief.references.length} references`,
  ];
  if (issues.length > 0) {
    lines.push(`Cross-file issues (${issues.length}): ${issues.map((i) => i.code).join(", ")}`);
  }
  return lines.join("\n");
}

export type ReadBriefResult =
  | { status: "missing"; path: string }
  | { status: "invalid"; path: string; errors: string[] }
  | { status: "ok"; path: string; brief: DesignForgeBrief };

export function readBrief(root: string): ReadBriefResult {
  const briefPath = getBriefPath(root);
  let text: string;
  try {
    text = fs.readFileSync(briefPath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { status: "missing", path: briefPath };
    }
    const message = err instanceof Error ? err.message : String(err);
    return { status: "invalid", path: briefPath, errors: [`Unable to read brief file: ${message}`] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      status: "invalid",
      path: briefPath,
      errors: [`Invalid JSON in ${BRIEF_RELATIVE_PATH}: ${message}`],
    };
  }

  const result = validateBrief(parsed);
  if (!result.ok) {
    return { status: "invalid", path: briefPath, errors: result.errors };
  }
  return { status: "ok", path: briefPath, brief: result.value };
}

export function writeBriefAtomic(root: string, brief: DesignForgeBrief): string {
  const dir = path.join(root, STATE_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const briefPath = getBriefPath(root);
  const tmpName = `.${BRIEF_FILE}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  const tmpPath = path.join(dir, tmpName);
  const content = `${JSON.stringify(brief, null, 2)}\n`;
  try {
    fs.writeFileSync(tmpPath, content, { encoding: "utf8", flag: "wx" });
    fs.renameSync(tmpPath, briefPath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors if temp file was never created.
    }
    throw err;
  }
  return briefPath;
}
