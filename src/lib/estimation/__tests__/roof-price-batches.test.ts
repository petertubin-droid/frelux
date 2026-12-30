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

describe("price batch list", () => {
  it("names only migrations that exist", () => {
    const present = new Set(readdirSync(MIGRATIONS));
    for (const file of BATCHES) expect(present.has(file), file).toBe(true);
  });
});
