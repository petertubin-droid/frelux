/**
 * Roofing and timber price batches (2026-12-30).
 *
 * Each batch seeds market prices from one retailer page per figure. These
 * checks pin what a batch must never get wrong: a price in the wrong
 * market's currency, two prices for the same market in one batch, a row
 * with no source page, or a rollback that would not remove what was added.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS = join(process.cwd(), "supabase/migrations");
const ROLLBACKS = join(MIGRATIONS, "rollback");

const CURRENCY: Record<string, string> = {
  AE: "AED",
  AT: "EUR",
  AU: "AUD",
  BE: "EUR",
  BR: "BRL",
  CA: "CAD",
  CH: "CHF",
  CN: "CNY",
  DE: "EUR",
  DK: "DKK",
  EG: "EGP",
  ES: "EUR",
  FI: "EUR",
  FR: "EUR",
  GB: "GBP",
  GH: "GHS",
  ID: "IDR",
  IE: "EUR",
  IN: "INR",
  IT: "EUR",
  JP: "JPY",
  KE: "KES",
  KR: "KRW",
  MX: "MXN",
  MY: "MYR",
  NG: "NGN",
  NL: "EUR",
  NO: "NOK",
  NZ: "NZD",
  PH: "PHP",
  PK: "PKR",
  PL: "PLN",
  PT: "EUR",
  SA: "SAR",
  SE: "SEK",
  SG: "SGD",
  TH: "THB",
  TR: "TRY",
  TZ: "TZS",
  US: "USD",
  ZA: "ZAR",
};

/** Batches written as one `capture(market, currency, …)` list per item. */
const BATCHES = [
  "20261230006000_valley_gutter_prices.sql",
  "20261230008000_eaves_gutter_prices.sql",
  "20261230009000_downpipe_prices.sql",
  "20261230010000_gutter_bracket_prices.sql",
  "20261230011000_timber_section_prices_batch1.sql",
  "20261230012000_timber_section_prices_batch2.sql",
  "20261230013000_timber_section_prices_batch3.sql",
  "20261230014000_timber_section_prices_batch4.sql",
  "20261230015000_timber_section_prices_batch5.sql",
  "20261230016000_timber_section_prices_batch6.sql",
  "20261230017000_timber_section_prices_batch7.sql",
  "20261230018000_roofing_sheet_prices_batch1.sql",
  "20261230019000_roofing_sheet_prices_batch2.sql",
  "20261230020000_roofing_sheet_prices_batch3.sql",
  "20261230021000_roofing_sheet_prices_batch4.sql",
  "20261230022000_roofing_sheet_prices_batch5.sql",
  "20261230023000_roofing_sheet_prices_batch6.sql",
  "20261230024000_roofing_sheet_prices_batch7.sql",
];

/** Timber batches that switch off the exchange-rate 50 x 100 placeholder. */
const TIMBER_BATCHES = [
  "20261230011000_timber_section_prices_batch1.sql",
  "20261230012000_timber_section_prices_batch2.sql",
  "20261230013000_timber_section_prices_batch3.sql",
  "20261230014000_timber_section_prices_batch4.sql",
  "20261230015000_timber_section_prices_batch5.sql",
  "20261230016000_timber_section_prices_batch6.sql",
  "20261230017000_timber_section_prices_batch7.sql",
];

interface Row {
  market: string;
  currency: string;
  price: number;
  url: string | null;
  /** Set when one batch prices several items, e.g. timber sections. */
  slug: string | null;
}

function rows(sql: string): Row[] {
  const list = sql.slice(sql.indexOf("capture("), sql.indexOf("\ninsert into"));
  return list
    .split(/\n\s*\('/)
    .slice(1)
    .map((chunk) => {
      const head = chunk.match(/^([A-Z]{2})', '([A-Z]{3})'(?:, '([a-z0-9-]+)')?/);
      const price = chunk.match(/([\d.]+)::numeric/);
      const url = chunk.match(/'(https:\/\/[^']+)'/);
      return {
        market: head?.[1] ?? "",
        currency: head?.[2] ?? "",
        price: price ? Number(price[1]) : NaN,
        url: url?.[1] ?? null,
        slug: head?.[3] ?? null,
      };
    });
}

describe.each(BATCHES)("price batch %s", (file) => {
  const sql = readFileSync(join(MIGRATIONS, file), "utf8");
  const list = rows(sql);

  it("has rows", () => {
    expect(list.length).toBeGreaterThan(0);
  });

  it("prices each market in its own currency", () => {
    for (const row of list) {
      expect(CURRENCY[row.market], row.market).toBeDefined();
      expect(row.currency, row.market).toBe(CURRENCY[row.market]);
    }
  });

  it("gives each market one price per item, above zero, with its source page", () => {
    const markets = list.map((row) => `${row.market}:${row.slug ?? ""}`);
    expect(new Set(markets).size).toBe(markets.length);
    for (const row of list) {
      expect(row.price, row.market).toBeGreaterThan(0);
      expect(row.url, row.market).toMatch(/^https:\/\//);
    }
  });

  it("stores every figure unverified and never overwrites a market's price", () => {
    expect(sql).toContain("'unverified'");
    expect(sql).toMatch(
      /where not exists \(\s*select 1 from estimation_prices p/,
    );
  });

  it("has a rollback that deletes exactly the rows it tagged", () => {
    const tag = sql.match(/'([^']+\(\d{14}\)\.)'/)?.[1];
    expect(tag).toBeDefined();
    const rollback = readFileSync(
      join(ROLLBACKS, file.replace(/\.sql$/, "_rollback.sql")),
      "utf8",
    );
    expect(rollback).toContain(`where notes = '${tag}'`);
  });
});

describe.each(TIMBER_BATCHES)("timber batch %s", (file) => {
  const sql = readFileSync(join(MIGRATIONS, file), "utf8");
  const rollback = readFileSync(
    join(ROLLBACKS, file.replace(/\.sql$/, "_rollback.sql")),
    "utf8",
  );
  const list = rows(sql);
  const SECTIONS = new Set([
    "timber-50x75-per-m",
    "timber-per-m",
    "timber-50x150-per-m",
    "timber-50x175-per-m",
    "timber-50x200-per-m",
    "timber-50x225-per-m",
    "timber-75x200-per-m",
    "timber-75x225-per-m",
  ]);

  it("prices only the roof take-off's timber sections", () => {
    for (const row of list) expect(SECTIONS.has(row.slug ?? ""), row.slug ?? "").toBe(true);
  });

  it("switches off only the exchange-rate placeholder, and before inserting", () => {
    const update = sql.indexOf("update estimation_prices");
    expect(update).toBeGreaterThan(-1);
    expect(update).toBeLessThan(sql.indexOf("insert into estimation_prices"));
    const clause = sql.slice(update, sql.indexOf(";", update));
    expect(clause).toContain("set is_active = false");
    expect(clause).toContain("m.slug = 'timber-per-m'");
    expect(clause).toContain("like 'FX reference from the live NG book%'");
    expect(sql).not.toMatch(/delete from estimation_prices/);
  });

  it("limits the switch-off to markets the batch gives a real 50 x 100 price", () => {
    const clause = sql.slice(sql.indexOf("update estimation_prices"));
    const named = [...(clause.match(/p\.market in \(([^)]*)\)/)?.[1] ?? "").matchAll(/'([A-Z]{2})'/g)]
      .map((m) => m[1])
      .sort();
    const replaced = [...new Set(list.filter((r) => r.slug === "timber-per-m").map((r) => r.market))].sort();
    expect(named).toEqual(replaced);
  });

  it("rolls back by switching the placeholder on again where nothing else is active", () => {
    expect(rollback).toContain("set is_active = true");
    expect(rollback).toContain("like 'FX reference from the live NG book%'");
    expect(rollback.indexOf("delete from estimation_prices")).toBeLessThan(
      rollback.indexOf("set is_active = true"),
    );
  });
});

/** Roofing sheet batches: each replaces the FX sheet placeholder in its own markets. */
const SHEET_BATCHES = BATCHES.filter((f) => f.includes("_roofing_sheet_prices_batch"));

describe.each(SHEET_BATCHES)("roofing sheet batch %s", (file) => {
  const sql = readFileSync(join(MIGRATIONS, file), "utf8");
  const rollback = readFileSync(
    join(ROLLBACKS, file.replace(/\.sql$/, "_rollback.sql")),
    "utf8",
  );
  const list = rows(sql);
  const marketsIn = (text: string) =>
    [...(text.match(/p\.market in \(([^)]*)\)/)?.[1] ?? "").matchAll(/'([A-Z]{2})'/g)]
      .map((m) => m[1])
      .sort();
  const priced = [...new Set(list.map((r) => r.market))].sort();

  it("switches off the sheet placeholder only where it adds a real price, before inserting", () => {
    const update = sql.indexOf("update estimation_prices");
    expect(update).toBeGreaterThan(-1);
    expect(update).toBeLessThan(sql.indexOf("insert into estimation_prices"));
    expect(sql).toContain("m.slug = 'roofing-sheet-per-piece'");
    expect(sql).not.toMatch(/delete from estimation_prices/);
    expect(marketsIn(sql)).toEqual(priced);
  });

  it("stores the 1.5 m2 reference panel and the per-m2 price from the same capture", () => {
    expect(sql).toContain("round(per_m2 * 1.5, 2)");
    expect(sql).toContain("'roofing-sheet-per-piece'");
    expect(sql).toContain("'roofing-sheet-per-m2'");
  });

  it("keeps each per-m2 figure in a plausible range for its currency", () => {
    // A slip of a decimal point would put a sheet at 10x or 1/10 of its price.
    const NG_REF_USD_PER_M2 = { min: 3, max: 60 };
    const USD: Record<string, number> = {
      EUR: 1.08, GBP: 1.27, USD: 1, CAD: 0.73, AUD: 0.66, NZD: 0.6, SEK: 0.095, NOK: 0.093,
      DKK: 0.145, PLN: 0.25, CHF: 1.13, ZAR: 0.054, KES: 0.0077, INR: 0.012, BRL: 0.18,
      MXN: 0.055, AED: 0.27, SAR: 0.27, JPY: 0.0067, KRW: 0.00072, CNY: 0.14, SGD: 0.74,
      MYR: 0.22, THB: 0.029, IDR: 0.000063, PHP: 0.017, PKR: 0.0036, EGP: 0.02, TRY: 0.029,
      GHS: 0.065, TZS: 0.00038, NGN: 0.00065,
    };
    for (const row of list) {
      const usd = row.price * (USD[row.currency] ?? NaN);
      expect(usd, `${row.market} ${row.price} ${row.currency}`).toBeGreaterThan(NG_REF_USD_PER_M2.min);
      expect(usd, `${row.market} ${row.price} ${row.currency}`).toBeLessThan(NG_REF_USD_PER_M2.max);
    }
  });

  it("rolls back in exactly the markets it switched off, after deleting its rows", () => {
    expect(marketsIn(rollback)).toEqual(priced);
    expect(rollback).toContain("set is_active = true");
    expect(rollback.indexOf("delete from estimation_prices")).toBeLessThan(
      rollback.indexOf("set is_active = true"),
    );
  });
});

describe("roofing sheet batches together", () => {
  it("never price the same market twice", () => {
    const seen = new Map<string, string>();
    for (const file of SHEET_BATCHES) {
      for (const row of rows(readFileSync(join(MIGRATIONS, file), "utf8"))) {
        expect(seen.get(row.market), `${row.market} in ${file}`).toBeUndefined();
        seen.set(row.market, file);
      }
    }
  });
});

describe("price batch list", () => {
  it("names only migrations that exist", () => {
    const present = new Set(readdirSync(MIGRATIONS));
    for (const file of BATCHES) expect(present.has(file), file).toBe(true);
  });
});
