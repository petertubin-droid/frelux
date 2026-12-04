/**
 * Both faces of one building, measured once.
 *
 * The requirement behind these tests: a builder plastering or painting a house
 * wants the inside and the outside in one quote, and wants to be able to take
 * one now and leave the other for later. FRELUX quoted them separately, so the
 * building was measured twice and the two jobs never added up.
 */
import { describe, expect, it } from "vitest";

import type { OpeningGroup } from "../openings";
import {
  calculateBuildingSurfaces,
  paintSidesFromSurfaces,
  plasterSidesFromSurfaces,
  quoteBuildingSurfaces,
  quotePresetSurfaces,
  surfacesFromPreset,
} from "../building-surfaces";

/** 10 m by 8 m, one storey at 3 m: perimeter 36 m, 108 m2 of envelope face. */
const house = {
  marketCode: "NG",
  lengthM: 10,
  widthM: 8,
  wallHeightM: 3,
  storeys: 1,
  internalWallLengthM: 24,
};

const window1x1: OpeningGroup = {
  category: "window",
  widthMm: 1000,
  heightMm: 1000,
  count: 1,
};

const internalDoor: OpeningGroup = {
  category: "internal_door",
  widthMm: 900,
  heightMm: 2100,
  count: 1,
};

const entranceDoor: OpeningGroup = {
  category: "entrance_door",
  widthMm: 1000,
  heightMm: 2100,
  count: 1,
};

describe("building surfaces: one building, two faces", () => {
  it("measures the external face from the envelope", () => {
    const surfaces = calculateBuildingSurfaces(house);
    expect(surfaces.perimeterM).toBe(36);
    expect(surfaces.external.grossAreaM2).toBe(108);
    expect(surfaces.external.netAreaM2).toBe(108);
  });

  it("measures the internal face as the envelope inside plus both partition faces", () => {
    const surfaces = calculateBuildingSurfaces(house);
    // 36 m of envelope inside + 24 m of partition x 2 faces = 84 m, at 3 m.
    expect(surfaces.internal).not.toBeNull();
    expect(surfaces.internal!.grossAreaM2).toBe(252);
    expect(surfaces.internal!.basis).toContain("2 face(s)");
  });

  it("multiplies both faces by the number of storeys", () => {
    const surfaces = calculateBuildingSurfaces({ ...house, storeys: 2 });
    expect(surfaces.external.grossAreaM2).toBe(216);
    expect(surfaces.internal!.grossAreaM2).toBe(504);
  });

  it("prices a single partition face when asked", () => {
    const surfaces = calculateBuildingSurfaces({ ...house, partitionFaces: 1 });
    expect(surfaces.internal!.grossAreaM2).toBe(180);
  });

  it("adds both faces into one number a combined quote can use", () => {
    const surfaces = calculateBuildingSurfaces(house);
    expect(surfaces.combinedNetAreaM2).toBe(360);
  });

  it("reads the partition run from measured rooms, less the envelope", () => {
    // Two rooms of 6 x 5 and 4 x 3: 2(11) + 2(7) = 36 m of room wall, which is
    // exactly the envelope, so there is no partition to price.
    const flush = calculateBuildingSurfaces({
      ...house,
      internalWallLengthM: undefined,
      rooms: [
        { lengthM: 6, widthM: 5 },
        { lengthM: 4, widthM: 3 },
      ],
    });
    expect(flush.partitionRunM).toBeNull();
    expect(flush.internal).toBeNull();
    expect(flush.notes.join(" ")).toContain("no partition run");

    const withPartition = calculateBuildingSurfaces({
      ...house,
      internalWallLengthM: undefined,
      rooms: [
        { lengthM: 6, widthM: 5 },
        { lengthM: 4, widthM: 3 },
        { lengthM: 3, widthM: 3 },
      ],
    });
    expect(withPartition.partitionRunM).toBe(12);
  });

  it("refuses to invent an internal face when there is no partition run", () => {
    const surfaces = calculateBuildingSurfaces({
      ...house,
      internalWallLengthM: undefined,
    });
    expect(surfaces.internal).toBeNull();
    expect(surfaces.combinedNetAreaM2).toBeNull();
    expect(surfaces.notes.join(" ")).toContain("internal face is not measured");
    // The external face is still measured, so a render quote can still be made.
    expect(surfaces.external.netAreaM2).toBe(108);
  });
});

describe("building surfaces: openings on the right face", () => {
  it("deducts windows and entrance doors from the outside", () => {
    const surfaces = calculateBuildingSurfaces({
      ...house,
      openings: [window1x1, entranceDoor],
    });
    // 1.0 m2 window is deducted at 85%, the 2.1 m2 door likewise.
    expect(surfaces.external.openingDeductionM2).toBeCloseTo(0.85 + 1.785, 3);
    expect(surfaces.external.openingCounts.windows).toBe(1);
    expect(surfaces.external.openingCounts.entranceDoors).toBe(1);
  });

  it("never deducts an internal door from the outside", () => {
    const surfaces = calculateBuildingSurfaces({
      ...house,
      openings: [internalDoor],
    });
    expect(surfaces.external.openingDeductionM2).toBe(0);
  });

  it("deducts an internal door once per partition face", () => {
    const both = calculateBuildingSurfaces({
      ...house,
      openings: [internalDoor],
    });
    const one = calculateBuildingSurfaces({
      ...house,
      partitionFaces: 1,
      openings: [internalDoor],
    });
    expect(both.internal!.openingDeductionM2).toBeCloseTo(1.6065 * 2, 3);
    expect(one.internal!.openingDeductionM2).toBeCloseTo(1.6065, 3);
    expect(both.internal!.openingCounts.internalDoors).toBe(2);
  });

  it("takes a window off both faces of the wall it sits in", () => {
    const surfaces = calculateBuildingSurfaces({
      ...house,
      openings: [window1x1],
    });
    expect(surfaces.external.openingDeductionM2).toBeCloseTo(0.85, 3);
    expect(surfaces.internal!.openingDeductionM2).toBeCloseTo(0.85, 3);
  });

  it("leaves a small opening undeducted, as the trade policy says", () => {
    const small: OpeningGroup = {
      category: "window",
      widthMm: 500,
      heightMm: 500,
      count: 1,
    };
    const surfaces = calculateBuildingSurfaces({ ...house, openings: [small] });
    expect(surfaces.external.openingDeductionM2).toBe(0);
  });

  it("never returns a negative face", () => {
    const huge: OpeningGroup = {
      category: "window",
      widthMm: 3000,
      heightMm: 3000,
      count: 12,
    };
    const surfaces = calculateBuildingSurfaces({
      ...house,
      openings: [huge],
    });
    expect(surfaces.external.netAreaM2).toBeGreaterThanOrEqual(0);
    expect(surfaces.internal!.netAreaM2).toBeGreaterThanOrEqual(0);
  });
});

describe("building surfaces: inside and outside in one quote", () => {
  it("quotes both faces and adds them", () => {
    const quote = quoteBuildingSurfaces({
      ...house,
      rates: { internal: 1800, external: 2400 },
    });
    expect(quote.phase).toBe("both");
    expect(quote.lines).toHaveLength(2);
    expect(quote.nowTotal).toBe(108 * 2400 + 252 * 1800);
    expect(quote.laterTotal).toBe(0);
    expect(quote.combinedTotal).toBe(quote.nowTotal);
  });

  it("defers the outside when only the inside is being done now", () => {
    const quote = quoteBuildingSurfaces({
      ...house,
      phase: "internal_only",
      rates: { internal: 1800, external: 2400 },
    });
    expect(quote.nowTotal).toBe(252 * 1800);
    expect(quote.laterTotal).toBe(108 * 2400);
    // The building is priced once: the two phases still add to the same total.
    expect(quote.combinedTotal).toBe(108 * 2400 + 252 * 1800);
  });

  it("defers the inside when only the outside is being done now", () => {
    const quote = quoteBuildingSurfaces({
      ...house,
      phase: "external_only",
      rates: { internal: 1800, external: 2400 },
    });
    expect(quote.nowTotal).toBe(108 * 2400);
    expect(quote.laterTotal).toBe(252 * 1800);
    expect(quote.surfaces.includedNetAreaM2).toBe(108);
    expect(quote.surfaces.deferredNetAreaM2).toBe(252);
  });

  it("measures a face it cannot price instead of dropping it", () => {
    const quote = quoteBuildingSurfaces({
      ...house,
      rates: { internal: 1800 },
    });
    expect(quote.lines).toHaveLength(1);
    expect(quote.nowTotal).toBe(252 * 1800);
    expect(quote.notes.join(" ")).toContain("not priced");
  });
});

describe("building surfaces: the engines read the same measurement", () => {
  it("gives paint litres for each face and for both together", () => {
    const surfaces = calculateBuildingSurfaces(house);
    const paint = paintSidesFromSurfaces(surfaces, {
      coats: 2,
      coverageM2PerL: 10,
    });
    expect(paint.external!.areaM2).toBe(108);
    expect(paint.internal!.areaM2).toBe(252);
    expect(paint.combined!.areaM2).toBe(360);
    // 360 m2 x 2 coats / 10 m2 per litre = 72 litres, or 4 x 20 L packs.
    expect(paint.combined!.litres).toBeCloseTo(72, 2);
    expect(paint.combined!.buckets).toBe(4);
  });

  it("gives plaster for each face from its own system", () => {
    const surfaces = calculateBuildingSurfaces({
      ...house,
      openings: [window1x1, internalDoor],
    });
    const plaster = plasterSidesFromSurfaces(surfaces, {
      marketCode: "NG",
      internalSystem: "gypsum_interior",
      externalSystem: "exterior_render",
    });
    expect(plaster.internal).not.toBeNull();
    expect(plaster.external).not.toBeNull();
    expect(plaster.internal!.grossAreaM2).toBeGreaterThan(0);
    // The engine is told the net area, so it must not deduct the openings again.
    expect(plaster.internal!.openingsDeductedM2).toBeCloseTo(
      surfaces.internal!.openingDeductionM2,
      2,
    );
  });

  it("still prices the outside when the inside could not be measured", () => {
    const surfaces = calculateBuildingSurfaces({
      ...house,
      internalWallLengthM: undefined,
    });
    const plaster = plasterSidesFromSurfaces(surfaces, {
      marketCode: "NG",
      internalSystem: "gypsum_interior",
      externalSystem: "exterior_render",
    });
    expect(plaster.internal).toBeNull();
    expect(plaster.external).not.toBeNull();
    expect(plaster.notes.join(" ")).toContain("only the external render");
  });
});

describe("building surfaces: straight from a building template", () => {
  it("quotes the inside and the outside of a 3 bedroom bungalow in one call", async () => {
    const { findBuildingPreset } =
      await import("@/lib/measurement/building-presets");
    const preset = findBuildingPreset("NG", "wa-3br-bungalow")!;
    const quote = quotePresetSurfaces(preset, {
      marketCode: "NG",
      rates: { internal: 1800, external: 2400 },
    });

    expect(quote.surfaces.external.netAreaM2).toBeGreaterThan(0);
    expect(quote.surfaces.internal!.netAreaM2).toBeGreaterThan(0);
    // The inside of a family home is the larger job, as it always is.
    expect(quote.surfaces.internal!.netAreaM2).toBeGreaterThan(
      quote.surfaces.external.netAreaM2,
    );
    expect(quote.lines).toHaveLength(2);
    expect(quote.combinedTotal).toBe(quote.nowTotal);
  });

  it("costs every floor of a duplex on both faces", async () => {
    const { findBuildingPreset } =
      await import("@/lib/measurement/building-presets");
    const duplex = findBuildingPreset("NG", "wa-3br-duplex")!;
    const oneStorey = findBuildingPreset("NG", "wa-3br-bungalow")!;
    const duplexSurfaces = surfacesFromPreset(duplex, { marketCode: "NG" });
    const bungalowSurfaces = surfacesFromPreset(oneStorey, {
      marketCode: "NG",
    });

    expect(duplexSurfaces.storeys).toBe(2);
    // A two storey house presents roughly twice the wall of a one storey house
    // of the same plan, which is what "both floors costed" has to mean.
    const ratio =
      duplexSurfaces.external.netAreaM2 / bungalowSurfaces.external.netAreaM2;
    expect(ratio).toBeGreaterThan(1.5);
  });

  it("costs a six flat block as six flats, inside and out", async () => {
    const { findBuildingPreset, presetFootprint } =
      await import("@/lib/measurement/building-presets");
    const block = findBuildingPreset("NG", "wa-6x2br-flats-3storey")!;
    const footprint = presetFootprint(block);
    const surfaces = surfacesFromPreset(block, { marketCode: "NG" });

    // Three floors of two flats, so the envelope is a three storey building.
    expect(footprint.storeys).toBe(3);
    expect(surfaces.storeys).toBe(3);
    expect(surfaces.internal!.netAreaM2).toBeGreaterThan(
      surfaces.external.netAreaM2,
    );
    // The building's floor area is six flats, not one.
    expect(footprint.floorAreaM2).toBeGreaterThan(400);
  });
});
