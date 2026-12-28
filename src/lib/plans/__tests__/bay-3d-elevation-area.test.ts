/**
 * Bay and bow windows past the plan: the floor they add is measured and
 * priced, the 3D shell builds them standing out from the wall, and the
 * elevations draw their facets, low wall and roof instead of a flat window.
 */
import { describe, expect, it } from "vitest";
import {
  bayAreaBeyondExtent,
  emptyPreset,
  measuresOf,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { bayFrame, bayPlanPolygon } from "@/lib/plans/bay-geometry";
import { bayFloorAreaM2 } from "@/lib/plans/opening-styles";
import { buildPresetShell } from "@/lib/plans/preset-shell-scene";
import { buildElevation } from "@/lib/plans/elevation-scene";
import { buildRoof } from "@/lib/plans/roof-model";
import { planCost, planEngineInput } from "@/lib/plans/plan-costing";
import {
  calculateBuildToRoof,
  internalFloorArea,
} from "@/lib/estimation/build-to-roof-engine";

const bayWindow = (over: Record<string, unknown> = {}) => ({
  id: "w1",
  category: "window",
  wall: "south",
  offsetMm: 1000,
  widthMm: 2100,
  heightMm: 1200,
  sillMm: 900,
  style: "bay",
  projectionMm: 600,
  count: 1,
  ...over,
});

const room = (over: Record<string, unknown> = {}) => ({
  id: "r1",
  name: "Living room",
  spaceType: "living_room",
  x: 0,
  y: 0,
  w: 5,
  h: 4,
  ceilingM: 3,
  doors: 0,
  windows: 1,
  floor: 0,
  openings: [bayWindow()],
  ...over,
});

const doc = (rooms: unknown[]): PresetDocument =>
  ({
    ...emptyPreset("Bay house", "NG"),
    rooms,
    roof: { style: "gable", pitchDeg: 25 },
  }) as unknown as PresetDocument;

const flat = doc([room({ openings: [bayWindow({ style: "casement" })] })]);
const bay = doc([room()]);

describe("bay floor is measured", () => {
  it("adds the bay's trapezium to the floor and room area", () => {
    // c = 0.6, front 0.9: (2.1 + 0.9) / 2 × 0.6 = 0.9 m².
    const m = measuresOf(bay);
    expect(m.bayAreaM2).toBeCloseTo(0.9, 6);
    expect(m.floorAreaM2).toBeCloseTo(20.9, 6);
    expect(m.roomAreaM2).toBeCloseTo(20.9, 6);
    expect(measuresOf(flat).floorAreaM2).toBeCloseTo(20, 6);
    expect(measuresOf(flat).bayAreaM2).toBe(0);
  });

  it("measures a bow as its circular segment", () => {
    const bow = doc([room({ openings: [bayWindow({ style: "bow" })] })]);
    const r = (2.1 * 2.1) / (8 * 0.6) + 0.6 / 2;
    const theta = 2 * Math.asin(2.1 / (2 * r));
    const segment = ((r * r) / 2) * (theta - Math.sin(theta));
    // Measures are stated to the square millimetre's thousandth, 3 dp.
    expect(measuresOf(bow).bayAreaM2).toBeCloseTo(segment, 3);
    expect(bayFloorAreaM2(bayWindow({ style: "bow" }) as never)).toBeCloseTo(segment, 6);
  });

  it("does not measure a bay in an open space such as a terrace", () => {
    const open = doc([room({ spaceType: "terrace" })]);
    expect(measuresOf(open).bayAreaM2).toBe(0);
  });

  it("hands only the floor outside the building rectangle to the engine", () => {
    expect(bayAreaBeyondExtent(bay).groundM2).toBeCloseTo(0.9, 6);
    // A deeper room beside it: the bay falls inside the rectangle already.
    const inside = doc([room(), room({ id: "r2", x: 5, w: 3, h: 5, openings: [] })]);
    expect(bayAreaBeyondExtent(inside).groundM2).toBeCloseTo(0, 6);
    // Partly outside: extent ends 0.3 m out; the strip 0.3–0.6 m is
    // ∫(2.1 − 2n) dn = 0.36 m².
    const partly = doc([room(), room({ id: "r2", x: 5, w: 3, h: 4.3, openings: [] })]);
    expect(bayAreaBeyondExtent(partly).groundM2).toBeCloseTo(0.36, 6);
    // Upper-floor bays are kept apart.
    const upper = doc([room({ openings: [] }), room({ id: "r2", floor: 1 })]);
    expect(bayAreaBeyondExtent(upper)).toEqual({
      groundM2: 0,
      upperM2: expect.closeTo(0.9, 6),
    });
  });
});

describe("bay floor is priced", () => {
  it("passes the bay floor to the Build-to-Roof engine and grows the ground slab", () => {
    const withBay = planEngineInput(bay, "NG");
    const without = planEngineInput(flat, "NG");
    expect(withBay.ground_floor_extra_area).toBeCloseTo(0.9, 3);
    expect(without.ground_floor_extra_area).toBeUndefined();
    expect(internalFloorArea(withBay) - internalFloorArea(without)).toBeCloseTo(0.9, 3);
    const a = calculateBuildToRoof(withBay);
    const b = calculateBuildToRoof(without);
    expect(a.total_floor_area - b.total_floor_area).toBeCloseTo(0.9, 1);
  });

  it("says what it counted and what it did not", () => {
    const cost = planCost(bay, "NG");
    expect(cost).not.toBeNull();
    const notes = cost!.assumptions.join("\n");
    expect(notes).toMatch(/Bay and bow windows add 0\.90 m²/);
    expect(notes).toMatch(/added to the hardcore, sand bed, DPM and ground slab/);
    expect(notes).toMatch(/low wall under each bay's glass is priced/);
    const flatNotes = planCost(flat, "NG")!.assumptions.join("\n");
    expect(flatNotes).not.toMatch(/Bay and bow/);
  });

  it("refuses a negative extra floor area", () => {
    const input = { ...planEngineInput(flat, "NG"), ground_floor_extra_area: -1 };
    expect(() => calculateBuildToRoof(input)).toThrow(/Ground floor outside the rectangle/);
  });
});

describe("bay in the 3D shell", () => {
  const shell = buildPresetShell(bay, "NG");
  const glass = shell.fills.filter((f) => f.kind === "glass");

  it("stands three panes out on the bay outline, cheeks turned 45°", () => {
    expect(glass).toHaveLength(3);
    const turns = glass.map((g) => g.rotY ?? 0).sort((a, b) => a - b);
    expect(turns).toEqual([-45, 0, 45]);
    const front = glass.find((g) => !g.rotY)!;
    // The front pane runs 1.6 → 2.5 m, 0.6 m out from the wall at 4 m.
    expect(front.z + front.d / 2).toBeCloseTo(4.6, 2);
    expect(front.x + front.w / 2).toBeCloseTo(2.05, 2);
    expect(front.y).toBeCloseTo(0.95, 3);
  });

  it("leaves no flat pane in the wall line and opens the room into the bay", () => {
    expect(glass.some((g) => Math.abs(g.z + g.d / 2 - 4) < 0.2 && g.w > 2)).toBe(false);
    // No wall piece under the sill across the opening on the wall line…
    const under = shell.boxes.filter(
      (b) => b.kind === "wall" && !b.rotY && b.y === 0 && b.h <= 0.9 + 1e-6 && b.x >= 0.99 && b.x + b.w <= 3.11 && Math.abs(b.z + b.d / 2 - 4) < 0.3,
    );
    expect(under).toHaveLength(0);
    // …the low wall stands on the facets instead.
    const risers = shell.boxes.filter((b) => b.kind === "wall" && b.h === 0.9 && b.z > 4);
    expect(risers.length).toBeGreaterThanOrEqual(1);
    expect(shell.boxes.filter((b) => b.kind === "wall" && b.rotY && b.h === 0.9)).toHaveLength(2);
  });

  it("floors and roofs the bay past the wall", () => {
    const slab = shell.boxes.filter((b) => b.kind === "slab" && b.z >= 4 - 1e-6);
    expect(slab).toHaveLength(6);
    const area = slab.reduce((sum, b) => sum + b.w * b.d, 0);
    expect(area).toBeCloseTo(0.9, 1);
    expect(shell.boxes.filter((b) => b.kind === "lintel" && b.z >= 4 - 1e-6 && b.y === 2.1)).toHaveLength(6);
  });

  it("keeps a flat window flat", () => {
    const flatShell = buildPresetShell(flat, "NG");
    expect(flatShell.boxes.filter((b) => b.kind === "slab" && b.z >= 4 - 1e-6)).toHaveLength(0);
  });

  it("turns a bay with its room", () => {
    const turned = room({ w: 4, h: 2, rotationDeg: 90, openings: [bayWindow({ offsetMm: 1000, widthMm: 2000 })] });
    const { toPlan } = bayFrame(turned as never, bayWindow() as never);
    const start = toPlan({ s: 0, n: 0 });
    expect(start.x).toBeCloseTo(1, 6);
    expect(start.y).toBeCloseTo(0, 6);
    const out = toPlan({ s: 0, n: 0.6 });
    // Outward from a south wall, turned 90°, is west.
    expect(out.x).toBeCloseTo(0.4, 6);
    expect(out.y).toBeCloseTo(0, 6);
    const polygon = bayPlanPolygon(turned as never, bayWindow({ widthMm: 2000 }) as never);
    expect(Math.min(...polygon.map((p) => p.x))).toBeCloseTo(0.4, 6);
  });
});

describe("bay on the elevations", () => {
  const roof = buildRoof({ rooms: bay.rooms, roof: bay.roof! });

  it("draws the facets face on, cheeks foreshortened", () => {
    const front = buildElevation(bay, roof, "front")!;
    const opening = front.openings.find((o) => o.id === "r1:w1")!;
    expect(opening.bay).toBeDefined();
    expect(opening.bay!.shape).toBe("bay");
    expect(opening.bay!.projectionM).toBeCloseTo(0.6, 6);
    const facets = opening.bay!.facets;
    expect(facets.map((f) => Number(f.x.toFixed(3)))).toEqual([1, 1.6, 2.5]);
    expect(facets.map((f) => Number(f.width.toFixed(3)))).toEqual([0.6, 0.9, 0.6]);
    expect(facets.map((f) => f.facing)).toEqual([0.707, 1, 0.707]);
    // Proud of the wall by its projection.
    expect(opening.depthOffset).toBeCloseTo(-0.6, 6);
    expect(front.bayProfiles).toHaveLength(0);
  });

  it("shows the bay end on past the facade on the side elevations", () => {
    const side = buildElevation(bay, roof, "side")!;
    expect(side.bayProfiles).toHaveLength(1);
    expect(side.bayProfiles[0].x).toBeCloseTo(-0.6, 6);
    expect(side.bayProfiles[0].width).toBeCloseTo(0.6, 6);
    expect(side.bayProfiles[0].sillY).toBeCloseTo(0.9, 6);
    expect(side.bayProfiles[0].headY).toBeCloseTo(2.1, 6);
    const left = buildElevation(bay, roof, "left")!;
    expect(left.bayProfiles).toHaveLength(1);
    expect(left.bayProfiles[0].x).toBeCloseTo(4, 6);
    expect(left.bayProfiles[0].width).toBeCloseTo(0.6, 6);
  });

  it("draws a bow in six facets", () => {
    const bow = doc([room({ openings: [bayWindow({ style: "bow" })] })]);
    const front = buildElevation(bow, buildRoof({ rooms: bow.rooms, roof: bow.roof! }), "front")!;
    const facets = front.openings[0].bay!.facets;
    expect(facets).toHaveLength(6);
    expect(facets.reduce((sum, f) => sum + f.width, 0)).toBeCloseTo(2.1, 6);
    expect(facets[0].facing).toBeLessThan(facets[2].facing);
  });

  it("leaves flat windows without bay data", () => {
    const front = buildElevation(flat, buildRoof({ rooms: flat.rooms, roof: flat.roof! }), "front")!;
    expect(front.openings[0].bay).toBeUndefined();
  });
});
