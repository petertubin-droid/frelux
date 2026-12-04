import { describe, expect, it } from "vitest";
import {
  ACROW_SLUGS,
  calculateAcrowFormwork,
  defaultBuildUpM,
  hireSlug,
  indicativePropCapacityKn,
  propSlug,
  selectPropSize,
  type AcrowFormworkInput,
} from "./acrow-formwork-engine";
import { slabFormworkGeometry } from "./slab-formwork-props-engine";

const slabOnly: AcrowFormworkInput = {
  slab: { length_m: 6, width_m: 4, thickness_m: 0.15, include_edge_formwork: true },
  headroom_m: 3.0,
};

describe("Acrow prop size selection (BS 4074)", () => {
  it("picks the smallest size whose range covers the height", () => {
    expect(selectPropSize(1.5)).toBe(0);
    expect(selectPropSize(2.7)).toBe(1);
    expect(selectPropSize(3.3)).toBe(2);
    expect(selectPropSize(3.8)).toBe(3);
    expect(selectPropSize(4.5)).toBe(4);
    expect(selectPropSize(5.2)).toBeNull();
    expect(selectPropSize(0.9)).toBeNull();
  });

  it("reads capacity from the height, falling as the prop extends", () => {
    expect(indicativePropCapacityKn(2, 2.13)).toBe(31);
    expect(indicativePropCapacityKn(2, 3.05)).toBe(20);
    const mid = indicativePropCapacityKn(2, 2.9)!;
    expect(mid).toBeLessThan(26);
    expect(mid).toBeGreaterThan(20);
    expect(indicativePropCapacityKn(2, 3.6)).toBeNull();
  });

  it("maps sizes 1 and 2 to the 3 m prop the price book already carries", () => {
    expect(propSlug(2)).toBe("steel-prop-3m");
    expect(propSlug(4)).toBe("acrow-prop-size-4");
  });
});

describe("slab takeoff", () => {
  it("counts the same props as the quick slab takeoff", () => {
    const r = calculateAcrowFormwork(slabOnly, {});
    const quick = slabFormworkGeometry({ ...slabOnly.slab!, prop_grid_m: 1.2 });
    expect(r.ok).toBe(true);
    expect(r.slab_props).toBe(30);
    expect(r.slab_props).toBe(quick.geometry!.props);
    expect(r.lines.find((l) => l.key === "forkheads")?.quantity).toBe(30);
  });

  it("sizes the prop from headroom less the formwork build-up", () => {
    const r = calculateAcrowFormwork(slabOnly, {});
    const buildUp = defaultBuildUpM("plywood", "timber");
    expect(r.prop_height_m).toBeCloseTo(3.0 - buildUp, 2);
    expect(r.prop_size).toBe(1);
  });

  it("checks wet concrete load against the working load", () => {
    const r = calculateAcrowFormwork(slabOnly, {});
    const c = r.load_checks[0];
    // (24 x 0.15 + 0.5 + 1.5) x 1.2² = 8.06 kN
    expect(c.load_kn).toBeCloseTo(8.06, 1);
    expect(c.swl_source).toBe("manufacturer_table");
    expect(c.ok).toBe(true);
  });

  it("flags an overloaded grid and gives the widest grid that works", () => {
    const r = calculateAcrowFormwork(
      { ...slabOnly, slab: { ...slabOnly.slab!, thickness_m: 0.5 }, prop_grid_m: 1.5, prop_swl_kn: 20 },
      {},
    );
    const c = r.load_checks[0];
    expect(c.ok).toBe(false);
    expect(c.max_spacing_m!).toBeLessThan(1.5);
    expect(r.warnings.join(" ")).toMatch(/overloaded/);
  });

  it("counts marine boards and steel panels as whole pieces with their waste", () => {
    const marine = calculateAcrowFormwork({ ...slabOnly, surface: "marine_board" }, {});
    // 27 m² x 1.08 / 2.98 = 9.79 -> 10
    expect(marine.deck_pieces).toBe(10);
    const steel = calculateAcrowFormwork({ ...slabOnly, surface: "steel_panel_600x1200" }, {});
    // 27 x 1.03 / 0.72 = 38.6 -> 39, and no secondary joists under panels
    expect(steel.deck_pieces).toBe(39);
    expect(steel.lines.find((l) => l.key === "secondary-joists")).toBeUndefined();
  });

  it("orders release oil by contact area", () => {
    const r = calculateAcrowFormwork(slabOnly, {});
    expect(r.lines.find((l) => l.key === "release-oil")?.quantity).toBe(2);
  });
});

describe("beams and columns", () => {
  it("props each beam run with a prop at both ends", () => {
    const r = calculateAcrowFormwork(
      { ...slabOnly, beams: { total_length_m: 24, runs: 4, width_m: 0.23, depth_m: 0.45 } },
      {},
    );
    // 4 runs of 6 m at 1.2 m: 4 x (5 + 1) = 24
    expect(r.beam_props).toBe(24);
    expect(r.lines.find((l) => l.key === "forkheads")?.quantity).toBe(54);
  });

  it("counts push-pull props and clamp sets per column", () => {
    const r = calculateAcrowFormwork(
      { columns: { count: 10, side_a_m: 0.23, side_b_m: 0.23, height_m: 3, push_pull_per_column: 2 } },
      {},
    );
    expect(r.ok).toBe(true);
    expect(r.push_pull_props).toBe(20);
    // ceil(3 / 0.6) + 1 = 6 sets per column
    expect(r.clamp_sets).toBe(60);
    expect(r.contact_area_m2).toBeCloseTo(27.6, 2);
  });

  it("rejects push-pull counts outside 2 to 4", () => {
    const r = calculateAcrowFormwork(
      { columns: { count: 1, side_a_m: 0.3, side_b_m: 0.3, height_m: 3, push_pull_per_column: 6 } },
      {},
    );
    expect(r.ok).toBe(false);
  });
});

describe("pricing modes and bamboo comparison", () => {
  const prices = {
    [propSlug(1)]: 35000,
    [ACROW_SLUGS.forkhead]: 4000,
    [ACROW_SLUGS.bamboo]: 2000,
  };

  it("prices hire as quantity x periods against the hire-rate slug", () => {
    const r = calculateAcrowFormwork(
      { ...slabOnly, pricing_mode: "hire_weekly", hire_days: 21 },
      { [hireSlug(propSlug(1), "hire_weekly")]: 1500 },
    );
    const line = r.lines.find((l) => l.key === "prop-size-1-hire")!;
    expect(line.quantity).toBe(90);
    expect(line.line_total).toBe(135000);
  });

  it("needs a duration before hire can be priced", () => {
    const r = calculateAcrowFormwork({ ...slabOnly, pricing_mode: "hire_daily" }, {});
    expect(r.ok).toBe(false);
  });

  it("compares steel props with bamboo poles at the same slab", () => {
    const r = calculateAcrowFormwork(slabOnly, prices);
    expect(r.bamboo).not.toBeNull();
    // 6 x 4 m at 0.6 m: 11 x 8 = 88 bamboo props, one per 6 m pole at ~2.7 m tall gives 2 per pole
    expect(r.bamboo!.props).toBe(88);
    expect(r.bamboo!.pieces_per_pole).toBe(2);
    expect(r.bamboo!.poles).toBe(44);
    expect(r.bamboo!.bamboo_cost).toBe(88000);
    expect(r.bamboo!.steel_prop_cost).toBe(30 * 35000 + 30 * 4000);
    expect(r.bamboo!.cheaper).toBe("bamboo");
  });

  it("leaves the comparison unpriced rather than guessing", () => {
    const r = calculateAcrowFormwork(slabOnly, {});
    expect(r.bamboo!.bamboo_cost).toBeNull();
    expect(r.bamboo!.cheaper).toBeNull();
    expect(r.material_subtotal).toBeNull();
  });
});

describe("validation", () => {
  it("needs headroom when props are involved", () => {
    const r = calculateAcrowFormwork({ slab: slabOnly.slab }, {});
    expect(r.ok).toBe(false);
    expect(r.errors.join(" ")).toMatch(/headroom/);
  });

  it("refuses heights beyond standard props", () => {
    const r = calculateAcrowFormwork({ ...slabOnly, headroom_m: 6 }, {});
    expect(r.ok).toBe(false);
    expect(r.errors.join(" ")).toMatch(/falsework/);
  });
});
