/**
 * External access scaffold takeoff: tube and fitting, or bamboo.
 *
 * Scaffold is one geometry with two material answers. The geometry comes from
 * the shared engineering engine (`scaffold` in lib/engineering/scaffolding.ts),
 * which is also what the temporary works takeoff calls, so a facade measured on
 * the painting, plastering or tiling calculator and measured here gets the same
 * standards, ledgers, transoms, boards and ties. Only the materials differ:
 *
 *   tube and fitting   steel tube + right-angle couplers + scaffold boards
 *   bamboo             bamboo poles + lashings + bamboo planks
 *
 * Member lengths:
 *   standards carry the full height          -> standards x height
 *   ledgers span a bay                       -> ledgers x bay length
 *   transoms span the deck width             -> transoms x deck width
 *   boards run one bay each                  -> boards x bay length
 *   couplers: two at every ledger and transom end (the joint that makes a frame)
 *   bamboo poles are 6 m stock: standards need ceil(height / 6) poles each,
 *   ledgers and transoms are cut one pole per member, so nothing is ordered twice.
 *
 * Bamboo is not a lesser scaffold: it is the normal access method on a great
 * many Nigerian and West African sites, and it is priced here at local rates
 * rather than being left out of the material list.
 */

import { scaffold } from "@/lib/engineering/scaffolding";
import {
  TAX_NOT_DETERMINED,
  money,
  priceLines,
  unpricedWarnings,
  type SpecialtyLine,
  type SpecialtyPriceMap,
  type SpecialtyResult,
  type SpecialtyStep,
} from "@/lib/estimation/specialty";

export type ScaffoldSystem = "tube" | "bamboo";

/** Stock length of a bamboo pole, metres. */
export const BAMBOO_POLE_LENGTH_M = 6;
/** Lashing used at each joint, metres of rope. */
export const LASHING_PER_JOINT_M = 1.5;
/** Deck width a transom spans, metres. */
export const DEFAULT_DECK_WIDTH_M = 1.05;

export const SCAFFOLD_SLUGS = {
  tube: "scaffold-tube-per-m",
  coupler: "scaffold-coupler",
  board: "scaffold-board-per-m",
  tie: "scaffold-tie",
  bambooPole: "bamboo-pole-6m",
  lashing: "bamboo-lashing-per-m",
  bambooPlank: "bamboo-plank-per-m",
  netting: "scaffold-netting-per-m2",
} as const;

export interface ExternalScaffoldInput {
  /** Length of the face to scaffold: the facade run, metres. */
  run_length_m: number;
  /** Height from the base to the working platform, metres. */
  height_m: number;
  system?: ScaffoldSystem;
  lift_height_m?: number | null;
  bay_length_m?: number | null;
  boards_per_bay?: number | null;
  tie_spacing_m?: number | null;
  deck_width_m?: number | null;
  /** Wrap the scaffold in debris netting. */
  netting?: boolean;
  marketCode?: string;
}

export interface ExternalScaffoldGeometry {
  system: ScaffoldSystem;
  face_area_m2: number;
  face_area_ft2: number;
  run_length_m: number;
  height_m: number;
  lifts: number;
  bays: number;
  standards: number;
  ledgers: number;
  transoms: number;
  boards: number;
  ties: number;
  lift_height_m: number;
  bay_length_m: number;
  deck_width_m: number;
  /** Tube and fitting members, metres of tube. */
  tube_lm: number;
  /** Tube and fitting couplers. */
  couplers: number;
  /** Scaffold boards, metres. */
  board_lm: number;
  /** Bamboo poles, 6 m stock. */
  bamboo_poles: number;
  /** Bamboo lashings, number of joints lashed. */
  lashings: number;
  /** Bamboo lashing rope, metres. */
  lashing_m: number;
  /** Bamboo planks, metres. */
  bamboo_plank_m: number;
  netting_m2: number;
  warnings: string[];
}

export interface ExternalScaffoldValidation {
  ok: boolean;
  errors: string[];
  geometry: ExternalScaffoldGeometry | null;
}

const MAX_RUN_M = 400;
const MAX_HEIGHT_M = 60;
const MIN_LIFT_M = 1.5;
const MAX_LIFT_M = 2.5;
const MIN_BAY_M = 1.2;
const MAX_BAY_M = 3;
const MIN_DECK_M = 0.6;
const MAX_DECK_M = 1.5;

function fallback(value: number | null | undefined, base: number): number {
  return value === null || value === undefined || !Number.isFinite(value)
    ? base
    : value;
}

/**
 * The same scaffold a facade-finish calculator needs, without the material
 * split. Exported so painting, plastering and exterior tiling can ask for the
 * access their work needs instead of each keeping its own rule of thumb.
 */
export function facadeScaffoldRequirement(input: {
  face_area_m2: number;
  height_m: number;
  bay_length_m?: number;
  lift_height_m?: number;
}): {
  face_area_m2: number;
  lifts: number;
  bays: number;
  standards: number;
  ledgers: number;
  transoms: number;
  boards: number;
  ties: number;
} | null {
  const height = Number(input.height_m);
  const area = Number(input.face_area_m2);
  if (!Number.isFinite(height) || height <= 0) return null;
  if (!Number.isFinite(area) || area <= 0) return null;
  // The engine works from the run length; the area and the height give it back.
  const run = area / height;
  try {
    const result = scaffold({
      perimeter_m: run,
      height_m: height,
      bay_length_m: input.bay_length_m,
      lift_height_m: input.lift_height_m,
    });
    return {
      face_area_m2: money(result.face_area_m2),
      lifts: result.lifts,
      bays: result.bays,
      standards: result.standards,
      ledgers: result.ledgers,
      transoms: result.transoms,
      boards: result.boards,
      ties: result.ties,
    };
  } catch {
    return null;
  }
}

export function externalScaffoldGeometry(
  input: ExternalScaffoldInput,
): ExternalScaffoldValidation {
  const errors: string[] = [];
  const run = Number(input.run_length_m);
  const height = Number(input.height_m);

  if (!Number.isFinite(run) || run <= 0)
    errors.push("Enter the length of the face to scaffold: it must be greater than zero.");
  else if (run > MAX_RUN_M)
    errors.push(
      `A run longer than ${MAX_RUN_M} m is outside this takeoff's range. Split the elevation into runs and add them.`,
    );
  if (!Number.isFinite(height) || height <= 0)
    errors.push("Enter the scaffold height: it must be greater than zero.");
  else if (height > MAX_HEIGHT_M)
    errors.push(
      `Above ${MAX_HEIGHT_M} m the scaffold is designed, not estimated: it needs a temporary works designer.`,
    );

  const lift = fallback(input.lift_height_m, 2);
  if (lift < MIN_LIFT_M || lift > MAX_LIFT_M)
    errors.push(
      `Lift height must be between ${MIN_LIFT_M} m and ${MAX_LIFT_M} m. A lift is a person's working step, not a storey.`,
    );

  const bay = fallback(input.bay_length_m, 2.4);
  if (bay < MIN_BAY_M || bay > MAX_BAY_M)
    errors.push(
      `Bay length must be between ${MIN_BAY_M} m and ${MAX_BAY_M} m for this member schedule.`,
    );

  const deck = fallback(input.deck_width_m, DEFAULT_DECK_WIDTH_M);
  if (deck < MIN_DECK_M || deck > MAX_DECK_M)
    errors.push(
      `Deck width must be between ${MIN_DECK_M} m and ${MAX_DECK_M} m. A narrower deck is not a working platform.`,
    );

  if (errors.length > 0) return { ok: false, errors, geometry: null };

  const system: ScaffoldSystem = input.system === "bamboo" ? "bamboo" : "tube";
  let counts;
  try {
    counts = scaffold({
      perimeter_m: run,
      height_m: height,
      lift_height_m: lift,
      bay_length_m: bay,
      boards_per_bay: fallback(input.boards_per_bay, 4),
      tie_spacing_m: fallback(input.tie_spacing_m, 4),
    });
  } catch (error) {
    return {
      ok: false,
      errors: [error instanceof Error ? error.message : "Scaffold could not be sized."],
      geometry: null,
    };
  }

  const standardsPerPole = Math.ceil(height / BAMBOO_POLE_LENGTH_M);
  const tubeLm = counts.standards * height + counts.ledgers * bay + counts.transoms * deck;
  const couplers = 2 * (counts.ledgers + counts.transoms);
  const boardLm = counts.boards * bay;
  const bambooPoles =
    counts.standards * standardsPerPole + counts.ledgers + counts.transoms;
  const lashings = 2 * (counts.ledgers + counts.transoms);
  const lashingM = lashings * LASHING_PER_JOINT_M;
  const bambooPlankM = counts.boards * bay;
  const nettingM2 = input.netting ? counts.face_area_m2 : 0;

  const warnings: string[] = [];
  if (counts.lifts === 1 && height > 2.5)
    warnings.push(
      "One lift for a scaffold this tall is unusual: check the lift height you entered.",
    );
  if (height > 15)
    warnings.push(
      "Scaffolds above 15 m are designed temporary works: tie patterns, loading and foundations must be specified by a competent person.",
    );
  if (system === "bamboo")
    warnings.push(
      "Bamboo is a legitimate access scaffold on many sites, but it is not a designed structural system: it must be braced, lashed tightly and inspected, and it should not carry materials beyond the working platform.",
    );
  if (nettingM2 > 0)
    warnings.push(
      "Netting adds wind load to the scaffold. On an exposed elevation the tie pattern must be checked by the designer before the sheeting goes on.",
    );

  return {
    ok: true,
    errors: [],
    geometry: {
      system,
      face_area_m2: money(counts.face_area_m2),
      face_area_ft2: money(counts.face_area_ft2),
      run_length_m: money(run),
      height_m: money(height),
      lifts: counts.lifts,
      bays: counts.bays,
      standards: counts.standards,
      ledgers: counts.ledgers,
      transoms: counts.transoms,
      boards: counts.boards,
      ties: counts.ties,
      lift_height_m: lift,
      bay_length_m: bay,
      deck_width_m: deck,
      tube_lm: money(tubeLm),
      couplers,
      board_lm: money(boardLm),
      bamboo_poles: bambooPoles,
      lashings,
      lashing_m: money(lashingM),
      bamboo_plank_m: money(bambooPlankM),
      netting_m2: money(nettingM2),
      warnings,
    },
  };
}

export function calculateExternalScaffold(
  input: ExternalScaffoldInput,
  prices: SpecialtyPriceMap,
): SpecialtyResult {
  const validation = externalScaffoldGeometry(input);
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
  const isBamboo = geo.system === "bamboo";
  const systemLabel = isBamboo ? "bamboo" : "tube and fitting";

  const steps: SpecialtyStep[] = [
    {
      label: "Face area",
      detail: `${geo.run_length_m} m run x ${geo.height_m} m high = ${geo.face_area_m2.toFixed(2)} m² (${geo.face_area_ft2.toFixed(0)} ft²)`,
    },
    {
      label: "Lifts and bays",
      detail: `${geo.lifts} lifts at ${geo.lift_height_m} m; ${geo.bays} bays at ${geo.bay_length_m} m`,
    },
    {
      label: "Frame members",
      detail: `${geo.standards} standards, ${geo.ledgers} ledgers, ${geo.transoms} transoms, ${geo.ties} wall ties`,
    },
    isBamboo
      ? {
          label: "Bamboo poles",
          detail: `${geo.standards} standards x ${Math.ceil(geo.height_m / BAMBOO_POLE_LENGTH_M)} poles of ${BAMBOO_POLE_LENGTH_M} m for the height, plus one pole per ledger and transom = ${geo.bamboo_poles} poles`,
        }
      : {
          label: "Steel tube",
          detail: `${geo.standards} x ${geo.height_m} m + ${geo.ledgers} x ${geo.bay_length_m} m + ${geo.transoms} x ${geo.deck_width_m} m = ${geo.tube_lm.toFixed(1)} m of tube`,
        },
    {
      label: isBamboo ? "Lashings" : "Couplers",
      detail: isBamboo
        ? `${geo.lashings} joints lashed at ${LASHING_PER_JOINT_M} m of rope each = ${geo.lashing_m.toFixed(1)} m of lashing`
        : `two couplers at each ledger and transom end = ${geo.couplers} couplers`,
    },
    {
      label: "Deck",
      detail: `${geo.boards} ${isBamboo ? "bamboo planks" : "scaffold boards"} x ${geo.bay_length_m} m bay = ${(isBamboo ? geo.bamboo_plank_m : geo.board_lm).toFixed(1)} m of deck`,
    },
  ];

  if (geo.netting_m2 > 0)
    steps.push({
      label: "Debris netting",
      detail: `${geo.face_area_m2.toFixed(2)} m² of elevation wrapped`,
    });

  const lines: SpecialtyLine[] = isBamboo
    ? [
        {
          key: "bamboo-poles",
          label: "Bamboo poles, 6 m",
          material_slug: SCAFFOLD_SLUGS.bambooPole,
          quantity: geo.bamboo_poles,
          quantity_source: "rule_derived",
          unit: "poles",
          detail: `standards ${geo.standards} x ${Math.ceil(geo.height_m / BAMBOO_POLE_LENGTH_M)} + ${geo.ledgers} ledgers + ${geo.transoms} transoms`,
          unit_price: null,
          line_total: null,
        },
        {
          key: "lashings",
          label: "Bamboo lashing rope",
          material_slug: SCAFFOLD_SLUGS.lashing,
          quantity: geo.lashing_m,
          quantity_source: "rule_derived",
          unit: "m",
          detail: `${geo.lashings} joints x ${LASHING_PER_JOINT_M} m`,
          unit_price: null,
          line_total: null,
        },
        {
          key: "planks",
          label: "Bamboo scaffold planks (working deck)",
          material_slug: SCAFFOLD_SLUGS.bambooPlank,
          quantity: geo.bamboo_plank_m,
          quantity_source: "rule_derived",
          unit: "m",
          detail: `${geo.boards} planks x ${geo.bay_length_m} m`,
          unit_price: null,
          line_total: null,
        },
      ]
    : [
        {
          key: "tube",
          label: "Steel scaffold tube",
          material_slug: SCAFFOLD_SLUGS.tube,
          quantity: geo.tube_lm,
          quantity_source: "rule_derived",
          unit: "m",
          detail: `standards, ledgers and transoms cut from tube`,
          unit_price: null,
          line_total: null,
        },
        {
          key: "couplers",
          label: "Right-angle couplers",
          material_slug: SCAFFOLD_SLUGS.coupler,
          quantity: geo.couplers,
          quantity_source: "rule_derived",
          unit: "pieces",
          detail: `two per ledger and transom end`,
          unit_price: null,
          line_total: null,
        },
        {
          key: "boards",
          label: "Scaffold boards (working deck)",
          material_slug: SCAFFOLD_SLUGS.board,
          quantity: geo.board_lm,
          quantity_source: "rule_derived",
          unit: "m",
          detail: `${geo.boards} boards x ${geo.bay_length_m} m`,
          unit_price: null,
          line_total: null,
        },
      ];

  lines.push({
    key: "ties",
    label: "Wall ties",
    material_slug: SCAFFOLD_SLUGS.tie,
    quantity: geo.ties,
    quantity_source: "rule_derived",
    unit: "pieces",
    detail: `ties on the grid you entered, anchored to the building`,
    unit_price: null,
    line_total: null,
  });

  if (geo.netting_m2 > 0) {
    lines.push({
      key: "netting",
      label: "Debris netting",
      material_slug: SCAFFOLD_SLUGS.netting,
      quantity: geo.netting_m2,
      quantity_source: "user_derived",
      unit: "m²",
      detail: `elevation wrapped in netting`,
      unit_price: null,
      line_total: null,
    });
  }

  const priced = priceLines(lines, prices);
  const warnings: string[] = [
    ...unpricedWarnings(priced.missing),
    ...geo.warnings,
    `This is the ${systemLabel} material list for one erection. Scaffold is usually hired rather than bought: the hire charge for ${geo.face_area_m2.toFixed(1)} m² of face is a commercial quote and is not in this total.`,
    "Erection labour, scaffold foundations or sole boards, toe boards, guardrails above the working lift, and inspection or tagging are not in this list.",
    "This takeoff sizes materials from the face you measured. It does not design the scaffold or check its ties, loading or stability: that is temporary works engineering.",
  ];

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
