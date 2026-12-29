import { describe, expect, it } from "vitest";

import type { PresetRoom } from "./preset-document";
import {
  ROOF_OVERHANG_M,
  buildRoof,
  roofElevation,
  roofOf,
} from "./roof-model";

const room = (over: Partial<PresetRoom>): PresetRoom =>
  ({
    id: "r",
    name: "Room",
    spaceType: "living_room",
    x: 0,
    y: 0,
    w: 10,
    h: 6,
    ceilingM: 3,
    doors: 0,
    windows: 0,
    floor: 0,
    ...over,
  }) as PresetRoom;

const tan25 = Math.tan((25 * Math.PI) / 180);

describe("the roof model", () => {
  it("defaults to a 25° hip and clamps stored values", () => {
    expect(roofOf({})).toEqual({ style: "hip", pitchDeg: 25 });
    expect(roofOf({ roof: { style: "hip", pitchDeg: 80 } })).toEqual({
      style: "hip",
      pitchDeg: 45,
    });
    expect(
      roofOf({ roof: { style: "dome" as "hip", pitchDeg: Number.NaN } }),
    ).toEqual({ style: "hip", pitchDeg: 25 });
  });

  it("puts a gable ridge along the long side at the pitch's height", () => {
    const roof = buildRoof({
      rooms: [room({})],
      roof: { style: "gable", pitchDeg: 25 },
    });
    // Half of the 6 m depth rises at 25°.
    expect(roof.eaveM).toBe(3);
    expect(roof.topM).toBeCloseTo(3 + 3 * tan25, 2);
    expect(roof.slopes).toHaveLength(4 * 9);
    expect(roof.gables).toHaveLength(2 * 9);
    // From the side the gable end is a triangle; from the front the slope
    // reads as a band the full width plus both overhangs.
    const side = roofElevation(roof, "side");
    const front = roofElevation(roof, "front");
    expect(side).toHaveLength(3);
    const frontXs = front.map((p) => p[0]);
    expect(Math.min(...frontXs)).toBeCloseTo(-ROOF_OVERHANG_M, 3);
    expect(Math.max(...frontXs)).toBeCloseTo(10 + ROOF_OVERHANG_M, 3);
  });

  it("turns the ridge when the plan is deeper than it is wide", () => {
    const roof = buildRoof({ rooms: [room({ w: 6, h: 10 })] });
    expect(roof.topM).toBeCloseTo(3 + 3 * tan25, 2);
    expect(roofElevation(roof, "front")).toHaveLength(3);
  });

  it("hips every side, shortening the ridge, at the same height", () => {
    const roof = buildRoof({
      rooms: [room({})],
      roof: { style: "hip", pitchDeg: 25 },
    });
    expect(roof.gables).toHaveLength(0);
    expect(roof.topM).toBeCloseTo(3 + 3 * tan25, 2);
    // The front shows a trapezoid: eaves wider than the ridge.
    expect(roofElevation(roof, "front")).toHaveLength(4);
  });

  it("sits on the top storey and leaves a terrace open", () => {
    const roof = buildRoof({
      rooms: [
        room({}),
        room({ id: "up", floor: 1, ceilingM: 2.7 }),
        room({ id: "patio", spaceType: "terrace", x: 10, w: 4 }),
      ],
      roof: { style: "flat", pitchDeg: 25 },
    });
    expect(roof.eaveM).toBeCloseTo(5.7, 3);
    expect(roof.footprint).toEqual({ x0: 0, z0: 0, x1: 10, z1: 6 });
    expect(roof.boxes).toHaveLength(5);
    expect(roof.topM).toBeCloseTo(5.7 + 0.2 + 0.9, 3);
  });

  it("draws nothing for no roof or no rooms", () => {
    expect(
      buildRoof({ rooms: [room({})], roof: { style: "none", pitchDeg: 25 } })
        .slopes,
    ).toHaveLength(0);
    expect(buildRoof({ rooms: [] }).footprint).toBeNull();
  });

  it("draws the eaves at the drawing's own overhang, 750 mm when it names none", () => {
    const front = (overhangMm?: number) =>
      roofElevation(
        buildRoof({
          rooms: [room({})],
          roof: {
            style: "gable",
            pitchDeg: 25,
            ...(overhangMm !== undefined ? { overhangMm } : {}),
          },
        }),
        "front",
      ).map((p) => p[0]);
    // No overhang stored: the roof settings' 750 mm default, as the roof
    // plan and the take-off use.
    expect(ROOF_OVERHANG_M).toBe(0.75);
    expect(Math.min(...front())).toBeCloseTo(-0.75, 3);
    // A US drawing's 450 mm eave and a UK drawing's 300 mm eave.
    expect(Math.min(...front(450))).toBeCloseTo(-0.45, 3);
    expect(Math.max(...front(300))).toBeCloseTo(10.3, 3);
    // No overhang: the eaves sit on the wall line.
    expect(Math.min(...front(0))).toBeCloseTo(0, 3);
  });
});
