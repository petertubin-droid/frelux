/**
 * Roof timber is priced member by member in its own section: a tie beam or a
 * hip rafter is never charged at the 50 x 100 mm rafter rate.
 */
import { describe, expect, it } from "vitest";
import { buildParametricRoof } from "../roof-parametric";
import {
  ROOF_TIMBER_PRICE_KEYS,
  TYPICAL_MEMBER_SECTIONS,
  roofTakeoff,
} from "../roof-takeoff";
import {
  TIMBER_SECTIONS,
  crossSectionRatio,
  sectionRate,
  timberSection,
} from "../timber-sections";
import type { PresetRoom } from "../preset-document";

const room = (w: number, h: number): PresetRoom =>
  ({
    id: "a",
    name: "a",
    spaceType: "bedroom",
    x: 0,
    y: 0,
    w,
    h,
    ceilingM: 3,
    doors: 1,
    windows: 1,
    floor: 0,
  }) as PresetRoom;

const hip = buildParametricRoof([room(10, 8)], {
  style: "hip",
  pitchDeg: 25,
  overhangMm: 600,
  material: "longspan-045",
});

const lineOf = (takeoff: ReturnType<typeof roofTakeoff>, key: string) =>
  takeoff.lines.find((line) => line.key === key)!;

describe("timber sections", () => {
  it("each section has its own price-book item; 50 x 100 is the book's 2 x 4", () => {
    const slugs = TIMBER_SECTIONS.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(timberSection("50x100").slug).toBe("timber-per-m");
    expect(Object.values(ROOF_TIMBER_PRICE_KEYS)).toEqual(slugs);
  });

  it("are listed smallest to largest, so sizing can take the first that works", () => {
    const areas = TIMBER_SECTIONS.map((s) => s.breadthMm * s.depthMm);
    expect([...areas].sort((a, b) => a - b)).toEqual(areas);
  });

  it("price a section from its own book price first", () => {
    const rates = { "timber:50x100": 1500, "timber:50x150": 2600 };
    expect(sectionRate(timberSection("50x150"), rates)).toEqual({
      rate: 2600,
      source: "book",
    });
  });

  it("else scale the 50 x 100 price by cross-section", () => {
    const rates = { "timber:50x100": 1500 };
    expect(crossSectionRatio(timberSection("50x150"))).toBe(1.5);
    expect(crossSectionRatio(timberSection("75x225"))).toBeCloseTo(3.375, 6);
    expect(sectionRate(timberSection("50x150"), rates)).toEqual({
      rate: 2250,
      source: "derived",
    });
    expect(sectionRate(timberSection("75x225"), rates).rate).toBe(5062.5);
  });

  it("leave a section unpriced when the book has neither", () => {
    expect(sectionRate(timberSection("50x150"), {})).toEqual({
      rate: null,
      source: null,
    });
  });
});

describe("the take-off prices each member in its own section", () => {
  const rates = { "timber:50x100": 1500 };

  it("never charges the heavy members at the 2 x 4 rate", () => {
    const takeoff = roofTakeoff(hip, {
      rates,
      memberSections: { ...TYPICAL_MEMBER_SECTIONS },
    });
    for (const key of ["tie-beams", "hip-rafters", "ridge-beam"]) {
      const line = lineOf(takeoff, key);
      expect(line.section).toBe("50x150");
      expect(line.rate).toBe(2250);
      expect(line.rateSource).toBe("derived");
      // The amount is worked on the unrounded length, the quantity shown to 3 dp.
      expect(Math.abs(line.amount! - line.quantity * 2250)).toBeLessThan(2250 * 0.0005);
      expect(line.basis).toMatch(/50 × 150 mm \(2 × 6\)/);
      expect(line.basis).toMatch(/by cross-section/);
    }
    const rafters = lineOf(takeoff, "rafters");
    expect(rafters.section).toBe("50x100");
    expect(rafters.rate).toBe(1500);
    expect(rafters.rateSource).toBe("book");
    expect(rafters.basis).not.toMatch(/by cross-section/);
  });

  it("uses the section's own book price when the market has one", () => {
    const takeoff = roofTakeoff(hip, {
      rates: { ...rates, "timber:50x150": 2600 },
    });
    expect(lineOf(takeoff, "tie-beams").rate).toBe(2600);
    expect(lineOf(takeoff, "tie-beams").rateSource).toBe("book");
    expect(lineOf(takeoff, "tie-beams").priceSlug).toBe("timber-50x150-per-m");
  });

  it("prices a member in the section it is given", () => {
    const takeoff = roofTakeoff(hip, {
      rates,
      memberSections: { rafters: "50x175" },
    });
    const rafters = lineOf(takeoff, "rafters");
    expect(rafters.section).toBe("50x175");
    expect(rafters.rate).toBe(2625);
  });

  it("ignores a section it does not know", () => {
    const takeoff = roofTakeoff(hip, {
      rates,
      memberSections: { rafters: "12x12" },
    });
    expect(lineOf(takeoff, "rafters").section).toBe(
      TYPICAL_MEMBER_SECTIONS.rafters,
    );
  });

  it("costs more timber than charging every member as a 2 x 4", () => {
    const takeoff = roofTakeoff(hip, { rates });
    const timber = takeoff.lines.filter((line) => line.section);
    const asTwoByFour = timber.reduce((sum, l) => sum + l.quantity * 1500, 0);
    const priced = timber.reduce((sum, l) => sum + (l.amount ?? 0), 0);
    expect(priced).toBeGreaterThan(asTwoByFour);
  });

  it("leaves timber unpriced, with its quantity, when the book has no timber", () => {
    const takeoff = roofTakeoff(hip, { rates: {} });
    const ties = lineOf(takeoff, "tie-beams");
    expect(ties.quantity).toBeGreaterThan(0);
    expect(ties.amount).toBeNull();
    expect(takeoff.unpriced).toContain("tie-beams");
  });
});
