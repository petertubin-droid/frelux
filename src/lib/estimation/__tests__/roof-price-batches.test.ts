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
];

interface Row {
  market: string;
  currency: string;
  price: number;
  url: string | null;
}

function rows(sql: string): Row[] {
  const list = sql.slice(sql.indexOf("capture("), sql.indexOf("\ninsert into"));
  return list
    .split(/\n\s*\('/)
    .slice(1)
    .map((chunk) => {
      const head = chunk.match(/^([A-Z]{2})', '([A-Z]{3})'/);
      const price = chunk.match(/([\d.]+)::numeric/);
      const url = chunk.match(/'(https:\/\/[^']+)'/);
      return {
        market: head?.[1] ?? "",
        currency: head?.[2] ?? "",
        price: price ? Number(price[1]) : NaN,
        url: url?.[1] ?? null,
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

  it("gives each market one price, above zero, with its source page", () => {
    const markets = list.map((row) => row.market);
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

describe("price batch list", () => {
  it("names only migrations that exist", () => {
    const present = new Set(readdirSync(MIGRATIONS));
    for (const file of BATCHES) expect(present.has(file), file).toBe(true);
  });
});
