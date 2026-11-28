// Import / export glue for the seating chart.
//
// The export lives in /shared/storage.js and produces a single JSON file of
// everything in this site's storage. The old suite wrote the same format
// with every tool's data in it; importing takes only this site's part.
//
// We continue to support a SECOND format here: pre-suite seating-chart-only
// exports (`{ classes, activeClassId, schemaVersion }`). Users may have
// these saved on disk from before the suite migration; we accept them and
// apply them locally.

import type { AppState } from "@/types";
import { SCHEMA_VERSION } from "@/types";
import { runMigrations } from "@/lib/migrations";
import * as sharedStorage from "@shared/storage.js";

/**
 * Trigger a download of the full classroom backup (everything in storage).
 * The `_state` argument is accepted for backwards compatibility with the
 * pre-suite call sites; the full suite export does not need it.
 */
export function exportStateToFile(_state?: AppState) {
  sharedStorage.downloadExport();
}

export interface ParsedImport {
  /**
   * Present when the imported file was a legacy seating-chart-only export.
   * Caller is expected to call `replaceState(state)` (or merge) to apply.
   */
  state?: AppState;

  /**
   * True when the imported file was a full suite export. The shared module
   * has already been mutated; the caller should reload the page so every
   * tool picks up the new data cleanly.
   */
  applied?: boolean;

  warnings: string[];
}

const SUITE_FORMAT_ID = "teachersdesk-classroom-export";

export async function readStateFromFile(
  file: File,
  mode: "replace" | "merge" = "replace",
): Promise<ParsedImport> {
  const text = await file.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    // Not JSON: no format below matches, so it ends at the same error.
  }
  const obj = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;

  // ── Format A: full classroom export (this site's, or the old suite's) ──
  if (obj.format === SUITE_FORMAT_ID) {
    const warnings: string[] = [];
    const incomingVersion = typeof obj.version === "number" ? obj.version : 1;
    if (incomingVersion > 1) {
      warnings.push(
        `Imported file is suite v${incomingVersion}; this app is v1. Some fields may be ignored.`,
      );
    }
    // Take only this site's part of the file. A backup from the old suite
    // also carries the other tools' data (Bingo sets, call counts), which
    // belongs to their own sites. A file with no seating chart in it is
    // refused: replacing with it would wipe this site and restore nothing.
    const fileData = (obj.data ?? {}) as Record<string, unknown>;
    const tools = fileData.tools as Record<string, unknown> | null | undefined;
    const seating = tools?.["seating-chart"] as
      | { state?: { classes?: unknown }; classes?: unknown }
      | undefined;
    if (!Array.isArray(seating?.state?.classes ?? seating?.classes)) {
      throw new Error("That backup has no seating chart in it. Nothing was changed.");
    }
    sharedStorage.importClassroom(
      {
        ...obj,
        data: {
          preferences: fileData.preferences,
          rosters: fileData.rosters,
          tools: { "seating-chart": seating },
        },
      },
      mode,
    );
    return { applied: true, warnings };
  }

  // ── Format B: legacy seating-chart-only export ──
  if (Array.isArray(obj.classes)) {
    const warnings: string[] = [];
    const incomingVersion = typeof obj.schemaVersion === "number" ? obj.schemaVersion : 1;
    if (incomingVersion < SCHEMA_VERSION) {
      warnings.push(
        `Imported file was schema v${incomingVersion}; upgraded to v${SCHEMA_VERSION} on the fly.`,
      );
    } else if (incomingVersion > SCHEMA_VERSION) {
      warnings.push(
        `Imported file is schema v${incomingVersion} (newer than this app's v${SCHEMA_VERSION}). Some fields may be ignored.`,
      );
    }
    const state = runMigrations(obj, incomingVersion);
    return { state, warnings };
  }

  throw new Error("That file is not a backup. Nothing was changed.");
}
