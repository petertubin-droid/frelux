/**
 * Indicative timber sizes: each member is sized from its own span and load,
 * the size flows into the take-off's price and into the estimate, and every
 * sized roof says the sizes are for an engineer to confirm.
 */
import { describe, expect, it } from "vitest";
import { buildParametricRoof, roofSettingsOf } from "../roof-parametric";
import type { RoofMaterialKey, RoofSettings } from "../roof-parametric";
import { roofFramingOf } from "../roof-framing";
import {
  C16,
  DEFAULT_ROOF_LOAD_KN_M2,
  bucklingFactor,
  sizeRoofMembers,
  type SizedMember,
} from "../roof-member-sizing";
import { INDICATIVE_SIZES_NOTE, roofTakeoff } from "../roof-takeoff";
import { timberSection } from "../timber-sections";
import { emptyPreset, type PresetRoom } from "../preset-document";
import { measuredRoofOf, planEngineInput } from "../plan-costing";
import {
  DEFAULT_PRICES,
  calculateBuildToRoof,
} from "@/lib/estimation/build-to-roof-engine";

const room = (w: number, h: number): PresetRoom => ({
  id: "a",
  name: "a",
  spaceType: "bedroom",
  x: 0,
  y: 0,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor: 0,
});

const SPACING = { rafterSpacingMm: 600, purlinSpacingMm: 900, trussSpacingMm: 600 };

function sized(
  w: number,
  h: number,
  settings: Partial<RoofSettings>,
  load = DEFAULT_ROOF_LOAD_KN_M2,
  spacing = SPACING,
) {
  const roof = buildParametricRoof([room(w, h)], {
    style: "gable",
    pitchDeg: 25,
    overhangMm: 600,
    material: "longspan-045",
    ...settings,
  });
  const framing = roofFramingOf(roof, spacing);
  const sizing = sizeRoofMembers({
    pitchDeg: roof.settings.pitchDeg,
    material: roof.settings.material as RoofMaterialKey,
    ...spacing,
    roofLoadKnM2: load,
    framing,
  });
  const of = (member: SizedMember) =>
    sizing.members.find((m) => m.member === member)!;
  return { roof, framing, sizing, of };
}

const depth = (key: string) => timberSection(key).depthMm;
const areaOf = (key: string) => {
  const s = timberSection(key);
  return s.breadthMm * s.depthMm;
};

describe("indicative member sizes", () => {
  it("a small sheet roof keeps 50 x 100 rafters and a 50 x 150 tie", () => {
    const { of } = sized(8, 6, { pitchDeg: 15 });
    expect(of("rafters").section).toBe("50x100");
    expect(of("purlins").section).toBe("50x100");
    expect(of("tie-beams").section).toBe("50x150");
    expect(of("rafters").beyondTable).toBe(false);
  });

  it("a heavy tiled roof needs deeper rafters and ties than a sheet roof", () => {
    const sheet = sized(10, 8, { pitchDeg: 25 });
    const tile = sized(10, 8, { pitchDeg: 25, material: "concrete-tile" });
    expect(depth(tile.of("rafters").section)).toBeGreaterThan(
      depth(sheet.of("rafters").section),
    );
    expect(depth(tile.of("tie-beams").section)).toBeGreaterThanOrEqual(
      depth(sheet.of("tie-beams").section),
    );
    expect(sheet.of("rafters").section).toBe("50x100");
    expect(tile.of("rafters").section).toBe("50x150");
  });

  it("a snow load makes no member smaller and the rafters bigger", () => {
    const light = sized(12, 10, { pitchDeg: 30, material: "concrete-tile" });
    const snow = sized(12, 10, { pitchDeg: 30, material: "concrete-tile" }, 2.5);
    for (const m of light.sizing.members)
      expect(areaOf(snow.of(m.member).section)).toBeGreaterThanOrEqual(
        areaOf(m.section),
      );
    expect(areaOf(snow.of("rafters").section)).toBeGreaterThan(
      areaOf(light.of("rafters").section),
    );
  });

  it("matches a hand check of the rafter's bending", () => {
    // 12 x 10 m concrete tile gable at 30°, 2.5 kN/m²: the longest rafter is
    // 6.47 m on the slope, propped mid-run by a strut, so 2.80 m on plan.
    const { of, framing } = sized(
      12,
      10,
      { pitchDeg: 30, material: "concrete-tile" },
      2.5,
    );
    const rafter = of("rafters");
    expect(rafter.section).toBe("50x200");
    expect(rafter.governing).toBe("bending");
    const cos = Math.cos(Math.PI / 6);
    const span = (framing.maxRafterLengthM * cos * 1000) / 2;
    expect(span / 1000).toBeCloseTo(rafter.spanM, 2);
    const g = ((0.55 + 0.1) / cos) * 0.6; // covering + framing, on plan
    const q = 2.5 * 0.6;
    const w = 1.35 * g + 1.5 * q; // N/mm
    const m = (w * span ** 2) / 8;
    const sigma = m / ((50 * 200 ** 2) / 6);
    const fmd = (0.8 * C16.fmk) / 1.3;
    expect(rafter.utilisation).toBeCloseTo(sigma / fmd, 2);
    expect(rafter.utilisation).toBeLessThanOrEqual(1);
  });

  it("sizes hips, valleys and the ridge one size deeper than the rafter", () => {
    const hip = buildParametricRoof(
      [room(10, 4), { ...room(4, 6), id: "b", y: 4 }],
      {
        style: "hip",
        pitchDeg: 30,
        overhangMm: 600,
        material: "concrete-tile",
      },
    );
    const framing = roofFramingOf(hip, SPACING);
    const sizing = sizeRoofMembers({
      pitchDeg: 30,
      material: "concrete-tile",
      ...SPACING,
      roofLoadKnM2: 0.75,
      framing,
    });
    const of = (m: SizedMember) => sizing.members.find((x) => x.member === m)!;
    const rafter = depth(of("rafters").section);
    for (const m of ["hip-rafters", "valley-rafters", "ridge-beam"] as const) {
      expect(of(m).governing).toBe("rule");
      expect(depth(of(m).section)).toBeGreaterThanOrEqual(rafter + 25);
    }
  });

  it("never sizes below 50 x 100 mm", () => {
    const { sizing } = sized(4, 3, { pitchDeg: 20 });
    for (const m of sizing.members)
      expect(areaOf(m.section)).toBeGreaterThanOrEqual(50 * 100);
  });

  it("flags a member no sawn section can carry, rather than hiding it", () => {
    // Trusses at 1.2 m under rafters at 0.6 m leave every other rafter
    // spanning the whole run.
    const { sizing, of } = sized(
      14,
      12,
      { style: "hip", pitchDeg: 22, material: "stone-coated" },
      0.75,
      { ...SPACING, trussSpacingMm: 1200 },
    );
    expect(of("rafters").beyondTable).toBe(true);
    expect(of("rafters").section).toBe("75x225");
    expect(sizing.beyondTable).toContain("rafters");
  });

  it("sizes the full truss at a hip end, not the vanishing one", () => {
    const { of, framing } = sized(10, 8, { style: "hip", pitchDeg: 25 });
    expect(framing.riseAtMaxTieM).toBeGreaterThan(1);
    expect(of("tie-beams").beyondTable).toBe(false);
  });

  it("buckling: a short strut is not reduced, a slender one is", () => {
    expect(bucklingFactor(100, 50)).toBe(1);
    const k1 = bucklingFactor(1500, 50);
    const k2 = bucklingFactor(3000, 50);
    expect(k1).toBeLessThan(1);
    expect(k2).toBeLessThan(k1);
    expect(bucklingFactor(3000, 75)).toBeGreaterThan(k2);
  });
});

describe("the take-off prices the sized members", () => {
  const rates = { "timber:50x100": 1500 };

  it("prices each member in its indicative size and says so", () => {
    const roof = buildParametricRoof([room(12, 10)], {
      style: "gable",
      pitchDeg: 30,
      overhangMm: 600,
      material: "concrete-tile",
    });
    const takeoff = roofTakeoff(roof, { rates });
    expect(takeoff.sizing).not.toBeNull();
    const rafters = takeoff.lines.find((l) => l.key === "rafters")!;
    expect(rafters.section).toBe("50x150");
    expect(rafters.rate).toBe(2250);
    expect(rafters.basis).toMatch(/indicative size/);
    const ties = takeoff.lines.find((l) => l.key === "tie-beams")!;
    expect(ties.section).toBe("50x200");
    expect(ties.rate).toBe(3000);
    expect(takeoff.assumptions).toContain(INDICATIVE_SIZES_NOTE);
    expect(INDICATIVE_SIZES_NOTE).toMatch(/engineer must confirm/);
  });

  it("reads the roof load saved with the drawing", () => {
    const at = (loadKnM2?: number) =>
      roofTakeoff(
        buildParametricRoof(
          [room(12, 10)],
          roofSettingsOf({
            style: "gable",
            pitchDeg: 30,
            material: "concrete-tile",
            ...(loadKnM2 !== undefined ? { loadKnM2 } : {}),
          }),
        ),
        { rates },
      );
    expect(at().settings.roofLoadKnM2).toBe(0.75);
    expect(at(2.5).settings.roofLoadKnM2).toBe(2.5);
    const light = at().lines.find((l) => l.key === "rafters")!;
    const snow = at(2.5).lines.find((l) => l.key === "rafters")!;
    expect(snow.section).toBe("50x200");
    expect(snow.amount!).toBeGreaterThan(light.amount!);
    // Clamped to the range a drawing may hold.
    expect(at(99).settings.roofLoadKnM2).toBe(6);
  });

  it("warns when a member is beyond the sawn sizes", () => {
    const roof = buildParametricRoof([room(14, 12)], {
      style: "hip",
      pitchDeg: 22,
      overhangMm: 600,
      material: "stone-coated",
    });
    const takeoff = roofTakeoff(roof, { rates, trussSpacingMm: 1200 });
    expect(takeoff.warnings.join(" ")).toMatch(/engineer-designed member/);
  });

  it("does not size when the caller gives the sections", () => {
    const roof = buildParametricRoof([room(12, 10)], {
      style: "gable",
      pitchDeg: 30,
      material: "concrete-tile",
    });
    const takeoff = roofTakeoff(roof, {
      rates,
      memberSections: { rafters: "50x100" },
    });
    expect(takeoff.sizing).toBeNull();
    expect(takeoff.lines.find((l) => l.key === "rafters")!.section).toBe(
      "50x100",
    );
  });
});

describe("the estimate prices the same sizes", () => {
  const document = {
    ...emptyPreset("Sized"),
    rooms: [room(12, 10)],
    roof: {
      style: "gable" as const,
      pitchDeg: 30,
      overhangMm: 600,
      material: "concrete-tile",
      loadKnM2: 2.5,
    },
  };

  it("hands the take-off's sections to the engine", () => {
    const measured = measuredRoofOf(document)!;
    expect(measured.timber_sizes_indicative).toBe(true);
    expect(measured.timber_sections?.rafters).toBe("50x200");
    expect(measured.timber_sections?.["tie-beams"]).toBe("50x200");
  });

  it("prices a 50 x 200 rafter at twice the 2 x 4 rate, marked indicative", () => {
    const input = planEngineInput(document, "NG");
    const stage = calculateBuildToRoof(input).stages.find(
      (s) => s.stage === "roofing",
    )!;
    const rafters = stage.materials.find(
      (l) => l.label === "Timber 2×8 (rafters)",
    )!;
    expect(rafters).toBeDefined();
    const reference = input.prices?.timber_per_m ?? DEFAULT_PRICES.timber_per_m;
    expect(rafters.unit_price).toBeCloseTo(reference * 2, 2);
    const q = stage.quantities.find((l) => l.label === "Timber 2×8 (rafters)")!;
    expect(q.formula).toMatch(/indicative sizes, an engineer must confirm them/);
  });
});
