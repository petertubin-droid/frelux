/**
 * The coverage resolver. These tests are the guarantee that no paint litre is
 * ever quoted from a number baked into the source: every rate has to arrive
 * from the administrator's configuration, and a missing one is an error the
 * calculator can state, not a silent default.
 */
import { describe, it, expect } from "vitest";
import {
  COVERAGE_UNCONFIGURED_MESSAGE,
  coverageRuleRate,
  coverageSourceLabel,
  isUsableCoverage,
  resolvePaintCoverage,
  validateCoverageRate,
} from "./paint-coverage";
import type { EstimationCalcRule } from "@/types/estimation";

function rule(value: unknown, overrides: Partial<EstimationCalcRule> = {}) {
  return {
    id: "r1",
    rule_key: "paint_coverage_rate",
    calculator_type: "paint",
    rule_value: value as Record<string, unknown>,
    rule_status: "active",
    description: null,
    is_active: true,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    ...overrides,
  } as EstimationCalcRule;
}

describe("a rate is only usable when it is a real spread rate", () => {
  it("accepts the band a trade paint actually covers", () => {
    for (const rate of [1, 9.5, 10, 13.4, 100]) {
      expect(isUsableCoverage(rate), String(rate)).toBe(true);
    }
  });

  it("rejects zero, negatives, NaN, infinity and nonsense", () => {
    for (const rate of [0, -10, NaN, Infinity, null, undefined, "10", {}]) {
      expect(isUsableCoverage(rate), String(rate)).toBe(false);
    }
  });

  it("rejects a rate outside the plausible band, which is how a decimal point goes missing", () => {
    expect(isUsableCoverage(0.4)).toBe(false);
    expect(isUsableCoverage(108)).toBe(false);
  });
});

describe("the rule value shapes an administrator has typed", () => {
  it("reads { value }, { m2_per_litre }, { coverage_rate } and a bare string", () => {
    expect(coverageRuleRate(rule({ value: 11 }))).toBe(11);
    expect(coverageRuleRate(rule({ m2_per_litre: 12 }))).toBe(12);
    expect(coverageRuleRate(rule({ coverage_rate: 13 }))).toBe(13);
    expect(coverageRuleRate(rule({ rate: "14" }))).toBe(14);
    expect(coverageRuleRate(rule(10))).toBe(10);
    expect(coverageRuleRate(rule("9.5"))).toBe(9.5);
  });

  it("ignores an inactive rule and a rule with no number", () => {
    expect(coverageRuleRate(rule({ value: 10 }, { is_active: false }))).toBeNull();
    expect(coverageRuleRate(rule({ note: "ask Ada" }))).toBeNull();
    expect(coverageRuleRate(null)).toBeNull();
  });
});

describe("which configuration the calculator obeys", () => {
  it("prefers the product quality, then the paint type, then the rule", () => {
    const all = resolvePaintCoverage({
      qualityRate: 12,
      paintTypeRate: 10,
      rule: rule({ value: 8 }),
    });
    expect(all).toEqual({ rate: 12, source: "quality", isFallback: false });

    const noQuality = resolvePaintCoverage({
      qualityRate: null,
      paintTypeRate: 10,
      rule: rule({ value: 8 }),
    });
    expect(noQuality).toEqual({ rate: 10, source: "paint_type", isFallback: false });

    const ruleOnly = resolvePaintCoverage({ rule: rule({ value: 8 }) });
    expect(ruleOnly).toEqual({ rate: 8, source: "rule", isFallback: true });
  });

  it("returns null when nothing is configured, which is what stops a hardcoded rate being used", () => {
    expect(resolvePaintCoverage({})).toBeNull();
    expect(
      resolvePaintCoverage({ qualityRate: 0, paintTypeRate: null, rule: null }),
    ).toBeNull();
  });

  it("skips an implausible value instead of trusting it", () => {
    expect(
      resolvePaintCoverage({ qualityRate: 108, paintTypeRate: 10 }),
    ).toEqual({ rate: 10, source: "paint_type", isFallback: false });
  });

  it("names the source so the administrator can see where the number came from", () => {
    expect(coverageSourceLabel("quality")).toMatch(/product quality/i);
    expect(coverageSourceLabel("paint_type")).toMatch(/paint type/i);
    expect(coverageSourceLabel("rule")).toMatch(/fallback/i);
    expect(COVERAGE_UNCONFIGURED_MESSAGE).toMatch(/Coverage rates/);
  });
});

describe("what the admin screen refuses to save", () => {
  it("saves a sensible rate and rounds it to three decimals", () => {
    expect(validateCoverageRate("10.5")).toEqual({ ok: true, rate: 10.5 });
    expect(validateCoverageRate(9.87654)).toEqual({ ok: true, rate: 9.877 });
  });

  it("refuses a blank, a word, a negative and an out-of-band rate, with a reason", () => {
    for (const bad of ["", "ten", -3, 0.2, 1000]) {
      const result = validateCoverageRate(bad);
      expect(result.ok, String(bad)).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(10);
    }
  });

  it("tells the administrator when a decimal point looks lost", () => {
    const result = validateCoverageRate(108);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/decimal point/i);
  });
});
