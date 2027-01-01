import {
  BUNDLED_PRICE_BOOK,
  BUNDLED_PRICED_MARKETS,
} from "@/lib/international/bundled-price-books";
import { buildPriceStrip } from "@/lib/home/price-index-strip";
import { resolveCementBag } from "@/config/cement-bag";

/**
 * The cement price report: what one bag of cement costs in each market
 * FRELUX prices, from the same verified catalogue rows the price index and
 * the homepage strip read. It is the page written for other sites to cite, so
 * it only prints what a row can back:
 *
 *   - a row needs a named source. Rows the catalogue itself marks as an
 *     indicative band or unverified are left out, and listed as left out.
 *   - a row needs a bag mass: the one the source note states, else the one
 *     the product name states, else the market's configured standard bag
 *     (src/config/cement-bag.ts). The basis is printed with the row, so the
 *     price per kilogram is a division anyone can redo.
 *   - prices stay in the market's own currency. Nothing is converted, because
 *     the catalogue holds no dated exchange rate to convert with.
 *
 * The edition is named after the newest check date among the rows it prints,
 * never after today's date, so the page cannot claim a freshness it lacks.
 */

export const CEMENT_REPORT_PATH = "/cement-price-report";

export interface CementReportRow {
  market: string;
  country: string;
  product: string;
  /** Price of one bag, as recorded. */
  price: number;
  currency: string;
  /** Bag mass in kilograms. */
  bagKg: number;
  /** Where the bag mass comes from. */
  bagBasis: BagBasis;
  /** price / bagKg, rounded to 2 decimals. */
  pricePerKg: number;
  /** ISO date the price was checked. */
  verifiedAt: string;
  /** The catalogue's own source note. */
  source: string;
  /** A source address when the note carries one. */
  sourceUrl: string | null;
}

export type BagBasis = "source note" | "product name" | "market standard bag";

export type ExclusionReason = "no cement row" | "indicative or unverified" | "bag mass not stated";

export interface CementReport {
  /** "YYYY-MM" of the newest check date printed. */
  edition: string;
  oldestCheck: string;
  newestCheck: string;
  rows: CementReportRow[];
  excluded: Array<{ market: string; country: string; reason: ExclusionReason }>;
}

const INDICATIVE = /\bindicative\b|\bunverified\b|\badjustable\b/i;
const KG = /(\d+(?:\.\d+)?)\s*-?\s*kg\b/i;
const URL_RE = /https?:\/\/[^\s)]+/;

/**
 * The one bag mass a text states, or null. A text naming several masses
 * ("50 kg, 25 kg or 94 lb") states none, because it does not say which bag
 * the price is for.
 */
export function readBagKg(text: string | null | undefined): number | null {
  const masses = new Set(
    [...String(text ?? "").matchAll(new RegExp(KG.source, "gi"))].map((m) => Number(m[1])),
  );
  if (masses.size !== 1 || /\blb\b/i.test(String(text))) return null;
  const [kg] = [...masses];
  return kg > 0 && kg <= 100 ? kg : null;
}

/** Bag mass and its basis: source note, then product name, then the market's standard bag. */
export function resolveReportBag(
  market: string,
  productName: string | null | undefined,
  source: string | null | undefined,
): { bagKg: number; bagBasis: BagBasis } | null {
  const fromSource = readBagKg(source);
  if (fromSource) return { bagKg: fromSource, bagBasis: "source note" };
  const fromName = readBagKg(productName);
  if (fromName) return { bagKg: fromName, bagBasis: "product name" };
  const standard = resolveCementBag(market);
  return standard.isMarketSpecific ? { bagKg: standard.bagKg, bagBasis: "market standard bag" } : null;
}

const REGION_NAMES = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    return null;
  }
})();

/** The catalogue's country name, or the English region name when it only has the code. */
export function reportCountryName(market: string, catalogueName: string): string {
  if (catalogueName && catalogueName.toUpperCase() !== market.toUpperCase()) return catalogueName;
  return REGION_NAMES?.of(market.toUpperCase()) ?? market;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function buildCementReport(markets: readonly string[] = BUNDLED_PRICED_MARKETS): CementReport {
  const rows: CementReportRow[] = [];
  const excluded: CementReport["excluded"] = [];

  for (const market of markets) {
    const strip = buildPriceStrip(market);
    const country = reportCountryName(market, strip.countryName);
    const cement = strip.materials.find((m) => m.label === "Cement");
    if (!cement) {
      excluded.push({ market, country, reason: "no cement row" });
      continue;
    }
    const entry = BUNDLED_PRICE_BOOK[cement.slug];
    const source = cement.source ?? "";
    if (!source || INDICATIVE.test(source)) {
      excluded.push({ market, country, reason: "indicative or unverified" });
      continue;
    }
    const bag = resolveReportBag(market, entry?.name, source);
    if (!bag) {
      excluded.push({ market, country, reason: "bag mass not stated" });
      continue;
    }
    rows.push({
      market,
      country,
      product: entry?.name ?? "Cement",
      price: cement.price,
      currency: cement.currency,
      bagKg: bag.bagKg,
      bagBasis: bag.bagBasis,
      pricePerKg: round2(cement.price / bag.bagKg),
      verifiedAt: cement.verifiedAt,
      source,
      sourceUrl: URL_RE.exec(source)?.[0] ?? null,
    });
  }

  rows.sort((a, b) => a.country.localeCompare(b.country));
  excluded.sort((a, b) => a.country.localeCompare(b.country));
  const dates = rows.map((r) => r.verifiedAt).sort();
  const newest = dates[dates.length - 1] ?? "";
  return {
    edition: newest.slice(0, 7),
    oldestCheck: dates[0] ?? "",
    newestCheck: newest,
    rows,
    excluded,
  };
}

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** The table as CSV, one row per market, for journalists and researchers. */
export function cementReportCsv(report: CementReport): string {
  const header = ["country", "market", "product", "bag_kg", "bag_kg_basis", "price", "currency", "price_per_kg", "checked_on", "source"];
  const lines = report.rows.map((r) =>
    [r.country, r.market, r.product, r.bagKg, r.bagBasis, r.price, r.currency, r.pricePerKg, r.verifiedAt, r.source].map(csvCell).join(","),
  );
  return [header.join(","), ...lines].join("\n") + "\n";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-12" → "December 2026". */
export function editionLabel(edition: string): string {
  const [y, m] = edition.split("-").map(Number);
  return y && m ? `${MONTHS[m - 1]} ${y}` : edition;
}

/** "2026-10-05" → "5 October 2026", without a time zone shift. */
export function formatCheckDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : iso;
}

/** The citation a writer can copy. */
export function cementReportCitation(report: CementReport, siteUrl = "https://freluxtools.com"): string {
  return `FRELUX, "Cement price report, ${editionLabel(report.edition)}", ${siteUrl}${CEMENT_REPORT_PATH}/`;
}

/** Title and description, shared by the page and the prerender. */
export function cementReportMeta(report: CementReport) {
  return {
    title: `Cement Prices by Country: ${editionLabel(report.edition)} | FRELUX`,
    description: `What a bag of cement costs in ${report.rows.length} countries, in local currency and per kg, each with its retailer and check date. Free to cite, with CSV.`,
  };
}

const esc = (value: string | number) =>
  String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/**
 * The report as plain HTML for crawlers and readers without JavaScript. The
 * React page prints the same rows; a test keeps the two in step.
 */
export function cementReportHtml(report: CementReport): string {
  const rows = report.rows
    .map(
      (r) =>
        `<tr><th scope="row">${esc(r.country)}</th><td>${esc(r.product)}</td><td>${esc(num(r.bagKg))} kg</td><td>${esc(r.currency)} ${esc(num(r.price))}</td><td>${esc(r.currency)} ${esc(num(r.pricePerKg))}</td><td>${esc(formatCheckDate(r.verifiedAt))}</td><td>${esc(r.source)}</td></tr>`,
    )
    .join("");
  const left = report.excluded.map((e) => `${esc(e.country)} (${esc(e.reason)})`).join(", ");
  return (
    `<h1>Cement prices by country: ${esc(editionLabel(report.edition))} report</h1>` +
    `<p>What one bag of cement costs in ${report.rows.length} countries, in each country's own currency and per kilogram. Prices were checked between ${esc(formatCheckDate(report.oldestCheck))} and ${esc(formatCheckDate(report.newestCheck))}, and each row names its retailer or survey.</p>` +
    `<table><caption>Retail price of a bag of cement by country</caption><thead><tr><th scope="col">Country</th><th scope="col">Product</th><th scope="col">Bag</th><th scope="col">Price per bag</th><th scope="col">Price per kg</th><th scope="col">Checked</th><th scope="col">Source</th></tr></thead><tbody>${rows}</tbody></table>` +
    `<h2>How these prices were gathered</h2><p>Every figure is a retail price from the FRELUX production catalogue, with the retailer or survey it was read from and the day it was checked. Rows the catalogue marks as an indicative band or unverified are left out. Prices are not converted between currencies. The bag size comes from the source note, then the product name, then the country's standard bag, and the price per kilogram is the bag price divided by that size.</p>` +
    (left ? `<p>Not in this edition: ${left}.</p>` : "") +
    `<h2>Cite this report</h2><p>${esc(cementReportCitation(report))}</p>` +
    `<p><a href="/material-price-index/">Full material price index by city</a> · <a href="/masonry-calculator">Block and cement calculator</a></p>`
  );
}
