import { describe, expect, it } from "vitest";
import type { PresetRoom } from "../preset-document";
import { buildParametricRoof } from "../roof-parametric";
import { roofTakeoff } from "../roof-takeoff";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<PresetRoom> = {},
): PresetRoom => ({
  id,
  name: id,
  spaceType: "bedroom",
  x,
  y,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor: 0,
  ...extra,
});

const box = [room("a", 0, 0, 10, 6)];
const settings = { pitchDeg: 25, overhangMm: 750 } as const;
const slope = (run: number) => run / Math.cos((25 * Math.PI) / 180);
const rise = (run: number) => run * Math.tan((25 * Math.PI) / 180);
const lineOf = (takeoff: ReturnType<typeof roofTakeoff>, key: string) =>
  takeoff.lines.find((line) => line.key === key);

describe("each roof edge is what it is on site", () => {
  it("a hip roof sheds water on every side", () => {
    const roof = buildParametricRoof(box, { ...settings, style: "hip" });
    expect(roof.eaves.map((eave) => eave.kind)).toEqual([
      "eave",
      "eave",
      "eave",
      "eave",
    ]);
    // 11.5 x 7.5 m of eaves outline.
    expect(roof.gutterRunM).toBeCloseTo(38, 6);
    expect(roof.vergeLengthM).toBe(0);
    expect(roof.topEdgeM).toBe(0);
  });

  it("a gable roof has two eaves and two raked verges", () => {
    const roof = buildParametricRoof(box, { ...settings, style: "gable" });
    expect(roof.eaves.filter((eave) => eave.kind === "eave")).toHaveLength(2);
    expect(roof.eaves.filter((eave) => eave.kind === "verge")).toHaveLength(2);
    expect(roof.gutterRunM).toBeCloseTo(23, 6);
    // Each gable rises 3.75 m to the ridge on both slopes.
    expect(roof.vergeLengthM).toBeCloseTo(4 * slope(3.75), 4);
    expect(roof.topEdgeM).toBe(0);
  });

  it("a mono-pitch has one eave, one top edge and two raked sides", () => {
    const roof = buildParametricRoof(box, { ...settings, style: "mono" });
    const kinds = roof.eaves.map((eave) => eave.kind).sort();
    expect(kinds).toEqual(["eave", "top", "verge", "verge"]);
    expect(roof.gutterRunM).toBeCloseTo(11.5, 6);
    expect(roof.topEdgeM).toBeCloseTo(11.5, 6);
    // The sides climb the whole 7.5 m depth to the high wall.
    expect(roof.vergeLengthM).toBeCloseTo(2 * Math.hypot(7.5, rise(7.5)), 4);
  });

  it("an L-shaped gable keeps its gutter on the eaves only", () => {
    const roof = buildParametricRoof(
      [room("a", 0, 0, 10, 5), room("b", 0, 5, 5, 5)],
      { ...settings, style: "gable" },
    );
    expect(roof.ok).toBe(true);
    const verges = roof.eaves.filter((eave) => eave.kind === "verge");
    expect(verges.length).toBeGreaterThan(0);
    const all = roof.eaves.reduce((sum, eave) => sum + eave.lengthM, 0);
    const verged = verges.reduce((sum, eave) => sum + eave.lengthM, 0);
    expect(roof.gutterRunM).toBeCloseTo(all - verged, 6);
    // Every verge is at least as long raked as it is in plan.
    for (const verge of verges)
      expect(verge.edgeLengthM).toBeGreaterThanOrEqual(verge.lengthM - 1e-9);
  });
});

describe("the take-off follows the edges", () => {
  it("prices fascia and gutter on the eaves and barge boards on the verges", () => {
    const roof = buildParametricRoof(box, { ...settings, style: "gable" });
    const takeoff = roofTakeoff(roof, {
      rates: { fascia: 1000, "rainwater-gutter": 2000, "barge-boards": 1000 },
    });
    expect(lineOf(takeoff, "fascia")!.quantity).toBeCloseTo(23, 3);
    expect(lineOf(takeoff, "rainwater-gutter")!.quantity).toBeCloseTo(23, 3);
    expect(lineOf(takeoff, "downpipes")!.quantity).toBe(2);
    expect(lineOf(takeoff, "barge-boards")!.quantity).toBeCloseTo(
      4 * slope(3.75),
      2,
    );
    expect(lineOf(takeoff, "barge-boards")!.amount).toBeCloseTo(
      4 * slope(3.75) * 1000,
      1,
    );
    // No flashing item is in the price book, so it is counted, not costed.
    const flashing = lineOf(takeoff, "flashing")!;
    expect(flashing.quantity).toBeCloseTo(4 * slope(3.75), 2);
    expect(flashing.amount).toBeNull();
    expect(takeoff.unpriced).toContain("flashing");
  });

  it("closes a mono-pitch's high side with flashing and guttering only the low eave", () => {
    const roof = buildParametricRoof(box, { ...settings, style: "mono" });
    const takeoff = roofTakeoff(roof);
    expect(lineOf(takeoff, "rainwater-gutter")!.quantity).toBeCloseTo(11.5, 3);
    expect(lineOf(takeoff, "downpipes")!.quantity).toBe(1);
    expect(lineOf(takeoff, "flashing")!.label).toBe(
      "Flashing (verges and top edge)",
    );
    expect(lineOf(takeoff, "flashing")!.quantity).toBeCloseTo(
      11.5 + 2 * Math.hypot(7.5, rise(7.5)),
      2,
    );
  });

  it("keeps a hip roof free of barge boards and flashing", () => {
    const takeoff = roofTakeoff(
      buildParametricRoof(box, { ...settings, style: "hip" }),
    );
    expect(lineOf(takeoff, "barge-boards")).toBeUndefined();
    expect(lineOf(takeoff, "flashing")).toBeUndefined();
    expect(lineOf(takeoff, "fascia")!.quantity).toBeCloseTo(38, 3);
  });

  it("puts no timber under a sloped concrete roof", () => {
    const takeoff = roofTakeoff(
      buildParametricRoof(box, {
        ...settings,
        style: "hip",
        material: "concrete-slab",
      }),
    );
    expect(lineOf(takeoff, "covering")!.unit).toBe("m3");
    for (const key of [
      "rafters",
      "purlins",
      "tie-beams",
      "struts",
      "wall-plate",
    ])
      expect(lineOf(takeoff, key)).toBeUndefined();
  });
});
