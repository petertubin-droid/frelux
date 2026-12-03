import { describe, expect, it } from "vitest";
import { executeEngine, getEngineDescriptor } from "../engines-registry";

describe("takeoff and specialist engine registry integration", () => {
  it("has valid descriptors for all 4 new engines", () => {
    const ids = [
      "carpentry_frame",
      "roof_framing",
      "stormwater_soakaway",
      "joinery_metalwork",
    ];
    for (const id of ids) {
      const desc = getEngineDescriptor(id);
      expect(desc).toBeDefined();
      expect(desc?.authoritative).toBe(true);
      expect(desc?.id).toBe(id);
    }
  });

  it("executes carpentry_frame deterministically and calculates quantities and pricing", async () => {
    const result = await executeEngine("carpentry_frame", {
      walls: [{ lengthM: 10, heightM: 2.4 }],
      studSpacingMm: 400,
      rates: {
        "timber-stud": 1500,
      },
      currency: "NGN",
    });

    expect(result.ok).toBe(true);
    expect(result.engine).toBe("carpentry_frame");
    expect(result.quantities.length).toBeGreaterThan(0);
    const studsLine = result.quantities.find((q) => q.label === "Studs");
    expect(studsLine?.quantity).toBe(26);
    expect(result.costs).not.toBeNull();
    expect(result.costs?.total).toBeGreaterThan(0);
  });

  it("executes roof_framing deterministically and prices timber volume", async () => {
    const result = await executeEngine("roof_framing", {
      planLengthM: 10,
      planWidthM: 8,
      pitchDegrees: 30,
      spacingMm: 600,
      overhangM: 0.5,
      tributaryAreaM2: 12,
      timberRatePerM: 1550,
      currency: "NGN",
    });

    expect(result.ok).toBe(true);
    expect(result.engine).toBe("roof_framing");
    expect(result.quantities.length).toBeGreaterThan(0);
    const totalVolume = result.quantities.find(
      (q) => q.label === "Total timber volume",
    );
    expect(totalVolume?.quantity).toBeGreaterThan(0);
    expect(result.costs).not.toBeNull();
    expect(result.costs?.total).toBeGreaterThan(0);
  });

  it("executes stormwater_soakaway deterministically with rational method and BRE 365", async () => {
    const result = await executeEngine("stormwater_soakaway", {
      surfaces: [
        { label: "Roof", areaM2: 200, runoffCoefficient: 0.95 },
        { label: "Yard", areaM2: 100, runoffCoefficient: 0.8 },
      ],
      rainfallIntensityMmHr: 75,
      gradientOneIn: 100,
      manningN: 0.01,
      pipeRunM: 40,
      soakaway: {
        infiltrationRateMs: 0.00001,
        stormDurationMin: 60,
        stormRainfallMm: 40,
        effectiveDepthM: 1.5,
        porosity: 0.95,
      },
    });

    expect(result.ok).toBe(true);
    expect(result.engine).toBe("stormwater_soakaway");
    expect(result.quantities.length).toBeGreaterThan(0);
    const boreLine = result.quantities.find(
      (q) => q.label === "Required pipe bore",
    );
    expect(boreLine?.quantity).toBeGreaterThan(0);
  });

  it("executes joinery_metalwork deterministically with trade modules and user rates", async () => {
    const result = await executeEngine("joinery_metalwork", {
      kitchenBaseRunM: 3.6,
      kitchenWallUnitCount: 4,
      worktopRunM: 3.6,
      wardrobeRunM: 2.4,
      wardrobeHeightM: 2.4,
      railingRunM: 6,
      railingHeightM: 1,
      rates: {
        baseCabinet: 45000,
        worktopPerM: 35000,
      },
      currency: "NGN",
    });

    expect(result.ok).toBe(true);
    expect(result.engine).toBe("joinery_metalwork");
    expect(result.quantities.length).toBeGreaterThan(0);
    expect(result.costs).not.toBeNull();
    expect(result.costs?.total).toBeGreaterThan(0);
  });

  it("returns engineFail with error message on invalid input rather than crashing", async () => {
    const result = await executeEngine("stormwater_soakaway", {
      surfaces: [],
      rainfallIntensityMmHr: 0,
    });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Add at least one surface/);
  });
});
