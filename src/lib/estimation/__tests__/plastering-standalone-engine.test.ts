import { describe, it, expect } from "vitest";
import {
  calculatePlasteringTakeoff,
  CEMENT_BAG_WEIGHT_BY_MARKET,
  usesProprietaryBondingAgent,
} from "../plastering-standalone-engine";

describe("Plastering & Rendering Standalone Engine", () => {
  it("covers all 32 Frelux markets with cement packaging weights", () => {
    const requiredMarkets = [
      "NG",
      "US",
      "GB",
      "CA",
      "AU",
      "DE",
      "IN",
      "GH",
      "KE",
      "ZA",
      "JP",
      "FR",
      "BR",
      "SA",
      "AE",
      "CN",
      "ID",
      "MX",
      "KR",
      "IT",
      "ET",
      "EG",
      "TZ",
      "CI",
      "ES",
      "NL",
      "PL",
      "SE",
      "CH",
      "SG",
      "TR",
      "NZ",
    ];

    for (const code of requiredMarkets) {
      expect(CEMENT_BAG_WEIGHT_BY_MARKET[code]).toBeDefined();
      expect(CEMENT_BAG_WEIGHT_BY_MARKET[code]).toBeGreaterThan(0);
    }
  });

  it("calculates accurate internal plaster takeoff for 100 m2 wall", () => {
    const res = calculatePlasteringTakeoff({
      marketCode: "NG",
      surfaceAreaM2: 100,
      applicationType: "internal_plaster",
      thicknessMm: 12,
      mixRatio: "1:4",
      wastePercent: 5,
    });

    expect(res.marketCode).toBe("NG");
    expect(res.totalAreaM2).toBe(100);
    expect(res.cementBagWeightKg).toBe(50);
    // 100m2 at 12mm = 1.2 m3 wet -> with roughness 5% = 1.26 m3 wet -> with dry 1.33 & 5% waste = ~1.76 m3 dry
    // 1:4 mix -> 1/5 cement = ~0.35 m3 cement = ~506 kg cement -> ~11 bags of 50kg
    expect(res.cementBagsRequired).toBeGreaterThanOrEqual(10);
    expect(res.cementBagsRequired).toBeLessThanOrEqual(12);
    expect(res.sandWeightTonnes).toBeGreaterThan(1.8);
    expect(res.waterLiters).toBeGreaterThan(200);
  });

  it("calculates accurate external render takeoff with UK 25kg bags", () => {
    const res = calculatePlasteringTakeoff({
      marketCode: "GB",
      surfaceAreaM2: 50,
      applicationType: "external_render",
      thicknessMm: 20,
      mixRatio: "1:4",
      wastePercent: 5,
    });

    expect(res.marketCode).toBe("GB");
    expect(res.cementBagWeightKg).toBe(25);
    expect(res.cementBagsRequired).toBeGreaterThan(15); // UK 25 kg bags are counted as whole purchase units
    expect(res.estimatedLaborHours.plastererHours).toBeGreaterThan(15);
  });

  it("computes surface area from wall dimensions if direct area is omitted", () => {
    const res = calculatePlasteringTakeoff({
      marketCode: "US",
      wallLengthM: 10,
      wallHeightM: 3,
      wallCount: 2, // 2 walls of 10m x 3m = 60 m2
      thicknessMm: 15,
    });

    expect(res.totalAreaM2).toBe(60);
    // Published 94 lb (42.6 kg) QUIKRETE size, from the canonical market table.
    expect(res.cementBagWeightKg).toBe(42.6);
    expect(res.packagingEvidence.status).toBe("source_observed");
    expect(res.packagingEvidence.guidance).toContain(
      "not a country-wide standard",
    );
  });

  it("explicitly flags unknown-market placeholder packaging", () => {
    const res = calculatePlasteringTakeoff({
      marketCode: "ZZ",
      surfaceAreaM2: 10,
    });
    expect(res.cementBagWeightKg).toBe(50);
    expect(res.packagingEvidence.status).toBe("not_available");
    expect(res.packagingEvidence.label).toContain("Unverified placeholder");
    expect(res.marketNotes).toContain("legacy 50 kg placeholder");
  });
});

describe("Plastering takeoff input guards", () => {
  it("does not let a NaN form field poison the whole takeoff", () => {
    // An empty numeric input parsed as NaN used to multiply through every
    // quantity: NaN bags, NaN sand, NaN water, presented as a finished takeoff.
    const res = calculatePlasteringTakeoff({
      marketCode: "NG",
      surfaceAreaM2: Number.NaN,
      wallLengthM: 10,
      wallHeightM: 3,
      wallCount: 2,
      thicknessMm: Number.NaN,
    });
    expect(Number.isFinite(res.cementBagsRequired)).toBe(true);
    expect(Number.isFinite(res.waterLiters)).toBe(true);
    expect(Number.isFinite(res.sandVolumeM3)).toBe(true);
    expect(res.totalAreaM2).toBe(60); // falls back to the wall dimensions
    expect(res.thicknessMm).toBe(12); // internal plaster default
    expect(res.warnings.join(" ")).toContain("Surface area is not a number");
    expect(res.warnings.join(" ")).toContain("Thickness is not a number");
  });

  it("says when nothing was measured instead of returning a zero takeoff", () => {
    const res = calculatePlasteringTakeoff({ marketCode: "NG" });
    expect(res.totalAreaM2).toBe(0);
    expect(res.cementBagsRequired).toBe(0);
    expect(res.warnings.join(" ")).toContain("nothing is sized");
  });

  it("sizes 100 m² of 12 mm 1:5 plaster against the published figures", () => {
    const res = calculatePlasteringTakeoff({
      marketCode: "NG",
      surfaceAreaM2: 100,
      applicationType: "internal_plaster",
      thicknessMm: 12,
      mixRatio: "1:5",
      surfaceRoughness: "smooth",
      wastePercent: 5,
    });
    // 100 x 0.012 = 1.2 m³ wet; x1.05 substrate allowance = 1.26 m³.
    expect(res.wetMortarVolumeM3).toBe(1.26);
    // x1.33 dry factor x1.05 waste = 1.76 m³; cement is one sixth = 0.293 m³
    // at 1440 kg/m³ = 422 kg, nine 50 kg bags. Standard estimating tables put
    // 100 m² of 12 mm 1:5 plaster at 8 to 9 bags.
    expect(res.cementWeightKg).toBe(422.3);
    expect(res.cementBagsRequired).toBe(9);
    expect(res.sandVolumeM3).toBe(1.47);
    expect(res.warnings).toHaveLength(0);
  });
});

describe("bonding agent by market", () => {
  const base = {
    thicknessMm: 15,
    coats: 2 as const,
    mixRatio: "1:4" as const,
    applicationType: "internal_plaster" as const,
    surfaceAreaM2: 100,
    wastePercent: 5,
  };

  it("does not put a bonding agent in a Nigerian plastering quote", () => {
    const result = calculatePlasteringTakeoff({ ...base, marketCode: "NG" });
    expect(result.bondingAgentLiters).toBeUndefined();
    expect(result.marketNotes).toMatch(/site-mixed cement slurry/i);
    expect(usesProprietaryBondingAgent("NG")).toBe(false);
    expect(usesProprietaryBondingAgent("GH")).toBe(false);
    expect(usesProprietaryBondingAgent("KE")).toBe(false);
  });

  it("keeps the bonding agent where the market buys one", () => {
    for (const market of ["GB", "US", "CA", "DE", "AU"]) {
      const result = calculatePlasteringTakeoff({ ...base, marketCode: market });
      // 100 m2 x 0.15 L/m2
      expect(result.bondingAgentLiters, market).toBeCloseTo(15, 1);
      expect(usesProprietaryBondingAgent(market), market).toBe(true);
    }
  });

  it("leaves the cement, sand and water untouched either way", () => {
    const ng = calculatePlasteringTakeoff({ ...base, marketCode: "NG" });
    const gb = calculatePlasteringTakeoff({ ...base, marketCode: "GB" });
    // Bag counts differ by market packaging (50 kg in NG, 25 kg in GB), so the
    // comparison is on mass and volume, which the bond coat must not move.
    expect(ng.cementWeightKg).toBe(gb.cementWeightKg);
    expect(ng.sandVolumeM3).toBe(gb.sandVolumeM3);
    expect(ng.waterLiters).toBe(gb.waterLiters);
  });
});
