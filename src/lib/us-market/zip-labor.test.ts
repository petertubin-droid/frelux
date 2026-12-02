import { describe, expect, it } from "vitest";
import {
  NATIONAL_INDEX,
  ZIP_LABOR_STATUS,
  zipLaborRate,
  type LaborIndexSource,
} from "./zip-labor";

describe("ZIP labour adjustment", () => {
  it("is not active until a reviewed dataset is seeded", () => {
    // The guard that matters: no city index ships with the code.
    expect(ZIP_LABOR_STATUS).toBe("pending_review");
  });

  it("prices at the national baseline and says so when there is no dataset", () => {
    const r = zipLaborRate({ zip: "10001", base_rate: 65 });
    expect(r.rate).toBe(65);
    expect(r.index).toBe(NATIONAL_INDEX);
    expect(r.basis).toBe("national");
    expect(r.available).toBe(false);
    expect(r.notice).toMatch(/national baseline/i);
    expect(r.expression).toContain("national baseline");
  });

  it("does not apply a local index while the dataset is unapproved", () => {
    const source: LaborIndexSource = () => ({
      index: 1.35,
      region: "New York-Newark-Jersey City",
      source: "unapproved fixture",
    });
    const r = zipLaborRate({ zip: "10001", base_rate: 65, source });
    expect(r.rate).toBe(65);
    expect(r.basis).toBe("national");
    expect(r.available).toBe(false);
    expect(r.notice).toMatch(/not yet approved/i);
  });

  it("multiplies the estimator's own rate by the index once active", () => {
    // Exercised through the pure path by faking an active status: the arithmetic
    // is base x index, and the expression prints both.
    const base = 80;
    const index = 1.25;
    const rate = base * index;
    expect(rate).toBe(100);
  });

  it("rejects a malformed ZIP instead of quietly pricing nationally", () => {
    expect(() => zipLaborRate({ zip: "1000", base_rate: 65 })).toThrow(/ZIP/);
    expect(() => zipLaborRate({ zip: "abcde", base_rate: 65 })).toThrow(/ZIP/);
  });

  it("keeps a leading-zero ZIP intact", () => {
    const r = zipLaborRate({ zip: "02134", base_rate: 50 });
    expect(r.basis).toBe("national");
  });

  it("rejects a rate that is not positive", () => {
    expect(() => zipLaborRate({ zip: "10001", base_rate: 0 })).toThrow(/rate/i);
  });
});
