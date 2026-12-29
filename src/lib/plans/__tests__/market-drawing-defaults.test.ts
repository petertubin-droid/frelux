import { describe, expect, it } from "vitest";
import {
  marketRoofFor,
  marketWallsFor,
  wallThicknessOptions,
  withMarketDefaults,
} from "@/lib/plans/market-drawing-defaults";
import {
  emptyPreset,
  wallsOf,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { roofOf } from "@/lib/plans/roof-model";
import {
  buildParametricRoof,
  roofSettingsOf,
} from "@/lib/plans/roof-parametric";
import { roofTakeoff } from "@/lib/plans/roof-takeoff";
import { planWallSpecFor } from "@/lib/plans/plan-wall-spec";

const room = {
  id: "r1",
  name: "Living",
  x: 0,
  y: 0,
  w: 10,
  h: 8,
} as PresetDocument["rooms"][number];

describe("market drawing defaults", () => {
  it.each(["US", "GB", "CA", "DE", "FR", "AU", "IN", "KE", "NG"])(
    "%s walls are the market's engineering wall profile",
    (code) => {
      const spec = planWallSpecFor(code);
      expect(marketWallsFor(code)).toEqual({
        externalThicknessMm: spec.external.thicknessMm,
        internalThicknessMm: spec.internal.thicknessMm,
      });
    },
  );

  it("treats UK as GB and keeps the old defaults for a market with no verified wall", () => {
    expect(marketWallsFor("UK")).toEqual(marketWallsFor("GB"));
    expect(marketWallsFor("XX")).toEqual({
      externalThicknessMm: 225,
      internalThicknessMm: 150,
    });
    expect(marketRoofFor("XX")).toEqual(marketRoofFor("NG"));
  });

  it("gives each market its usual roof", () => {
    expect(marketRoofFor("US")).toMatchObject({
      style: "gable",
      pitchDeg: 27,
      material: "asphalt-shingle",
    });
    expect(marketRoofFor("gb")).toMatchObject({
      style: "gable",
      pitchDeg: 35,
      material: "concrete-tile",
    });
    expect(marketRoofFor("NG")).toMatchObject({
      style: "hip",
      pitchDeg: 25,
      material: "longspan-045",
    });
  });

  it("fills only what a drawing lacks: a saved roof and wall survive", () => {
    const saved: PresetDocument = {
      ...emptyPreset("Saved", "NG"),
      walls: { externalThicknessMm: 150, internalThicknessMm: 125 },
      roof: { style: "flat", pitchDeg: 10 },
    };
    const opened = withMarketDefaults(saved, "US");
    expect(opened.walls).toEqual(saved.walls);
    expect(opened.roof).toEqual(saved.roof);
    expect(opened.marketCode).toBe("NG");
  });

  it("fills a plan from its own market, not the visitor's", () => {
    const opened = withMarketDefaults({ ...emptyPreset("Lagos", "NG") }, "US");
    expect(wallsOf(opened).externalThicknessMm).toBe(225);
    expect(roofOf(opened).style).toBe("hip");
  });

  it("offers the local wall first and always the value in force", () => {
    const us = wallThicknessOptions("US", "external", 330);
    expect(us[0]).toMatchObject({ thicknessMm: 203 });
    expect(us.map((o) => o.thicknessMm)).toEqual(
      expect.arrayContaining([203, 225, 150, 330]),
    );
    const ng = wallThicknessOptions("NG", "external");
    expect(new Set(ng.map((o) => o.thicknessMm)).size).toBe(ng.length);
  });

  it("the 3D model, the roof card and the take-off read one roof", () => {
    const doc = withMarketDefaults(
      { ...emptyPreset("US", "US"), rooms: [room] },
      "US",
    );
    const settings = roofSettingsOf(roofOf(doc));
    expect(settings).toEqual(marketRoofFor("US"));
    const roof = buildParametricRoof(doc.rooms, settings);
    const takeoff = roofTakeoff(roof, {});
    const covering = takeoff.lines.find((line) => line.key === "covering");
    expect(covering?.label).toBe("Asphalt shingles, bundles");
    expect(covering?.quantity).toBe(
      Math.ceil(Math.round(roof.slopedAreaM2 * 1.1 * 10000) / 10000 / 3.1),
    );
  });
});
