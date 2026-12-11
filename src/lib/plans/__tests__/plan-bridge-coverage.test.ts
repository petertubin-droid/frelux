import { describe, expect, it } from "vitest";
import {
  isMultiUnitPreset,
  programmeForPreset,
} from "../plan-preset-bridge";
import { getBuildingPresets } from "@/lib/measurement/building-presets";

const MARKETS = ["NG", "GB", "US"];

describe("template to plan coverage", () => {
  // The reported gaps: 27 of 45 Nigerian templates reached a catalogue type,
  // multi-unit and commercial templates showed no plan row, and a four bedroom
  // duplex was served the three bedroom duplex plans by nearest match. These
  // assertions are the guard: coverage cannot silently drop, and a match has to
  // be the right house rather than merely a house.
  it.each(MARKETS)("resolves every %s template to a catalogue type", (market) => {
    const unresolved = getBuildingPresets(market)
      .filter((preset) => !programmeForPreset(preset))
      .map((preset) => preset.id);
    expect(unresolved).toEqual([]);
  });

  it.each(MARKETS)("never serves a %s home a commercial plan", (market) => {
    const wrong = getBuildingPresets(market)
      .filter((preset) => preset.residential !== false)
      .map((preset) => ({ preset, programme: programmeForPreset(preset) }))
      .filter(({ programme }) => programme && programme.residential === false)
      .map(({ preset }) => preset.id);
    expect(wrong).toEqual([]);
  });

  it.each(MARKETS)("keeps the bedroom count on %s residential matches", (market) => {
    // A four bedroom duplex must get a four bedroom plan: the catalogue carries
    // 2, 3 and 5 bedroom duplexes, and nearest-bedroom matching handed out the
    // three bedroom one.
    const drifted = getBuildingPresets(market)
      .filter((preset) => preset.residential !== false && preset.bedrooms > 0)
      .map((preset) => ({ preset, programme: programmeForPreset(preset) }))
      .filter(
        ({ preset, programme }) =>
          programme && programme.bedrooms !== preset.bedrooms,
      )
      .map(({ preset, programme }) => `${preset.id} -> ${programme!.key}`);
    expect(drifted).toEqual([]);
  });

  it("gives a four bedroom duplex a four bedroom plan", () => {
    const preset = getBuildingPresets("NG").find(
      (candidate) => candidate.id === "wa-4br-duplex",
    )!;
    const programme = programmeForPreset(preset)!;
    expect(programme.bedrooms).toBe(4);
    // Two storeys, as a duplex is: not the single storey four bedroom bungalow.
    expect(programme.key).not.toBe("4br-bungalow");
  });

  it("gives a detached house the semi-detached plans, not the terraced ones", () => {
    const preset = getBuildingPresets("GB").find(
      (candidate) => candidate.id === "uk-4br-detached",
    )!;
    expect(programmeForPreset(preset)?.key).toBe("4br-semi-detached");
  });

  it("gives a block of flats the plan of one flat", () => {
    const preset = getBuildingPresets("NG").find(
      (candidate) => candidate.id === "wa-4x2br-flats-2storey",
    )!;
    expect(isMultiUnitPreset(preset)).toBe(true);
    expect(programmeForPreset(preset)?.key).toBe("2br-apartment");
  });

  it("gives a commercial template a commercial plan", () => {
    const preset = getBuildingPresets("NG").find(
      (candidate) => candidate.id === "wa-shop-unit",
    )!;
    expect(programmeForPreset(preset)?.key).toBe("shop-unit");
  });

  it("reads a block of dwellings as multi-unit even without a units field", () => {
    expect(
      isMultiUnitPreset({ label: "Room and Parlour Block (8 Units)" }),
    ).toBe(true);
    expect(isMultiUnitPreset({ label: "3 Bedroom Bungalow" })).toBe(false);
  });
});
