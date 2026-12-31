import { describe, expect, it } from "vitest";
import { LAUNCH_CITIES } from "@/lib/price-index/queries";
import {
  ALL_NG_REGIONS,
  NIGERIA_REGION_GROUPS,
  cityMatchesNigeriaRegion,
  formatPublicDate,
  getNigeriaRegionByKey,
  latestEffectiveDate,
} from "./nigeria-regions";

describe("nigeria-regions", () => {
  it("maps every region group strictly to canonical Nigerian launch city slugs", () => {
    const validSlugs = new Set(LAUNCH_CITIES.map((city) => city.slug));
    for (const group of NIGERIA_REGION_GROUPS) {
      expect(group.citySlugs.length).toBeGreaterThan(0);
      for (const slug of group.citySlugs) {
        expect(validSlugs.has(slug)).toBe(true);
      }
    }
    expect(NIGERIA_REGION_GROUPS.map((g) => g.key)).toEqual(
      expect.arrayContaining([
        "lagos",
        "abuja",
        "south-east",
        "south-south",
        "south-west",
        "north-west",
        "north-central",
      ]),
    );
  });

  it("matches city slugs accurately against regions", () => {
    expect(cityMatchesNigeriaRegion("lagos", ALL_NG_REGIONS)).toBe(true);
    expect(cityMatchesNigeriaRegion("enugu", "south-east")).toBe(true);
    expect(cityMatchesNigeriaRegion("onitsha", "south-east")).toBe(true);
    expect(cityMatchesNigeriaRegion("owerri", "south-east")).toBe(true);
    expect(cityMatchesNigeriaRegion("lagos", "south-east")).toBe(false);
    expect(cityMatchesNigeriaRegion(null, "south-east")).toBe(false);
    expect(getNigeriaRegionByKey("abuja")?.label).toBe("Abuja (FCT)");
    expect(getNigeriaRegionByKey("unknown")).toBeNull();
  });

  it("derives the latest valid ISO date without inventing dates", () => {
    expect(
      latestEffectiveDate([
        "2026-08-01",
        null,
        "2026-11-12T08:30:00Z",
        "not-a-date",
        "2026-10-15",
      ]),
    ).toBe("2026-11-12");
    expect(latestEffectiveDate([null, undefined, "", "invalid"])).toBeNull();
  });

  it("formats public calendar dates safely in UTC", () => {
    expect(formatPublicDate("2026-10-28")).toBe("28 Oct 2026");
    expect(formatPublicDate("2026-01-01T00:00:00Z")).toBe("1 Jan 2026");
    expect(formatPublicDate("bad-date")).toBeNull();
    expect(formatPublicDate(null)).toBeNull();
  });
});
