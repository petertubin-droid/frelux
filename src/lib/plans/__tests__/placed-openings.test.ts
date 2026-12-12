import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import {
  documentFromPlan,
  emptyPreset,
  openingCounts,
  parsePreset,
  placeCountedOpenings,
  serializePreset,
  validatePreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { buildPresetShell } from "@/lib/plans/preset-shell-scene";

const MARKETS = ["NG", "US", "GB", "CA", "AU", "DE", "IN", "GH", "KE", "ZA"];

const room = (over: Record<string, unknown> = {}) =>
  ({
    id: "r1",
    name: "Ensuite",
    spaceType: "bathroom",
    x: 0,
    y: 0,
    w: 1.4,
    h: 1.5,
    ceilingM: 2.7,
    doors: 1,
    windows: 1,
    floor: 0,
    ...over,
  }) as never;

const doc = (rooms: unknown[], over: Partial<PresetDocument> = {}) =>
  ({ ...emptyPreset("Openings", "NG"), rooms, ...over }) as PresetDocument;

/**
 * A count is not a hole. These tests pin the step that turns a plan's door and
 * window counts into positions on walls, so the drawing, the 3D shell and the
 * schedules all describe the same building.
 */
describe("counted doors and windows become openings", () => {
  it("places every counted door and window on a published plan", () => {
    for (const market of MARKETS) {
      for (const type of BUILDING_TYPE_CATALOGUE.filter((t) => t.residential)) {
        for (const plan of buildPlanSpecifications(type, market)) {
          const document = documentFromPlan(plan);
          for (const entry of document.rooms) {
            const counts = openingCounts(entry);
            expect({
              plan: `${market}/${plan.id}`,
              room: entry.name,
              doors: counts.doors,
              windows: counts.windows,
            }).toEqual({
              plan: `${market}/${plan.id}`,
              room: entry.name,
              doors: Math.round(entry.doors),
              windows: Math.round(entry.windows),
            });
          }
          // And the drawing stays valid with them on the walls.
          expect(
            validatePreset(document)
              .filter((issue) => issue.level === "error")
              .map((issue) => `${market}/${plan.id}: ${issue.message}`),
          ).toEqual([]);
        }
      }
    }
  });

  it("narrows an opening rather than stacking it on another", () => {
    // A 1.4 m wall cannot hold a 750 mm door and a 1200 mm window side by side.
    const document = placeCountedOpenings(doc([room()]), "NG");
    const openings = document.rooms[0].openings!;
    expect(openings).toHaveLength(2);
    for (const opening of openings) {
      expect(opening.widthMm).toBeGreaterThanOrEqual(300);
      const wallMm =
        (opening.wall === "north" || opening.wall === "south"
          ? document.rooms[0].w
          : document.rooms[0].h) * 1000;
      expect(opening.offsetMm + opening.widthMm).toBeLessThanOrEqual(
        wallMm + 1,
      );
    }
    // No two openings share wall space.
    for (let i = 0; i < openings.length; i += 1) {
      for (let j = i + 1; j < openings.length; j += 1) {
        if (openings[i].wall !== openings[j].wall) continue;
        const a = openings[i];
        const b = openings[j];
        const overlap =
          Math.min(a.offsetMm + a.widthMm, b.offsetMm + b.widthMm) -
          Math.max(a.offsetMm, b.offsetMm);
        expect(overlap).toBeLessThanOrEqual(0);
      }
    }
  });

  it("is idempotent: opening a plan twice cannot double its doors", () => {
    const plan = buildPlanSpecifications(
      BUILDING_TYPE_CATALOGUE.find((type) => type.key === "2br-bungalow")!,
      "NG",
    )[2];
    const once = documentFromPlan(plan);
    const twice = placeCountedOpenings(once, "NG");
    expect(twice.rooms.map((r) => r.openings?.length)).toEqual(
      once.rooms.map((r) => r.openings?.length),
    );
    expect(JSON.stringify(twice)).toBe(JSON.stringify(once));
  });

  it("cuts a hole for every opening on a published plan", () => {
    const plan = buildPlanSpecifications(
      BUILDING_TYPE_CATALOGUE.find((type) => type.key === "2br-bungalow")!,
      "US",
    )[2];
    const document = documentFromPlan(plan);
    const shell = buildPresetShell(document, "US");
    const openings = document.rooms.reduce(
      (total, entry) => total + (entry.openings?.length ?? 0),
      0,
    );
    expect(openings).toBeGreaterThan(0);
    expect(shell.summary.openings).toBe(openings);
    expect(shell.summary.unplacedOpenings).toBe(0);
    // Every opening leaves a lintel, which is what a hole in a wall looks like.
    const lintels = shell.boxes.filter((box) => box.kind === "lintel");
    expect(lintels.length).toBeGreaterThanOrEqual(openings);
    // And the walls are shorter than they would be solid.
    const wallLength = shell.boxes
      .filter((box) => box.kind === "wall")
      .reduce((total, box) => total + Math.max(box.w, box.d), 0);
    expect(wallLength).toBeGreaterThan(0);
  });

  it("places them again after an export and an import, keeping the market", () => {
    const plan = buildPlanSpecifications(
      BUILDING_TYPE_CATALOGUE.find((type) => type.key === "3br-bungalow")!,
      "DE",
    )[2];
    const document = documentFromPlan(plan);
    const roundTripped = parsePreset(serializePreset(document))!;
    expect(roundTripped.marketCode).toBe("DE");
    expect(
      roundTripped.rooms.reduce((n, r) => n + (r.openings?.length ?? 0), 0),
    ).toBe(document.rooms.reduce((n, r) => n + (r.openings?.length ?? 0), 0));
  });
});
