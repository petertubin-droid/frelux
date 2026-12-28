import { describe, it, expect } from "vitest";
import {
  useHeroContent,
  DEFAULT_HERO_CONTENT,
  invalidateHeroContentCache,
} from "./useHeroContent";
import { TOOLS_SHIPPED } from "@/config/tool-count";

describe("useHeroContent", () => {
  it("exports DEFAULT_HERO_CONTENT with correct fields", () => {
    // 2026-12-03 owner-supplied positioning copy. The tool count moved to 110+
    // on the owner's authority of 2026-12-11 and to 114+ on 2026-12-14 when the
    // catalogue reached 112 routes, so the hero states the registry's number.
    // The figures in it are the ones the codebase can back: 112 catalogue routes
    // and 30+ markets.
    expect(DEFAULT_HERO_CONTENT.headline).toContain(
      "Calculate Exact Construction Materials",
    );
    expect(DEFAULT_HERO_CONTENT.subheadline).toContain(`${TOOLS_SHIPPED}+`);
    expect(DEFAULT_HERO_CONTENT.subheadline).not.toContain("100+");
    expect(DEFAULT_HERO_CONTENT.subheadline).toContain("30+ countries");
    expect(DEFAULT_HERO_CONTENT.ctaPrimaryLabel).toBe(
      `Explore All ${TOOLS_SHIPPED}+ Calculators`,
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

describe("the hero count is the registry's count", () => {
  it("states the same number of tools the registry ships", async () => {
    const { CONSTRUCTION_TOOLS } = await import("@/config/construction-tools");
    const claimed = DEFAULT_HERO_CONTENT.subheadline.match(/(\d+)\+/)?.[1];
    expect(Number(claimed)).toBe(CONSTRUCTION_TOOLS.length);
  });
});
