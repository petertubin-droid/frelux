import { describe, it, expect } from "vitest";
import {
  useHeroContent,
  DEFAULT_HERO_CONTENT,
  invalidateHeroContentCache,
} from "./useHeroContent";

describe("useHeroContent", () => {
  it("exports DEFAULT_HERO_CONTENT with correct fields", () => {
    // 2026-12-03 owner-supplied positioning copy. The figures in it are the
    // ones the codebase can back: 100 catalogue routes and 30+ markets.
    expect(DEFAULT_HERO_CONTENT.headline).toContain(
      "Calculate Exact Construction Materials",
    );
    expect(DEFAULT_HERO_CONTENT.subheadline).toContain("100+");
    expect(DEFAULT_HERO_CONTENT.subheadline).toContain("30+ countries");
    expect(DEFAULT_HERO_CONTENT.ctaPrimaryLabel).toBe(
      "Explore All 100+ Calculators",
    );
    expect(DEFAULT_HERO_CONTENT.ctaPrimaryHref).toBe("/construction-tools");
    expect(DEFAULT_HERO_CONTENT.ctaSecondaryLabel).toBe(
      "Start a Full Building BOQ",
    );
    expect(DEFAULT_HERO_CONTENT.ctaSecondaryHref).toBe("/boq-generator");
  });

  it("useHeroContent is a function (hook)", () => {
    expect(typeof useHeroContent).toBe("function");
  });

  it("invalidateHeroContentCache is a function", () => {
    expect(typeof invalidateHeroContentCache).toBe("function");
  });
});
