// Importing a backup replaces what is in storage, so the rules that matter
// are about what a file may NOT do: bring another site's data in, or wipe
// this site because it was the wrong file.

import { beforeEach, describe, expect, it } from "vitest";
import { readStateFromFile } from "../src/lib/io";
import * as storage from "@shared/storage.js";

const file = (contents: unknown) =>
  new File([typeof contents === "string" ? contents : JSON.stringify(contents)], "backup.json");

const seating = (className: string) => ({
  state: { rooms: [], classes: [{ id: "c1", name: className, students: [], seatings: [] }] },
  version: 13,
});

// The shape the old suite exported: every tool's data in one file.
const suiteBackup = (tools: Record<string, unknown>) => ({
  format: "teachersdesk-classroom-export",
  version: 1,
  exportedAt: "2026-11-15T00:00:00.000Z",
  data: {
    preferences: { theme: "dark" },
    rosters: { c1: ["Maya"] },
    callCounts: { c1: { Maya: 3 } },
    tools,
  },
});

describe("importing a backup", () => {
  // The storage module keeps its state between tests, so start each one from
  // the same known place.
  beforeEach(() => {
    storage.setToolState("seating-chart", seating("Already here"));
    storage.setPreference("theme", "light");
  });

  it("takes this site's part of a suite backup and nothing else", async () => {
    const result = await readStateFromFile(
      file(suiteBackup({ "seating-chart": seating("Period 3"), bingo: { customSets: ["a set"] } })),
    );
    expect(result.applied).toBe(true);
    expect(storage.getToolState("seating-chart")).toEqual(seating("Period 3"));
    expect(storage.getRoster("c1")).toEqual(["Maya"]);
    expect(storage.getTheme()).toBe("dark");
    expect(storage.getToolState("bingo")).toBeNull();
    expect(storage.getCallCount("c1", "Maya")).toBe(0);
  });

  it("restores this site's own export, a renamed class included", async () => {
    storage.setToolState("seating-chart", seating("Renamed class"));
    const exported = storage.exportClassroom();
    storage.setToolState("seating-chart", seating("Changed since the backup"));

    await readStateFromFile(file(exported));
    expect(storage.getToolState("seating-chart")).toEqual(seating("Renamed class"));
  });

  it.each([
    ["a suite backup with no seating chart in it", suiteBackup({ bingo: { customSets: ["a set"] } })],
    ["a suite backup whose seating chart is not one", suiteBackup({ "seating-chart": true })],
    ["a file that is not JSON", "hello"],
    ["JSON that is not a backup", { some: "thing" }],
  ])("refuses %s and changes nothing", async (_what, contents) => {
    await expect(readStateFromFile(file(contents))).rejects.toThrow(/Nothing was changed/);
    expect(storage.getToolState("seating-chart")).toEqual(seating("Already here"));
    expect(storage.getTheme()).toBe("light");
  });
});
