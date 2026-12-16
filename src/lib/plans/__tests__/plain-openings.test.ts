/**
 * A plain opening is wall that is never built (2026-12-14).
 *
 * The studio lets a draughtsman cut a way through with no leaf and no frame.
 * That opening must never be sold as a door, but the wall it removes must come
 * out of the figures, or the block count and the wall area are overstated
 * exactly where the drawing is widest. These tests hold both halves of that.
 */
import { describe, expect, it } from "vitest";

import { addWall, addWallOpening, type PresetWall } from "../partition-walls";
import {
  emptyPreset,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import {
  planCost,
  planEngineInput,
  plainOpeningDeduction,
} from "../plan-costing";
import { calculateBuildToRoof } from "@/lib/estimation/build-to-roof-engine";

const room = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  floor = 0,
): PresetRoom => ({
  id: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  spaceType: "bedroom",
  x,
  y,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor,
});

/** A 10 x 8 m house with one 8 m partition down the middle. */
const house = (): PresetDocument => ({
  ...emptyPreset("Ten by eight"),
  rooms: [room("Living", 0, 0, 5, 8), room("Bed", 5, 0, 5, 8)],
});

/** The same house with a hand-drawn 8 m partition, and its wall id. */
const withPartition = (): { document: PresetDocument; wall: PresetWall } => {
  const document = addWall(
    house(),
    { x: 5, y: 0 },
    { x: 5, y: 8 },
    {
      thicknessMm: 150,
    },
  );
  const wall = (document.partitions ?? [])[0];
  return { document, wall };
};

describe("plain openings are deducted, not sold", () => {
  it("measures the area a plain opening removes", () => {
    const { document, wall } = withPartition();
    const cut = addWallOpening(document, wall.id, {
      category: "opening",
      widthMm: 1200,
      heightMm: 2100,
      offsetMm: 1000,
    });
    const deduction = plainOpeningDeduction(cut);
    expect(deduction.areaM2).toBeCloseTo(1.2 * 2.1, 3);
    // The same area as a run of wall at the floor's 3 m ceiling.
    expect(deduction.runM).toBeCloseTo((1.2 * 2.1) / 3, 3);
  });

  it("takes the full wall height when the opening states none", () => {
    const { document, wall } = withPartition();
    const cut = addWallOpening(document, wall.id, {
      category: "opening",
      widthMm: 900,
      offsetMm: 500,
    });
    const deduction = plainOpeningDeduction(cut);
    expect(deduction.areaM2).toBeCloseTo(0.9 * 3, 3);
    expect(deduction.runM).toBeCloseTo(0.9, 3);
  });

  it("never counts a plain opening twice when two are cut", () => {
    const { document, wall } = withPartition();
    let cut = addWallOpening(document, wall.id, {
      category: "opening",
      widthMm: 1000,
      heightMm: 2100,
      offsetMm: 500,
    });
    cut = addWallOpening(cut, wall.id, {
      category: "opening",
      widthMm: 1000,
      heightMm: 2100,
      offsetMm: 4000,
    });
    expect(plainOpeningDeduction(cut).areaM2).toBeCloseTo(2 * 1.0 * 2.1, 3);
  });

  it("takes the face out of the wall area, not the run under it", () => {
    const bare = withPartition();
    const before = planEngineInput(bare.document, "NG");
    const cut = addWallOpening(bare.document, bare.wall.id, {
      category: "opening",
      widthMm: 1200,
      heightMm: 2100,
      offsetMm: 1000,
    });
    const after = planEngineInput(cut, "NG");
    // The DPC and footing carry on under a plain opening, so the run is whole.
    expect(after.internal_wall_length).toBe(before.internal_wall_length);
    expect(
      (after.internal_wall_void_area ?? 0) -
        (before.internal_wall_void_area ?? 0),
    ).toBeCloseTo(1.2 * 2.1, 3);
    const quantity = (input: typeof before, label: string) =>
      calculateBuildToRoof(input)
        .stages.flatMap((stage) => stage.quantities)
        .find((line) => line.label === label)?.base_quantity ?? NaN;
    expect(
      quantity(before, "Internal wall gross area") -
        quantity(after, "Internal wall gross area"),
    ).toBeCloseTo(1.2 * 2.1, 2);
    for (const label of ["DPC length", "Internal wall footing concrete"]) {
      expect(quantity(after, label)).toBeCloseTo(quantity(before, label), 6);
    }
  });

  it("comes out of the wall area the sidebar prints", () => {
    const { document, wall } = withPartition();
    const cut = addWindowAndPlain(document, wall.id);
    const cost = planCost(cut, "NG");
    expect(cost).not.toBeNull();
    const plain = plainOpeningDeduction(cut);
    expect(cost!.plainOpeningAreaM2).toBeCloseTo(plain.areaM2, 3);
    expect(cost!.netWallAreaM2).toBeCloseTo(
      Math.max(0, cost!.grossWallAreaM2 - cost!.openingsAreaM2 - plain.areaM2),
      2,
    );
    // A plain opening on its own removes wall from the net figure.
    const withoutPlain = planCost(withWindowOnly(document, wall.id), "NG")!;
    expect(withoutPlain.netWallAreaM2).toBeGreaterThan(cost!.netWallAreaM2);
  });

  it("is still kept out of the priced opening schedule", () => {
    const { document, wall } = withPartition();
    const cut = addWallOpening(document, wall.id, {
      category: "opening",
      widthMm: 1800,
      heightMm: 2100,
      offsetMm: 1000,
    });
    const schedule = planEngineInput(cut, "NG").openingGroups ?? [];
    expect(
      schedule.some((group) => /opening/i.test(String(group.label ?? ""))),
    ).toBe(false);
  });
});

/** A window in the partition, so the schedule and the deduction both move. */
function withWindowOnly(
  document: PresetDocument,
  wallId: string,
): PresetDocument {
  return addWallOpening(document, wallId, {
    category: "window",
    widthMm: 1200,
    heightMm: 1200,
    offsetMm: 1000,
  });
}

function addWindowAndPlain(
  document: PresetDocument,
  wallId: string,
): PresetDocument {
  return addWallOpening(withWindowOnly(document, wallId), wallId, {
    category: "opening",
    widthMm: 900,
    heightMm: 2100,
    offsetMm: 4000,
  });
}
