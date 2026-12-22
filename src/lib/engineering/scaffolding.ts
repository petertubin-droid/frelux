import { ceilCount } from "./rounding";
/**
 * Scaffolding quantities from the face it covers.
 *
 * Scaffold is hired by area and counted by the piece, so both are needed: the
 * face area is what the hire rate is applied to, and the standards, ledgers,
 * boards and ties are what the erector is paid to handle.
 *
 *   face area = perimeter x height
 *   lifts     = ceil(height / lift height)          (2.0 m is the usual lift)
 *   bays      = ceil(perimeter / bay length)        (2.4 m is the usual bay)
 *   standards = 2 x (bays + 1)                      (independent, inner and outer)
 *   ledgers   = 2 x bays x lifts                    (one tube per bay, per row,
 *                                                    per lift: a ledger spans
 *                                                    between two standards)
 *   transoms  = (bays + 1) x lifts                  (a transom spans the width at
 *                                                    every standard position)
 *   boards    = lifts x bays x boards per bay       (4 boards makes a 900 mm deck)
 *   ties      = ceil(perimeter / 4) x ceil(height / 4)
 *
 * Lift height, bay length and boards per bay are site convention and inputs:
 * a system scaffold with 3 m bays or a 1 m lift gets its own answer rather than
 * a standard one. Ties on a 4 m x 4 m grid are the common maximum spacing and
 * are also an input.
 */

export interface ScaffoldingInput {
  /** Perimeter of the face to scaffold, metres. */
  perimeter_m: number;
  /** Height from base to working platform, metres. */
  height_m: number;
  lift_height_m?: number;
  bay_length_m?: number;
  boards_per_bay?: number;
  /** Tie grid spacing, metres, both directions. */
  tie_spacing_m?: number;
  /** Hire rate per square metre per week, in the caller's currency. */
  hire_rate_per_m2_week?: number;
  /** Hire period, weeks. */
  weeks?: number;
}

export interface ScaffoldingResult {
  /** Face area, m2, the quantity hire is charged on. */
  face_area_m2: number;
  face_area_ft2: number;
  lifts: number;
  bays: number;
  standards: number;
  ledgers: number;
  transoms: number;
  boards: number;
  ties: number;
  /** Hire cost when a rate and period are supplied. */
  hire_cost: number | null;
  expression: string;
}

const M2_TO_FT2 = 10.7639104;
export const DEFAULT_LIFT_HEIGHT_M = 2;
export const DEFAULT_BAY_LENGTH_M = 2.4;
export const DEFAULT_BOARDS_PER_BAY = 4;
export const DEFAULT_TIE_SPACING_M = 4;

function positive(value: number | undefined, label: string): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return value;
}

export function scaffold(input: ScaffoldingInput): ScaffoldingResult {
  const perimeter = positive(input.perimeter_m, "Perimeter");
  const height = positive(input.height_m, "Height");
  const lift = positive(
    input.lift_height_m ?? DEFAULT_LIFT_HEIGHT_M,
    "Lift height",
  );
  const bay = positive(
    input.bay_length_m ?? DEFAULT_BAY_LENGTH_M,
    "Bay length",
  );
  const boardsPerBay = positive(
    input.boards_per_bay ?? DEFAULT_BOARDS_PER_BAY,
    "Boards per bay",
  );
  if (!Number.isInteger(boardsPerBay)) {
    throw new Error("Boards per bay must be a whole number.");
  }
  const tieSpacing = positive(
    input.tie_spacing_m ?? DEFAULT_TIE_SPACING_M,
    "Tie spacing",
  );

  const lifts = ceilCount(height / lift);
  const bays = ceilCount(perimeter / bay);
  const standards = 2 * (bays + 1);
  // A ledger spans between two standards, so a row of bays needs one tube per
  // bay, and there are two rows (inner and outer) at every lift. Counting one
  // ledger per standard under-ordered the tube by half.
  const ledgers = 2 * bays * lifts;
  // A transom spans the width at each standard position, once per lift. It was
  // missing from the schedule altogether, which left the erector's tube list
  // short by the pieces that carry the deck.
  const transoms = (bays + 1) * lifts;
  const boards = lifts * bays * boardsPerBay;
  const ties =
    ceilCount(perimeter / tieSpacing) * ceilCount(height / tieSpacing);
  const area = perimeter * height;

  const rate = input.hire_rate_per_m2_week;
  const weeks = input.weeks;
  const hireCost =
    rate !== undefined &&
    weeks !== undefined &&
    Number.isFinite(rate) &&
    rate > 0 &&
    Number.isFinite(weeks) &&
    weeks > 0
      ? area * rate * weeks
      : null;

  return {
    face_area_m2: area,
    face_area_ft2: area * M2_TO_FT2,
    lifts,
    bays,
    standards,
    ledgers,
    transoms,
    boards,
    ties,
    hire_cost: hireCost,
    expression:
      `${perimeter} m x ${height} m = ${area.toFixed(2)} m2 face; ` +
      `${lifts} lifts at ${lift} m, ${bays} bays at ${bay} m, ` +
      `${standards} standards, ${ledgers} ledgers, ${transoms} transoms, ${boards} boards, ${ties} ties` +
      (hireCost === null
        ? ""
        : `; ${area.toFixed(2)} m2 x ${rate} x ${weeks} weeks = ${hireCost.toFixed(2)} hire`),
  };
}
