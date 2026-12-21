/**
 * Mobilisation: the cost of getting onto site before any work is measured.
 *
 * Two components, because they behave differently. Transport scales with
 * distance and trips and is quoted from a haulier, so it is arithmetic.
 * Establishment is a commercial allowance: site office, store, fencing,
 * temporary water and power, and the supervision that starts before the first
 * trade does.
 *
 *   transport    = round trip distance x trips x cost per km
 *   establishment = max(minimum fee, contract sum x percentage)
 *   total         = transport + establishment
 *
 * The percentage defaults to 2.5 per cent with a floor, which is the middle of
 * the range mobilisation allowances sit in for building work (1 to 3 per cent
 * of the contract sum). It is an input, not an assertion: the figure that
 * matters is the one the estimator can defend, so both the percentage and the
 * floor are theirs to set.
 */

export interface MobilisationInput {
  /** Contract sum the allowance is measured against, in the caller's currency. */
  contract_sum: number;
  /** One-way distance from yard to site, km. */
  distance_km?: number;
  /** Number of round trips to move plant and materials in. */
  trips?: number;
  /** Haulage cost per kilometre per trip. */
  cost_per_km?: number;
  /** Establishment as a fraction of the contract sum, default 0.025. */
  establishment_pct?: number;
  /** Floor on the establishment allowance. */
  minimum_fee?: number;
  /**
   * Unit the distance and the haulage rate are given in. Miles for markets
   * that quote haulage per mile; the arithmetic is the same either way, only
   * the stated working changes. Default km.
   */
  distance_unit?: "km" | "mi";
}

export interface MobilisationResult {
  transport_cost: number;
  establishment_cost: number;
  total_cost: number;
  /** Total as a fraction of the contract sum. */
  percent_of_contract: number;
  expression: string;
}

export const DEFAULT_ESTABLISHMENT_PCT = 0.025;

function nonNegative(value: number | undefined, label: string): number {
  const v = value ?? 0;
  if (!Number.isFinite(v) || v < 0) {
    throw new Error(`${label} cannot be negative.`);
  }
  return v;
}

export function mobilise(input: MobilisationInput): MobilisationResult {
  if (!Number.isFinite(input.contract_sum) || input.contract_sum <= 0) {
    throw new Error("Contract sum must be a positive number.");
  }
  const distance = nonNegative(input.distance_km, "Distance");
  const trips = nonNegative(input.trips, "Trips");
  const rate = nonNegative(input.cost_per_km, "Cost per km");
  const pct = input.establishment_pct ?? DEFAULT_ESTABLISHMENT_PCT;
  if (!Number.isFinite(pct) || pct < 0) {
    throw new Error("Establishment percentage cannot be negative.");
  }
  const floor = nonNegative(input.minimum_fee, "Minimum fee");

  const unit = input.distance_unit === "mi" ? "mi" : "km";
  const transport = distance * 2 * trips * rate;
  const establishment = Math.max(floor, input.contract_sum * pct);
  const total = transport + establishment;

  return {
    transport_cost: transport,
    establishment_cost: establishment,
    total_cost: total,
    percent_of_contract: total / input.contract_sum,
    expression:
      `${distance} ${unit} x 2 x ${trips} trip(s) x ${rate} per ${unit} = ${transport.toFixed(2)} transport; ` +
      `max(${floor.toFixed(2)}, ${input.contract_sum.toFixed(2)} x ${(pct * 100).toFixed(2)}%) = ` +
      `${establishment.toFixed(2)} establishment; total ${total.toFixed(2)} ` +
      `(${((total / input.contract_sum) * 100).toFixed(2)}% of contract)`,
  };
}
