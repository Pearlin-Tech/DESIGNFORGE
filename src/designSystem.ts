import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { readBrief, BRIEF_RELATIVE_PATH, type MissingAsset } from "./brief.js";
import {
  readReferences,
  REFERENCES_RELATIVE_PATH,
  type DesignForgeReferences,
} from "./reference.js";
import { STATE_DIR } from "./state.js";

export const DESIGN_SYSTEM_FILE = "DESIGN_SYSTEM.json";
export const DESIGN_SYSTEM_RELATIVE_PATH = `${STATE_DIR}/${DESIGN_SYSTEM_FILE}`;
export const DESIGN_SYSTEM_SCHEMA_VERSION = 1;

export type DesignSystemStatus = "draft" | "confirmed";
export type MotionLevel = "none" | "subtle" | "standard" | "expressive";
export type MotionTimingSource = "observed-video" | "user-specified" | "inferred-default";
export type DecisionBasis =
  | "brief"
  | "reference"
  | "existing-brand"
  | "catalog"
  | "assumption";

export const DESIGN_SYSTEM_STATUSES: readonly DesignSystemStatus[] = ["draft", "confirmed"];
export const MOTION_LEVELS: readonly MotionLevel[] = ["none", "subtle", "standard", "expressive"];
export const MOTION_TIMING_SOURCES: readonly MotionTimingSource[] = [
  "observed-video",
  "user-specified",
  "inferred-default",
];
export const DECISION_BASES: readonly DecisionBasis[] = [
  "brief",
  "reference",
  "existing-brand",
  "catalog",
  "assumption",
];

export interface TypographyRole {
  family: string;
  size: string;
  lineHeight: string;
  weight: string;
  letterSpacing: string;
}

export interface BodyTypographyRole extends TypographyRole {
  measure: string;
}

export interface DesignSystemColors {
  background: string;
  surface: string;
  foreground: string;
  muted: string;
  accent: string;
  accentForeground: string;
  border: string;
  focus: string;
}

export interface DesignSystemTypography {
  display: TypographyRole;
  heading: TypographyRole;
  body: BodyTypographyRole;
  label: TypographyRole;
}

export interface DesignSystemSpacing {
  baseUnit: string;
  scale: Record<string, string>;
}

export interface DesignSystemLayout {
  containerMaxWidth: string;
  gutter: string;
  columns: number;
  sectionGap: string;
}

export interface DesignSystemBorders {
  hairline: string;
  width: string;
  style: string;
}

export interface DesignSystemButtonStyle {
  paddingY: string;
  paddingX: string;
  radius: string;
  minHeight: string;
  fontWeight: string;
  background: string;
  color: string;
  border: string;
}

export interface DesignSystemCardStyle {
  padding: string;
  radius: string;
  background: string;
  border: string;
  shadow: string;
}

export interface DesignSystemBreakpoints {
  mobile: string;
  tablet: string;
  desktop: string;
  wide: string;
}

export interface DesignSystemMotion {
  level: MotionLevel;
  durationFast: string;
  durationBase: string;
  durationSlow: string;
  easing: string;
  reducedMotion: {
    disableMovement: boolean;
    disableTransitions: boolean;
    note: string;
  };
  touchAlternative: string;
  timingSource: MotionTimingSource;
}

export interface DesignSystemDecision {
  id: string;
  tokenGroup: string;
  summary: string;
  basis: DecisionBasis;
  rationale: string;
  referenceIds: string[];
  observedTraits: string[];
  inferredChoices: string[];
}

export interface PageOverride {
  id: string;
  page: string;
  description: string;
  colorOverrides: Record<string, string>;
  spacingOverrides: Record<string, string>;
  layoutNotes: string;
}

export interface BrandPreservation {
  colorsPreserved: boolean;
  fontsPreserved: boolean;
  existingStyleFiles: string[];
  notes: string;
}

export interface CatalogIds {
  typography: string | null;
  layout: string | null;
  palette: string | null;
  motion: string | null;
}

export interface DesignForgeDesignSystem {
  schemaVersion: 1;
  status: DesignSystemStatus;
  catalogIds: CatalogIds;
  brandPreservation: BrandPreservation;
  colors: DesignSystemColors;
  typography: DesignSystemTypography;
  spacing: DesignSystemSpacing;
  layout: DesignSystemLayout;
  radii: Record<string, string>;
  borders: DesignSystemBorders;
  shadows: Record<string, string>;
  components: {
    button: DesignSystemButtonStyle;
    card: DesignSystemCardStyle;
  };
  breakpoints: DesignSystemBreakpoints;
  motion: DesignSystemMotion;
  decisions: DesignSystemDecision[];
  pageOverrides: PageOverride[];
  createdAt: string;
  updatedAt: string;
}

export interface ContrastCheck {
  pair: string;
  foreground: string;
  background: string;
  ratio: number | null;
  status: "PASS" | "FAIL" | "UNVERIFIED";
  note?: string;
}

export interface DesignSystemIssue {
  code:
    | "brief_missing"
    | "brief_invalid"
    | "references_missing"
    | "references_invalid"
    | "brand_mismatch"
    | "unresolved_reference"
    | "pending_conflict"
    | "unverified_motion_timing"
    | "missing_asset";
  message: string;
  referenceId?: string;
}

const ROOT_KEYS = new Set([
  "schemaVersion",
  "status",
  "catalogIds",
  "brandPreservation",
  "colors",
  "typography",
  "spacing",
  "layout",
  "radii",
  "borders",
  "shadows",
  "components",
  "breakpoints",
  "motion",
  "decisions",
  "pageOverrides",
  "createdAt",
  "updatedAt",
]);
const CATALOG_KEYS = new Set(["typography", "layout", "palette", "motion"]);
const BRAND_KEYS = new Set(["colorsPreserved", "fontsPreserved", "existingStyleFiles", "notes"]);
const COLOR_KEYS = new Set([
  "background",
  "surface",
  "foreground",
  "muted",
  "accent",
  "accentForeground",
  "border",
  "focus",
]);
const TYPO_KEYS = new Set(["display", "heading", "body", "label"]);
const TYPO_ROLE_KEYS = new Set(["family", "size", "lineHeight", "weight", "letterSpacing"]);
const BODY_ROLE_KEYS = new Set([...TYPO_ROLE_KEYS, "measure"]);
const SPACING_KEYS = new Set(["baseUnit", "scale"]);
const LAYOUT_KEYS = new Set(["containerMaxWidth", "gutter", "columns", "sectionGap"]);
const BORDER_KEYS = new Set(["hairline", "width", "style"]);
const COMPONENT_KEYS = new Set(["button", "card"]);
const BUTTON_KEYS = new Set([
  "paddingY",
  "paddingX",
  "radius",
  "minHeight",
  "fontWeight",
  "background",
  "color",
  "border",
]);
const CARD_KEYS = new Set(["padding", "radius", "background", "border", "shadow"]);
const BREAKPOINT_KEYS = new Set(["mobile", "tablet", "desktop", "wide"]);
const MOTION_KEYS = new Set([
  "level",
  "durationFast",
  "durationBase",
  "durationSlow",
  "easing",
  "reducedMotion",
  "touchAlternative",
  "timingSource",
]);
const REDUCED_MOTION_KEYS = new Set(["disableMovement", "disableTransitions", "note"]);
const DECISION_KEYS = new Set([
  "id",
  "tokenGroup",
  "summary",
  "basis",
  "rationale",
  "referenceIds",
  "observedTraits",
  "inferredChoices",
]);
const OVERRIDE_KEYS = new Set([
  "id",
  "page",
  "description",
  "colorOverrides",
  "spacingOverrides",
  "layoutNotes",
]);

const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const CSS_COLOR_RE = /^(#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(rgb|rgba|hsl|hsla|oklch|oklab)\([^)]+\)|var\(--[a-zA-Z0-9_-]+\)|transparent|currentColor)$/;
const CSS_TIME_RE = /^(0|\d+(\.\d+)?(ms|s))$/;
const CSS_TOKEN_KEY_RE = /^[a-z0-9-]+$/;

export function getDesignSystemPath(root: string): string {
  return path.join(root, STATE_DIR, DESIGN_SYSTEM_FILE);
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

function readStringRecord(
  value: unknown,
  label: string,
  errors: string[],
  options: { requireNonEmpty?: boolean; colorValues?: boolean } = {},
): Record<string, string> {
  if (!isPlainObject(value)) {
    errors.push(`${label} must be an object mapping token names to strings`);
    return {};
  }
  const keys = Object.keys(value);
  if (options.requireNonEmpty && keys.length === 0) {
    errors.push(`${label} must contain at least one entry`);
  }
  const out: Record<string, string> = {};
  for (const key of keys) {
    if (!CSS_TOKEN_KEY_RE.test(key)) {
      errors.push(`${label} key "${key}" must match /^[a-z0-9-]+$/`);
    }
    const val = value[key];
    if (typeof val !== "string" || val.trim().length === 0) {
      errors.push(`${label}.${key} must be a non-empty string`);
    } else if (options.colorValues && !CSS_COLOR_RE.test(val.trim())) {
      errors.push(`${label}.${key} must be a valid CSS color (got "${val}")`);
    } else {
      out[key] = val.trim();
    }
  }
  return out;
}

function readColorString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string {
  const val = readNonEmptyString(obj, key, label, errors);
  if (val && !CSS_COLOR_RE.test(val.trim())) {
    errors.push(`${label}.${key} must be a valid CSS color (got "${val}")`);
  }
  return val.trim();
}

function readTimeString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string {
  const val = readNonEmptyString(obj, key, label, errors);
  if (val && !CSS_TIME_RE.test(val.trim())) {
    errors.push(`${label}.${key} must be a CSS time value such as "150ms", "0.2s", or "0"`);
  }
  return val.trim();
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

function readTypoRole(
  value: unknown,
  label: string,
  errors: string[],
): TypographyRole {
  if (!isPlainObject(value)) {
    errors.push(`${label} must be an object`);
    return { family: "", size: "", lineHeight: "", weight: "", letterSpacing: "" };
  }
  checkAllowedKeys(value, TYPO_ROLE_KEYS, label, errors);
  return {
    family: readNonEmptyString(value, "family", label, errors),
    size: readNonEmptyString(value, "size", label, errors),
    lineHeight: readNonEmptyString(value, "lineHeight", label, errors),
    weight: readNonEmptyString(value, "weight", label, errors),
    letterSpacing: readNonEmptyString(value, "letterSpacing", label, errors),
  };
}

export type DesignSystemValidationResult =
  | { ok: true; value: DesignForgeDesignSystem }
  | { ok: false; errors: string[] };

export function validateDesignSystem(raw: unknown): DesignSystemValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
    return { ok: false, errors: ["Design system must be a JSON object"] };
  }
  checkAllowedKeys(raw, ROOT_KEYS, "designSystem", errors);

  if (raw.schemaVersion !== DESIGN_SYSTEM_SCHEMA_VERSION) {
    errors.push(`designSystem.schemaVersion must be ${DESIGN_SYSTEM_SCHEMA_VERSION}`);
  }

  const statusVal = raw.status;
  let status: DesignSystemStatus = "draft";
  if (
    typeof statusVal !== "string" ||
    !DESIGN_SYSTEM_STATUSES.includes(statusVal as DesignSystemStatus)
  ) {
    errors.push(`designSystem.status must be one of: ${DESIGN_SYSTEM_STATUSES.join(", ")}`);
  } else {
    status = statusVal as DesignSystemStatus;
  }

  // catalogIds
  let catalogIds: CatalogIds = { typography: null, layout: null, palette: null, motion: null };
  if (!isPlainObject(raw.catalogIds)) {
    errors.push("designSystem.catalogIds must be an object");
  } else {
    checkAllowedKeys(raw.catalogIds, CATALOG_KEYS, "designSystem.catalogIds", errors);
    catalogIds = {
      typography: readNullableString(raw.catalogIds, "typography", "designSystem.catalogIds", errors),
      layout: readNullableString(raw.catalogIds, "layout", "designSystem.catalogIds", errors),
      palette: readNullableString(raw.catalogIds, "palette", "designSystem.catalogIds", errors),
      motion: readNullableString(raw.catalogIds, "motion", "designSystem.catalogIds", errors),
    };
  }

  // brandPreservation
  let brandPreservation: BrandPreservation = {
    colorsPreserved: false,
    fontsPreserved: false,
    existingStyleFiles: [],
    notes: "",
  };
  if (!isPlainObject(raw.brandPreservation)) {
    errors.push("designSystem.brandPreservation must be an object");
  } else {
    checkAllowedKeys(raw.brandPreservation, BRAND_KEYS, "designSystem.brandPreservation", errors);
    const notes = raw.brandPreservation.notes;
    if (typeof notes !== "string") {
      errors.push("designSystem.brandPreservation.notes must be a string");
    }
    brandPreservation = {
      colorsPreserved: readBoolean(
        raw.brandPreservation,
        "colorsPreserved",
        "designSystem.brandPreservation",
        errors,
      ),
      fontsPreserved: readBoolean(
        raw.brandPreservation,
        "fontsPreserved",
        "designSystem.brandPreservation",
        errors,
      ),
      existingStyleFiles: readStringArray(
        raw.brandPreservation,
        "existingStyleFiles",
        "designSystem.brandPreservation",
        errors,
      ),
      notes: typeof notes === "string" ? notes : "",
    };
  }

  // colors
  let colors: DesignSystemColors = {
    background: "",
    surface: "",
    foreground: "",
    muted: "",
    accent: "",
    accentForeground: "",
    border: "",
    focus: "",
  };
  if (!isPlainObject(raw.colors)) {
    errors.push("designSystem.colors must be an object");
  } else {
    checkAllowedKeys(raw.colors, COLOR_KEYS, "designSystem.colors", errors);
    colors = {
      background: readColorString(raw.colors, "background", "designSystem.colors", errors),
      surface: readColorString(raw.colors, "surface", "designSystem.colors", errors),
      foreground: readColorString(raw.colors, "foreground", "designSystem.colors", errors),
      muted: readColorString(raw.colors, "muted", "designSystem.colors", errors),
      accent: readColorString(raw.colors, "accent", "designSystem.colors", errors),
      accentForeground: readColorString(raw.colors, "accentForeground", "designSystem.colors", errors),
      border: readColorString(raw.colors, "border", "designSystem.colors", errors),
      focus: readColorString(raw.colors, "focus", "designSystem.colors", errors),
    };
  }

  // typography
  const emptyRole = { family: "", size: "", lineHeight: "", weight: "", letterSpacing: "" };
  let typography: DesignSystemTypography = {
    display: emptyRole,
    heading: emptyRole,
    body: { ...emptyRole, measure: "" },
    label: emptyRole,
  };
  if (!isPlainObject(raw.typography)) {
    errors.push("designSystem.typography must be an object");
  } else {
    checkAllowedKeys(raw.typography, TYPO_KEYS, "designSystem.typography", errors);
    const display = readTypoRole(raw.typography.display, "designSystem.typography.display", errors);
    const heading = readTypoRole(raw.typography.heading, "designSystem.typography.heading", errors);
    const labelRole = readTypoRole(raw.typography.label, "designSystem.typography.label", errors);
    let body: BodyTypographyRole = { ...emptyRole, measure: "" };
    if (!isPlainObject(raw.typography.body)) {
      errors.push("designSystem.typography.body must be an object");
    } else {
      checkAllowedKeys(raw.typography.body, BODY_ROLE_KEYS, "designSystem.typography.body", errors);
      body = {
        family: readNonEmptyString(raw.typography.body, "family", "designSystem.typography.body", errors),
        size: readNonEmptyString(raw.typography.body, "size", "designSystem.typography.body", errors),
        lineHeight: readNonEmptyString(
          raw.typography.body,
          "lineHeight",
          "designSystem.typography.body",
          errors,
        ),
        weight: readNonEmptyString(raw.typography.body, "weight", "designSystem.typography.body", errors),
        letterSpacing: readNonEmptyString(
          raw.typography.body,
          "letterSpacing",
          "designSystem.typography.body",
          errors,
        ),
        measure: readNonEmptyString(raw.typography.body, "measure", "designSystem.typography.body", errors),
      };
    }
    typography = { display, heading, body, label: labelRole };
  }

  // spacing
  let spacing: DesignSystemSpacing = { baseUnit: "", scale: {} };
  if (!isPlainObject(raw.spacing)) {
    errors.push("designSystem.spacing must be an object");
  } else {
    checkAllowedKeys(raw.spacing, SPACING_KEYS, "designSystem.spacing", errors);
    spacing = {
      baseUnit: readNonEmptyString(raw.spacing, "baseUnit", "designSystem.spacing", errors),
      scale: readStringRecord(raw.spacing.scale, "designSystem.spacing.scale", errors, {
        requireNonEmpty: true,
      }),
    };
  }

  // layout
  let layout: DesignSystemLayout = {
    containerMaxWidth: "",
    gutter: "",
    columns: 12,
    sectionGap: "",
  };
  if (!isPlainObject(raw.layout)) {
    errors.push("designSystem.layout must be an object");
  } else {
    checkAllowedKeys(raw.layout, LAYOUT_KEYS, "designSystem.layout", errors);
    const cols = raw.layout.columns;
    if (typeof cols !== "number" || !Number.isInteger(cols) || cols < 1 || cols > 24) {
      errors.push("designSystem.layout.columns must be an integer between 1 and 24");
    }
    layout = {
      containerMaxWidth: readNonEmptyString(raw.layout, "containerMaxWidth", "designSystem.layout", errors),
      gutter: readNonEmptyString(raw.layout, "gutter", "designSystem.layout", errors),
      columns: typeof cols === "number" && Number.isInteger(cols) ? cols : 12,
      sectionGap: readNonEmptyString(raw.layout, "sectionGap", "designSystem.layout", errors),
    };
  }

  const radii = readStringRecord(raw.radii, "designSystem.radii", errors, { requireNonEmpty: true });

  // borders
  let borders: DesignSystemBorders = { hairline: "", width: "", style: "" };
  if (!isPlainObject(raw.borders)) {
    errors.push("designSystem.borders must be an object");
  } else {
    checkAllowedKeys(raw.borders, BORDER_KEYS, "designSystem.borders", errors);
    borders = {
      hairline: readNonEmptyString(raw.borders, "hairline", "designSystem.borders", errors),
      width: readNonEmptyString(raw.borders, "width", "designSystem.borders", errors),
      style: readNonEmptyString(raw.borders, "style", "designSystem.borders", errors),
    };
  }

  const shadows = readStringRecord(raw.shadows, "designSystem.shadows", errors, {
    requireNonEmpty: true,
  });

  // components
  let button: DesignSystemButtonStyle = {
    paddingY: "",
    paddingX: "",
    radius: "",
    minHeight: "",
    fontWeight: "",
    background: "",
    color: "",
    border: "",
  };
  let card: DesignSystemCardStyle = {
    padding: "",
    radius: "",
    background: "",
    border: "",
    shadow: "",
  };
  if (!isPlainObject(raw.components)) {
    errors.push("designSystem.components must be an object");
  } else {
    checkAllowedKeys(raw.components, COMPONENT_KEYS, "designSystem.components", errors);
    if (!isPlainObject(raw.components.button)) {
      errors.push("designSystem.components.button must be an object");
    } else {
      checkAllowedKeys(raw.components.button, BUTTON_KEYS, "designSystem.components.button", errors);
      button = {
        paddingY: readNonEmptyString(raw.components.button, "paddingY", "designSystem.components.button", errors),
        paddingX: readNonEmptyString(raw.components.button, "paddingX", "designSystem.components.button", errors),
        radius: readNonEmptyString(raw.components.button, "radius", "designSystem.components.button", errors),
        minHeight: readNonEmptyString(raw.components.button, "minHeight", "designSystem.components.button", errors),
        fontWeight: readNonEmptyString(raw.components.button, "fontWeight", "designSystem.components.button", errors),
        background: readColorString(raw.components.button, "background", "designSystem.components.button", errors),
        color: readColorString(raw.components.button, "color", "designSystem.components.button", errors),
        border: readNonEmptyString(raw.components.button, "border", "designSystem.components.button", errors),
      };
    }
    if (!isPlainObject(raw.components.card)) {
      errors.push("designSystem.components.card must be an object");
    } else {
      checkAllowedKeys(raw.components.card, CARD_KEYS, "designSystem.components.card", errors);
      card = {
        padding: readNonEmptyString(raw.components.card, "padding", "designSystem.components.card", errors),
        radius: readNonEmptyString(raw.components.card, "radius", "designSystem.components.card", errors),
        background: readColorString(raw.components.card, "background", "designSystem.components.card", errors),
        border: readNonEmptyString(raw.components.card, "border", "designSystem.components.card", errors),
        shadow: readNonEmptyString(raw.components.card, "shadow", "designSystem.components.card", errors),
      };
    }
  }

  // breakpoints
  let breakpoints: DesignSystemBreakpoints = { mobile: "", tablet: "", desktop: "", wide: "" };
  if (!isPlainObject(raw.breakpoints)) {
    errors.push("designSystem.breakpoints must be an object");
  } else {
    checkAllowedKeys(raw.breakpoints, BREAKPOINT_KEYS, "designSystem.breakpoints", errors);
    breakpoints = {
      mobile: readNonEmptyString(raw.breakpoints, "mobile", "designSystem.breakpoints", errors),
      tablet: readNonEmptyString(raw.breakpoints, "tablet", "designSystem.breakpoints", errors),
      desktop: readNonEmptyString(raw.breakpoints, "desktop", "designSystem.breakpoints", errors),
      wide: readNonEmptyString(raw.breakpoints, "wide", "designSystem.breakpoints", errors),
    };
  }

  // motion
  let motion: DesignSystemMotion = {
    level: "subtle",
    durationFast: "120ms",
    durationBase: "180ms",
    durationSlow: "300ms",
    easing: "",
    reducedMotion: { disableMovement: true, disableTransitions: false, note: "" },
    touchAlternative: "",
    timingSource: "inferred-default",
  };
  if (!isPlainObject(raw.motion)) {
    errors.push("designSystem.motion must be an object");
  } else {
    checkAllowedKeys(raw.motion, MOTION_KEYS, "designSystem.motion", errors);
    const levelVal = raw.motion.level;
    let level: MotionLevel = "subtle";
    if (typeof levelVal !== "string" || !MOTION_LEVELS.includes(levelVal as MotionLevel)) {
      errors.push(`designSystem.motion.level must be one of: ${MOTION_LEVELS.join(", ")}`);
    } else {
      level = levelVal as MotionLevel;
    }

    const timingVal = raw.motion.timingSource;
    let timingSource: MotionTimingSource = "inferred-default";
    if (
      typeof timingVal !== "string" ||
      !MOTION_TIMING_SOURCES.includes(timingVal as MotionTimingSource)
    ) {
      errors.push(
        `designSystem.motion.timingSource must be one of: ${MOTION_TIMING_SOURCES.join(", ")}`,
      );
    } else {
      timingSource = timingVal as MotionTimingSource;
    }

    let reducedMotion = { disableMovement: true, disableTransitions: false, note: "" };
    if (!isPlainObject(raw.motion.reducedMotion)) {
      errors.push("designSystem.motion.reducedMotion must be an object");
    } else {
      checkAllowedKeys(
        raw.motion.reducedMotion,
        REDUCED_MOTION_KEYS,
        "designSystem.motion.reducedMotion",
        errors,
      );
      reducedMotion = {
        disableMovement: readBoolean(
          raw.motion.reducedMotion,
          "disableMovement",
          "designSystem.motion.reducedMotion",
          errors,
        ),
        disableTransitions: readBoolean(
          raw.motion.reducedMotion,
          "disableTransitions",
          "designSystem.motion.reducedMotion",
          errors,
        ),
        note: readNonEmptyString(
          raw.motion.reducedMotion,
          "note",
          "designSystem.motion.reducedMotion",
          errors,
        ),
      };
    }

    motion = {
      level,
      durationFast: readTimeString(raw.motion, "durationFast", "designSystem.motion", errors),
      durationBase: readTimeString(raw.motion, "durationBase", "designSystem.motion", errors),
      durationSlow: readTimeString(raw.motion, "durationSlow", "designSystem.motion", errors),
      easing: readNonEmptyString(raw.motion, "easing", "designSystem.motion", errors),
      reducedMotion,
      touchAlternative: readNonEmptyString(raw.motion, "touchAlternative", "designSystem.motion", errors),
      timingSource,
    };
  }

  // decisions
  const decisions: DesignSystemDecision[] = [];
  const decisionIds = new Set<string>();
  if (!Array.isArray(raw.decisions)) {
    errors.push("designSystem.decisions must be an array");
  } else {
    for (let i = 0; i < raw.decisions.length; i++) {
      const dRaw = raw.decisions[i];
      const label = `designSystem.decisions[${i}]`;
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
      const basisVal = dRaw.basis;
      let basis: DecisionBasis = "assumption";
      if (typeof basisVal !== "string" || !DECISION_BASES.includes(basisVal as DecisionBasis)) {
        errors.push(`${label}.basis must be one of: ${DECISION_BASES.join(", ")}`);
      } else {
        basis = basisVal as DecisionBasis;
      }
      const referenceIds = readStringArray(dRaw, "referenceIds", label, errors);
      if (basis === "reference" && referenceIds.length === 0) {
        errors.push(`${label}.referenceIds must contain at least one ID when basis is "reference"`);
      }
      decisions.push({
        id,
        tokenGroup: readNonEmptyString(dRaw, "tokenGroup", label, errors),
        summary: readNonEmptyString(dRaw, "summary", label, errors),
        basis,
        rationale: readNonEmptyString(dRaw, "rationale", label, errors),
        referenceIds,
        observedTraits: readStringArray(dRaw, "observedTraits", label, errors),
        inferredChoices: readStringArray(dRaw, "inferredChoices", label, errors),
      });
    }
    if (status === "confirmed" && decisions.length === 0) {
      errors.push("designSystem.decisions must contain at least one entry when status is confirmed");
    }
  }

  // pageOverrides
  const pageOverrides: PageOverride[] = [];
  const overrideIds = new Set<string>();
  const overridePages = new Set<string>();
  if (!Array.isArray(raw.pageOverrides)) {
    errors.push("designSystem.pageOverrides must be an array");
  } else {
    for (let i = 0; i < raw.pageOverrides.length; i++) {
      const oRaw = raw.pageOverrides[i];
      const label = `designSystem.pageOverrides[${i}]`;
      if (!isPlainObject(oRaw)) {
        errors.push(`${label} must be an object`);
        continue;
      }
      checkAllowedKeys(oRaw, OVERRIDE_KEYS, label, errors);
      const id = readNonEmptyString(oRaw, "id", label, errors);
      if (id) {
        if (overrideIds.has(id)) errors.push(`${label}.id "${id}" is duplicated`);
        else overrideIds.add(id);
      }
      const page = readNonEmptyString(oRaw, "page", label, errors);
      if (page) {
        if (!CSS_TOKEN_KEY_RE.test(page)) {
          errors.push(`${label}.page "${page}" must match /^[a-z0-9-]+$/`);
        }
        if (overridePages.has(page)) {
          errors.push(`${label}.page "${page}" is duplicated`);
        } else {
          overridePages.add(page);
        }
      }
      pageOverrides.push({
        id,
        page,
        description: readNonEmptyString(oRaw, "description", label, errors),
        colorOverrides: readStringRecord(oRaw.colorOverrides, `${label}.colorOverrides`, errors, {
          colorValues: true,
        }),
        spacingOverrides: readStringRecord(
          oRaw.spacingOverrides,
          `${label}.spacingOverrides`,
          errors,
        ),
        layoutNotes: readNonEmptyString(oRaw, "layoutNotes", label, errors),
      });
    }
  }

  const createdAt = readTimestamp(raw, "createdAt", "designSystem", errors);
  const updatedAt = readTimestamp(raw, "updatedAt", "designSystem", errors);
  if (createdAt && updatedAt && Date.parse(updatedAt) < Date.parse(createdAt)) {
    errors.push("designSystem.updatedAt must not be earlier than designSystem.createdAt");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      schemaVersion: DESIGN_SYSTEM_SCHEMA_VERSION,
      status,
      catalogIds,
      brandPreservation,
      colors,
      typography,
      spacing,
      layout,
      radii,
      borders,
      shadows,
      components: { button, card },
      breakpoints,
      motion,
      decisions,
      pageOverrides,
      createdAt,
      updatedAt,
    },
  };
}

export function validateDesignSystemUpdate(
  previous: DesignForgeDesignSystem,
  next: DesignForgeDesignSystem,
): string[] {
  const errors: string[] = [];
  if (next.schemaVersion !== previous.schemaVersion) {
    errors.push(
      `Cannot change designSystem.schemaVersion from ${previous.schemaVersion} to ${next.schemaVersion}`,
    );
  }
  if (next.createdAt !== previous.createdAt) {
    errors.push("Cannot modify designSystem.createdAt on update");
  }
  if (Date.parse(next.updatedAt) < Date.parse(previous.updatedAt)) {
    errors.push("designSystem.updatedAt must not move backward from the existing design system");
  }
  return errors;
}

function parseHexRgb(color: string): [number, number, number] | null {
  const trimmed = color.trim();
  const match = HEX_COLOR_RE.exec(trimmed);
  if (!match) return null;
  const raw = match[1]!;
  if (raw.length === 3) {
    return [
      parseInt(raw[0]! + raw[0]!, 16),
      parseInt(raw[1]! + raw[1]!, 16),
      parseInt(raw[2]! + raw[2]!, 16),
    ];
  }
  return [
    parseInt(raw.slice(0, 2), 16),
    parseInt(raw.slice(2, 4), 16),
    parseInt(raw.slice(4, 6), 16),
  ];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function measureContrast(
  pair: string,
  foreground: string,
  background: string,
  minRatio = 4.5,
): ContrastCheck {
  const fg = parseHexRgb(foreground);
  const bg = parseHexRgb(background);
  if (!fg || !bg) {
    return {
      pair,
      foreground,
      background,
      ratio: null,
      status: "UNVERIFIED",
      note: "Contrast check supports #RGB/#RRGGBB hex tokens only",
    };
  }
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const ratio = Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
  return {
    pair,
    foreground,
    background,
    ratio,
    status: ratio >= minRatio ? "PASS" : "FAIL",
  };
}

export function checkDesignSystemContrast(system: DesignForgeDesignSystem): ContrastCheck[] {
  return [
    measureContrast("foreground / background", system.colors.foreground, system.colors.background),
    measureContrast("foreground / surface", system.colors.foreground, system.colors.surface),
    measureContrast("muted / background", system.colors.muted, system.colors.background),
    measureContrast("accentForeground / accent", system.colors.accentForeground, system.colors.accent),
    measureContrast("button.color / button.background", system.components.button.color, system.components.button.background),
  ];
}

export function checkDesignSystemLinks(
  root: string,
  system: DesignForgeDesignSystem,
): { issues: DesignSystemIssue[]; missingAssets: MissingAsset[] } {
  const issues: DesignSystemIssue[] = [];
  let missingAssets: MissingAsset[] = [];

  const briefResult = readBrief(root);
  if (briefResult.status === "missing") {
    issues.push({
      code: "brief_missing",
      message: `${BRIEF_RELATIVE_PATH} does not exist yet`,
    });
  } else if (briefResult.status === "invalid") {
    issues.push({
      code: "brief_invalid",
      message: `${BRIEF_RELATIVE_PATH} failed validation: ${briefResult.errors.join("; ")}`,
    });
  } else {
    const brief = briefResult.brief;
    missingAssets = brief.missingAssets;
    if (brief.project.existingBrand.preserveColors && !system.brandPreservation.colorsPreserved) {
      issues.push({
        code: "brand_mismatch",
        message: `${BRIEF_RELATIVE_PATH} locks existing brand colors (preserveColors=true), but brandPreservation.colorsPreserved is false`,
      });
    }
    if (brief.project.existingBrand.preserveFonts && !system.brandPreservation.fontsPreserved) {
      issues.push({
        code: "brand_mismatch",
        message: `${BRIEF_RELATIVE_PATH} locks existing brand fonts (preserveFonts=true), but brandPreservation.fontsPreserved is false`,
      });
    }
    for (const asset of brief.missingAssets) {
      if (asset.blocking) {
        issues.push({
          code: "missing_asset",
          message: `Blocking missing asset "${asset.id}": ${asset.item}`,
        });
      }
    }
  }

  const refsResult = readReferences(root);
  const referencedIds = new Set<string>();
  for (const d of system.decisions) {
    for (const id of d.referenceIds) referencedIds.add(id);
  }

  if (refsResult.status === "missing") {
    if (referencedIds.size > 0 || system.motion.timingSource === "observed-video") {
      issues.push({
        code: "references_missing",
        message: `${REFERENCES_RELATIVE_PATH} does not exist yet, so linked reference IDs or observed motion claims cannot be verified`,
      });
    }
  } else if (refsResult.status === "invalid") {
    issues.push({
      code: "references_invalid",
      message: `${REFERENCES_RELATIVE_PATH} failed validation: ${refsResult.errors.join("; ")}`,
    });
  } else {
    const refs: DesignForgeReferences = refsResult.references;
    const refMap = new Map(refs.references.map((r) => [r.id, r]));

    for (const id of referencedIds) {
      if (!refMap.has(id)) {
        issues.push({
          code: "unresolved_reference",
          referenceId: id,
          message: `Design system references "${id}", which was not found in ${REFERENCES_RELATIVE_PATH}`,
        });
      }
    }

    for (const conflict of refs.conflicts) {
      if (conflict.resolvedBy !== "pending") continue;
      const matchingId = conflict.referenceIds.find((id) => referencedIds.has(id));
      if (matchingId) {
        issues.push({
          code: "pending_conflict",
          referenceId: matchingId,
          message: `Pending reference conflict "${conflict.id}" affects aspect "${conflict.aspect}" (${conflict.referenceIds.join(", ")})`,
        });
      }
    }

    if (system.motion.timingSource === "observed-video") {
      const hasObservedVideo = refs.references.some(
        (r) =>
          r.sourceType === "video" &&
          r.inspectionMethod === "video-frames" &&
          (r.accessStatus === "inspected" || r.accessStatus === "partial"),
      );
      if (!hasObservedVideo) {
        issues.push({
          code: "unverified_motion_timing",
          message:
            'motion.timingSource is "observed-video", but REFERENCES.json has no video reference inspected via "video-frames". Screenshots cannot establish animation timing.',
        });
      }
    }
  }

  return { issues, missingAssets };
}

export function generateDesignSystemCss(system: DesignForgeDesignSystem): string {
  const refIds = [...new Set(system.decisions.flatMap((d) => d.referenceIds))].sort();
  const lines: string[] = [
    "/* Generated by DESIGNFORGE (schemaVersion: 1) */",
    `/* Status: ${system.status} | Motion: ${system.motion.level} (${system.motion.timingSource}) */`,
    `/* Catalog IDs: typography=${system.catalogIds.typography ?? "none"}, layout=${system.catalogIds.layout ?? "none"}, palette=${system.catalogIds.palette ?? "none"}, motion=${system.catalogIds.motion ?? "none"} */`,
    `/* References: ${refIds.length > 0 ? refIds.join(", ") : "none"} */`,
    "",
    ":root {",
    "  /* Colors */",
    `  --df-color-background: ${system.colors.background};`,
    `  --df-color-surface: ${system.colors.surface};`,
    `  --df-color-foreground: ${system.colors.foreground};`,
    `  --df-color-muted: ${system.colors.muted};`,
    `  --df-color-accent: ${system.colors.accent};`,
    `  --df-color-accent-foreground: ${system.colors.accentForeground};`,
    `  --df-color-border: ${system.colors.border};`,
    `  --df-color-focus: ${system.colors.focus};`,
    "",
    "  /* Typography */",
    `  --df-font-display: ${system.typography.display.family};`,
    `  --df-text-display-size: ${system.typography.display.size};`,
    `  --df-text-display-leading: ${system.typography.display.lineHeight};`,
    `  --df-text-display-weight: ${system.typography.display.weight};`,
    `  --df-text-display-tracking: ${system.typography.display.letterSpacing};`,
    `  --df-font-heading: ${system.typography.heading.family};`,
    `  --df-text-heading-size: ${system.typography.heading.size};`,
    `  --df-text-heading-leading: ${system.typography.heading.lineHeight};`,
    `  --df-text-heading-weight: ${system.typography.heading.weight};`,
    `  --df-text-heading-tracking: ${system.typography.heading.letterSpacing};`,
    `  --df-font-body: ${system.typography.body.family};`,
    `  --df-text-body-size: ${system.typography.body.size};`,
    `  --df-text-body-leading: ${system.typography.body.lineHeight};`,
    `  --df-text-body-weight: ${system.typography.body.weight};`,
    `  --df-text-body-tracking: ${system.typography.body.letterSpacing};`,
    `  --df-text-body-measure: ${system.typography.body.measure};`,
    `  --df-font-label: ${system.typography.label.family};`,
    `  --df-text-label-size: ${system.typography.label.size};`,
    `  --df-text-label-leading: ${system.typography.label.lineHeight};`,
    `  --df-text-label-weight: ${system.typography.label.weight};`,
    `  --df-text-label-tracking: ${system.typography.label.letterSpacing};`,
    "",
    "  /* Spacing & Layout */",
    `  --df-space-unit: ${system.spacing.baseUnit};`,
    ...Object.entries(system.spacing.scale)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `  --df-space-${k}: ${v};`),
    `  --df-layout-max-width: ${system.layout.containerMaxWidth};`,
    `  --df-layout-gutter: ${system.layout.gutter};`,
    `  --df-layout-columns: ${system.layout.columns};`,
    `  --df-layout-section-gap: ${system.layout.sectionGap};`,
    "",
    "  /* Borders, Radii & Shadows */",
    `  --df-border-hairline: ${system.borders.hairline};`,
    `  --df-border-width: ${system.borders.width};`,
    `  --df-border-style: ${system.borders.style};`,
    ...Object.entries(system.radii)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `  --df-radius-${k}: ${v};`),
    ...Object.entries(system.shadows)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `  --df-shadow-${k}: ${v};`),
    "",
    "  /* Components */",
    `  --df-btn-py: ${system.components.button.paddingY};`,
    `  --df-btn-px: ${system.components.button.paddingX};`,
    `  --df-btn-radius: ${system.components.button.radius};`,
    `  --df-btn-min-height: ${system.components.button.minHeight};`,
    `  --df-btn-font-weight: ${system.components.button.fontWeight};`,
    `  --df-btn-bg: ${system.components.button.background};`,
    `  --df-btn-color: ${system.components.button.color};`,
    `  --df-btn-border: ${system.components.button.border};`,
    `  --df-card-padding: ${system.components.card.padding};`,
    `  --df-card-radius: ${system.components.card.radius};`,
    `  --df-card-bg: ${system.components.card.background};`,
    `  --df-card-border: ${system.components.card.border};`,
    `  --df-card-shadow: ${system.components.card.shadow};`,
    "",
    "  /* Breakpoint Reference */",
    `  --df-bp-mobile: ${system.breakpoints.mobile};`,
    `  --df-bp-tablet: ${system.breakpoints.tablet};`,
    `  --df-bp-desktop: ${system.breakpoints.desktop};`,
    `  --df-bp-wide: ${system.breakpoints.wide};`,
    "",
    "  /* Motion */",
    `  --df-motion-fast: ${system.motion.durationFast};`,
    `  --df-motion-base: ${system.motion.durationBase};`,
    `  --df-motion-slow: ${system.motion.durationSlow};`,
    `  --df-motion-easing: ${system.motion.easing};`,
    "}",
  ];

  for (const override of system.pageOverrides) {
    lines.push("", `[data-page="${override.page}"] {`);
    for (const [k, v] of Object.entries(override.colorOverrides).sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      lines.push(`  --df-color-${k}: ${v};`);
    }
    for (const [k, v] of Object.entries(override.spacingOverrides).sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      lines.push(`  --df-space-${k}: ${v};`);
    }
    lines.push("}");
  }

  lines.push("", "@media (prefers-reduced-motion: reduce) {");
  if (system.motion.reducedMotion.disableTransitions) {
    lines.push(
      "  :root {",
      "    --df-motion-fast: 0ms;",
      "    --df-motion-base: 0ms;",
      "    --df-motion-slow: 0ms;",
      "  }",
    );
  }
  if (system.motion.reducedMotion.disableMovement) {
    lines.push(
      "  *, *::before, *::after {",
      "    scroll-behavior: auto !important;",
      "    animation-duration: 0.01ms !important;",
      "    animation-iteration-count: 1 !important;",
      "  }",
    );
  }
  if (system.motion.reducedMotion.disableTransitions) {
    lines.push(
      "  *, *::before, *::after {",
      "    transition-duration: 0.01ms !important;",
      "  }",
    );
  }
  lines.push("}", "");

  return lines.join("\n");
}

export function formatDesignSystemSummary(
  system: DesignForgeDesignSystem,
  issues: DesignSystemIssue[],
  contrast: ContrastCheck[],
): string {
  const failingContrast = contrast.filter((c) => c.status === "FAIL").length;
  const lines = [
    `Status: ${system.status} | Motion: ${system.motion.level} (${system.motion.timingSource}) | Overrides: ${system.pageOverrides.length}`,
    `Brand preservation: colors=${system.brandPreservation.colorsPreserved}, fonts=${system.brandPreservation.fontsPreserved}`,
    `Decisions: ${system.decisions.length} | Contrast checks: ${contrast.length} (${failingContrast} failing)`,
  ];
  if (issues.length > 0) {
    lines.push(`Issues (${issues.length}): ${issues.map((i) => i.code).join(", ")}`);
  }
  return lines.join("\n");
}

export type ReadDesignSystemResult =
  | { status: "missing"; path: string }
  | { status: "invalid"; path: string; errors: string[] }
  | { status: "ok"; path: string; designSystem: DesignForgeDesignSystem };

export function readDesignSystem(root: string): ReadDesignSystemResult {
  const filePath = getDesignSystemPath(root);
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
      errors: [`Unable to read design system file: ${message}`],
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
      errors: [`Invalid JSON in ${DESIGN_SYSTEM_RELATIVE_PATH}: ${message}`],
    };
  }

  const result = validateDesignSystem(parsed);
  if (!result.ok) {
    return { status: "invalid", path: filePath, errors: result.errors };
  }
  return { status: "ok", path: filePath, designSystem: result.value };
}

export function writeDesignSystemAtomic(root: string, system: DesignForgeDesignSystem): string {
  const dir = path.join(root, STATE_DIR);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = getDesignSystemPath(root);
  const tmpName = `.${DESIGN_SYSTEM_FILE}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  const tmpPath = path.join(dir, tmpName);
  const content = `${JSON.stringify(system, null, 2)}\n`;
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
