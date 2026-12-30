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
    // A parapet deck stops at the wall line, whatever the overhang says:
    // 40 m² at 150 mm thick is 6 m³ of concrete.
    expect(flat.planAreaM2).toBeCloseTo(40, 6);
    expect(lineOf(takeoff, "deck-slab")!.quantity).toBeCloseTo(6, 3);
    expect(lineOf(takeoff, "deck-waterproofing")!.quantity).toBeCloseTo(40, 3);
  });

  it("gives a flat roof a parapet and outlets, not eaves or timber", () => {
    const flat = buildParametricRoof([room("a", 0, 0, 10, 4)], {
      style: "flat",
      overhangMm: 750,
    });
    const takeoff = roofTakeoff(flat, {
      rates: { "parapet-blocks": 500, downpipes: 9000 },
    });
    for (const key of [
      "fascia",
      "rainwater-gutter",
      "rafters",
      "purlins",
      "tie-beams",
      "struts",
      "wall-plate",
    ])
      expect(lineOf(takeoff, key)).toBeUndefined();
    // 28 m of wall line x 0.9 m = 25.2 m² at ten blocks a m² = 252 blocks.
    expect(lineOf(takeoff, "parapet-blocks")!.quantity).toBe(252);
    expect(lineOf(takeoff, "parapet-blocks")!.amount).toBe(252 * 500);
    expect(lineOf(takeoff, "parapet-coping")!.quantity).toBeCloseTo(28, 6);
    // 40 m² of deck is one outlet's worth, but a deck always gets two.
    expect(lineOf(takeoff, "roof-outlets")!.quantity).toBe(2);
    expect(lineOf(takeoff, "downpipes")!.quantity).toBe(2);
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

  it("prices the gutter by the metre and the downpipes by the piece from the book", () => {
    const takeoff = roofTakeoff(hip, {
      rates: { "rainwater-gutter": 8269, downpipes: 7500 },
    });
    expect(lineOf(takeoff, "rainwater-gutter")!.priceSlug).toBe(
      "gutter-per-meter",
    );
    expect(lineOf(takeoff, "rainwater-gutter")!.amount).toBeCloseTo(
      34 * 8269,
      2,
    );
    expect(lineOf(takeoff, "downpipes")!.priceSlug).toBe("downpipe-per-piece");
    expect(lineOf(takeoff, "downpipes")!.amount).toBe(3 * 7500);
  });
});

describe("the timber under the covering", () => {
  it("measures every rafter and purlin where it lies on the roof", () => {
    const takeoff = roofTakeoff(hip, {
      rafterSpacingMm: 600,
      purlinSpacingMm: 900,
    });
    // Each rafter is cut where its face ends, so the jack rafters at the hips
    // are shorter: the total lands within a rafter of the continuous figure,
    // 69.79 ÷ 0.6 = 116.3 m, without being that figure.
    const rafters = lineOf(takeoff, "rafters")!;
    expect(rafters.quantity).toBeCloseTo(115.86, 1);
    expect(Math.abs(rafters.quantity - 69.79 / 0.6)).toBeLessThan(4.5);
    expect(rafters.basis).toMatch(/common rafters at 600 mm/);
    expect(lineOf(takeoff, "purlins")!.basis).toMatch(/level runs at 900 mm/);
    expect(lineOf(takeoff, "hip-rafters")!.quantity).toBeCloseTo(
      hip.hipLengthM,
      3,
    );
  });

  it("stands a truss every 600 mm and spans each tie wall to wall", () => {
    const takeoff = roofTakeoff(hip, { trussSpacingMm: 600 });
    // Along the 10 m wall, 50 mm in at each end: ceil(9.9 ÷ 0.6) = 17 bays,
    // so 18 trusses, each tie spanning the 4 m between the long walls.
    const ties = lineOf(takeoff, "tie-beams")!;
    expect(ties.quantity).toBeCloseTo(18 * 4, 3);
    expect(ties.basis).toMatch(/^18 trusses/);
    expect(lineOf(takeoff, "ridge-beam")!.quantity).toBeCloseTo(6, 2);
    // A king post and two struts a truss, each measured on its truss.
    expect(lineOf(takeoff, "king-posts")!.basis).toMatch(/^18 king posts/);
    expect(lineOf(takeoff, "struts")!.basis).toMatch(/^36 struts/);
    // Under the ridge the post is half the span × tan 25°; under a hip end it
    // is lower, so the total is less than 18 full posts.
    const post = 2 * Math.tan((25 * Math.PI) / 180);
    const posts = lineOf(takeoff, "king-posts")!.quantity;
    expect(posts).toBeLessThan(18 * post);
    expect(posts).toBeGreaterThan(10 * post);
  });

  it("gives a square hip roof trusses though it has no ridge", () => {
    const square = buildParametricRoof([room("a", 0, 0, 8, 8)], {
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
      material: "longspan-045",
    });
    const takeoff = roofTakeoff(square, { trussSpacingMm: 600 });
    expect(square.ridgeLengthM).toBe(0);
    // ceil(7.9 ÷ 0.6) = 14 bays: 15 trusses, each tie 8 m.
    expect(lineOf(takeoff, "tie-beams")!.quantity).toBeCloseTo(15 * 8, 3);
    expect(lineOf(takeoff, "ridge-beam")).toBeUndefined();
  });

  it("puts no trusses under a flat deck", () => {
    const flat = buildParametricRoof([room("a", 0, 0, 10, 4)], {
      style: "flat",
      pitchDeg: 25,
      overhangMm: 0,
      material: "concrete-slab",
    });
    expect(lineOf(roofTakeoff(flat), "tie-beams")).toBeUndefined();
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

describe("each covering is priced only as itself", () => {
  const coveredWith = (
    material:
      | "longspan-055"
      | "stone-coated"
      | "asphalt-shingle"
      | "concrete-tile"
      | "natural-slate",
  ) =>
    buildParametricRoof([room("a", 0, 0, 10, 4)], {
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
      material,
    });

  it("counts stone-coated tiles but does not cost them at the longspan sheet's rate", () => {
    const takeoff = roofTakeoff(coveredWith("stone-coated"), {
      rates: { covering: 9800, screws: 50 },
    });
    const covering = lineOf(takeoff, "covering")!;
    expect(covering.priceSlug).toBe("stone-coated-tile-per-piece");
    // 69.79 m² × 1.10 = 76.77 m², ÷ 0.44 m² a tile = 175 tiles.
    expect(covering.label).toMatch(/tiles$/);
    expect(covering.quantity).toBe(175);
    expect(covering.amount).toBeNull();
    expect(takeoff.unpriced).toContain("covering");
    // Tiles are not fixed with longspan screws.
    expect(lineOf(takeoff, "screws")).toBeUndefined();
  });

  it("prices shingles per bundle from their own book item, never the sheet's rate", () => {
    const takeoff = roofTakeoff(coveredWith("asphalt-shingle"), {
      rates: { covering: 9800, "covering:asphalt-shingle": 42 },
    });
    const covering = lineOf(takeoff, "covering")!;
    // 69.79 m² × 1.10 = 76.77 m², ÷ 3.1 m² a bundle = 25 bundles.
    expect(covering.label).toBe("Asphalt shingles, bundles");
    expect(covering.quantity).toBe(25);
    expect(covering.priceSlug).toBe("asphalt-shingle-per-bundle");
    expect(covering.rate).toBe(42);
    expect(covering.amount).toBe(25 * 42);
    expect(takeoff.unpriced).not.toContain("covering");
  });

  it("prices concrete tiles and slates each as themselves", () => {
    const tiles = roofTakeoff(coveredWith("concrete-tile"), {
      rates: { "covering:concrete-tile": 1.5, "covering:natural-slate": 4 },
    });
    const tile = lineOf(tiles, "covering")!;
    expect(tile.priceSlug).toBe("concrete-roof-tile-per-piece");
    expect(tile.amount).toBeCloseTo(tile.quantity * 1.5, 2);
    const slates = roofTakeoff(coveredWith("natural-slate"), {
      rates: { "covering:concrete-tile": 1.5, "covering:natural-slate": 4 },
    });
    const slate = lineOf(slates, "covering")!;
    expect(slate.priceSlug).toBe("natural-slate-per-piece");
    expect(slate.amount).toBeCloseTo(slate.quantity * 4, 2);
  });

  it("leaves a covering its book has not priced counted but not costed", () => {
    const takeoff = roofTakeoff(coveredWith("concrete-tile"), {
      rates: { covering: 9800, "covering:asphalt-shingle": 42 },
    });
    const covering = lineOf(takeoff, "covering")!;
    expect(covering.quantity).toBeGreaterThan(0);
    expect(covering.amount).toBeNull();
    expect(takeoff.unpriced).toContain("covering");
  });

  it("prices a 0.55 mm longspan sheet from the book's roofing sheet", () => {
    const takeoff = roofTakeoff(coveredWith("longspan-055"), {
      rates: { covering: 9800 },
    });
    expect(lineOf(takeoff, "covering")!.amount).toBe(29 * 9800);
  });

  it("prices the valley gutter from the book's valley gutter item", () => {
    const ellPlan = () =>
      buildParametricRoof([room("a", 0, 0, 10, 4), room("b", 0, 4, 4, 6)], {
        style: "hip",
        pitchDeg: 25,
        overhangMm: 750,
      });
    const unpriced = lineOf(roofTakeoff(ellPlan()), "valley-gutter")!;
    expect(unpriced.priceSlug).toBe("valley-gutter-per-meter");
    expect(unpriced.amount).toBeNull();
    const priced = lineOf(
      roofTakeoff(ellPlan(), { rates: { "valley-gutter": 5000 } }),
      "valley-gutter",
    )!;
    expect(Math.abs(priced.amount! - priced.quantity * 5000)).toBeLessThan(50);
  });

  it("never prices a line from a rate that names no book material", () => {
    const takeoff = roofTakeoff(hip, {
      rates: { "valley-gutter": 5000, "gable-infill": 900 },
    });
    expect(
      takeoff.lines.every((line) => line.amount === null || line.priceSlug),
    ).toBe(true);
  });
});
