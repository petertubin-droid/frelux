import { describe, expect, it } from "vitest";
import {
  DEFAULT_JOIST_SPACING_M,
  DEFAULT_WASTE_PERCENT,
  SLAB_FORMWORK_SLUGS,
  calculateSlabFormworkAndProps,
  slabFormworkGeometry,
  type SlabFormworkInput,
} from "./slab-formwork-props-engine";

const base: SlabFormworkInput = {
  length_m: 6,
  width_m: 4,
  thickness_m: 0.15,
  include_edge_formwork: true,
  marketCode: "NG",
};

const prices = {
  [SLAB_FORMWORK_SLUGS.formwork]: 8000,
  [SLAB_FORMWORK_SLUGS.prop]: 35000,
  [SLAB_FORMWORK_SLUGS.timber]: 1550,
};

describe("slab formwork and prop geometry", () => {
  it("takes the soffit and edges from the entered dimensions", () => {
    const { ok, geometry } = slabFormworkGeometry(base);
    expect(ok).toBe(true);
    expect(geometry?.soffit_area_m2).toBe(24);
    expect(geometry?.edge_perimeter_m).toBe(20);
    expect(geometry?.edge_area_m2).toBe(3);
    expect(geometry?.contact_area_m2).toBe(27);
    // Areas are rounded to the cent like every other money figure in the
    // product (src/lib/money/round.ts), so 29.025 m² reads as 29.03 m².
    expect(geometry?.formwork_area_m2).toBe(29.03);
  });

  it("counts props at grid intersections, not by area division", () => {
    const { geometry } = slabFormworkGeometry(base);
    // 6 m / 1.2 m + 1 = 6 rows, 4 m / 1.2 m + 1 = 5 columns.
    expect(geometry?.prop_rows).toBe(6);
    expect(geometry?.prop_columns).toBe(5);
    expect(geometry?.props).toBe(30);
    // Area / grid² would say 17 props, which under-orders the frame by 13.
    expect(geometry?.props).toBeGreaterThan(Math.ceil(24 / (1.2 * 1.2)));
  });

  it("runs a bearer under every prop row and joists at the deck spacing", () => {
    const { geometry } = slabFormworkGeometry(base);
    expect(geometry?.primary_bearer_lm).toBe(30);
    expect(geometry?.joist_spacing_m).toBe(DEFAULT_JOIST_SPACING_M);
    expect(geometry?.secondary_joist_lm).toBe(64);
  });

  it("orders whole 2440 x 1220 sheets with cutting waste", () => {
    const { geometry } = slabFormworkGeometry(base);
    expect(geometry?.sheet_area_m2).toBe(2.98);
    expect(geometry?.sheets).toBe(10);
    expect(geometry?.waste_percent).toBe(DEFAULT_WASTE_PERCENT);
  });

  it("leaves the edge out when edge formwork is off", () => {
    const { geometry } = slabFormworkGeometry({
      ...base,
      include_edge_formwork: false,
    });
    expect(geometry?.edge_area_m2).toBe(0);
    expect(geometry?.contact_area_m2).toBe(24);
  });

  it("honours a wider prop grid and reports the extra load as a warning", () => {
    const { geometry } = slabFormworkGeometry({ ...base, prop_grid_m: 1.8 });
    expect(geometry?.prop_rows).toBe(Math.ceil(6 / 1.8) + 1);
    expect(geometry?.warnings.join(" ")).toMatch(/wider than the usual 1\.2 m/i);
  });

  it("refuses dimensions it cannot take off", () => {
    expect(slabFormworkGeometry({ ...base, length_m: 0 }).errors).toHaveLength(1);
    expect(slabFormworkGeometry({ ...base, width_m: -2 }).ok).toBe(false);
    expect(slabFormworkGeometry({ ...base, prop_grid_m: 3 }).ok).toBe(false);
    expect(
      slabFormworkGeometry({ ...base, joist_spacing_m: 1.2 }).ok,
    ).toBe(false);
    expect(
      slabFormworkGeometry({ ...base, length_m: 45 }).errors.join(" "),
    ).toMatch(/design calculator/i);
  });

  it("will not form edges without a slab depth", () => {
    const result = slabFormworkGeometry({
      length_m: 5,
      width_m: 4,
      include_edge_formwork: true,
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toMatch(/thickness/i);
  });
});

describe("slab formwork and prop pricing", () => {
  it("prices formwork by area, props by piece and timber by metre", () => {
    const result = calculateSlabFormworkAndProps(base, prices);
    expect(result.ok).toBe(true);
    expect(result.incomplete).toBe(false);

    const formwork = result.lines.find((l) => l.key === "formwork");
    expect(formwork?.quantity).toBe(29.03);
    expect(formwork?.line_total).toBe(232240);

    const props = result.lines.find((l) => l.key === "props");
    expect(props?.quantity).toBe(30);
    expect(props?.line_total).toBe(1050000);

    const bearers = result.lines.find((l) => l.key === "primary-bearers");
    const joists = result.lines.find((l) => l.key === "secondary-joists");
    expect(bearers?.line_total).toBe(46500);
    expect(joists?.line_total).toBe(99200);

    expect(result.grand_total).toBe(1427940);
    expect(result.tax_status).toBe("tax_not_determined");
  });

  it("keeps quantities but invents no money when a price is missing", () => {
    const result = calculateSlabFormworkAndProps(base, {
      [SLAB_FORMWORK_SLUGS.formwork]: 8000,
    });
    expect(result.lines.find((l) => l.key === "props")?.quantity).toBe(30);
    expect(result.lines.find((l) => l.key === "props")?.line_total).toBeNull();
    expect(result.material_subtotal).toBeNull();
    expect(result.incomplete).toBe(true);
    expect(result.missing.length).toBeGreaterThan(0);
  });

  it("says plainly that sheets are inside the formwork line", () => {
    const result = calculateSlabFormworkAndProps(base, prices);
    expect(result.warnings.join(" ")).toMatch(/pay for the same plywood twice/i);
  });

  it("returns errors instead of numbers for an invalid slab", () => {
    const result = calculateSlabFormworkAndProps({ ...base, length_m: 0 }, prices);
    expect(result.ok).toBe(false);
    expect(result.lines).toHaveLength(0);
    expect(result.grand_total).toBeNull();
  });
});
