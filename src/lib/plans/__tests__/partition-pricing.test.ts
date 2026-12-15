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
  partitionHeightDeduction,
  planCost,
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
  it("shortens the engine's run by the height a partition does not have", () => {
    const full = planEngineInput(withWall({}), "NG").internal_wall_length;
    const half = planEngineInput(
      withWall({ heightMm: 1500 }),
      "NG",
    ).internal_wall_length;
    // 8 m of wall at half the 3 m storey is 4 m of full-height wall.
    expect(full - half).toBeCloseTo(4, 3);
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
        /8 m of hand-drawn wall is 225 mm/.test(line),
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
