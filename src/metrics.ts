import fs from "node:fs";
import path from "node:path";
import { STATE_DIR } from "./state.js";

export interface EfficiencyReport {
  schemaVersion: 1;
  root: string;
  stateRecords: {
    totalFiles: number;
    totalBytes: number;
    files: Array<{ file: string; bytes: number }>;
  };
  hostTelemetry: {
    status: "UNAVAILABLE" | "PROVIDED";
    durationMs: number | null;
    toolCalls: number | null;
    tokensUsed: number | null;
    note: string;
  };
}

export function measureEfficiency(root: string): EfficiencyReport {
  const dir = path.join(root, STATE_DIR);
  const files: Array<{ file: string; bytes: number }> = [];
  let totalBytes = 0;

  if (fs.existsSync(dir)) {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!d.isFile() || !d.name.endsWith(".json")) continue;
      const bytes = fs.statSync(path.join(dir, d.name)).size;
      files.push({ file: `${STATE_DIR}/${d.name}`, bytes });
      totalBytes += bytes;
    }
    files.sort((a, b) => a.file.localeCompare(b.file));
  }

  return {
    schemaVersion: 1,
    root,
    stateRecords: {
      totalFiles: files.length,
      totalBytes,
      files,
    },
    hostTelemetry: {
      status: "UNAVAILABLE",
      durationMs: null,
      toolCalls: null,
      tokensUsed: null,
      note: "Host agent runtime does not expose per-run token counts or wall-clock telemetry to the CLI. Compare paired with/without runs externally when host telemetry is available.",
    },
  };
}
