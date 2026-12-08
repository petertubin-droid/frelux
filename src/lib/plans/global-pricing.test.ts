/**
 * A plan is priced in the visitor's own money.
 *
 * The defect this guards was live once: a plan price wearing a naira sign in
 * London. Every market's price must carry that market's currency code, and a
 * market with no recorded rates must say so instead of borrowing Nigeria's.
 */
import { describe, expect, it } from "vitest";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { planPrice } from "@/lib/plans/plan-pricing";
import { COUNTRY_CURRENCY } from "@/lib/international/countries";
import { PRESET_MARKET_CODES } from "@/lib/measurement/building-presets";

const programme = BUILDING_TYPE_CATALOGUE.find((p) => p.key === "2br-bungalow")!;

describe("plan pricing per market", () => {
  it("prices in the market's own currency, never another market's", () => {
    const problems: string[] = [];
    for (const market of PRESET_MARKET_CODES) {
      const plan = buildPlanSpecifications(programme, market)[0];
      const price = planPrice(plan, market, { fresh: true });
      if (!price) {
        // Honest refusal: a market with no verified price book shows no figure
        // rather than a converted or borrowed one. Only Nigeria has a verified
        // book today, so every other market is expected to land here.
        if (market === "NG") problems.push("NG: no price");
        continue;
      }
      const expected = COUNTRY_CURRENCY[market];
      if (price.currency !== expected) {
        problems.push(`${market}: currency ${price.currency}, expected ${expected}`);
      }
      if (market !== "NG" && price.currency === "NGN") {
        problems.push(`${market}: naira in a non-Nigerian market`);
      }
      if (price.perM2 !== null && !(price.perM2 > 0)) {
        problems.push(`${market}: cost per m² ${price.perM2}`);
      }
    }
    if (problems.length) console.error("PRICING " + problems.length + "\n" + problems.slice(0, 15).join("\n"));
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it("refuses to price a market with no verified book instead of borrowing one", () => {
    const us = buildPlanSpecifications(programme, "US")[0];
    const price = planPrice(us, "US", { fresh: true });
    expect(price).toBeNull();
  });

  it("gives Nigeria a priced plan, so the engine is not simply refusing everything", () => {
    const plan = buildPlanSpecifications(programme, "NG")[0];
    const price = planPrice(plan, "NG", { fresh: true });
    expect(price).not.toBeNull();
    expect(price!.currency).toBe("NGN");
    expect(price!.total).toBeGreaterThan(0);
  });
});
