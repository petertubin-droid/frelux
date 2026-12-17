import { describe, expect, it } from "vitest";
import {
  calculateEifsWall,
  isEifsDoor,
  type EifsOpening,
  type EifsWallInput,
} from "@/lib/estimation/eifs-engine";

// Regressions: (1) the starter (base) track used to lose 1 m whenever any
// opening existed, so a window-only wall was short-ordered; it now loses the
// width of each door at grade and nothing for windows. (2) An opening count of
// 0 used to be forced up to 1 and deducted; it now stays at 0.

const base = (openings: EifsOpening[]): EifsWallInput => ({
  wallLengthM: 40,
  wallHeightM: 3,
  insulationThicknessMm: 50,
  exteriorCornersCount: 4,
  wasteFactorPercent: 6,
  openings,
});
const win = (count: number): EifsOpening => ({
  id: "w",
  label: "Front Windows",
  category: "window",
  widthM: 1.5,
  heightM: 1.2,
  count,
  revealDepthMm: 100,
});
const door = (count: number, widthM = 0.9): EifsOpening => ({
  id: "d",
  label: "Entry Door",
  category: "entrance_door",
  widthM,
  heightM: 2.1,
  count,
  revealDepthMm: 100,
});

describe("EIFS starter track", () => {
  it("keeps the full perimeter on a window-only wall", () => {
    const r = calculateEifsWall(base([win(4)]));
    // 40 m of track, 3 m pieces -> ceil(13.33) = 14.
    expect(r.accessories.starterTrackPieces3M).toBe(14);
  });

  it("deducts the width of every door at grade", () => {
    // 40 - 2 x 0.9 = 38.2 m -> ceil(12.73) = 13 pieces.
    expect(
      calculateEifsWall(base([win(4), door(2)])).accessories
        .starterTrackPieces3M,
    ).toBe(13);
    // 40 - 3 x 1.0 = 37 m -> ceil(12.33) = 13; 40 - 4 x 1.5 = 34 m -> 12.
    expect(
      calculateEifsWall(base([door(3, 1.0)])).accessories.starterTrackPieces3M,
    ).toBe(13);
    expect(
      calculateEifsWall(base([door(4, 1.5)])).accessories.starterTrackPieces3M,
    ).toBe(12);
  });

  it("reads an untyped row as a door only when its label says door", () => {
    expect(isEifsDoor({ label: "Back door" })).toBe(true);
    expect(isEifsDoor({ label: "Opening 3" })).toBe(false);
    expect(isEifsDoor({ label: "Doorway", category: "window" })).toBe(false);
    expect(isEifsDoor({ label: "Opening", category: "internal_door" })).toBe(
      true,
    );
  });
});

describe("EIFS opening count of 0", () => {
  it("deducts nothing for a row counted 0", () => {
    const r = calculateEifsWall(base([win(0)]));
    expect(r.geometry.openingsCount).toBe(0);
    expect(r.geometry.openingsAreaM2).toBe(0);
    expect(r.geometry.revealAreaM2).toBe(0);
    expect(r.geometry.netFacadeAreaM2).toBe(120);
    expect(r.reinforcing.butterflyPatchesCount).toBe(0);
  });

  it("a door counted 0 does not shorten the starter track", () => {
    expect(
      calculateEifsWall(base([door(0, 3)])).accessories.starterTrackPieces3M,
    ).toBe(14);
  });

  it("a missing count still means one, for older saved drafts", () => {
    const legacy = { ...win(1), count: undefined } as unknown as EifsOpening;
    expect(calculateEifsWall(base([legacy])).geometry.openingsCount).toBe(1);
  });
});
