import { describe, expect, it } from "vitest";

import {
  buildFullBuildingSample,
  buildHomeSamples,
  ceilingSystemFor,
} from "@/lib/home/bungalow-sample";
import {
  BUNDLED_POP_MATERIALS,
  BUNDLED_PRICE_BOOK,
} from "@/lib/international/bundled-price-books";
import {
  HOME_SAMPLES,
  HOME_SAMPLES_HTML,
} from "../../../../scripts/lib/home-samples.mjs";

/**
 * A Nigerian visitor must be shown the ceiling Nigeria builds.
 *
 * A gypsum-board ceiling is the US, UK and EU method; Nigeria builds POP
 * (plaster of Paris on channels) and, increasingly, polystyrene board. The
 * homepage sample used to name gypsum boards in the Nigerian ceiling because the
 * tier specs named them for every market, which told a Lagos reader the sample
 * was about somebody else's house. This gate fails if a gypsum board reappears
 * in a Nigerian ceiling, on the page or in the prerendered copy.
 */

/**
 * Board and lining words only. "Drywall screws" is a fixing a Nigerian POP
 * ceiling genuinely uses on its channels, so the gate names boards, not the
 * word drywall.
 */
const GYPSUM =
  /gypsum board|gypsum sheet|plasterboard|gib board|drywall (?:board|sheet)/i;

describe("ceiling method by market", () => {
  it("builds POP in Nigeria and a board ceiling where that is the method", () => {
    expect(ceilingSystemFor("NG")).toBe("pop");
    expect(ceilingSystemFor("ng")).toBe("pop");
    expect(ceilingSystemFor("US")).toBe("gypsum");
    expect(ceilingSystemFor("GB")).toBe("gypsum");
    expect(ceilingSystemFor("CA")).toBe("gypsum");
  });

  it("shows a Nigerian reader a POP ceiling, never a gypsum one", () => {
    const sample = buildHomeSamples();
    expect(sample.ceiling.system).toBe("pop");
    expect(sample.ceiling.headline.label).toBe("POP cement");
    expect(sample.ceiling.headline.unit).toBe("bags");
    expect(sample.ceiling.headline.quantity).toBeGreaterThan(0);
    // No line, in any tier or package, may name a board the market does not
    // buy.
    for (const tier of sample.tiers ?? []) {
      for (const pkg of tier.packages ?? []) {
        for (const line of pkg.lines ?? []) {
          expect(GYPSUM.test(String(line.label)), line.label).toBe(false);
        }
      }
    }
  });

  it("carries the same method in the prerendered homepage copy", () => {
    // The static HTML is generated from the same builder; a stale module is how
    // a Nigerian visitor ends up reading a US ceiling on the live site.
    expect(HOME_SAMPLES.ceiling.system).toBe("pop");
    expect(HOME_SAMPLES.ceiling.headline.label).toBe("POP cement");
    expect(GYPSUM.test(JSON.stringify(HOME_SAMPLES.ceiling))).toBe(false);
  });

  it("says POP in the prerendered HTML a crawler and a slow phone read", () => {
    // This is the exact surface that drifted: the live page said "POP ceiling"
    // in its heading and "38 gypsum boards" in its sentence.
    const html = String(HOME_SAMPLES_HTML);
    expect(html).toMatch(/Sample 3: POP ceiling/);
    expect(html).toMatch(/POP cement/);
    expect(GYPSUM.test(html)).toBe(false);
    expect(html).not.toMatch(/gypsum boards with channels/i);
  });

  it("keeps gypsum out of the full-building ceiling stage", () => {
    const full = buildFullBuildingSample();
    const json = JSON.stringify(full);
    const ceilingBlocks = json.match(/"key":"ceiling".{0,1200}/g) ?? [];
    expect(ceilingBlocks.length).toBeGreaterThan(0);
    for (const block of ceilingBlocks) {
      expect(GYPSUM.test(block), block.slice(0, 120)).toBe(false);
    }
  });
});

describe("Nigerian ceiling materials are priced in the index", () => {
  const ng = (name: string) =>
    BUNDLED_POP_MATERIALS.filter(
      (row: { name?: string; market?: string }) =>
        row.name === name && String(row.market ?? "").toUpperCase() === "NG",
    );

  const priced = [
    "POP Cement",
    "Gypsum Powder",
    "Main Channels",
    "Furring Channels",
    "Drywall Screws",
    "Cornices",
    "Ceiling Roses",
    "Light Troughs",
    "PVC Ceiling Panels",
    "Wall Angles",
    "Nails",
    "Water",
  ];

  it("prices every material the Nigerian POP ceiling is built from", () => {
    for (const name of priced) {
      const rows = ng(name);
      expect(rows.length, name).toBeGreaterThan(0);
      for (const row of rows) {
        const record = row as { unitPrice?: number; currency?: string };
        expect(record.currency, name).toBe("NGN");
        expect(Number(record.unitPrice ?? 0), name).toBeGreaterThan(0);
      }
    }
  });

  it("prices the polystyrene ceiling board for Nigeria", () => {
    const board = (
      BUNDLED_PRICE_BOOK as Record<
        string,
        {
          name?: string;
          markets?: Record<
            string,
            { p?: number; c?: string; v?: string; s?: string | null }
          >;
        }
      >
    )["polystyrene-ceiling-board"];
    expect(board, "polystyrene-ceiling-board").toBeTruthy();
    const price = board.markets?.NG;
    expect(price?.c).toBe("NGN");
    expect(Number(price?.p ?? 0)).toBeGreaterThan(0);
    // A seeded price without a source and a date is not evidence.
    expect(price?.s).toBeTruthy();
    expect(price?.v).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("prices the POP cement itself, which is what decides the method", () => {
    const rows = ng("POP Cement");
    const record = rows[0] as { unitPrice?: number; unit?: string };
    expect(record.unit).toBe("bag");
    expect(Number(record.unitPrice ?? 0)).toBeGreaterThan(0);
  });
});
