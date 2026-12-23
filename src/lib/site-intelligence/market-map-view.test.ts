import { describe, expect, it } from "vitest";
import {
  BUILTIN_MARKET_PROFILES,
  PROVISIONAL_MARKET_PROFILES,
} from "@/lib/international/market-context";
import {
  MARKET_MAP_VIEWS,
  WORLD_MAP_VIEW,
  mapViewForMarket,
} from "./market-map-view";

describe("mapViewForMarket", () => {
  it("has an opening view for every configured market", () => {
    const missing = [...BUILTIN_MARKET_PROFILES, ...PROVISIONAL_MARKET_PROFILES]
      .map((m) => m.country_code)
      .filter((code) => !MARKET_MAP_VIEWS[code]);
    expect(missing).toEqual([]);
  });

  it("opens each market on its own country, not on Nigeria", () => {
    expect(mapViewForMarket("CA")).toMatchObject({ lat: 56.1, lon: -106.3 });
    expect(mapViewForMarket("jp")).toMatchObject({ lat: 36.2, lon: 138.3 });
    expect(mapViewForMarket("NG")).toMatchObject({ lat: 9.082, lon: 8.6753 });
  });

  it("falls back to a world view for unknown or missing markets", () => {
    expect(mapViewForMarket("ZZ")).toBe(WORLD_MAP_VIEW);
    expect(mapViewForMarket(undefined)).toBe(WORLD_MAP_VIEW);
  });

  it("keeps every centre on the globe", () => {
    for (const v of Object.values(MARKET_MAP_VIEWS)) {
      expect(Math.abs(v.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(v.lon)).toBeLessThanOrEqual(180);
      expect(v.zoom).toBeGreaterThanOrEqual(2);
    }
  });
});
