import { describe, expect, it } from "vitest";
import {
  DEFAULT_PARAPET_FASCIA_RULES,
  calculateParapetFascia,
  parapetGeometry,
  parapetStandardFor,
  parseParapetFasciaRules,
  type ParapetFasciaInput,
} from "../parapet-fascia-engine";
import type { SpecialtyPriceMap } from "../specialty";

/**
 * The expected numbers below were worked by hand from the printed rules, not
 * read back from the engine. Where a figure is fractional it is asserted to
 * three decimals, because the page prints three.
 */

const PRICES: SpecialtyPriceMap = {
  "block-per-piece": 500,
  "cement-per-bag": 9000,
  "sand-per-m3": 30000,
  "granite-per-m3": 60000,
  "rebar-12mm-per-length": 12000,
  "formwork-per-m2": 4500,
  "dpc-per-meter": 800,
};

const masonry: ParapetFasciaInput = {
  length_m: 10,
  height_m: 1,
  typology: "masonry",
  marketCode: "NG",
  block_key: "ng-block-9",
  wastage: 0.05,
  coping_included: true,
  coping_projection_mm: 0,
  coping_thickness_mm: 75,
  dpc_included: true,
  render_faces: 0,
  fascia_typology: "none",
};

const rc: ParapetFasciaInput = {
  length_m: 12,
  height_m: 1.2,
  typology: "reinforced_concrete",
  marketCode: "NG",
  thickness_mm: 150,
  mix_key: "1:2:4",
  steel_kg_per_m3: 90,
  coping_included: true,
  coping_projection_mm: 25,
  coping_thickness_mm: 75,
  render_faces: 0,
  fascia_typology: "none",
};

const lineFor = (
  result: ReturnType<typeof calculateParapetFascia>,
  key: string,
) => result.lines.find((l) => l.key === key);

describe("parapet geometry", () => {
  it("measures a run as face area and both faces", () => {
    const g = parapetGeometry(masonry, DEFAULT_PARAPET_FASCIA_RULES);
    expect(g.face_area_m2).toBe(10);
    expect(g.both_faces_m2).toBe(20);
    expect(g.thickness_mm).toBe(225);
  });

  it("counts coping as a capping slightly wider than the wall", () => {
    const g = parapetGeometry(rc, DEFAULT_PARAPET_FASCIA_RULES);
    // 12 m x (0.15 + 2 x 0.025) m x 0.075 m = 0.18 m³
    expect(g.coping_volume_m3).toBeCloseTo(0.18, 3);
  });

  it("counts movement joints from the spacing, not per metre", () => {
    const g = parapetGeometry(
      { ...rc, movement_joint_spacing_m: 6 },
      DEFAULT_PARAPET_FASCIA_RULES,
    );
    // A 12 m run at 6 m centres has one joint inside the run.
    expect(g.movement_joints).toBe(1);
    const none = parapetGeometry(
      { ...rc, movement_joint_spacing_m: 0 },
      DEFAULT_PARAPET_FASCIA_RULES,
    );
    expect(none.movement_joints).toBe(0);
  });
});

describe("masonry parapet takeoff", () => {
  const result = calculateParapetFascia(
    masonry,
    DEFAULT_PARAPET_FASCIA_RULES,
    PRICES,
  );

  it("counts blocks from the face area of the chosen unit plus waste", () => {
    // Face 10 m². One 9-inch block with its joint covers
    // (0.45 + 0.01) x (0.225 + 0.01) = 0.1081 m², so 10 / 0.1081 = 92.5,
    // rounded up to 93 laid, plus 5% (4.65 -> 5) = 98 to buy.
    expect(lineFor(result, "blocks")?.quantity).toBe(98);
    expect(lineFor(result, "blocks")?.unit).toBe("pcs");
  });

  it("adds mortar and coping cement in the market's 50 kg bag", () => {
    // Mortar: 93 blocks x (bed 0.001035 + head 0.00050625) = 0.1433 m³ wet,
    // 0.1906 m³ dry at 1:4 -> 0.0381 m³ cement -> 2 bags of 50 kg.
    // Coping: 0.16875 m³ wet, 0.2599 m³ dry at 1:2:4 -> 0.0371 m³ -> 2 bags.
    expect(lineFor(result, "cement")?.quantity).toBe(4);
    expect(lineFor(result, "cement")?.label).toContain("50 kg");
  });

  it("counts sand for mortar and coping and aggregate only for the coping", () => {
    // Mortar sand 0.1525 m³ + coping sand 0.0743 m³ = 0.2268 m³.
    expect(lineFor(result, "sand")?.quantity).toBeCloseTo(0.227, 3);
    // Coping aggregate 0.1485 m³. A masonry stem has no coarse aggregate.
    expect(lineFor(result, "aggregate")?.quantity).toBeCloseTo(0.149, 3);
  });

  it("does not put an engineer's steel content into a bedded coping", () => {
    // A masonry parapet is bedded, not designed: no rebar line is invented.
    expect(lineFor(result, "rebar")).toBeUndefined();
  });

  it("counts a damp proof course the length of the run", () => {
    expect(lineFor(result, "dpc")?.quantity).toBe(10);
  });

  it("does not count wall formwork for a block wall", () => {
    // Only the coping's edges are formed: 10 m x 2 x 0.075 m = 1.5 m².
    expect(lineFor(result, "formwork")?.quantity).toBeCloseTo(1.5, 2);
  });

  it("prices every line and totals them", () => {
    const expected =
      98 * 500 +
      4 * 9000 +
      Number(lineFor(result, "sand")!.quantity) * 30000 +
      Number(lineFor(result, "aggregate")!.quantity) * 60000 +
      10 * 800 +
      Number(lineFor(result, "formwork")!.quantity) * 4500;
    expect(result.material_subtotal).toBeCloseTo(expected, 2);
    expect(result.incomplete).toBe(false);
    expect(result.tax_status).toBe("tax_not_determined");
  });

  it("warns that a masonry parapet above 1.4 m needs a structural check", () => {
    expect(result.warnings.some((w) => /1\.4 m/.test(w))).toBe(true);
  });
});

describe("reinforced concrete parapet takeoff", () => {
  const result = calculateParapetFascia(
    rc,
    DEFAULT_PARAPET_FASCIA_RULES,
    PRICES,
  );

  it("counts the stem volume from length, height and thickness", () => {
    // 12 m x 1.2 m x 0.15 m = 2.16 m³.
    expect(parapetGeometry(rc).stem_volume_m3).toBeCloseTo(2.16, 3);
  });

  it("counts cement for stem plus coping at 1:2:4", () => {
    // 2.34 m³ wet -> 3.6036 m³ dry -> 0.5148 m³ cement -> 14.83 bags -> 15.
    expect(lineFor(result, "cement")?.quantity).toBe(15);
  });

  it("counts sand and aggregate at two and four parts of seven", () => {
    expect(lineFor(result, "sand")?.quantity).toBeCloseTo(1.03, 2);
    expect(lineFor(result, "aggregate")?.quantity).toBeCloseTo(2.059, 3);
  });

  it("turns steel content into 12 m bar lengths", () => {
    // 2.34 m³ x 90 kg/m³ = 210.6 kg; one 12 m length of 12 mm bar is 10.656 kg,
    // so 19.76 -> 20 lengths.
    expect(lineFor(result, "rebar")?.quantity).toBe(20);
  });

  it("forms both faces of the stem and the coping edges", () => {
    // 28.8 m² both faces + 1.8 m² coping = 30.6 m².
    expect(lineFor(result, "formwork")?.quantity).toBeCloseTo(30.6, 2);
  });

  it("has no blocks and no damp proof course", () => {
    expect(lineFor(result, "blocks")).toBeUndefined();
    expect(lineFor(result, "dpc")).toBeUndefined();
  });
});

describe("fascia", () => {
  it("adds an in-situ edge beam as concrete, steel and formwork", () => {
    const result = calculateParapetFascia(
      {
        ...rc,
        fascia_typology: "in_situ",
        fascia_depth_mm: 250,
        fascia_width_mm: 150,
      },
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    const g = parapetGeometry({
      ...rc,
      fascia_typology: "in_situ",
      fascia_depth_mm: 250,
      fascia_width_mm: 150,
    });
    // 12 m x 0.25 m x 0.15 m = 0.45 m³.
    expect(g.fascia_volume_m3).toBeCloseTo(0.45, 3);
    expect(result.steps.some((s) => s.label === "Fascia")).toBe(true);
    // Formwork now includes the soffit and outer face of the beam.
    expect(Number(lineFor(result, "formwork")?.quantity)).toBeGreaterThan(30.6);
  });

  it("prices a precast fascia by the metre and pours nothing", () => {
    const result = calculateParapetFascia(
      { ...masonry, fascia_typology: "precast", fascia_depth_mm: 250 },
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    const fascia = lineFor(result, "precast-fascia");
    expect(fascia?.quantity).toBe(10);
    expect(fascia?.unit).toBe("m");
    // No configured price for a precast fascia: quantity kept, money refused.
    expect(fascia?.unit_price).toBeNull();
    expect(result.incomplete).toBe(true);
  });
});

describe("precast panel parapet", () => {
  const result = calculateParapetFascia(
    {
      ...masonry,
      typology: "precast_panel",
      block_key: undefined,
      panel_length_m: 1.2,
      thickness_mm: 100,
    },
    DEFAULT_PARAPET_FASCIA_RULES,
    PRICES,
  );

  it("counts whole panels from the run", () => {
    // 10 m / 1.2 m = 8.33 -> 9 panels.
    expect(lineFor(result, "precast-panels")?.quantity).toBe(9);
  });

  it("counts no site concrete, blocks or formwork", () => {
    expect(lineFor(result, "blocks")).toBeUndefined();
    expect(lineFor(result, "cement")).toBeUndefined();
    expect(lineFor(result, "formwork")).toBeUndefined();
  });
});

describe("global behaviour", () => {
  it("cites the standard a designer in that market works to", () => {
    expect(parapetStandardFor("NG", "masonry").code).toBe("BS 5628-3");
    expect(parapetStandardFor("GB", "masonry").code).toBe("EN 1996-1-1");
    expect(parapetStandardFor("US", "masonry").code).toBe("TMS 402/602");
    expect(parapetStandardFor("AU", "masonry").code).toBe("AS 3700");
    expect(parapetStandardFor("US", "reinforced_concrete").code).toBe(
      "ACI 318",
    );
    expect(parapetStandardFor("NG", "reinforced_concrete").code).toBe(
      "BS 8110",
    );
    expect(parapetStandardFor("DE", "reinforced_concrete").code).toBe(
      "EN 1992-1-1",
    );
    expect(parapetStandardFor("ZZ", "masonry").geography).toMatch(
      /International reference/,
    );
  });

  it("uses the market's cement pack size for the same cubic metre", () => {
    const lagos = calculateParapetFascia(
      rc,
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    const berlin = calculateParapetFascia(
      { ...rc, marketCode: "DE" },
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    const lagosBags = Number(lineFor(lagos, "cement")?.quantity);
    const berlinBags = Number(lineFor(berlin, "cement")?.quantity);
    // A 25 kg bag needs twice the bags for the same cement, minus rounding.
    expect(berlinBags).toBeGreaterThan(lagosBags * 1.8);
    expect(lineFor(berlin, "cement")?.label).toContain("25 kg");
  });

  it("says which standard it cited in the steps", () => {
    const result = calculateParapetFascia(
      { ...rc, marketCode: "GB" },
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    const step = result.steps.find((s) => s.label === "Standard cited");
    expect(step?.detail).toContain("EN 1992-1-1");
  });
});

describe("honesty rules", () => {
  it("keeps a quantity and refuses a price when none is configured", () => {
    const result = calculateParapetFascia(
      masonry,
      DEFAULT_PARAPET_FASCIA_RULES,
      { "block-per-piece": 500 },
    );
    expect(lineFor(result, "blocks")?.quantity).toBe(98);
    expect(lineFor(result, "blocks")?.unit_price).toBe(500);
    expect(lineFor(result, "cement")?.unit_price).toBeNull();
    // A partial total is not a total.
    expect(result.material_subtotal).toBeNull();
    expect(result.incomplete).toBe(true);
    expect(result.missing.length).toBeGreaterThan(0);
    expect(result.warnings.some((w) => /no configured price/i.test(w))).toBe(
      true,
    );
  });

  it("never reports a tax-inclusive total", () => {
    const result = calculateParapetFascia(
      rc,
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    expect(result.tax_status).toBe("tax_not_determined");
    expect(result.grand_total).toBe(result.material_subtotal);
  });

  it("refuses to price a run with no length or height", () => {
    expect(
      calculateParapetFascia(
        { ...masonry, length_m: 0 },
        DEFAULT_PARAPET_FASCIA_RULES,
        PRICES,
      ).ok,
    ).toBe(false);
    expect(
      calculateParapetFascia(
        { ...masonry, height_m: 0 },
        DEFAULT_PARAPET_FASCIA_RULES,
        PRICES,
      ).ok,
    ).toBe(false);
  });

  it("warns when no coping is counted", () => {
    const result = calculateParapetFascia(
      { ...masonry, coping_included: false },
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    expect(result.warnings.some((w) => /uncapped parapet/i.test(w))).toBe(true);
  });

  it("always says it is a takeoff, not a structural design", () => {
    const result = calculateParapetFascia(
      masonry,
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    expect(
      result.warnings.some((w) => /not a structural design/i.test(w)),
    ).toBe(true);
  });
});

describe("admin rules", () => {
  it("reads overrides from the rule rows and ignores blank ones", () => {
    const rules = parseParapetFasciaRules([
      { rule_key: "parapet_waste_pct", rule_value: { value: 10 } },
      { rule_key: "parapet_steel_kg_per_m3", rule_value: { value: 120 } },
      { rule_key: "parapet_mortar_ratio", rule_value: { value: "" } },
    ]);
    expect(rules.waste_pct).toBe(10);
    expect(rules.steel_kg_per_m3).toBe(120);
    expect(rules.mortar_ratio).toBe(DEFAULT_PARAPET_FASCIA_RULES.mortar_ratio);
  });

  it("a higher waste rule buys more blocks", () => {
    const base = calculateParapetFascia(
      masonry,
      DEFAULT_PARAPET_FASCIA_RULES,
      PRICES,
    );
    const generous = calculateParapetFascia(
      { ...masonry, wastage: null },
      { ...DEFAULT_PARAPET_FASCIA_RULES, waste_pct: 10 },
      PRICES,
    );
    expect(Number(lineFor(generous, "blocks")?.quantity)).toBeGreaterThan(
      Number(lineFor(base, "blocks")?.quantity),
    );
  });
});
