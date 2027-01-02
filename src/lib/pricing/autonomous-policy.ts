/**
 * Autonomous price-updater policy.
 *
 * The scheduled price scanner is the sole automated source of material price
 * updates across FRELUX. Valid positive observations matching the market
 * currency are applied directly to the live price book with full audit history
 * and zero manual approval queue.
 */

export interface ScannedPriceObservation {
  market: string;
  materialSlug: string;
  price: number;
  currency: string;
  expectedCurrency?: string | null;
  confidence?: "low" | "medium" | "high" | string;
  retailer?: string;
}

export interface AutoApplyDecision {
  apply: boolean;
  medianPrice: number | null;
  acceptedCount: number;
  rejectedReason: string | null;
}

/** Computes the median of a non-empty sorted list of positive finite numbers. */
export function medianOf(values: readonly number[]): number | null {
  const clean = values
    .filter((n) => typeof n === "number" && Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  if (clean.length === 0) return null;
  const mid = Math.floor(clean.length / 2);
  if (clean.length % 2 === 1) return clean[mid];
  return (clean[mid - 1] + clean[mid]) / 2;
}

/**
 * Decides whether a batch of observations for one (market, material) should
 * update the live price book immediately without manual approval.
 *
 * Only data-integrity checks remain:
 *   - observation ledger write must have succeeded (audit trail intact)
 *   - at least one finite positive price must exist
 *   - currency must match the market's expected currency when known
 */
export function evaluateAutonomousPriceUpdate(
  observations: readonly ScannedPriceObservation[],
  options: { observationWriteError?: string | null } = {},
): AutoApplyDecision {
  if (options.observationWriteError) {
    return {
      apply: false,
      medianPrice: null,
      acceptedCount: 0,
      rejectedReason: `observation write failed: ${options.observationWriteError}`,
    };
  }
  const valid = observations.filter((obs) => {
    if (!Number.isFinite(obs.price) || obs.price <= 0) return false;
    const actual = (obs.currency ?? "").trim().toUpperCase();
    const expected = (obs.expectedCurrency ?? "").trim().toUpperCase();
    if (expected && actual !== expected) return false;
    return actual.length === 3;
  });
  const median = medianOf(valid.map((obs) => obs.price));
  if (valid.length === 0 || median === null) {
    return {
      apply: false,
      medianPrice: null,
      acceptedCount: 0,
      rejectedReason: "no valid positive matching-currency observations",
    };
  }
  return {
    apply: true,
    medianPrice: median,
    acceptedCount: valid.length,
    rejectedReason: null,
  };
}
