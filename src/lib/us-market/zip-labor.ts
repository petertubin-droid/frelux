/**
 * US ZIP-code labour adjustment: the mechanism, with no invented data in it.
 *
 * US labour is 50 to 65 per cent of a residential bill and it moves by metro,
 * which is why Homewyse and RSMeans both price it by location. FRELUX cannot
 * skip that and call itself US-native, but it also cannot invent a city index:
 * a fabricated multiplier on a client-facing quote is worse than no multiplier,
 * because it reads like local knowledge and is not.
 *
 * So this module ships the arithmetic and refuses to ship the data:
 *
 *   adjusted rate = base rate x local index
 *
 * The base rate is the estimator's own (their crew, their trade). The local
 * index comes from a source the caller supplies. Until an index dataset has
 * been reviewed and seeded, `ZIP_LABOR_STATUS` stays `pending_review` and every
 * answer says so: the rate returned is the national one, with the basis
 * reported as national rather than local, and `available: false`.
 *
 * What a real dataset needs before it can be switched on is written down in
 * docs/us-market/PROPOSED-DATA.md: a ZIP-to-metro table, metro indices against
 * a stated base year, and the licence for each source.
 */

export type ZipLaborStatus = "pending_review" | "active";

/** Flip to `active` only after the dataset in PROPOSED-DATA.md is approved. */
export const ZIP_LABOR_STATUS: ZipLaborStatus = "pending_review";

/** National baseline: the only index we can defend without local data. */
export const NATIONAL_INDEX = 1;

export interface LaborIndexLookup {
  /** Metro or county index, where 1 is the national baseline. */
  index: number;
  /** Human label for the location the index describes. */
  region: string;
  /** Where the number came from, printed beside the arithmetic. */
  source: string;
}

/** A dataset the caller can supply once one has been reviewed. */
export type LaborIndexSource = (zip: string) => LaborIndexLookup | null;

export interface ZipLaborInput {
  /** Five-digit US ZIP code, as a string so a leading zero survives. */
  zip: string;
  /** The estimator's own labour rate in USD, per hour or per unit. */
  base_rate: number;
  /** Optional reviewed index source. Without one, the national baseline is used. */
  source?: LaborIndexSource;
  /** Unit label the base rate is quoted in, for the printed arithmetic. */
  unit?: string;
}

export interface ZipLaborResult {
  /** The rate to price with, in USD. */
  rate: number;
  /** Index actually applied. */
  index: number;
  /** "national" or "local": what the index describes. */
  basis: "national" | "local";
  /** False until a reviewed dataset is active, whatever the basis. */
  available: boolean;
  /** Plain-language reason when the local index is not in use. */
  notice: string | null;
  /** The arithmetic, for the page to print. */
  expression: string;
}

const US_ZIP = /^\d{5}$/;

/**
 * Apply a local labour index to the estimator's rate.
 *
 * A malformed ZIP is rejected rather than silently treated as national: a
 * mistyped ZIP that quietly prices at the national rate is the failure mode
 * this module exists to avoid.
 */
export function zipLaborRate(input: ZipLaborInput): ZipLaborResult {
  const zip = String(input.zip ?? "").trim();
  if (!US_ZIP.test(zip)) {
    throw new Error("Enter a five-digit US ZIP code.");
  }
  if (!Number.isFinite(input.base_rate) || input.base_rate <= 0) {
    throw new Error("Enter a labour rate greater than zero.");
  }
  const unit = input.unit ? ` per ${input.unit}` : "";

  const lookup = input.source ? input.source(zip) : null;
  const localUsable =
    ZIP_LABOR_STATUS === "active" &&
    lookup !== null &&
    Number.isFinite(lookup.index) &&
    lookup.index > 0;

  if (localUsable && lookup) {
    const rate = input.base_rate * lookup.index;
    return {
      rate,
      index: lookup.index,
      basis: "local",
      available: true,
      notice: null,
      expression: `$${input.base_rate.toFixed(2)}${unit} x ${lookup.index} (${lookup.region}, ${lookup.source}) = $${rate.toFixed(2)}${unit} for ZIP ${zip}`,
    };
  }

  return {
    rate: input.base_rate,
    index: NATIONAL_INDEX,
    basis: "national",
    available: false,
    notice: lookup
      ? "A local index exists for this ZIP but the dataset is not yet approved, so the national baseline is used."
      : "No local labour index is available for this ZIP yet, so the national baseline is used.",
    expression: `$${input.base_rate.toFixed(2)}${unit} x ${NATIONAL_INDEX} (national baseline) = $${input.base_rate.toFixed(2)}${unit}; no local adjustment applied`,
  };
}
