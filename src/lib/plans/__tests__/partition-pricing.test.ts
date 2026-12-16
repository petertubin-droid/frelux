/**
 * Regressions: a hand-drawn partition is priced as the wall it is.
 *
 * The engine builds every metre of internal run to the storey height, so a
 * half-height partition was priced as a full wall, and a partition in another
 * block size was priced in the plan's internal block without saying so.
 */
import { describe, expect, it } from "vitest";

import { addWall } from "../partition-walls";
import { emptyPreset, type PresetDocument } from "../preset-document";
import {
  offThicknessRuns,
  partitionHeightDeduction,
  planCost,
  thicknessAdjustment,
  planEngineInput,
} from "../plan-costing";

const house = (): PresetDocument => ({
  ...emptyPreset("Ten by eight"),
  rooms: [
    {
      id: "living",
      name: "Living",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 10,
      h: 8,
      ceilingM: 3,
      doors: 1,
      windows: 1,
      floor: 0,
    },
  ],
});

const withWall = (options: { heightMm?: number; thicknessMm?: number }) =>
  addWall(house(), { x: 5, y: 0 }, { x: 5, y: 8 }, options);

describe("partition height", () => {
  it("takes the height a partition does not have off its face, not its run", () => {
    const full = planEngineInput(withWall({}), "NG");
    const half = planEngineInput(withWall({ heightMm: 1500 }), "NG");
    // The footing and DPC still run the whole 8 m.
    expect(half.internal_wall_length).toBe(full.internal_wall_length);
    // 8 m of wall missing the top 1.5 m of a 3 m storey.
    expect(
      (half.internal_wall_void_area ?? 0) - (full.internal_wall_void_area ?? 0),
    ).toBeCloseTo(8 * 1.5, 3);
  });

  it("prices a half-height partition below a full-height one", () => {
    const full = planCost(withWall({}), "NG")!;
    const half = planCost(withWall({ heightMm: 1500 }), "NG")!;
    expect(half.grandTotal!).toBeLessThan(full.grandTotal!);
    expect(half.blocks!).toBeLessThan(full.blocks!);
  });

  it("leaves a full-height or taller partition as it was", () => {
    expect(partitionHeightDeduction(withWall({ heightMm: 3000 }), 3)).toBe(0);
    expect(partitionHeightDeduction(withWall({ heightMm: 4000 }), 3)).toBe(0);
    expect(partitionHeightDeduction(withWall({}), 3)).toBe(0);
  });
});

describe("partition thickness", () => {
  it("names a partition in a different block in the assumptions", () => {
    const cost = planCost(withWall({ thicknessMm: 225 }), "NG")!;
    expect(
      cost.assumptions.some((line) =>
        /8 m of hand-drawn wall is 225 mm thick; its footing is priced at 225 mm/.test(
          line,
        ),
      ),
    ).toBe(true);
  });

  it("says nothing for a partition in the plan's own internal block", () => {
    // The plan's internal block is 150 mm.
    const cost = planCost(withWall({ thicknessMm: 150 }), "NG")!;
    expect(
      cost.assumptions.some((line) => /hand-drawn wall is/.test(line)),
    ).toBe(false);
  });
});

describe("partition thickness changes the price", () => {
  it("prices a thicker partition above the same wall in the internal block", () => {
    const internal = planCost(withWall({ thicknessMm: 150 }), "NG")!;
    const thick = planCost(withWall({ thicknessMm: 225 }), "NG")!;
    expect(thick.grandTotal!).toBeGreaterThan(internal.grandTotal!);
    expect(thick.materialsTotal!).toBeGreaterThan(internal.materialsTotal!);
    // The wall face, and so the block count, is the same.
    expect(thick.blocks).toBe(internal.blocks);
  });

  it("prices a wider footing for a thicker wall, so a 300 mm wall costs more than 225 mm", () => {
    const mid = planCost(withWall({ thicknessMm: 225 }), "NG")!;
    const wide = planCost(withWall({ thicknessMm: 300 }), "NG")!;
    expect(wide.grandTotal!).toBeGreaterThan(mid.grandTotal!);
  });

  it("adds nothing when every partition is in the internal block", () => {
    const adj = thicknessAdjustment(withWall({ thicknessMm: 150 }), "NG");
    expect(adj.runs).toEqual([]);
    expect(adj.grandTotal).toBe(0);
    // A wall drawn with no thickness is the 115 mm default, which is not the
    // plan's 150 mm internal block, so only the 150 mm wall prices exactly as
    // the main run. Since internal walls carry their own thickness through the
    // engine (footing, floor area inside the walls), the 115 mm wall differs
    // from it by exactly its adjustment.
    const plain = planCost(withWall({}), "NG")!;
    const same = planCost(withWall({ thicknessMm: 150 }), "NG")!;
    const defaultAdj = thicknessAdjustment(withWall({}), "NG");
    expect(plain.grandTotal! - same.grandTotal!).toBeCloseTo(
      defaultAdj.grandTotal,
      2,
    );
  });

  it("totals stay consistent: grand total moves by the adjustment", () => {
    const doc = withWall({ thicknessMm: 225 });
    const adj = thicknessAdjustment(doc, "NG");
    const thick = planCost(doc, "NG")!;
    const internal = planCost(withWall({ thicknessMm: 150 }), "NG")!;
    expect(adj.grandTotal).toBeGreaterThan(0);
    expect(thick.grandTotal! - internal.grandTotal!).toBeCloseTo(
      adj.grandTotal,
      2,
    );
  });

  it("counts a part-height wall in another block at its full-height share", () => {
    const runs = offThicknessRuns(
      withWall({ thicknessMm: 225, heightMm: 1500 }),
    );
    expect(runs).toEqual([{ thicknessMm: 225, lengthM: 8, runM: 4 }]);
  });

  it("keeps an unpriced market unpriced", () => {
    const cost = planCost(withWall({ thicknessMm: 225 }), "US")!;
    expect(cost.priced).toBe(false);
    expect(cost.grandTotal).toBeNull();
    expect(cost.blocks).toBeGreaterThan(0);
  });
});
