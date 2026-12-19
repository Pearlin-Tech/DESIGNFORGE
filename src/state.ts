import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const STATE_DIR = ".designforge";
export const STATE_FILE = "STATE.json";
export const STATE_RELATIVE_PATH = `${STATE_DIR}/${STATE_FILE}`;
export const SCHEMA_VERSION = 1;

export type PlanningMode = "direct" | "compact" | "phased";
export type PhaseStatus = "pending" | "in_progress" | "blocked" | "completed";
export type CriterionStatus = "PENDING" | "PASS" | "FAIL" | "UNVERIFIED";

export interface ProjectSummary {
  name: string | null;
  framework: string;
  packageManager: string | null;
  summary: string;
}

export interface AcceptanceCriterion {
  id: string;
  description: string;
  status: CriterionStatus;
  evidence?: string;
}

export interface Phase {
  id: string;
  title: string;
  scope: string[];
  status: PhaseStatus;
  acceptanceCriteria: AcceptanceCriterion[];
  evidence: string[];
}

export interface Decision {
  id: string;
  summary: string;
  reason: string;
  recordedAt: string;
}

export interface OutstandingCheck {
  id: string;
  description: string;
  reason: string;
  phaseId?: string;
}

export interface DesignForgeState {
  schemaVersion: 1;
  project: ProjectSummary;
  mode: PlanningMode;
  activePhase: string | null;
  phases: Phase[];
  decisions: Decision[];
  outstandingChecks: OutstandingCheck[];
  createdAt: string;
  updatedAt: string;
}

export const PLANNING_MODES: readonly PlanningMode[] = ["direct", "compact", "phased"];
export const PHASE_STATUSES: readonly PhaseStatus[] = ["pending", "in_progress", "blocked", "completed"];
export const CRITERION_STATUSES: readonly CriterionStatus[] = ["PENDING", "PASS", "FAIL", "UNVERIFIED"];

export const ALLOWED_INITIAL_PHASE_STATUSES: readonly PhaseStatus[] = ["pending", "in_progress"];

export const ALLOWED_PHASE_TRANSITIONS: Record<PhaseStatus, readonly PhaseStatus[]> = {
  pending: ["pending", "in_progress", "blocked"],
  in_progress: ["in_progress", "pending", "blocked", "completed"],
  blocked: ["blocked", "pending", "in_progress"],
  completed: ["completed", "in_progress"],
};

const ROOT_KEYS = new Set([
  "schemaVersion",
  "project",
  "mode",
  "activePhase",
  "phases",
  "decisions",
  "outstandingChecks",
  "createdAt",
  "updatedAt",
]);
const PROJECT_KEYS = new Set(["name", "framework", "packageManager", "summary"]);
const PHASE_KEYS = new Set(["id", "title", "scope", "status", "acceptanceCriteria", "evidence"]);
const CRITERION_KEYS = new Set(["id", "description", "status", "evidence"]);
const DECISION_KEYS = new Set(["id", "summary", "reason", "recordedAt"]);
const CHECK_KEYS = new Set(["id", "description", "reason", "phaseId"]);

const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function getStatePath(root: string): string {
  return path.join(root, STATE_DIR, STATE_FILE);
}

export function createInitialState(
  project: ProjectSummary,
  mode: PlanningMode = "phased",
  now: string = new Date().toISOString(),
): DesignForgeState {
  return {
    schemaVersion: SCHEMA_VERSION,
    project,
    mode,
    activePhase: null,
    phases: [],
    decisions: [],
    outstandingChecks: [],
    createdAt: now,
    updatedAt: now,
  };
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

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

export function validateState(raw: unknown): ValidationResult<DesignForgeState> {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
    return { ok: false, errors: ["State must be a JSON object"] };
  }

  checkAllowedKeys(raw, ROOT_KEYS, "state", errors);

  if (raw.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`state.schemaVersion must be ${SCHEMA_VERSION}`);
  }

  // project
  let project: ProjectSummary = {
    name: null,
    framework: "unknown",
    packageManager: null,
    summary: "",
  };
  if (!isPlainObject(raw.project)) {
    errors.push("state.project must be an object");
  } else {
    checkAllowedKeys(raw.project, PROJECT_KEYS, "state.project", errors);
    const name = readNullableString(raw.project, "name", "state.project", errors);
    const framework = readNonEmptyString(raw.project, "framework", "state.project", errors);
    const packageManager = readNullableString(raw.project, "packageManager", "state.project", errors);
    const summaryVal = raw.project.summary;
    if (typeof summaryVal !== "string") {
      errors.push("state.project.summary must be a string");
    }
    project = {
      name,
      framework,
      packageManager,
      summary: typeof summaryVal === "string" ? summaryVal : "",
    };
  }

  // mode
  const modeVal = raw.mode;
  if (typeof modeVal !== "string" || !PLANNING_MODES.includes(modeVal as PlanningMode)) {
    errors.push(`state.mode must be one of: ${PLANNING_MODES.join(", ")}`);
  }

  // phases
  const phases: Phase[] = [];
  const phaseIds = new Set<string>();
  if (!Array.isArray(raw.phases)) {
    errors.push("state.phases must be an array");
  } else {
    for (let i = 0; i < raw.phases.length; i++) {
      const pRaw = raw.phases[i];
      const pLabel = `state.phases[${i}]`;
      if (!isPlainObject(pRaw)) {
        errors.push(`${pLabel} must be an object`);
        continue;
      }
      checkAllowedKeys(pRaw, PHASE_KEYS, pLabel, errors);

      const id = readNonEmptyString(pRaw, "id", pLabel, errors);
      if (id) {
        if (phaseIds.has(id)) {
          errors.push(`${pLabel}.id "${id}" is duplicated`);
        } else {
          phaseIds.add(id);
        }
      }

      const title = readNonEmptyString(pRaw, "title", pLabel, errors);
      const scope = readStringArray(pRaw, "scope", pLabel, errors);
      const evidence = readStringArray(pRaw, "evidence", pLabel, errors);

      const statusVal = pRaw.status;
      let status: PhaseStatus = "pending";
      if (typeof statusVal !== "string" || !PHASE_STATUSES.includes(statusVal as PhaseStatus)) {
        errors.push(`${pLabel}.status must be one of: ${PHASE_STATUSES.join(", ")}`);
      } else {
        status = statusVal as PhaseStatus;
      }

      const acceptanceCriteria: AcceptanceCriterion[] = [];
      const criterionIds = new Set<string>();
      if (!Array.isArray(pRaw.acceptanceCriteria)) {
        errors.push(`${pLabel}.acceptanceCriteria must be an array`);
      } else {
        for (let j = 0; j < pRaw.acceptanceCriteria.length; j++) {
          const cRaw = pRaw.acceptanceCriteria[j];
          const cLabel = `${pLabel}.acceptanceCriteria[${j}]`;
          if (!isPlainObject(cRaw)) {
            errors.push(`${cLabel} must be an object`);
            continue;
          }
          checkAllowedKeys(cRaw, CRITERION_KEYS, cLabel, errors);

          const cId = readNonEmptyString(cRaw, "id", cLabel, errors);
          if (cId) {
            if (criterionIds.has(cId)) {
              errors.push(`${cLabel}.id "${cId}" is duplicated in phase "${id}"`);
            } else {
              criterionIds.add(cId);
            }
          }

          const description = readNonEmptyString(cRaw, "description", cLabel, errors);
          const cStatusVal = cRaw.status;
          let cStatus: CriterionStatus = "PENDING";
          if (
            typeof cStatusVal !== "string" ||
            !CRITERION_STATUSES.includes(cStatusVal as CriterionStatus)
          ) {
            errors.push(`${cLabel}.status must be one of: ${CRITERION_STATUSES.join(", ")}`);
          } else {
            cStatus = cStatusVal as CriterionStatus;
          }

          let cEvidence: string | undefined;
          if (cRaw.evidence !== undefined) {
            if (typeof cRaw.evidence !== "string" || cRaw.evidence.trim().length === 0) {
              errors.push(`${cLabel}.evidence must be a non-empty string when provided`);
            } else {
              cEvidence = cRaw.evidence;
            }
          }

          if (cStatus === "UNVERIFIED" && !cEvidence) {
            errors.push(`${cLabel}.evidence is required when status is UNVERIFIED`);
          }

          if (status === "completed") {
            const validCStatus =
              typeof cStatusVal === "string" &&
              CRITERION_STATUSES.includes(cStatusVal as CriterionStatus);
            if (validCStatus && cStatus !== "PASS") {
              errors.push(
                `${cLabel} must have status PASS when phase "${id}" is completed (got ${cStatus})`,
              );
            }
            if (cRaw.evidence === undefined) {
              errors.push(
                `${cLabel}.evidence is required when phase "${id}" is completed`,
              );
            }
          }

          const criterion: AcceptanceCriterion = {
            id: cId,
            description,
            status: cStatus,
            ...(cEvidence !== undefined ? { evidence: cEvidence } : {}),
          };
          acceptanceCriteria.push(criterion);
        }

        if (status === "completed" && acceptanceCriteria.length === 0) {
          errors.push(
            `${pLabel} ("${id}") must have at least one acceptance criterion when completed`,
          );
        }
      }

      phases.push({ id, title, scope, status, acceptanceCriteria, evidence });
    }
  }

  // activePhase
  const activePhase = readNullableString(raw, "activePhase", "state", errors);
  if (activePhase !== null && !phaseIds.has(activePhase)) {
    errors.push(`state.activePhase "${activePhase}" does not match any phase id`);
  }

  // decisions
  const decisions: Decision[] = [];
  const decisionIds = new Set<string>();
  if (!Array.isArray(raw.decisions)) {
    errors.push("state.decisions must be an array");
  } else {
    for (let i = 0; i < raw.decisions.length; i++) {
      const dRaw = raw.decisions[i];
      const dLabel = `state.decisions[${i}]`;
      if (!isPlainObject(dRaw)) {
        errors.push(`${dLabel} must be an object`);
        continue;
      }
      checkAllowedKeys(dRaw, DECISION_KEYS, dLabel, errors);

      const id = readNonEmptyString(dRaw, "id", dLabel, errors);
      if (id) {
        if (decisionIds.has(id)) {
          errors.push(`${dLabel}.id "${id}" is duplicated`);
        } else {
          decisionIds.add(id);
        }
      }
      const summary = readNonEmptyString(dRaw, "summary", dLabel, errors);
      const reason = readNonEmptyString(dRaw, "reason", dLabel, errors);
      const recordedAt = readTimestamp(dRaw, "recordedAt", dLabel, errors);
      decisions.push({ id, summary, reason, recordedAt });
    }
  }

  // outstandingChecks
  const outstandingChecks: OutstandingCheck[] = [];
  const checkIds = new Set<string>();
  if (!Array.isArray(raw.outstandingChecks)) {
    errors.push("state.outstandingChecks must be an array");
  } else {
    for (let i = 0; i < raw.outstandingChecks.length; i++) {
      const kRaw = raw.outstandingChecks[i];
      const kLabel = `state.outstandingChecks[${i}]`;
      if (!isPlainObject(kRaw)) {
        errors.push(`${kLabel} must be an object`);
        continue;
      }
      checkAllowedKeys(kRaw, CHECK_KEYS, kLabel, errors);

      const id = readNonEmptyString(kRaw, "id", kLabel, errors);
      if (id) {
        if (checkIds.has(id)) {
          errors.push(`${kLabel}.id "${id}" is duplicated`);
        } else {
          checkIds.add(id);
        }
      }
      const description = readNonEmptyString(kRaw, "description", kLabel, errors);
      const reason = readNonEmptyString(kRaw, "reason", kLabel, errors);

      let phaseId: string | undefined;
      if (kRaw.phaseId !== undefined) {
        if (typeof kRaw.phaseId !== "string" || kRaw.phaseId.trim().length === 0) {
          errors.push(`${kLabel}.phaseId must be a non-empty string when provided`);
        } else if (!phaseIds.has(kRaw.phaseId)) {
          errors.push(`${kLabel}.phaseId "${kRaw.phaseId}" does not match any phase id`);
        } else {
          phaseId = kRaw.phaseId;
        }
      }

      outstandingChecks.push({
        id,
        description,
        reason,
        ...(phaseId !== undefined ? { phaseId } : {}),
      });
    }
  }

  const createdAt = readTimestamp(raw, "createdAt", "state", errors);
  const updatedAt = readTimestamp(raw, "updatedAt", "state", errors);

  if (createdAt && updatedAt && Date.parse(updatedAt) < Date.parse(createdAt)) {
    errors.push("state.updatedAt must not be earlier than state.createdAt");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      schemaVersion: SCHEMA_VERSION,
      project,
      mode: modeVal as PlanningMode,
      activePhase,
      phases,
      decisions,
      outstandingChecks,
      createdAt,
      updatedAt,
    },
  };
}

export function validateStateTransition(
  previous: DesignForgeState,
  next: DesignForgeState,
): string[] {
  const errors: string[] = [];

  if (next.schemaVersion !== previous.schemaVersion) {
    errors.push(
      `Cannot change schemaVersion from ${previous.schemaVersion} to ${next.schemaVersion}`,
    );
  }

  if (next.createdAt !== previous.createdAt) {
    errors.push("Cannot modify state.createdAt on update");
  }

  if (Date.parse(next.updatedAt) < Date.parse(previous.updatedAt)) {
    errors.push("state.updatedAt must not move backward from the existing state");
  }

  const prevById = new Map<string, Phase>();
  for (const phase of previous.phases) {
    prevById.set(phase.id, phase);
  }

  for (const nextPhase of next.phases) {
    const prevPhase = prevById.get(nextPhase.id);
    if (!prevPhase) {
      if (!ALLOWED_INITIAL_PHASE_STATUSES.includes(nextPhase.status)) {
        errors.push(
          `New phase "${nextPhase.id}" must start with status ${ALLOWED_INITIAL_PHASE_STATUSES.join(" or ")} (got ${nextPhase.status})`,
        );
      }
      continue;
    }
    const allowed = ALLOWED_PHASE_TRANSITIONS[prevPhase.status];
    if (!allowed.includes(nextPhase.status)) {
      errors.push(
        `Invalid phase transition for "${nextPhase.id}": ${prevPhase.status} -> ${nextPhase.status} (allowed: ${allowed.join(", ")})`,
      );
    }
  }

  return errors;
}

export type ReadStateResult =
  | { status: "missing"; path: string }
  | { status: "invalid"; path: string; errors: string[] }
  | { status: "ok"; path: string; state: DesignForgeState };

export function readState(root: string): ReadStateResult {
  const statePath = getStatePath(root);
  let text: string;
  try {
    text = fs.readFileSync(statePath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { status: "missing", path: statePath };
    }
    const message = err instanceof Error ? err.message : String(err);
    return { status: "invalid", path: statePath, errors: [`Unable to read state file: ${message}`] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { status: "invalid", path: statePath, errors: [`Invalid JSON in ${STATE_RELATIVE_PATH}: ${message}`] };
  }

  const result = validateState(parsed);
  if (!result.ok) {
    return { status: "invalid", path: statePath, errors: result.errors };
  }
  return { status: "ok", path: statePath, state: result.value };
}

function serializeState(state: DesignForgeState): string {
  return `${JSON.stringify(state, null, 2)}\n`;
}

export function writeStateExclusive(root: string, state: DesignForgeState): string {
  const dir = path.join(root, STATE_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const statePath = getStatePath(root);
  fs.writeFileSync(statePath, serializeState(state), { encoding: "utf8", flag: "wx" });
  return statePath;
}

export function writeStateAtomic(root: string, state: DesignForgeState): string {
  const dir = path.join(root, STATE_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const statePath = getStatePath(root);
  const tmpName = `.${STATE_FILE}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  const tmpPath = path.join(dir, tmpName);
  try {
    fs.writeFileSync(tmpPath, serializeState(state), { encoding: "utf8", flag: "wx" });
    fs.renameSync(tmpPath, statePath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors if temp file was never created.
    }
    throw err;
  }
  return statePath;
}
