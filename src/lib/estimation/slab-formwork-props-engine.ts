/**
 * Quick slab propping and formwork takeoff.
 *
 * The question this answers is the one asked on site the day before a pour:
 * how many props, how much bearer timber and how much soffit formwork does this
 * slab need, and what does that cost at my prices?
 *
 * Geometry, in the order it is built:
 *
 *   soffit area      = length x width                     (the plywood deck)
 *   edge area        = perimeter x slab thickness         (only where the slab
 *                                                          edge is formed)
 *   prop rows        = ceil(length / prop grid) + 1        (a prop at both ends)
 *   prop columns     = ceil(width  / prop grid) + 1
 *   props            = rows x columns                      (every intersection)
 *   primary bearers  = columns x length                    (one line of bearer
 *                                                          under each prop row)
 *   secondary joists = (ceil(length / joist spacing) + 1) x width
 *   sheets           = ceil(contact area x (1 + waste) / sheet area)
 *
 * The prop grid is the same 1.2 m default the suspended floor design engine
 * uses, imported rather than restated, so the quick answer and the design
 * answer prop the same slab the same way.
 *
 * Props are counted at grid intersections rather than as area / grid², because
 * intersections is what an erector actually places: a 6 m x 6 m slab on a
 * 1.2 m grid is 6 x 6 = 36 props, not the 25 that area division suggests.
 */

import { DEFAULT_PROP_GRID_M } from "@/lib/engineering/suspended-floor-stair";
import {
  TAX_NOT_DETERMINED,
  ceilQty,
  money,
  priceLines,
  unpricedWarnings,
  type SpecialtyLine,
  type SpecialtyPriceMap,
  type SpecialtyResult,
  type SpecialtyStep,
} from "@/lib/estimation/specialty";

/** Standard 2440 x 1220 mm (8 x 4 ft) formwork plywood sheet. */
export const PLY_SHEET_LENGTH_MM = 2440;
export const PLY_SHEET_WIDTH_MM = 1220;
/** Joist spacing for 18 mm ply under wet concrete, metres. */
export const DEFAULT_JOIST_SPACING_M = 0.4;
/** Cutting waste on sheet material, percent. */
export const DEFAULT_WASTE_PERCENT = 7.5;
/** Typical number of pours a sealed plywood sheet survives. */
export const DEFAULT_REUSE_CYCLES = 4;
/** Material slugs this takeoff prices against. */
export const SLAB_FORMWORK_SLUGS = {
  formwork: "formwork-per-m2",
  timber: "timber-per-m",
  prop: "steel-prop-3m",
} as const;

export interface SlabFormworkInput {
  /** Slab plan length, metres. */
  length_m: number;
  /** Slab plan width, metres. */
  width_m: number;
  /** Slab thickness, metres. Used for edge formwork depth only. */
  thickness_m?: number | null;
  /** Prop grid both ways, metres. Defaults to the shared 1.2 m. */
  prop_grid_m?: number | null;
  /** Secondary joist spacing, metres. */
  joist_spacing_m?: number | null;
  /** Cutting waste, percent. */
  waste_percent?: number | null;
  /** Pours each sheet is expected to survive. */
  reuse_cycles?: number | null;
  sheet_length_mm?: number | null;
  sheet_width_mm?: number | null;
  /** Form the slab edges as well as the soffit. */
  include_edge_formwork?: boolean;
  marketCode?: string;
}

export interface SlabFormworkGeometry {
  length_m: number;
  width_m: number;
  thickness_m: number;
  soffit_area_m2: number;
  edge_area_m2: number;
  contact_area_m2: number;
  /** Contact area including cutting waste: what the plywood is ordered for. */
  formwork_area_m2: number;
  edge_perimeter_m: number;
  prop_grid_m: number;
  prop_rows: number;
  prop_columns: number;
  props: number;
  primary_bearer_lm: number;
  secondary_joist_lm: number;
  joist_spacing_m: number;
  sheet_area_m2: number;
  sheets: number;
  reuse_cycles: number;
  waste_percent: number;
  warnings: string[];
}

export interface SlabFormworkValidation {
  ok: boolean;
  errors: string[];
  geometry: SlabFormworkGeometry | null;
}

const MAX_SPAN_M = 30;
const MIN_PROP_GRID_M = 0.6;
const MAX_PROP_GRID_M = 2.4;
const MIN_JOIST_SPACING_M = 0.15;
const MAX_JOIST_SPACING_M = 0.9;

function positiveOr(value: number | null | undefined, fallback: number): number {
  return value === null || value === undefined || !Number.isFinite(value)
    ? fallback
    : value;
}

/**
 * Geometry only, so the page can draw the prop grid before the visitor presses
 * calculate and the drawing cannot disagree with the takeoff.
 */
export function slabFormworkGeometry(
  input: SlabFormworkInput,
): SlabFormworkValidation {
  const errors: string[] = [];
  const length = Number(input.length_m);
  const width = Number(input.width_m);
  const thickness = Math.max(0, Number(input.thickness_m ?? 0) || 0);

  if (!Number.isFinite(length) || length <= 0)
    errors.push("Enter the slab length: it must be greater than zero.");
  else if (length > MAX_SPAN_M)
    errors.push(
      `A slab ${length} m long is outside this quick takeoff's range (up to ${MAX_SPAN_M} m). Use the suspended slab design calculator.`,
    );
  if (!Number.isFinite(width) || width <= 0)
    errors.push("Enter the slab width: it must be greater than zero.");
  else if (width > MAX_SPAN_M)
    errors.push(
      `A slab ${width} m wide is outside this quick takeoff's range (up to ${MAX_SPAN_M} m). Use the suspended slab design calculator.`,
    );

  const propGrid = positiveOr(input.prop_grid_m, DEFAULT_PROP_GRID_M);
  if (!Number.isFinite(propGrid) || propGrid < MIN_PROP_GRID_M || propGrid > MAX_PROP_GRID_M)
    errors.push(
      `Prop spacing must be between ${MIN_PROP_GRID_M} m and ${MAX_PROP_GRID_M} m. Wider than that is not a prop layout; narrower belongs in the design calculator.`,
    );

  const joistSpacing = positiveOr(
    input.joist_spacing_m,
    DEFAULT_JOIST_SPACING_M,
  );
  if (
    !Number.isFinite(joistSpacing) ||
    joistSpacing < MIN_JOIST_SPACING_M ||
    joistSpacing > MAX_JOIST_SPACING_M
  )
    errors.push(
      `Joist spacing must be between ${MIN_JOIST_SPACING_M} m and ${MAX_JOIST_SPACING_M} m for an 18 mm deck.`,
    );

  if (input.include_edge_formwork && thickness <= 0)
    errors.push(
      "Enter the slab thickness to form the edges: the edge formwork depth is the slab depth.",
    );

  if (errors.length > 0) return { ok: false, errors, geometry: null };

  const wastePercent = Math.max(
    0,
    Math.min(30, positiveOr(input.waste_percent, DEFAULT_WASTE_PERCENT)),
  );
  const reuseCycles = Math.max(
    1,
    Math.floor(positiveOr(input.reuse_cycles, DEFAULT_REUSE_CYCLES)),
  );
  const sheetLengthM =
    Math.max(0.3, positiveOr(input.sheet_length_mm, PLY_SHEET_LENGTH_MM)) / 1000;
  const sheetWidthM =
    Math.max(0.3, positiveOr(input.sheet_width_mm, PLY_SHEET_WIDTH_MM)) / 1000;

  const soffitArea = length * width;
  const perimeter = 2 * (length + width);
  const edgeArea = input.include_edge_formwork ? perimeter * thickness : 0;
  const contactArea = soffitArea + edgeArea;
  const formworkArea = contactArea * (1 + wastePercent / 100);

  // A prop at both ends of every row and column: ceil(span / grid) + 1 is the
  // count an erector sets out, and it is why a 6 m span on a 1.2 m grid has six
  // props in a row, not five.
  const propRows = Math.ceil(length / propGrid) + 1;
  const propColumns = Math.ceil(width / propGrid) + 1;
  const props = propRows * propColumns;

  // Primary bearers run the length of the slab, one line under each prop row.
  const primaryBearerLm = propColumns * length;
  // Secondary joists span the width between bearers.
  const secondaryJoistLm = (Math.ceil(length / joistSpacing) + 1) * width;

  const sheetArea = sheetLengthM * sheetWidthM;
  const sheets = ceilQty(formworkArea / sheetArea);

  const warnings: string[] = [];
  if (!input.include_edge_formwork)
    warnings.push(
      "Edge formwork is switched off: only the soffit is priced. A suspended slab almost always needs its edges formed as well.",
    );
  if (thickness > 0 && thickness < 0.1)
    warnings.push(
      `A ${(thickness * 100).toFixed(0)} mm slab is thinner than a structural suspended slab is usually designed. Check the thickness with the engineer.`,
    );
  if (propGrid > 1.5)
    warnings.push(
      `Props at ${propGrid} m centres are wider than the usual 1.2 m grid for a suspended slab. Wider spacing increases the load each prop and bearer carries.`,
    );

  return {
    ok: true,
    errors: [],
    geometry: {
      length_m: money(length),
      width_m: money(width),
      thickness_m: money(thickness),
      soffit_area_m2: money(soffitArea),
      edge_area_m2: money(edgeArea),
      contact_area_m2: money(contactArea),
      formwork_area_m2: money(formworkArea),
      edge_perimeter_m: money(perimeter),
      prop_grid_m: propGrid,
      prop_rows: propRows,
      prop_columns: propColumns,
      props,
      primary_bearer_lm: money(primaryBearerLm),
      secondary_joist_lm: money(secondaryJoistLm),
      joist_spacing_m: joistSpacing,
      sheet_area_m2: money(sheetArea),
      sheets,
      reuse_cycles: reuseCycles,
      waste_percent: wastePercent,
      warnings,
    },
  };
}

/** Build the priced shopping list for a validated slab. */
export function calculateSlabFormworkAndProps(
  input: SlabFormworkInput,
  prices: SpecialtyPriceMap,
): SpecialtyResult {
  const validation = slabFormworkGeometry(input);
  if (!validation.ok || !validation.geometry) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: [],
      steps: [],
      lines: [],
      priced_subtotal: 0,
      material_subtotal: null,
      labour_total: 0,
      grand_total: null,
      incomplete: true,
      missing: [],
      tax_status: TAX_NOT_DETERMINED,
    };
  }

  const geo = validation.geometry;
  const steps: SpecialtyStep[] = [
    {
      label: "Soffit and edge formwork area",
      detail: `${geo.length_m} m x ${geo.width_m} m = ${geo.soffit_area_m2.toFixed(2)} m² soffit${
        geo.edge_area_m2 > 0
          ? ` + ${geo.edge_perimeter_m.toFixed(2)} m perimeter x ${geo.thickness_m.toFixed(3)} m deep = ${geo.edge_area_m2.toFixed(2)} m² edge`
          : ""
      } = ${geo.contact_area_m2.toFixed(2)} m² in contact with concrete`,
    },
    {
      label: `Cutting waste at ${geo.waste_percent}%`,
      detail: `${geo.contact_area_m2.toFixed(2)} m² x ${(1 + geo.waste_percent / 100).toFixed(3)} = ${geo.formwork_area_m2.toFixed(2)} m² of plywood to order`,
    },
    {
      label: `Prop grid at ${geo.prop_grid_m} m`,
      detail: `${geo.prop_rows} rows x ${geo.prop_columns} columns = ${geo.props} props, one at every intersection`,
    },
    {
      label: "Primary bearers and secondary joists",
      detail: `${geo.prop_columns} bearer lines x ${geo.length_m} m = ${geo.primary_bearer_lm.toFixed(2)} m of bearer; joists at ${geo.joist_spacing_m} m centres = ${geo.secondary_joist_lm.toFixed(2)} m`,
    },
    {
      label: "Plywood sheets",
      detail: `${geo.formwork_area_m2.toFixed(2)} m² ÷ ${geo.sheet_area_m2.toFixed(3)} m² per sheet = ${geo.sheets} sheets of 2440 x 1220 mm, each expected to survive ${geo.reuse_cycles} pours`,
    },
  ];

  const lines: SpecialtyLine[] = [
    {
      key: "formwork",
      label: "Formwork (plywood, soffit and edges, with waste)",
      material_slug: SLAB_FORMWORK_SLUGS.formwork,
      quantity: geo.formwork_area_m2,
      quantity_source: "user_derived",
      unit: "m²",
      detail: `${geo.soffit_area_m2.toFixed(2)} m² soffit${
        geo.edge_area_m2 > 0 ? ` + ${geo.edge_area_m2.toFixed(2)} m² edge` : ""
      }, plus ${geo.waste_percent}% waste`,
      unit_price: null,
      line_total: null,
    },
    {
      key: "props",
      label: "Adjustable steel props",
      material_slug: SLAB_FORMWORK_SLUGS.prop,
      quantity: geo.props,
      quantity_source: "rule_derived",
      unit: "pieces",
      detail: `${geo.prop_rows} x ${geo.prop_columns} at ${geo.prop_grid_m} m centres`,
      unit_price: null,
      line_total: null,
    },
    {
      key: "primary-bearers",
      label: "Primary bearers (timber, under the prop rows)",
      material_slug: SLAB_FORMWORK_SLUGS.timber,
      quantity: geo.primary_bearer_lm,
      quantity_source: "user_derived",
      unit: "m",
      detail: `${geo.prop_columns} lines x ${geo.length_m} m`,
      unit_price: null,
      line_total: null,
    },
    {
      key: "secondary-joists",
      label: "Secondary joists (timber, carrying the deck)",
      material_slug: SLAB_FORMWORK_SLUGS.timber,
      quantity: geo.secondary_joist_lm,
      quantity_source: "user_derived",
      unit: "m",
      detail: `${Math.ceil(geo.length_m / geo.joist_spacing_m) + 1} lines x ${geo.width_m} m at ${geo.joist_spacing_m} m centres`,
      unit_price: null,
      line_total: null,
    },
  ];

  const priced = priceLines(lines, prices);
  const warnings: string[] = [
    ...unpricedWarnings(priced.missing),
    ...geo.warnings,
    `The ${geo.sheets} plywood sheets are counted inside the formwork area line (formwork is priced per m² of contact surface). Ordering sheets separately as well would pay for the same plywood twice.`,
    "Props are priced as purchase items. On a short job they are normally hired, which is usually cheaper: the hire rate is a commercial quote, not a material price.",
    "This is a material takeoff, not a propping design. Prop spacing, bearer sizes and the striking time are decided by the temporary works designer for the loads on this slab.",
    "Concrete, reinforcement, labour, crane or pump time and formwork release agent are outside this list.",
  ];
  if (geo.reuse_cycles > 1)
    warnings.push(
      `Each sheet is assumed to survive ${geo.reuse_cycles} pours, so the cost per pour falls as the sheets are reused; the quantity shown is the set you need for this pour.`,
    );

  return {
    ok: true,
    errors: [],
    warnings,
    steps,
    lines: priced.lines,
    priced_subtotal: priced.priced_subtotal,
    material_subtotal: priced.material_subtotal,
    labour_total: 0,
    grand_total: priced.material_subtotal,
    incomplete: priced.material_subtotal === null,
    missing: priced.missing,
    tax_status: TAX_NOT_DETERMINED,
  };
}
