/**
 * The roof take-off, checked against the geometry by hand.
 *
 * For the 10 × 4 m room at 25° with a 750 mm overhang: sloped area 69.79 m²,
 * ridge 6.0 m, hips 16.38 m, eaves 34.0 m, wall line 28.0 m, rise 1.2823 m.
 * At 10% waste the covering is 76.77 m², which at 2.74 m² a sheet is 29 sheets.
 */
import { describe, expect, it } from "vitest";
import { buildParametricRoof } from "../roof-parametric";
import { piecesOf, roofTakeoff, SCREWS_PER_SHEET } from "../roof-takeoff";
import type { PresetRoom } from "../preset-document";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
): PresetRoom =>
  ({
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
  }) as PresetRoom;

const hip = buildParametricRoof([room("a", 0, 0, 10, 4)], {
  style: "hip",
  pitchDeg: 25,
  overhangMm: 750,
  material: "longspan-045",
});

const lineOf = (takeoff: ReturnType<typeof roofTakeoff>, key: string) =>
  takeoff.lines.find((line) => line.key === key);

describe("the covering comes from the sloped area, not the plan area", () => {
  it("counts whole sheets with waste", () => {
    const takeoff = roofTakeoff(hip);
    const covering = lineOf(takeoff, "covering")!;
    // 69.79 m² × 1.10 = 76.77 m² ÷ 2.74 m² a sheet = 28.02, so 29 sheets.
    expect(covering.quantity).toBe(29);
    expect(covering.unit).toBe("no");
    expect(covering.basis).toMatch(/76\.77 m²/);
  });

  it("fixes each sheet with twelve screws", () => {
    const takeoff = roofTakeoff(hip);
    expect(lineOf(takeoff, "screws")!.quantity).toBe(29 * SCREWS_PER_SHEET);
  });

  it("counts a flat roof as a deck, with no sheets at all", () => {
    const flat = buildParametricRoof([room("a", 0, 0, 10, 4)], {
      style: "flat",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const takeoff = roofTakeoff(flat);
    expect(lineOf(takeoff, "covering")).toBeUndefined();
    // 63.25 m² at 150 mm thick is 9.49 m³ of concrete.
    expect(lineOf(takeoff, "deck-slab")!.quantity).toBeCloseTo(9.488, 2);
    expect(lineOf(takeoff, "deck-waterproofing")!.quantity).toBeCloseTo(
      63.25,
      2,
    );
  });
});

describe("the creases become trim", () => {
  it("measures ridge and hip caps along the crease, not in plan", () => {
    const takeoff = roofTakeoff(hip);
    expect(lineOf(takeoff, "ridge-caps")!.quantity).toBeCloseTo(6, 2);
    expect(lineOf(takeoff, "hip-caps")!.quantity).toBeCloseTo(16.38, 2);
    // 6 m of ridge is two 3 m caps, 16.38 m of hip is six.
    expect(lineOf(takeoff, "ridge-caps")!.basis).toMatch(/2 caps/);
    expect(lineOf(takeoff, "hip-caps")!.basis).toMatch(/6 caps/);
  });

  it("prices hip caps at the ridge cap rate, because they are the same profile", () => {
    const takeoff = roofTakeoff(hip, {
      rates: { "ridge-caps": 3500, "hip-caps": 3500 },
    });
    expect(lineOf(takeoff, "ridge-caps")!.amount).toBeCloseTo(6 * 3500, 2);
    expect(lineOf(takeoff, "hip-caps")!.amount).toBeCloseTo(
      hip.hipLengthM * 3500,
      1,
    );
  });

  it("has no valley on a plain rectangle and warns when there is one", () => {
    expect(lineOf(roofTakeoff(hip), "valley-gutter")).toBeUndefined();
    const ell = buildParametricRoof(
      [room("a", 0, 0, 10, 4), room("b", 0, 4, 4, 6)],
      {
        style: "hip",
        pitchDeg: 25,
        overhangMm: 750,
      },
    );
    const takeoff = roofTakeoff(ell);
    expect(lineOf(takeoff, "valley-gutter")!.quantity).toBeCloseTo(4.1, 1);
    expect(takeoff.warnings.join(" ")).toMatch(/leaks first/);
  });
});

describe("the eaves carry the fascia, the gutter and the downpipes", () => {
  it("runs all three from the eaves outline", () => {
    const takeoff = roofTakeoff(hip);
    expect(lineOf(takeoff, "fascia")!.quantity).toBeCloseTo(34, 2);
    expect(lineOf(takeoff, "rainwater-gutter")!.quantity).toBeCloseTo(34, 2);
    // One downpipe per 12 m of eaves, so three.
    expect(lineOf(takeoff, "downpipes")!.quantity).toBe(3);
  });
});

describe("the timber under the covering", () => {
  it("measures rafters and purlins from the sloped area and the spacings", () => {
    const takeoff = roofTakeoff(hip, {
      rafterSpacingMm: 600,
      purlinSpacingMm: 900,
    });
    // 69.79 ÷ 0.6 = 116.3 m of rafter, 69.79 ÷ 0.9 = 77.5 m of purlin.
    expect(lineOf(takeoff, "rafters")!.quantity).toBeCloseTo(116.31, 1);
    expect(lineOf(takeoff, "purlins")!.quantity).toBeCloseTo(77.54, 1);
  });

  it("counts trusses along the ridge and spans them across the roof", () => {
    const takeoff = roofTakeoff(hip, { trussSpacingMm: 600 });
    // 6.0 m of ridge at 600 mm is eleven trusses, each spanning 5.5 m.
    expect(lineOf(takeoff, "tie-beams")!.basis).toMatch(/11 trusses/);
    expect(lineOf(takeoff, "tie-beams")!.quantity).toBeCloseTo(11 * 5.5, 2);
    expect(lineOf(takeoff, "ridge-beam")!.quantity).toBeCloseTo(6, 2);
    // Two struts a truss, each a third of 5.5 m.
    expect(lineOf(takeoff, "struts")!.quantity).toBeCloseTo(
      11 * 2 * (5.5 / 3),
      2,
    );
  });

  it("runs a wall plate round the wall line, not the eaves", () => {
    const takeoff = roofTakeoff(hip);
    expect(lineOf(takeoff, "wall-plate")!.quantity).toBeCloseTo(28, 2);
  });

  it("fills a gable end with a vertical face and a hip with nothing", () => {
    const gable = buildParametricRoof([room("a", 0, 0, 10, 4)], {
      style: "gable",
      pitchDeg: 25,
      overhangMm: 750,
    });
    expect(lineOf(roofTakeoff(gable), "gable-infill")).toBeTruthy();
    expect(lineOf(roofTakeoff(hip), "gable-infill")).toBeUndefined();
  });
});

describe("prices are never invented", () => {
  it("leaves every line unpriced when no rates are given", () => {
    const takeoff = roofTakeoff(hip);
    expect(takeoff.subtotal).toBeNull();
    expect(takeoff.unpriced.length).toBe(takeoff.lines.length);
    expect(takeoff.warnings.join(" ")).toMatch(
      /no price in this market's book/,
    );
  });

  it("adds up only the lines it has a rate for", () => {
    const takeoff = roofTakeoff(hip, {
      rates: { covering: 6500, "ridge-caps": 3500, "hip-caps": 3500 },
    });
    expect(takeoff.subtotal).toBeCloseTo(
      29 * 6500 + 6 * 3500 + hip.hipLengthM * 3500,
      1,
    );
    expect(takeoff.unpriced).toContain("fascia");
    expect(takeoff.unpriced).not.toContain("covering");
  });

  it("ignores a zero or negative rate rather than pricing at nothing", () => {
    const takeoff = roofTakeoff(hip, { rates: { covering: 0, fascia: -5 } });
    expect(lineOf(takeoff, "covering")!.rate).toBeNull();
    expect(lineOf(takeoff, "fascia")!.rate).toBeNull();
  });

  it("passes on the error when the plan cannot be roofed", () => {
    const none = buildParametricRoof([], {});
    const takeoff = roofTakeoff(none);
    expect(takeoff.ok).toBe(false);
    expect(takeoff.lines).toHaveLength(0);
    expect(takeoff.warnings[0]).toMatch(/Add a room/);
  });
});

describe("trim is bought in whole lengths", () => {
  it("rounds a run up to 3 m pieces", () => {
    expect(piecesOf(6)).toBe(2);
    expect(piecesOf(6.01)).toBe(3);
    expect(piecesOf(0)).toBe(0);
    expect(piecesOf(34, 3)).toBe(12);
  });
});
