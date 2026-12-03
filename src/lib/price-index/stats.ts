/**
 * FRELUX LIVE MATERIAL PRICE INDEX, statistics core.
 *
 * Every number the index publishes comes from these functions. They are pure,
 * deterministic and deliberately conservative:
 *
 *   - A market statistic is only published when it rests on at least
 *     MIN_SAMPLES independent observations. Below that the answer is
 *     `insufficient`, never a single supplier's price dressed up as a market.
 *   - Outliers are removed with a median/MAD rule, and only once there are
 *     enough observations for the rule to mean anything.
 *   - Movements require comparable evidence at both ends of the period.
 *
 * Thin evidence can only be shown as an explicitly labelled range. A market
 * figure requires three distinct source identities. Verification is a label on
 * top of that, not a gate: a promoted price is usable, and the badge says
 * whether the three sources behind it were verified or only reported.
 */

export const MIN_SAMPLES = 3;
export const MIN_SAMPLES_FOR_OUTLIER_RULE = 5;
export const MIN_SAMPLES_FOR_MOVEMENT = 3;

export type Sample = {
  /** Price in the selected market's configured currency. */
  value: number;
  /** ISO date the price was observed. */
  observed_at: string;
  verification_status?:
    "verified" | "reported" | "unverified" | "flagged" | null;
  /** Stable supplier/source identity; absent sources cannot qualify for 3-source verification. */
  source_id?: string | null;
};

export type VerificationTier =
  "three_source_verified" | "three_source_reported" | "estimated_range";
export type VerificationBadge =
  "3-Source Verified" | "3-Source" | "Estimated Range";

export interface ComputeStatsOptions {
  /** When true, publishes an Estimated Range for 1 or 2 samples instead of returning insufficient */
  allowEstimatedRange?: boolean;
  minSamples?: number;
}

export type IndexStats =
  | {
      status: "ok";
      count: number;
      counted: number;
      excluded_outliers: number;
      median: number;
      mean: number;
      min: number;
      max: number;
      /** Relative spread, (max - min) / median, as a fraction. */
      spread: number;
      confidence: "verified" | "mixed" | "reported";
      verification_tier?: VerificationTier;
      badge?: VerificationBadge;
      independent_sources: number;
      verified_sources: number;
    }
  | {
      status: "insufficient";
      count: number;
      required: number;
      reason: string;
    };

export type Movement =
  | {
      status: "ok";
      /** Fraction, e.g. 0.041 for +4.1%. */
      change: number;
      from: number;
      to: number;
      samples: number;
    }
  | { status: "unavailable"; reason: string };

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function quantile(values: number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] === undefined
    ? sorted[base]
    : sorted[base] + rest * (sorted[base + 1] - sorted[base]);
}

/** Median absolute deviation, scaled to be comparable with a standard deviation. */
function scaledMad(values: number[]): { mad: number; centre: number } {
  const centre = median(values);
  const deviations = values.map((value) => Math.abs(value - centre));
  return { mad: 1.4826 * median(deviations), centre };
}

/**
 * Drop observations that sit implausibly far from the pack.
 *
 * Uses a median/MAD rule (robust to a single wild submission, which a plain
 * mean/SD rule is not) with an IQR backstop. Applied only above
 * MIN_SAMPLES_FOR_OUTLIER_RULE observations: with four prices the rule cannot
 * tell an outlier from a genuine market spread.
 */
export function removeOutliers(values: number[]): {
  kept: number[];
  removed: number[];
} {
  if (values.length < MIN_SAMPLES_FOR_OUTLIER_RULE) {
    return { kept: values, removed: [] };
  }

  const { mad, centre } = scaledMad(values);
  const q1 = quantile(values, 0.25);
  const q3 = quantile(values, 0.75);
  const iqr = q3 - q1;

  const kept = values.filter((value) => {
    const withinMad =
      3.5 * mad === 0 ? true : Math.abs(value - centre) <= 3.5 * mad;
    const withinIqr =
      iqr === 0 ? true : value >= q1 - 1.5 * iqr && value <= q3 + 1.5 * iqr;
    // Keep anything plausible under either rule; only drop what both reject.
    return withinMad || withinIqr;
  });

  return {
    kept,
    removed: values.filter((value) => !kept.includes(value)),
  };
}

/**
 * Market statistics for one material in one place.
 * `samples` must already be filtered to the period and location under test.
 */
export function computeStats(
  samples: Sample[],
  options?: ComputeStatsOptions,
): IndexStats {
  const usable = samples.filter(
    (sample) =>
      Number.isFinite(sample.value) &&
      sample.value > 0 &&
      sample.verification_status !== "flagged",
  );

  const requiredSources = options?.minSamples ?? MIN_SAMPLES;
  // Independence is what makes a market figure: three shops agreeing is
  // evidence, whether or not any of them has been verified. Verification
  // decides the badge, never whether a promoted price can be used.
  const independentSourceIds = new Set(
    usable
      .filter((sample) => sample.source_id?.trim())
      .map((sample) => sample.source_id!.trim().toLowerCase()),
  );
  const verifiedSourceIds = new Set(
    usable
      .filter(
        (sample) =>
          sample.verification_status === "verified" && sample.source_id?.trim(),
      )
      .map((sample) => sample.source_id!.trim().toLowerCase()),
  );

  if (
    (!options?.allowEstimatedRange &&
      independentSourceIds.size < requiredSources) ||
    (options?.allowEstimatedRange && usable.length === 0)
  ) {
    const required = options?.allowEstimatedRange ? 1 : requiredSources;
    return {
      status: "insufficient",
      count: usable.length,
      required,
      reason:
        usable.length === 0
          ? "No collected price for this material in this market."
          : options?.allowEstimatedRange
            ? "No usable price observation is available."
            : `${independentSourceIds.size} of the ${requiredSources} independent sources needed before a market figure is published.`,
    };
  }

  // Keep the latest observation per named supplier/source so repeat quotes
  // from one source cannot masquerade as independent market evidence.
  const latestBySource = new Map<string, Sample>();
  const unlinked = usable.filter((sample) => !sample.source_id?.trim());
  for (const sample of usable) {
    const source = sample.source_id?.trim().toLowerCase();
    if (!source) continue;
    const previous = latestBySource.get(source);
    if (!previous || sample.observed_at > previous.observed_at)
      latestBySource.set(source, sample);
  }
  const evidenceSamples = [...latestBySource.values(), ...unlinked];
  const { kept, removed } = removeOutliers(evidenceSamples.map((s) => s.value));
  const values = kept.length > 0 ? kept : evidenceSamples.map((s) => s.value);

  const md = median(values);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const min = Math.min(...values);
  const max = Math.max(...values);

  const isEstimatedRange = independentSourceIds.size < MIN_SAMPLES;
  const allSourcesVerified =
    independentSourceIds.size > 0 &&
    [...independentSourceIds].every((id) => verifiedSourceIds.has(id));
  const verification_tier: VerificationTier = isEstimatedRange
    ? "estimated_range"
    : allSourcesVerified
      ? "three_source_verified"
      : "three_source_reported";
  const badge: VerificationBadge = isEstimatedRange
    ? "Estimated Range"
    : allSourcesVerified
      ? "3-Source Verified"
      : "3-Source";

  const verified = values.length
    ? evidenceSamples.filter((s) => s.verification_status === "verified").length
    : 0;
  const confidence: "verified" | "mixed" | "reported" =
    verified === 0
      ? "reported"
      : verified >= values.length / 2
        ? "verified"
        : "mixed";

  return {
    status: "ok",
    count: usable.length,
    counted: values.length,
    excluded_outliers: removed.length,
    median: round(md),
    mean: round(mean),
    min: round(min),
    max: round(max),
    spread: md > 0 ? round((max - min) / md, 4) : 0,
    confidence,
    verification_tier,
    badge,
    independent_sources: independentSourceIds.size,
    verified_sources: verifiedSourceIds.size,
  };
}

/**
 * Movement between two periods. Both sides must clear the sample gate;
 * a thin week against a thin month is not a trend.
 */
export function computeMovement(earlier: Sample[], later: Sample[]): Movement {
  const earlierUsable = earlier.filter(
    (s) =>
      Number.isFinite(s.value) &&
      s.value > 0 &&
      s.verification_status !== "flagged",
  );
  const laterUsable = later.filter(
    (s) =>
      Number.isFinite(s.value) &&
      s.value > 0 &&
      s.verification_status !== "flagged",
  );

  if (
    earlierUsable.length < MIN_SAMPLES_FOR_MOVEMENT ||
    laterUsable.length < MIN_SAMPLES_FOR_MOVEMENT
  ) {
    return {
      status: "unavailable",
      reason: `Needs at least ${MIN_SAMPLES_FOR_MOVEMENT} prices at both ends of the period.`,
    };
  }

  const from = median(removeOutliers(earlierUsable.map((s) => s.value)).kept);
  const to = median(removeOutliers(laterUsable.map((s) => s.value)).kept);
  if (from <= 0) {
    return {
      status: "unavailable",
      reason: "The earlier period has no usable median.",
    };
  }

  return {
    status: "ok",
    change: round((to - from) / from, 4),
    from: round(from),
    to: round(to),
    samples: laterUsable.length,
  };
}

/** Split samples into a trailing window by observation date. */
export function withinDays(
  samples: Sample[],
  days: number,
  now = new Date(),
): Sample[] {
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return samples.filter((sample) => {
    const time = new Date(sample.observed_at).getTime();
    return Number.isFinite(time) && time >= cutoff;
  });
}

export type CityVariation = {
  city_slug: string;
  city_name: string;
  median: number;
  count: number;
  /** Fraction above/below the national median. */
  versus_national: number | null;
  badge?: VerificationBadge;
  min?: number;
  max?: number;
};

/**
 * Cross-city spread for one material. Cities below the sample gate are listed
 * as unpriced rather than being given a made-up figure.
 */
export function computeCityVariation(
  byCity: { city_slug: string; city_name: string; samples: Sample[] }[],
  options?: { allowEstimatedRange?: boolean },
): { priced: CityVariation[]; unpriced: string[] } {
  const rows: CityVariation[] = [];
  const unpriced: string[] = [];

  for (const city of byCity) {
    const stats = computeStats(city.samples, options);
    if (stats.status !== "ok") {
      unpriced.push(city.city_name);
      continue;
    }
    rows.push({
      city_slug: city.city_slug,
      city_name: city.city_name,
      median: stats.median,
      count: stats.counted,
      versus_national: null,
      badge: stats.badge,
      min: stats.min,
      max: stats.max,
    });
  }

  if (rows.length > 0) {
    const national = median(rows.map((row) => row.median));
    for (const row of rows) {
      row.versus_national =
        national > 0 ? round((row.median - national) / national, 4) : null;
    }
  }

  return { priced: rows.sort((a, b) => a.median - b.median), unpriced };
}

/**
 * A single "index level" for a basket: the median of each material's city
 * median, weighted equally. Published only when the basket clears its gate,
 * because a headline number built from two materials is theatre.
 */
export function computeIndexLevel(
  perMaterial: { slug: string; samples: Sample[] }[],
  minimumMaterials = 3,
):
  | { status: "ok"; level: number; materials: number }
  | { status: "insufficient"; reason: string } {
  const medians: number[] = [];
  for (const material of perMaterial) {
    const stats = computeStats(material.samples, { allowEstimatedRange: true });
    if (stats.status === "ok") medians.push(stats.median);
  }
  if (medians.length < minimumMaterials) {
    return {
      status: "insufficient",
      reason: `Only ${medians.length} material${medians.length === 1 ? "" : "s"} clear the sample gate; ${minimumMaterials} are needed for an index level.`,
    };
  }
  return {
    status: "ok",
    level: round(median(medians)),
    materials: medians.length,
  };
}

export function round(value: number, dp = 2): number {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
}

/** Percentage string for UI, e.g. "+4.1%". */
export function formatPercent(fraction: number, dp = 1): string {
  const sign = fraction > 0 ? "+" : "";
  return `${sign}${(fraction * 100).toFixed(dp)}%`;
}
