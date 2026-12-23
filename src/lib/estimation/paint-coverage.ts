/**
 * Where a paint coverage rate comes from.
 *
 * Coverage is the one number that decides how much paint a job buys, so it is
 * owned by the administrator, never by the code. This module is the single
 * resolver the calculator asks: a quality rate first, then the paint type's
 * rate, then the calculator rule an administrator sets in Admin → Coverage
 * rates. If none of the three is configured the answer is null and the
 * calculator says so, rather than quoting litres from a number baked into the
 * source.
 *
 * Rates are square metres per litre per coat, the unit the engine works in.
 * A rate outside the plausible band is treated as unconfigured: a typo of 10
 * for 1.0 or 108 for 10.8 would otherwise quote a job at a tenth or ten times
 * the paint it needs.
 */
import type { EstimationCalcRule } from "@/types/estimation";
import { isKnownCoverageUnit, normalizeCoverage } from "./paint-engine";

/** Plausible spread rates, m²/L per coat, for any trade paint. */
export const MIN_PLAUSIBLE_COVERAGE = 1;
export const MAX_PLAUSIBLE_COVERAGE = 100;

export type CoverageSource = "quality" | "paint_type" | "rule";

export interface ResolvedCoverage {
  /** Square metres per litre per coat. */
  rate: number;
  source: CoverageSource;
  /** True when the administrator set it on the rule rather than a product. */
  isFallback: boolean;
}

export interface CoverageInputs {
  /** Quality-level coverage, m²/L. Wins over everything. */
  qualityRate?: number | null;
  /** The paint type's own coverage, m²/L. */
  paintTypeRate?: number | null;
  /** The paint_coverage_rate calculator rule, if configured. */
  rule?: EstimationCalcRule | null;
}

export const COVERAGE_UNCONFIGURED_MESSAGE =
  "Paint coverage is not configured yet. An administrator sets it in Admin, Coverage rates.";

/** A usable rate: a real number inside the plausible band. */
export function isUsableCoverage(rate: unknown): rate is number {
  return (
    typeof rate === "number" &&
    Number.isFinite(rate) &&
    rate >= MIN_PLAUSIBLE_COVERAGE &&
    rate <= MAX_PLAUSIBLE_COVERAGE
  );
}

/**
 * Read a number out of a rule's JSON value. Administrators have typed this
 * field as `{ value: 10 }`, `{ m2_per_litre: 10 }` and `{ coverage_rate: 10 }`
 * over the years, and as a bare string, so all four shapes are accepted.
 */
export function coverageRuleRate(
  rule: EstimationCalcRule | null | undefined,
): number | null {
  if (!rule || rule.is_active === false) return null;
  const raw = rule.rule_value as unknown;
  const candidate =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw)
        : raw && typeof raw === "object"
          ? ((raw as Record<string, unknown>).value ??
            (raw as Record<string, unknown>).m2_per_litre ??
            (raw as Record<string, unknown>).coverage_rate ??
            (raw as Record<string, unknown>).rate)
          : null;
  const rate = typeof candidate === "string" ? Number(candidate) : candidate;
  return isUsableCoverage(rate) ? rate : null;
}

/**
 * The rate the calculator must use, or null when the administrator has not set
 * one. Precedence is deliberate: the most specific configuration wins, and a
 * value that is present but implausible is skipped rather than trusted.
 */
export function resolvePaintCoverage(
  inputs: CoverageInputs,
): ResolvedCoverage | null {
  if (isUsableCoverage(inputs.qualityRate)) {
    return {
      rate: inputs.qualityRate,
      source: "quality",
      isFallback: false,
    };
  }
  if (isUsableCoverage(inputs.paintTypeRate)) {
    return {
      rate: inputs.paintTypeRate,
      source: "paint_type",
      isFallback: false,
    };
  }
  const ruleRate = coverageRuleRate(inputs.rule);
  if (ruleRate !== null) {
    return { rate: ruleRate, source: "rule", isFallback: true };
  }
  return null;
}

/** The sentence shown under a rate so an administrator can see where it came from. */
export function coverageSourceLabel(source: CoverageSource): string {
  switch (source) {
    case "quality":
      return "Set on the product quality";
    case "paint_type":
      return "Set on the paint type";
    case "rule":
      return "Set as the paint coverage fallback";
  }
}

/** Reject what an administrator should not be able to save. */
export function validateCoverageRate(
  value: unknown,
): { ok: true; rate: number } | { ok: false; error: string } {
  const rate =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  if (!Number.isFinite(rate)) {
    return { ok: false, error: "Enter a number, for example 10." };
  }
  if (rate < MIN_PLAUSIBLE_COVERAGE) {
    return {
      ok: false,
      error: `A coverage rate below ${MIN_PLAUSIBLE_COVERAGE} m²/L is not a paint spread rate. Check the decimal point.`,
    };
  }
  if (rate > MAX_PLAUSIBLE_COVERAGE) {
    return {
      ok: false,
      error: `A coverage rate above ${MAX_PLAUSIBLE_COVERAGE} m²/L is not a paint spread rate. Check the decimal point.`,
    };
  }
  return { ok: true, rate: Math.round(rate * 1000) / 1000 };
}

/** The pack a "per bucket" rate refers to when no pack size is known. */
export const DEFAULT_COVERAGE_BUCKET_LITRES = 20;

/**
 * A stored coverage figure in m² per litre per coat, whatever unit it was
 * saved in, or null when it cannot be read as a spread rate.
 *
 * Paint types and qualities carry a `coverage_unit` next to the number: 38 m²
 * per US gallon, 200 m² per 20-L bucket, 350 ft² per gallon. The resolver
 * compares rates in m²/L, so a figure must be converted before it is judged:
 * 38 m²/gal read as 38 m²/L promises four times the coverage it has. A
 * FRELUX calibration figure is read as m²/L, as the engine reads it, and an
 * unknown unit is not guessed at, so it gives null.
 */
export function coverageInM2PerLitre(
  value: unknown,
  unit: string | null | undefined,
  packLitres: number = DEFAULT_COVERAGE_BUCKET_LITRES,
): number | null {
  const n =
    typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return null;
  const u = unit || "m2_per_liter";
  if (!isKnownCoverageUnit(u)) return null;
  const pack =
    Number.isFinite(packLitres) && packLitres > 0
      ? packLitres
      : DEFAULT_COVERAGE_BUCKET_LITRES;
  const rate = normalizeCoverage(n, u, pack);
  return Number.isFinite(rate) && rate > 0
    ? Math.round(rate * 1000) / 1000
    : null;
}

export interface StoredCoverage {
  coverage?: number | null;
  coverage_rate?: number | null;
  coverage_unit?: string | null;
}

/**
 * The calculator's question, asked with units: the quality's rate, then the
 * paint type's, then the rule, each converted to m²/L before it is weighed.
 */
export function resolveStoredPaintCoverage(inputs: {
  quality?: StoredCoverage | null;
  paintType?: StoredCoverage | null;
  rule?: EstimationCalcRule | null;
  packLitres?: number;
}): ResolvedCoverage | null {
  const pack = inputs.packLitres ?? DEFAULT_COVERAGE_BUCKET_LITRES;
  return resolvePaintCoverage({
    qualityRate: inputs.quality
      ? coverageInM2PerLitre(
          inputs.quality.coverage,
          inputs.quality.coverage_unit,
          pack,
        )
      : null,
    paintTypeRate: inputs.paintType
      ? coverageInM2PerLitre(
          inputs.paintType.coverage_rate,
          inputs.paintType.coverage_unit,
          pack,
        )
      : null,
    rule: inputs.rule ?? null,
  });
}
