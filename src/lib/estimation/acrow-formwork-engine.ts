/**
 * Acrow steel prop and formwork takeoff: slab soffit, beams and columns.
 *
 * This extends the quick slab prop takeoff (slab-formwork-props-engine) rather
 * than restating it. The slab prop grid, bearers, joists and soffit/edge areas
 * come from slabFormworkGeometry(), so this module and the original quick
 * takeoff prop one slab the same way. What is added here:
 *
 *   * the Acrow prop size for the working height (BS 4074 sizes 0 to 4)
 *   * beam soffits and sides, propped along each beam run
 *   * column forms with push-pull props and clamp sets
 *   * the deck as plywood (per m²), marine boards or modular steel panels
 *     (both counted in whole pieces), on timber, H20 or steel channel bearers
 *   * a wet concrete load check per prop against the prop's working load
 *   * release oil
 *   * purchase, daily hire or weekly hire for the reusable steel items
 *   * a bamboo pole comparison for the same slab and beams
 *
 * Props are counted at grid intersections, not as area / grid². An erector
 * places a prop at both ends of every row, so a 6 x 4 m slab on a 1.2 m grid
 * takes 30 props; area division says 17 and leaves the edges unsupported.
 *
 * Nothing here is a propping design. The load check is a screening check for
 * an estimate; the temporary works designer signs off the layout.
 */

import {
  DEFAULT_JOIST_SPACING_M,
  slabFormworkGeometry,
  type SlabFormworkGeometry,
} from "@/lib/estimation/slab-formwork-props-engine";
import { DEFAULT_PROP_GRID_M } from "@/lib/engineering/suspended-floor-stair";
import {
  TAX_NOT_DETERMINED,
  emptyResult,
  money,
  priceLines,
  unpricedWarnings,
  type SpecialtyLine,
  type SpecialtyPriceMap,
  type SpecialtyResult,
  type SpecialtyStep,
} from "@/lib/estimation/specialty";

// ── Reference data ─────────────────────────────────────────────────────

export type AcrowPropSize = 0 | 1 | 2 | 3 | 4;

/**
 * Closed and fully extended heights of the five BS 4074 prop sizes, metres.
 * Manufacturers vary by a few millimetres; these are the published nominal
 * ranges (e.g. 1.75 to 3.12 m for a Size 1).
 */
export const ACROW_PROP_SIZES: ReadonlyArray<{
  size: AcrowPropSize;
  min_m: number;
  max_m: number;
}> = [
  { size: 0, min_m: 1.07, max_m: 1.83 },
  { size: 1, min_m: 1.75, max_m: 3.12 },
  { size: 2, min_m: 1.98, max_m: 3.35 },
  { size: 3, min_m: 2.59, max_m: 3.96 },
  { size: 4, min_m: 3.2, max_m: 4.88 },
];

/**
 * Indicative safe working load (kN) by prop size and extended height, from a
 * published manufacturer capacity table (ACROW New Zealand, BS 4074 props,
 * axially loaded, plumb). Capacity falls as the prop is extended, which is why
 * the check reads the height and not just the size. A different manufacturer's
 * chart governs their props: the page lets the user enter that figure instead.
 */
const PROP_CAPACITY_TABLE: Record<AcrowPropSize, Array<[number, number]>> = {
  0: [[1.05, 31], [1.22, 31], [1.52, 31], [1.65, 29.3], [1.83, 28.4]],
  1: [[1.65, 31], [1.83, 31], [1.98, 31], [2.13, 31], [2.44, 29], [2.59, 23], [2.74, 21], [3.12, 21]],
  2: [[1.98, 31], [2.13, 31], [2.44, 31], [2.59, 28.9], [2.74, 26], [3.05, 20], [3.2, 18], [3.35, 16]],
  3: [[2.59, 31], [2.74, 31], [3.05, 24], [3.2, 21], [3.35, 19], [3.66, 16], [3.96, 15]],
  4: [[3.2, 28.9], [3.35, 28.4], [3.66, 26], [3.96, 21], [4.27, 17], [4.57, 14], [4.88, 11]],
};

/** Prop grid presets, metres, both ways. */
export const PROP_GRID_PRESETS = {
  heavy: 1.0,
  standard: DEFAULT_PROP_GRID_M,
  light: 1.5,
} as const;
export type PropGridPreset = keyof typeof PROP_GRID_PRESETS;

export type DeckSurface =
  | "plywood"
  | "marine_board"
  | "steel_panel_600x1200"
  | "steel_panel_500x1000";

export type BearerType = "timber" | "h20" | "steel_channel";

export type PricingMode = "purchase" | "hire_daily" | "hire_weekly";

export const DECK_SURFACES: Record<
  DeckSurface,
  {
    label: string;
    length_m: number;
    width_m: number;
    waste_percent: number;
    /** Priced per m² of contact (plywood) or per whole piece. */
    priced_per: "m2" | "piece";
    /** Steel panels are hired like props; boards are bought. */
    hireable: boolean;
    /** Panels span bearer to bearer: no secondary joists under them. */
    needs_joists: boolean;
    slug: string;
  }
> = {
  plywood: {
    label: "Plywood deck (2440 x 1220 mm)",
    length_m: 2.44,
    width_m: 1.22,
    waste_percent: 7.5,
    priced_per: "m2",
    hireable: false,
    needs_joists: true,
    slug: "formwork-per-m2",
  },
  marine_board: {
    label: "Marine board (1220 x 2440 mm)",
    length_m: 2.44,
    width_m: 1.22,
    waste_percent: 8,
    priced_per: "piece",
    hireable: false,
    needs_joists: true,
    slug: "marine-board-sheet",
  },
  steel_panel_600x1200: {
    label: "Modular steel panel 600 x 1200 mm",
    length_m: 1.2,
    width_m: 0.6,
    waste_percent: 3,
    priced_per: "piece",
    hireable: true,
    needs_joists: false,
    slug: "steel-formwork-panel-600x1200",
  },
  steel_panel_500x1000: {
    label: "Modular steel panel 500 x 1000 mm",
    length_m: 1.0,
    width_m: 0.5,
    waste_percent: 3,
    priced_per: "piece",
    hireable: true,
    needs_joists: false,
    slug: "steel-formwork-panel-500x1000",
  },
};

export const BEARER_TYPES: Record<
  BearerType,
  { label: string; slug: string; hireable: boolean; depth_m: number }
> = {
  timber: {
    label: "Timber bearers and joists",
    slug: "timber-per-m",
    hireable: false,
    depth_m: 0.15,
  },
  h20: {
    label: "H20 timber beams",
    slug: "h20-beam-per-m",
    hireable: true,
    depth_m: 0.2,
  },
  steel_channel: {
    label: "Steel channels",
    slug: "steel-channel-bearer-per-m",
    hireable: true,
    depth_m: 0.15,
  },
};

/** Material slugs this takeoff prices against (beyond the deck and bearers). */
export const ACROW_SLUGS = {
  forkhead: "prop-forkhead",
  pushPull: "push-pull-prop",
  clamp: "column-clamp-set",
  releaseOil: "formwork-release-oil-litre",
  bamboo: "bamboo-pole-6m",
} as const;

/** Sizes 1 and 2 are the "3 m" props the price book already carries. */
export function propSlug(size: AcrowPropSize): string {
  return size === 1 || size === 2 ? "steel-prop-3m" : `acrow-prop-size-${size}`;
}

/** Slug for the hire rate of a reusable item. */
export function hireSlug(slug: string, mode: PricingMode): string {
  return `${slug}-hire-${mode === "hire_weekly" ? "week" : "day"}`;
}

export const DEFAULT_CONCRETE_DENSITY_KN_M3 = 24;
/** Formwork self weight, kN/m² (deck, joists and bearers). */
export const DEFAULT_FORMWORK_SELF_WEIGHT_KN_M2 = 0.5;
/** Construction operations load on the deck during the pour, kN/m². */
export const DEFAULT_CONSTRUCTION_LOAD_KN_M2 = 1.5;
export const DEFAULT_BEAM_PROP_SPACING_M = 1.2;
export const DEFAULT_PUSH_PULL_PER_COLUMN = 2;
export const DEFAULT_CLAMP_SPACING_M = 0.6;
export const DEFAULT_RELEASE_OIL_COVERAGE_M2_PER_L = 25;
/** Deck thickness assumed on top of the bearer build-up, metres. */
const DECK_THICKNESS_M = 0.018;
/** Forkhead and screw jack allowance between the prop and the bearer. */
const FORKHEAD_ALLOWANCE_M = 0.05;
export const DEFAULT_BAMBOO_SPACING_M = 0.6;
export const BAMBOO_POLE_LENGTH_M = 6;

// ── Helpers ────────────────────────────────────────────────────────────

/** Smallest BS 4074 size whose range covers the prop height, or null. */
export function selectPropSize(height_m: number): AcrowPropSize | null {
  if (!Number.isFinite(height_m)) return null;
  const hit = ACROW_PROP_SIZES.find(
    (s) => height_m >= s.min_m && height_m <= s.max_m,
  );
  return hit ? hit.size : null;
}

/** Linear interpolation in the manufacturer table; null outside the range. */
export function indicativePropCapacityKn(
  size: AcrowPropSize,
  height_m: number,
): number | null {
  const range = ACROW_PROP_SIZES.find((s) => s.size === size);
  if (!range || height_m < range.min_m || height_m > range.max_m) return null;
  const pts = PROP_CAPACITY_TABLE[size];
  if (height_m <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [h1, c1] = pts[i];
    const [h0, c0] = pts[i - 1];
    if (height_m <= h1) {
      return money(c0 + ((c1 - c0) * (height_m - h0)) / (h1 - h0));
    }
  }
  return pts[pts.length - 1][1];
}

/** Formwork depth between the prop head and the slab soffit, metres. */
export function defaultBuildUpM(
  surface: DeckSurface,
  bearer: BearerType,
): number {
  const b = BEARER_TYPES[bearer].depth_m;
  const joists = DECK_SURFACES[surface].needs_joists ? b : 0;
  return money(b + joists + DECK_THICKNESS_M + FORKHEAD_ALLOWANCE_M);
}

const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

const orDefault = (v: number | null | undefined, d: number) =>
  finite(v) && v > 0 ? v : d;

// ── Input and result types ─────────────────────────────────────────────

export interface AcrowSlabInput {
  length_m: number;
  width_m: number;
  thickness_m: number;
  include_edge_formwork?: boolean;
}

export interface AcrowBeamInput {
  /** Sum of all beam runs, metres. */
  total_length_m: number;
  /** Number of separate beam runs (each run gets a prop at both ends). */
  runs: number;
  width_m: number;
  /** Overall depth of the beam including any slab it is cast with. */
  depth_m: number;
  prop_spacing_m?: number | null;
}

export interface AcrowColumnInput {
  count: number;
  side_a_m: number;
  side_b_m: number;
  height_m: number;
  push_pull_per_column?: number | null;
  clamp_spacing_m?: number | null;
}

export interface AcrowFormworkInput {
  slab?: AcrowSlabInput | null;
  beams?: AcrowBeamInput | null;
  columns?: AcrowColumnInput | null;
  /** Floor to slab soffit, metres. Sets the prop size. */
  headroom_m?: number | null;
  prop_grid_m?: number | null;
  joist_spacing_m?: number | null;
  surface?: DeckSurface;
  bearer?: BearerType;
  waste_percent?: number | null;
  /** Override the bearer + deck depth between prop head and soffit. */
  build_up_m?: number | null;
  /** The supplier's working load for the prop at this height, kN. */
  prop_swl_kn?: number | null;
  concrete_density_kn_m3?: number | null;
  formwork_self_weight_kn_m2?: number | null;
  construction_load_kn_m2?: number | null;
  release_oil_coverage_m2_per_l?: number | null;
  pricing_mode?: PricingMode;
  /** Days the formwork stays in place (hire modes). */
  hire_days?: number | null;
  bamboo_spacing_m?: number | null;
}

export interface PropLoadCheck {
  element: "slab" | "beam";
  load_kn: number;
  swl_kn: number | null;
  swl_source: "user" | "manufacturer_table" | "none";
  utilisation: number | null;
  ok: boolean | null;
  /** Widest grid (slab) or spacing (beam) the working load allows. */
  max_spacing_m: number | null;
}

export interface BambooComparison {
  spacing_m: number;
  props: number;
  pieces_per_pole: number;
  poles: number;
  bamboo_cost: number | null;
  steel_prop_cost: number | null;
  /** Positive when bamboo is cheaper for this pour. */
  saving_with_bamboo: number | null;
  cheaper: "bamboo" | "steel" | "equal" | null;
}

export interface AcrowFormworkResult extends SpecialtyResult {
  prop_size: AcrowPropSize | null;
  prop_height_m: number | null;
  slab_props: number;
  beam_props: number;
  push_pull_props: number;
  clamp_sets: number;
  contact_area_m2: number;
  deck_pieces: number;
  load_checks: PropLoadCheck[];
  bamboo: BambooComparison | null;
  slab_geometry: SlabFormworkGeometry | null;
}

// ── Engine ─────────────────────────────────────────────────────────────

export function calculateAcrowFormwork(
  input: AcrowFormworkInput,
  prices: SpecialtyPriceMap,
): AcrowFormworkResult {
  const errors: string[] = [];
  const slab = input.slab ?? null;
  const beams = input.beams ?? null;
  const columns = input.columns ?? null;
  const surfaceKey: DeckSurface = input.surface ?? "plywood";
  const bearerKey: BearerType = input.bearer ?? "timber";
  const surface = DECK_SURFACES[surfaceKey];
  const bearer = BEARER_TYPES[bearerKey];
  const mode: PricingMode = input.pricing_mode ?? "purchase";
  const propGrid = orDefault(input.prop_grid_m, DEFAULT_PROP_GRID_M);
  const joistSpacing = orDefault(input.joist_spacing_m, DEFAULT_JOIST_SPACING_M);
  const waste = finite(input.waste_percent) && input.waste_percent >= 0
    ? Math.min(30, input.waste_percent)
    : surface.waste_percent;

  if (!slab && !beams && !columns)
    errors.push("Choose at least one element to form: slab, beams or columns.");

  // Slab geometry from the shared quick takeoff, so both tools agree.
  let slabGeo: SlabFormworkGeometry | null = null;
  if (slab) {
    const v = slabFormworkGeometry({
      length_m: slab.length_m,
      width_m: slab.width_m,
      thickness_m: slab.thickness_m,
      prop_grid_m: propGrid,
      joist_spacing_m: joistSpacing,
      waste_percent: waste,
      sheet_length_mm: surface.length_m * 1000,
      sheet_width_mm: surface.width_m * 1000,
      include_edge_formwork: slab.include_edge_formwork ?? true,
    });
    if (!v.ok || !v.geometry) errors.push(...v.errors);
    else slabGeo = v.geometry;
    if (!(finite(slab.thickness_m) && slab.thickness_m > 0))
      errors.push("Enter the slab thickness: the load on each prop depends on it.");
    else if (slab.thickness_m > 0.6)
      errors.push("A slab thicker than 600 mm is a heavy falsework design, outside this takeoff.");
  }

  const needsProps = Boolean(slab || beams);
  const headroom = Number(input.headroom_m);
  if (needsProps && !(finite(headroom) && headroom > 0))
    errors.push("Enter the floor-to-soffit headroom: it sets the prop size.");

  let beamRunLength = 0;
  let beamSpacing = DEFAULT_BEAM_PROP_SPACING_M;
  if (beams) {
    const runs = Math.floor(Number(beams.runs));
    if (!(finite(beams.total_length_m) && beams.total_length_m > 0))
      errors.push("Enter the total length of beams.");
    if (!(runs >= 1)) errors.push("Enter the number of beam runs (at least 1).");
    if (!(finite(beams.width_m) && beams.width_m > 0 && beams.width_m <= 1.5))
      errors.push("Enter the beam width (greater than zero, up to 1.5 m).");
    if (!(finite(beams.depth_m) && beams.depth_m > 0 && beams.depth_m <= 2))
      errors.push("Enter the overall beam depth (greater than zero, up to 2 m).");
    beamSpacing = orDefault(beams.prop_spacing_m, DEFAULT_BEAM_PROP_SPACING_M);
    if (beamSpacing < 0.5 || beamSpacing > 1.8)
      errors.push("Beam prop spacing must be between 0.5 m and 1.8 m.");
    if (runs >= 1 && finite(beams.total_length_m))
      beamRunLength = beams.total_length_m / runs;
    if (slab && finite(beams.depth_m) && beams.depth_m <= slab.thickness_m)
      errors.push("The beam depth must be greater than the slab thickness: it is measured overall, slab included.");
  }

  let pushPullPer = DEFAULT_PUSH_PULL_PER_COLUMN;
  let clampSpacing = DEFAULT_CLAMP_SPACING_M;
  if (columns) {
    const count = Math.floor(Number(columns.count));
    if (!(count >= 1)) errors.push("Enter the number of columns (at least 1).");
    for (const [v, label] of [
      [columns.side_a_m, "first side"],
      [columns.side_b_m, "second side"],
    ] as const)
      if (!(finite(v) && v > 0 && v <= 2))
        errors.push(`Enter the column ${label} (greater than zero, up to 2 m).`);
    if (!(finite(columns.height_m) && columns.height_m > 0 && columns.height_m <= 8))
      errors.push("Enter the column pour height (greater than zero, up to 8 m).");
    pushPullPer = Math.floor(orDefault(columns.push_pull_per_column, DEFAULT_PUSH_PULL_PER_COLUMN));
    if (pushPullPer < 2 || pushPullPer > 4)
      errors.push("Use 2 to 4 push-pull props per column: two adjacent faces, or all four.");
    clampSpacing = orDefault(columns.clamp_spacing_m, DEFAULT_CLAMP_SPACING_M);
    if (clampSpacing < 0.3 || clampSpacing > 0.9)
      errors.push("Column clamp spacing must be between 0.3 m and 0.9 m.");
  }

  const hireDays = Number(input.hire_days);
  if (mode !== "purchase" && !(finite(hireDays) && hireDays >= 1 && hireDays <= 365))
    errors.push("Enter how many days the formwork stays in place (1 to 365) to price the hire.");

  // Prop height and size.
  const buildUp = orDefault(input.build_up_m, defaultBuildUpM(surfaceKey, bearerKey));
  const slabPropHeight = needsProps && finite(headroom) ? money(headroom - buildUp) : null;
  const slabThickness = slab?.thickness_m ?? 0;
  const beamDownstand = beams ? Math.max(0, beams.depth_m - slabThickness) : 0;
  const beamPropHeight =
    beams && finite(headroom) ? money(headroom - beamDownstand - buildUp) : null;

  let propSize: AcrowPropSize | null = null;
  let beamPropSize: AcrowPropSize | null = null;
  if (slab && slabPropHeight !== null && errors.length === 0) {
    propSize = selectPropSize(slabPropHeight);
    if (propSize === null)
      errors.push(
        `The props need to stand ${slabPropHeight.toFixed(2)} m tall (headroom ${headroom} m less ${buildUp.toFixed(2)} m of formwork). Standard Acrow props cover 1.07 m to 4.88 m; outside that use a falsework tower or a scaffold system.`,
      );
  }
  if (beams && beamPropHeight !== null && errors.length === 0) {
    beamPropSize = selectPropSize(beamPropHeight);
    if (beamPropSize === null)
      errors.push(
        `The beam props need to stand ${beamPropHeight.toFixed(2)} m tall, outside the 1.07 m to 4.88 m range of standard Acrow props.`,
      );
  }

  if (errors.length > 0) {
    return {
      ...emptyResult(errors),
      prop_size: null,
      prop_height_m: null,
      slab_props: 0,
      beam_props: 0,
      push_pull_props: 0,
      clamp_sets: 0,
      contact_area_m2: 0,
      deck_pieces: 0,
      load_checks: [],
      bamboo: null,
      slab_geometry: null,
    };
  }

  const steps: SpecialtyStep[] = [];
  const warnings: string[] = [];

  // ── Quantities ──
  const slabProps = slabGeo?.props ?? 0;
  const slabContact = slabGeo?.contact_area_m2 ?? 0;
  const beamRuns = beams ? Math.floor(beams.runs) : 0;
  const beamProps = beams ? beamRuns * (Math.ceil(beamRunLength / beamSpacing) + 1) : 0;
  const beamContact = beams
    ? money(beams.total_length_m * (beams.width_m + 2 * beamDownstand))
    : 0;
  const columnCount = columns ? Math.floor(columns.count) : 0;
  const columnContact = columns
    ? money(columnCount * 2 * (columns.side_a_m + columns.side_b_m) * columns.height_m)
    : 0;
  const pushPull = columnCount * pushPullPer;
  const clampSets = columns
    ? columnCount * (Math.ceil(columns.height_m / clampSpacing) + 1)
    : 0;
  const contact = money(slabContact + beamContact + columnContact);
  const orderedArea = money(contact * (1 + waste / 100));
  const pieceArea = money(surface.length_m * surface.width_m);
  const deckPieces = Math.ceil(orderedArea / pieceArea);

  // Bearers: slab from the shared geometry; beam soffits get two runners along
  // each beam; joists only where the deck needs them.
  const beamBearerLm = beams ? money(2 * beams.total_length_m) : 0;
  const primaryLm = money((slabGeo?.primary_bearer_lm ?? 0) + beamBearerLm);
  const joistLm = surface.needs_joists ? money(slabGeo?.secondary_joist_lm ?? 0) : 0;
  const oilCoverage = orDefault(
    input.release_oil_coverage_m2_per_l,
    DEFAULT_RELEASE_OIL_COVERAGE_M2_PER_L,
  );
  const oilLitres = Math.ceil(contact / oilCoverage);

  if (slabGeo) {
    steps.push({
      label: `Slab props on a ${propGrid} m grid`,
      detail: `${slabGeo.prop_rows} rows x ${slabGeo.prop_columns} columns = ${slabProps} props, one at every intersection including the edges (area ÷ grid² would give ${Math.ceil(slabGeo.soffit_area_m2 / (propGrid * propGrid))} and leave the edges unsupported)`,
    });
  }
  if (beams) {
    steps.push({
      label: `Beam props at ${beamSpacing} m centres`,
      detail: `${beamRuns} run(s) of ${beamRunLength.toFixed(2)} m: ${beamRuns} x (ceil(${beamRunLength.toFixed(2)} ÷ ${beamSpacing}) + 1) = ${beamProps} props`,
    });
  }
  if (slabPropHeight !== null) {
    steps.push({
      label: "Prop height and size",
      detail: `${headroom} m headroom − ${buildUp.toFixed(2)} m formwork build-up = ${slabPropHeight.toFixed(2)} m${
        propSize !== null ? ` → Size ${propSize} Acrow prop (BS 4074 range ${ACROW_PROP_SIZES[propSize].min_m}–${ACROW_PROP_SIZES[propSize].max_m} m)` : ""
      }${
        beams && beamPropHeight !== null && beamPropSize !== null
          ? `; under the beams ${beamPropHeight.toFixed(2)} m → Size ${beamPropSize}`
          : ""
      }`,
    });
  }
  steps.push({
    label: "Contact area",
    detail: [
      slabGeo ? `slab ${slabContact.toFixed(2)} m²` : null,
      beams ? `beams ${beams.total_length_m} m x (${beams.width_m} + 2 x ${beamDownstand.toFixed(3)}) = ${beamContact.toFixed(2)} m²` : null,
      columns ? `columns ${columnCount} x 2 x (${columns.side_a_m} + ${columns.side_b_m}) x ${columns.height_m} = ${columnContact.toFixed(2)} m²` : null,
    ]
      .filter(Boolean)
      .join(" + ") + ` = ${contact.toFixed(2)} m²`,
  });
  steps.push({
    label: surface.label,
    detail: `${contact.toFixed(2)} m² x ${(1 + waste / 100).toFixed(3)} waste ÷ ${pieceArea.toFixed(2)} m² = ${deckPieces} pieces`,
  });
  if (columns) {
    steps.push({
      label: "Column restraint",
      detail: `${columnCount} columns x ${pushPullPer} push-pull props = ${pushPull}; clamp sets every ${clampSpacing} m: ${columnCount} x (ceil(${columns.height_m} ÷ ${clampSpacing}) + 1) = ${clampSets}`,
    });
  }

  // ── Load check ──
  const density = orDefault(input.concrete_density_kn_m3, DEFAULT_CONCRETE_DENSITY_KN_M3);
  const selfWeight = orDefault(input.formwork_self_weight_kn_m2, DEFAULT_FORMWORK_SELF_WEIGHT_KN_M2);
  const constructionLoad = orDefault(input.construction_load_kn_m2, DEFAULT_CONSTRUCTION_LOAD_KN_M2);
  const userSwl = finite(input.prop_swl_kn) && input.prop_swl_kn > 0 ? input.prop_swl_kn : null;
  const loadChecks: PropLoadCheck[] = [];

  const check = (
    element: "slab" | "beam",
    load: number,
    size: AcrowPropSize | null,
    height: number | null,
    maxSpacing: (swl: number) => number,
  ) => {
    const table = size !== null && height !== null ? indicativePropCapacityKn(size, height) : null;
    const swl = userSwl ?? table;
    const source: PropLoadCheck["swl_source"] = userSwl ? "user" : table !== null ? "manufacturer_table" : "none";
    const util = swl ? money(load / swl) : null;
    loadChecks.push({
      element,
      load_kn: money(load),
      swl_kn: swl,
      swl_source: source,
      utilisation: util,
      ok: util === null ? null : util <= 1,
      max_spacing_m: swl ? money(maxSpacing(swl)) : null,
    });
  };

  if (slab && slabGeo) {
    const q = density * slab.thickness_m + selfWeight + constructionLoad;
    const load = q * propGrid * propGrid;
    check("slab", load, propSize, slabPropHeight, (swl) => Math.sqrt(swl / q));
    steps.push({
      label: "Load per slab prop",
      detail: `(${density} kN/m³ x ${slab.thickness_m} m + ${selfWeight} formwork + ${constructionLoad} construction) = ${q.toFixed(2)} kN/m² x ${propGrid}² m² = ${load.toFixed(1)} kN per interior prop`,
    });
  }
  if (beams) {
    const w = density * beams.width_m * beams.depth_m + (selfWeight + constructionLoad) * beams.width_m;
    const load = w * beamSpacing;
    check("beam", load, beamPropSize, beamPropHeight, (swl) => swl / w);
    steps.push({
      label: "Load per beam prop",
      detail: `${density} x ${beams.width_m} x ${beams.depth_m} + (${selfWeight} + ${constructionLoad}) x ${beams.width_m} = ${w.toFixed(2)} kN/m x ${beamSpacing} m = ${load.toFixed(1)} kN per prop`,
    });
  }
  for (const c of loadChecks) {
    if (c.ok === false)
      warnings.push(
        `${c.element === "slab" ? "Slab" : "Beam"} props are overloaded: ${c.load_kn} kN per prop against a working load of ${c.swl_kn} kN. Close the ${c.element === "slab" ? "grid" : "spacing"} to ${c.max_spacing_m} m or less, or use a stronger prop.`,
      );
    if (c.swl_source === "manufacturer_table")
      warnings.push(
        `The ${c.element} prop working load (${c.swl_kn} kN) is read from a published manufacturer capacity table at the extended height. Use your supplier's chart for the props actually delivered.`,
      );
  }

  // ── Lines ──
  const hire = mode !== "purchase";
  const periods = hire
    ? mode === "hire_weekly"
      ? Math.ceil(hireDays / 7)
      : Math.ceil(hireDays)
    : 1;
  const periodWord = mode === "hire_weekly" ? "week" : "day";
  const lines: SpecialtyLine[] = [];
  const reusable = (
    key: string,
    label: string,
    slug: string,
    qty: number,
    unit: string,
    detail: string,
    canHire = true,
  ) => {
    if (qty <= 0) return;
    if (hire && canHire) {
      lines.push({
        key: `${key}-hire`,
        label: `${label} (hire)`,
        material_slug: hireSlug(slug, mode),
        quantity: qty * periods,
        quantity_source: "user_derived",
        unit: `${unit.replace(/s$/, "")}-${periodWord}`,
        detail: `${qty} ${unit} x ${periods} ${periodWord}(s). ${detail}`,
        unit_price: null,
        line_total: null,
      });
    } else {
      lines.push({
        key,
        label,
        material_slug: slug,
        quantity: qty,
        quantity_source: "user_derived",
        unit,
        detail,
        unit_price: null,
        line_total: null,
      });
    }
  };

  const propsBySize = new Map<AcrowPropSize, number>();
  if (propSize !== null && slabProps > 0)
    propsBySize.set(propSize, slabProps);
  if (beamPropSize !== null && beamProps > 0)
    propsBySize.set(beamPropSize, (propsBySize.get(beamPropSize) ?? 0) + beamProps);
  for (const [size, qty] of propsBySize)
    reusable(
      `prop-size-${size}`,
      `Size ${size} Acrow props`,
      propSlug(size),
      qty,
      "props",
      `BS 4074 Size ${size}, ${ACROW_PROP_SIZES[size].min_m}–${ACROW_PROP_SIZES[size].max_m} m`,
    );
  const allProps = slabProps + beamProps;
  reusable("forkheads", "U-heads / forkheads", ACROW_SLUGS.forkhead, allProps, "pieces", "One on every prop to seat the bearer");

  if (surface.priced_per === "m2") {
    lines.push({
      key: "deck",
      label: `Formwork deck: ${surface.label}`,
      material_slug: surface.slug,
      quantity: orderedArea,
      quantity_source: "user_derived",
      unit: "m²",
      detail: `${contact.toFixed(2)} m² contact plus ${waste}% waste (${deckPieces} sheets)`,
      unit_price: null,
      line_total: null,
    });
  } else {
    reusable(
      "deck",
      surface.label,
      surface.slug,
      deckPieces,
      "pieces",
      `${contact.toFixed(2)} m² contact plus ${waste}% waste`,
      surface.hireable,
    );
  }
  reusable(
    "primary-bearers",
    `Primary bearers: ${bearer.label}`,
    bearer.slug,
    primaryLm,
    "m",
    `${slabGeo ? `${slabGeo.prop_columns} lines under the slab props` : ""}${slabGeo && beams ? " + " : ""}${beams ? "two runners under each beam" : ""}`,
    bearer.hireable,
  );
  reusable(
    "secondary-joists",
    `Secondary joists: ${bearer.label}`,
    bearer.slug,
    joistLm,
    "m",
    `At ${joistSpacing} m centres across the slab`,
    bearer.hireable,
  );
  reusable("push-pull", "Push-pull props (column alignment)", ACROW_SLUGS.pushPull, pushPull, "props", `${pushPullPer} per column`);
  reusable("clamps", "Column clamp sets", ACROW_SLUGS.clamp, clampSets, "sets", `One set every ${clampSpacing} m up each column, plus the top`);
  lines.push({
    key: "release-oil",
    label: "Formwork release oil",
    material_slug: ACROW_SLUGS.releaseOil,
    quantity: oilLitres,
    quantity_source: "rule_derived",
    unit: "litres",
    detail: `${contact.toFixed(2)} m² ÷ ${oilCoverage} m² per litre`,
    unit_price: null,
    line_total: null,
  });

  const priced = priceLines(lines, prices);

  // ── Bamboo comparison: props only; the deck and bearers are the same. ──
  let bamboo: BambooComparison | null = null;
  if (slab || beams) {
    const spacing = orDefault(input.bamboo_spacing_m, DEFAULT_BAMBOO_SPACING_M);
    const slabBamboo = slabGeo
      ? (Math.ceil(slabGeo.length_m / spacing) + 1) * (Math.ceil(slabGeo.width_m / spacing) + 1)
      : 0;
    const beamBamboo = beams ? beamRuns * (Math.ceil(beamRunLength / spacing) + 1) : 0;
    const bambooProps = slabBamboo + beamBamboo;
    const tallest = Math.max(slabPropHeight ?? 0, beamPropHeight ?? 0);
    const perPole = tallest > 0 ? Math.max(1, Math.floor(BAMBOO_POLE_LENGTH_M / (tallest + 0.1))) : 1;
    const poles = Math.ceil(bambooProps / perPole);
    const polePrice = prices[ACROW_SLUGS.bamboo];
    const bambooCost = finite(polePrice) && polePrice >= 0 ? money(poles * polePrice) : null;
    const steelKeys = new Set(
      priced.lines
        .filter((l) => l.key.startsWith("prop-size-") || l.key.startsWith("forkheads"))
        .map((l) => l.key),
    );
    const steelLines = priced.lines.filter((l) => steelKeys.has(l.key));
    const steelCost = steelLines.length > 0 && steelLines.every((l) => l.line_total !== null)
      ? money(steelLines.reduce((s, l) => s + (l.line_total ?? 0), 0))
      : null;
    const saving = bambooCost !== null && steelCost !== null ? money(steelCost - bambooCost) : null;
    bamboo = {
      spacing_m: spacing,
      props: bambooProps,
      pieces_per_pole: perPole,
      poles,
      bamboo_cost: bambooCost,
      steel_prop_cost: steelCost,
      saving_with_bamboo: saving,
      cheaper: saving === null ? null : saving > 0 ? "bamboo" : saving < 0 ? "steel" : "equal",
    };
    if (tallest > BAMBOO_POLE_LENGTH_M - 0.1)
      warnings.push("The props are taller than a 6 m bamboo pole: bamboo would need splicing, which is not a sound slab prop.");
  }

  warnings.unshift(...unpricedWarnings(priced.missing));
  if (hire)
    warnings.push(
      `Hire is priced for ${hireDays} day(s) as ${periods} ${periodWord}(s). Props normally stay under a suspended slab until the engineer allows striking; enter your supplier's hire rate per ${periodWord} for each line.`,
    );
  else if (allProps > 0)
    warnings.push("Steel items are priced as purchases. Switch to daily or weekly hire to compare what renting them for the curing period would cost.");
  if (propGrid > 1.5)
    warnings.push(`A ${propGrid} m prop grid is wider than the usual 1.0–1.5 m range for slab soffits.`);
  if (!surface.needs_joists && slab)
    warnings.push(`${surface.label} spans bearer to bearer: the panel length must match the ${propGrid} m bearer spacing, or add joists.`);
  if (bamboo)
    warnings.push("Bamboo has no rated load capacity. The comparison is cost only; it does not show that bamboo can carry this slab.");
  warnings.push(
    "This is a material takeoff with a screening load check, not a propping design. Prop layout, bracing, bearer sizes and striking times are for the temporary works designer.",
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
    prop_size: propSize ?? beamPropSize,
    prop_height_m: slabPropHeight,
    slab_props: slabProps,
    beam_props: beamProps,
    push_pull_props: pushPull,
    clamp_sets: clampSets,
    contact_area_m2: contact,
    deck_pieces: deckPieces,
    load_checks: loadChecks,
    bamboo,
    slab_geometry: slabGeo,
  };
}
