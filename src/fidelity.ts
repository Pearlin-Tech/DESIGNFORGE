import fs from "node:fs";
import { readDesignSystem } from "./designSystem.js";
import { readReferences, type ReferenceAspect } from "./reference.js";

export type FidelityStatus = "PASS" | "WARN" | "UNVERIFIED";

export interface AspectFidelityItem {
  aspect: ReferenceAspect;
  status: FidelityStatus;
  traceability: "PASS" | "WARN";
  functionalVerification: "PASS" | "FAIL" | "UNVERIFIED";
  visualReview: "UNVERIFIED";
  matches: string[];
  differs: string[];
  whyItMatters: string;
  suggestedCorrection: string | null;
  evidence: string;
}

export interface ReferenceFidelityEntry {
  referenceId: string;
  sourceType: string;
  accessStatus: string;
  inspectionMethod: string;
  assignedAspects: ReferenceAspect[];
  items: AspectFidelityItem[];
}

export interface ReferenceFidelityReport {
  schemaVersion: 1;
  root: string;
  references: ReferenceFidelityEntry[];
  summary: {
    referencesReviewed: number;
    aspectsTotal: number;
    pass: number;
    warn: number;
    unverified: number;
    traceable: number;
    functionallyVerified: number;
    visualUnverified: number;
  };
  limitations: string[];
}

interface MinimalVerifyReport {
  viewports?: Array<{ name: string; overflow?: boolean; h1FontFamily?: string; bodyFontFamily?: string }>;
  reducedMotion?: { status?: string; detail?: string };
  interactions?: Array<{ id: string; status: string; detail: string }>;
  images?: Array<{ src: string; loaded?: boolean; naturalWidth?: number }>;
}

const MOTION_ASPECTS = new Set<ReferenceAspect>(["motion", "scroll", "interaction"]);

export function runReferenceCompare(
  root: string,
  verifyReportPath?: string,
): ReferenceFidelityReport {
  const refsResult = readReferences(root);
  if (refsResult.status !== "ok") {
    throw new Error(
      refsResult.status === "missing"
        ? `References file not found at ${refsResult.path}`
        : `Invalid references file: ${refsResult.errors.join("; ")}`,
    );
  }

  const dsResult = readDesignSystem(root);
  const ds = dsResult.status === "ok" ? dsResult.designSystem : null;

  let verify: MinimalVerifyReport | null = null;
  if (verifyReportPath) {
    const raw = fs.readFileSync(verifyReportPath, "utf8");
    verify = JSON.parse(raw) as MinimalVerifyReport;
  }

  const entries: ReferenceFidelityEntry[] = [];
  let aspectsTotal = 0;
  let pass = 0;
  let warn = 0;
  let unverified = 0;
  let traceable = 0;
  let functionallyVerified = 0;
  let visualUnverified = 0;

  for (const ref of refsResult.references.references) {
    const items: AspectFidelityItem[] = [];
    const linkedDecisions = ds
      ? ds.decisions.filter((d) => d.referenceIds.includes(ref.id))
      : [];

    for (const aspect of ref.governs) {
      aspectsTotal++;
      visualUnverified++;
      const aspectTraceability: "PASS" | "WARN" = linkedDecisions.length > 0 ? "PASS" : "WARN";
      if (aspectTraceability === "PASS") traceable++;

      // Unavailable references can never be falsely marked matching.
      if (ref.accessStatus === "unavailable") {
        unverified++;
        items.push({
          aspect,
          status: "UNVERIFIED",
          traceability: aspectTraceability,
          functionalVerification: "UNVERIFIED",
          visualReview: "UNVERIFIED",
          matches: [],
          differs: [],
          whyItMatters: `Reference "${ref.id}" was assigned to govern "${aspect}", so visual drift cannot be ruled out without inspection.`,
          suggestedCorrection: "Inspect the URL with a permitted browser or supply manual screenshots/clips.",
          evidence: ref.unavailable.join("; ") || "Source unavailable — not inspected.",
        });
        continue;
      }

      // Static screenshots cannot establish animation/scroll timing.
      if (ref.sourceType === "screenshot" && MOTION_ASPECTS.has(aspect)) {
        unverified++;
        items.push({
          aspect,
          status: "UNVERIFIED",
          traceability: aspectTraceability,
          functionalVerification: "UNVERIFIED",
          visualReview: "UNVERIFIED",
          matches: [],
          differs: [],
          whyItMatters: "Motion timing, easing, and scroll triggers cannot be observed in a static screenshot.",
          suggestedCorrection: "Provide a short motion video clip inspected via video-frames, or confirm timingSource remains inferred-default.",
          evidence: "Static screenshot reference — exact timing not established.",
        });
        continue;
      }

      // Video notes without video-frames cannot claim verified timing.
      if (
        ref.sourceType === "video" &&
        MOTION_ASPECTS.has(aspect) &&
        ref.inspectionMethod !== "video-frames"
      ) {
        unverified++;
        items.push({
          aspect,
          status: "UNVERIFIED",
          traceability: aspectTraceability,
          functionalVerification: "UNVERIFIED",
          visualReview: "UNVERIFIED",
          matches: [],
          differs: [],
          whyItMatters: "Video sequence frames were not inspected; motion fidelity cannot be verified.",
          suggestedCorrection: "Inspect video frames or mark timing as user-specified/inferred-default.",
          evidence: `inspectionMethod="${ref.inspectionMethod}" (video-frames required for verified motion).`,
        });
        continue;
      }

      const matches: string[] = [];
      const differs: string[] = [];
      const evidenceParts: string[] = [];
      let funcStatus: "PASS" | "FAIL" | "UNVERIFIED" = "UNVERIFIED";

      const relevantObs = ref.observations.filter((o) => o.aspect === aspect);
      if (relevantObs.length > 0) {
        evidenceParts.push(`Observations: ${relevantObs.map((o) => o.detail).join(" | ")}`);
      }
      if (linkedDecisions.length > 0) {
        matches.push(`Linked in DESIGN_SYSTEM.json (${linkedDecisions.map((d) => d.id).join(", ")})`);
      } else {
        differs.push(`No DESIGN_SYSTEM.json decision explicitly cites reference "${ref.id}".`);
      }

      if (verify) {
        if (aspect === "responsive" && verify.viewports?.length) {
          const overflows = verify.viewports.filter((v) => v.overflow);
          if (overflows.length === 0) {
            matches.push(`Zero horizontal overflow across ${verify.viewports.map((v) => v.name).join(", ")}`);
            funcStatus = "PASS";
          } else {
            differs.push(`Overflow detected at: ${overflows.map((v) => v.name).join(", ")}`);
            funcStatus = "FAIL";
          }
        }
        if (aspect === "reduced-motion" && verify.reducedMotion?.status) {
          if (verify.reducedMotion.status === "PASS") {
            matches.push(`Reduced-motion browser check passed (${verify.reducedMotion.detail ?? "ok"})`);
            funcStatus = "PASS";
          } else {
            differs.push(`Reduced-motion check status: ${verify.reducedMotion.status}`);
            funcStatus = "FAIL";
          }
        }
        if (aspect === "typography" && verify.viewports?.length) {
          const desk = verify.viewports[0]!;
          if (desk.h1FontFamily) {
            evidenceParts.push(`Rendered h1 font: ${desk.h1FontFamily}`);
            funcStatus = "PASS";
          }
        }
        if (aspect === "photography" && verify.images?.length) {
          const broken = verify.images.filter((i) => i.loaded === false);
          if (broken.length === 0) {
            matches.push(`All ${verify.images.length} rendered image(s) loaded`);
            funcStatus = "PASS";
          } else {
            differs.push(`Unloaded image(s): ${broken.map((b) => b.src).join(", ")}`);
            funcStatus = "FAIL";
          }
        }
      } else if (aspect === "responsive" || aspect === "reduced-motion") {
        unverified++;
        items.push({
          aspect,
          status: "UNVERIFIED",
          traceability: aspectTraceability,
          functionalVerification: "UNVERIFIED",
          visualReview: "UNVERIFIED",
          matches,
          differs,
          whyItMatters: `Runtime verification report required to confirm "${aspect}" fidelity in a real browser.`,
          suggestedCorrection: "Run `designforge verify browser` and pass `--verify-report <path>` to compare rendered output.",
          evidence: evidenceParts.join("; ") || "No browser verification report supplied.",
        });
        continue;
      }

      if (funcStatus === "PASS") functionallyVerified++;

      if (ref.inspectionMethod === "user-notes" && MOTION_ASPECTS.has(aspect)) {
        differs.push("Motion described in user notes only — exact timing/easing remains inferred-default.");
      }

      // A linked reference or loaded image alone never establishes visual fidelity.
      const status: FidelityStatus =
        differs.length > 0
          ? "WARN"
          : funcStatus === "PASS" && (aspect === "responsive" || aspect === "reduced-motion")
            ? "PASS"
            : "UNVERIFIED";

      if (status === "PASS") pass++;
      else if (status === "WARN") warn++;
      else unverified++;

      items.push({
        aspect,
        status,
        traceability: aspectTraceability,
        functionalVerification: funcStatus,
        visualReview: "UNVERIFIED",
        matches,
        differs,
        whyItMatters: `Assigned aspect "${aspect}" shapes alignment with developer reference "${ref.id}".`,
        suggestedCorrection:
          differs.length > 0
            ? `Review differing notes for "${aspect}" and either align tokens/layout or record an explicit override decision.`
            : status === "UNVERIFIED"
              ? `Traceability/loading alone cannot confirm "${aspect}" visual fidelity; inspect desktop/mobile screenshots side-by-side.`
              : null,
        evidence: evidenceParts.join("; ") || `Reference accessStatus=${ref.accessStatus}, method=${ref.inspectionMethod}.`,
      });
    }

    entries.push({
      referenceId: ref.id,
      sourceType: ref.sourceType,
      accessStatus: ref.accessStatus,
      inspectionMethod: ref.inspectionMethod,
      assignedAspects: ref.governs,
      items,
    });
  }

  return {
    schemaVersion: 1,
    root,
    references: entries,
    summary: {
      referencesReviewed: entries.length,
      aspectsTotal,
      pass,
      warn,
      unverified,
      traceable,
      functionallyVerified,
      visualUnverified,
    },
    limitations: [
      "Compares only aspects explicitly assigned in REFERENCES.json governs[].",
      "Traceability (DESIGN_SYSTEM.json links), functional checks (loading/overflow/reduced-motion), and human visual review are reported separately.",
      "A linked reference or loaded image alone never establishes visual fidelity; visualReview stays UNVERIFIED until screenshot review is recorded.",
      "Static screenshots never establish animation timing; inaccessible URLs always report UNVERIFIED.",
    ],
  };
}
