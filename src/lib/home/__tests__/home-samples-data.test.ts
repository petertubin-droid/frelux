import { describe, expect, it } from "vitest";

import {
  buildFullBuildingSample,
  buildHomeSamples,
} from "@/lib/home/bungalow-sample";
// The generated module is plain JavaScript the build scripts read; it resolves
// without type declarations, so no suppression is needed here.
import {
  HOME_PRICE_STRIP_HTML,
  HOME_SAMPLES,
  HOME_SAMPLES_HTML,
} from "../../../../scripts/lib/home-samples.mjs";

/**
 * The prerendered homepage and the React homepage must show the same numbers.
 * The React side computes them; the prerenderer reads the generated module.
 * This gate is what stops the committed copy drifting from the engines after a
 * price-book or engine change.
 */
const sample = buildHomeSamples();
const full = buildFullBuildingSample();
const generated = HOME_SAMPLES as typeof HOME_SAMPLES;

describe("homepage sample data matches the engines", () => {
  it("carries the same building measurements", () => {
    expect(generated.building.wallAreaM2).toBeCloseTo(
      sample.building.wallAreaM2,
      2,
    );
    expect(generated.building.floorAreaM2).toBeCloseTo(
      sample.building.floorAreaM2,
      2,
    );
    expect(generated.building.rooms).toBe(sample.building.rooms);
  });

  it("carries the same blockwork, ceiling and paint figures", () => {
    expect(generated.blockwork.blocks).toBe(sample.blockwork.blocks);
    expect(generated.blockwork.cementBags).toBe(sample.blockwork.cementBags);
    expect(generated.ceiling.boards).toBe(sample.ceiling.boards);
    // The prerendered copy names the purchase this market buys, so a crawler
    // and a reader are told the same thing.
    expect(generated.ceiling.system).toBe(sample.ceiling.system);
    expect(generated.ceiling.headline.label).toBe(
      sample.ceiling.headline.label,
    );
    expect(generated.paint.pails).toBe(sample.paint.pails);
  });

  it("carries the same three tier totals, in the same order", () => {
    expect(generated.tiers.map((tier: { key: string }) => tier.key)).toEqual([
      "economy",
      "standard",
      "luxury",
    ]);
    generated.tiers.forEach((tier: { total: number }, index: number) => {
      expect(tier.total).toBeCloseTo(sample.tiers[index].total, 2);
    });
  });

  it("renders the prerendered HTML from those same numbers", () => {
    const html = HOME_SAMPLES_HTML as string;
    expect(html).toContain("worked examples");
    const money = (value: number) =>
      `${sample.currencySymbol}${Math.round(value).toLocaleString("en-NG")}`;
    // Every full-building tier total appears in the static HTML, so a crawler
    // that never runs JavaScript still reads the figure a visitor reads.
    for (const tier of full.tiers) {
      expect(html).toContain(money(tier.pricedTotal));
    }
    expect(html).toContain(sample.blockwork.blocks.toLocaleString("en-NG"));
    // And the old illustrative table with invented rates is gone.
    expect(html).not.toContain("illustrative");
    expect(html).not.toContain("not current market prices");
  });

  it("carries the full building sample, ground floor to roof", () => {
    const generatedFull = generated.full as {
      structure: { grandTotal: number };
      plastering: { cost: number };
      openings: { doors: number; windows: number };
      tiers: Array<{ pricedTotal: number; unpriced: unknown[] }>;
    };
    expect(generatedFull.structure.grandTotal).toBeCloseTo(
      full.structure.grandTotal,
      2,
    );
    expect(generatedFull.plastering.cost).toBeCloseTo(full.plastering.cost, 2);
    expect(generatedFull.openings.doors).toBe(full.openings.doors);
    generatedFull.tiers.forEach((tier, index) => {
      expect(tier.pricedTotal).toBeCloseTo(full.tiers[index].pricedTotal, 2);
    });
    const html = HOME_SAMPLES_HTML as string;
    expect(html).toContain("Sample 1: full building, ground floor to roof");
    expect(html).toContain(
      `${full.currencySymbol}${Math.round(full.tiers[0].pricedTotal).toLocaleString("en-NG")}`,
    );
    // Every stage is priced now, so the prerendered body carries each tier
    // total and no line that reads as a gap.
    for (const tier of full.tiers) {
      expect(html).toContain(
        `${full.currencySymbol}${Math.round(tier.pricedTotal).toLocaleString("en-NG")}`,
      );
    }
    expect(html).not.toContain("rate required");
  });
});

describe("the prerendered ceiling copy is the market's own", () => {
  it("never sells a Nigerian reader a gypsum board ceiling", () => {
    expect(sample.ceiling.system).toBe("pop");
    expect(HOME_SAMPLES_HTML).not.toMatch(/gypsum boards/i);
    expect(HOME_SAMPLES_HTML).toMatch(/POP cement/);
  });

  it("keeps the POP and polystyrene prices in the prerendered index", () => {
    // A crawler must see the ceiling materials the sample quotes, priced.
    expect(HOME_PRICE_STRIP_HTML).toMatch(/POP cement/);
    expect(HOME_PRICE_STRIP_HTML).toMatch(/Polystyrene ceiling board/);
    expect(HOME_PRICE_STRIP_HTML).toMatch(/8,500/);
    expect(HOME_PRICE_STRIP_HTML).toMatch(/11,500/);
  });
});
