/**
 * A partition is one wall. The room schedule lists it once from each room it
 * divides, which is right for plaster and paint and wrong for blockwork.
 */
import { describe, expect, it } from "vitest";
import { masonryTakeoffFromSchedule } from "@/lib/estimation/building-schedule-takeoff";
import {
  createAppliedBuildingFromPreset,
  physicalWallRunM,
} from "@/lib/measurement/building-schedule";
import { findBuildingPreset } from "@/lib/measurement/building-presets";
import { buildHomeSamples } from "@/lib/home/bungalow-sample";
import type { ScheduleInput } from "@/lib/takeoff/types";

/** Two 3 x 4 m rooms side by side: a 6 x 4 m box with one 4 m partition. */
const twoRooms: ScheduleInput = {
  id: "pair",
  rooms: ["a", "b"].map((id) => ({
    id,
    walls: [
      { id: `${id}1`, length: 3, height: 3 },
      { id: `${id}2`, length: 4, height: 3 },
      { id: `${id}3`, length: 3, height: 3 },
      { id: `${id}4`, length: 4, height: 3 },
    ],
  })),
};

describe("blockwork lays each partition once", () => {
  it("measures the built run, not the sum of room walls", () => {
    // Envelope 2 x (6 + 4) = 20 m, plus the 4 m partition = 24 m of wall.
    const doubled = masonryTakeoffFromSchedule(twoRooms, { marketCode: "NG" });
    const once = masonryTakeoffFromSchedule(
      twoRooms,
      { marketCode: "NG" },
      { physicalWallRunM: 24 },
    );
    expect(doubled.result.grossWallAreaM2).toBeCloseTo(28 * 3, 6);
    expect(once.result.grossWallAreaM2).toBeCloseTo(24 * 3, 6);
    expect(once.result.unitsRequiredGross).toBeLessThan(
      doubled.result.unitsRequiredGross,
    );
    expect(once.notes.join(" ")).toMatch(/Partitions laid once/);
  });

  it("never scales a run up", () => {
    const run = masonryTakeoffFromSchedule(
      twoRooms,
      { marketCode: "NG" },
      { physicalWallRunM: 500 },
    );
    expect(run.result.grossWallAreaM2).toBeCloseTo(28 * 3, 6);
  });

  it("reads the built run from the template: envelope plus partitions, per storey", () => {
    const applied = createAppliedBuildingFromPreset(
      findBuildingPreset("NG", "wa-2br-bungalow")!,
    );
    const t = applied.template!;
    const expected =
      (2 * (t.lengthM + t.widthM) + t.internalWallLengthM) * t.storeys;
    const run = physicalWallRunM(applied)!;
    expect(run).toBeCloseTo(expected, 1);
    // The schedule holds the envelope once and each partition twice.
    expect(applied.totals.wallRunM).toBeGreaterThan(run);
  });

  it("has nothing to read without a template", () => {
    expect(physicalWallRunM(null)).toBeNull();
    expect(
      physicalWallRunM({ totals: { wallRunM: 10 } as never, template: undefined }),
    ).toBeNull();
  });

  it("the homepage two bedroom sample counts blocks for the built walls", () => {
    const sample = buildHomeSamples("NG");
    const applied = createAppliedBuildingFromPreset(
      findBuildingPreset("NG", "wa-2br-bungalow")!,
    );
    const run = physicalWallRunM(applied)!;
    const height = applied.totals.wallHeights[0];
    const netArea = run * height - applied.totals.openingsAreaM2;
    expect(sample.blockwork.blocks).toBeGreaterThan(
      netArea * sample.blockwork.blocksPerM2,
    );
    // 5% waste, rounded up.
    expect(sample.blockwork.blocks).toBeLessThan(
      netArea * sample.blockwork.blocksPerM2 * 1.06 + 1,
    );
  });
});
