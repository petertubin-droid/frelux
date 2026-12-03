import {
  BUNDLED_BOOK_VERSION,
  BUNDLED_PRICE_BOOK,
  getBundledCategoryMaterials,
  getBundledPrice,
} from "@/lib/international/bundled-price-books";
import { getCountryName } from "@/lib/international/countries";
import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { getCountryCurrency } from "@/lib/international/countries";

/**
 * The six prices the homepage shows above the fold, for one market.
 *
 * This is the same bundled production catalogue the price index falls back to
 * (web-verified retail prices, each row carrying its retailer and the date it
 * was verified), read for the visitor's own market only. Nothing is converted
 * from another country's price and nothing is averaged: a market either has a
 * recorded price for a material or the card says so.
 *
 * The catalogue does not carry the same materials everywhere, so the strip asks
 * for a priority list and shows the ones the market actually prices. A market
 * with four priced headline materials shows four cards rather than six cards
 * with two blanks or two borrowed figures.
 */

export interface StripMaterial {
  /** Catalogue slug, so the card can link to that material's market page. */
  slug: string;
  /** What the card calls it, in the market's own trade language. */
  label: string;
  /** Sale basis as recorded, e.g. "50 kg bag". */
  unit: string;
  price: number;
  currency: string;
  /** ISO date the price was verified, straight from the catalogue row. */
  verifiedAt: string;
  /** Retailer the price came from, when the catalogue names one. */
  source: string | null;
}

export interface PriceStrip {
  market: string;
  countryName: string;
  currency: string;
  currencySymbol: string;
  bookVersion: string;
  materials: StripMaterial[];
  /** Headline materials this market's book does not price. */
  missing: string[];
}

interface StripSpec {
  /** Catalogue slug used first, where the market carries that exact row. */
  slug: string;
  /** Catalogue category to search when the slug is not in this market's book. */
  category: string;
  /** Name pattern that identifies the role inside the category. */
  match: RegExp;
  /** Names to skip, e.g. a ridge cap is not a roofing sheet. */
  skip?: RegExp;
  /** What the card calls it when the row's own name is a generic catalogue name. */
  label: string;
  /** Sale basis when the catalogue row does not carry one. */
  unit: string;
}

/**
 * The headline list, in the order the homepage shows them: the bag of cement
 * first because it is the unit every Nigerian buyer quotes, then the block, the
 * rod, the sheet, and the aggregates.
 *
 * Each role names a category and a pattern as well as a slug, because the book
 * does not use one slug worldwide: a UK visitor's cement is
 * "Blue Circle Mastercrete Cement (25kg)" and a US visitor's sand is a 50 lb
 * bag. The market's own row is used, with the market's own name and price, and
 * a market that carries no row for a role simply shows one card fewer.
 */
const HEADLINE: StripSpec[] = [
  {
    slug: "cement-per-bag",
    category: "cement",
    match: /cement/i,
    label: "Cement",
    unit: "per bag",
  },
  {
    slug: "block-per-piece",
    category: "masonry",
    match: /block|brick|masonry/i,
    label: "Block",
    unit: "per unit",
  },
  {
    slug: "rebar-12mm-per-length",
    category: "steel",
    match: /12\s?mm|\b12mm\b/i,
    skip: /wire/i,
    label: "Reinforcement bar, 12 mm",
    unit: "per length",
  },
  {
    slug: "roofing-sheet-per-piece",
    category: "roofing",
    match: /sheet|tile|slate/i,
    skip: /ridge|screw|fascia|gutter/i,
    label: "Roofing sheet",
    unit: "per sheet",
  },
  {
    slug: "sand-per-t",
    category: "aggregate",
    match: /sand/i,
    label: "Sharp sand",
    unit: "per load",
  },
  {
    slug: "granite-per-m3",
    category: "aggregate",
    match: /granite|gravel|ballast|chippings|aggregate/i,
    skip: /sand|hardcore|laterite/i,
    label: "Granite",
    unit: "per load",
  },
];

/** Six cards is the grid; a market with fewer priced materials shows fewer. */
const MAX_CARDS = 6;

/**
 * The market's own row for a role, when the book does not use the reference
 * slug in that country. The row keeps its own price, currency, date and source.
 */
function findInCategory(
  spec: StripSpec,
  market: string,
): {
  slug: string;
  name: string;
  price: number;
  currency: string;
  verifiedAt: string;
  source: string | null;
} | null {
  const rows = getBundledCategoryMaterials(spec.category, market);
  const row = rows.find(
    (candidate) =>
      spec.match.test(candidate.name) &&
      !(spec.skip && spec.skip.test(candidate.name)),
  );
  if (!row) return null;
  return {
    slug: row.slug,
    name: row.name,
    price: row.price.p,
    currency: row.price.c,
    verifiedAt: row.price.v,
    source: row.price.s ?? null,
  };
}

/**
 * The strip for one market, read from the bundled catalogue.
 *
 * Deterministic: the same market always produces the same strip, which is what
 * lets the prerenderer publish it and the page hydrate over the same figures.
 */
export function buildPriceStrip(marketCode: string): PriceStrip {
  const market = (marketCode || "NG").toUpperCase();
  const currency = getCountryCurrency(market) ?? "NGN";
  const currencySymbol = currencySymbolOrCode(currency);

  const materials: StripMaterial[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();

  for (const spec of HEADLINE) {
    if (materials.length >= MAX_CARDS) break;
    // Two roles can resolve to one catalogue row (sand has a per-tonne and a
    // per-m³ entry); the first that prices wins and is not repeated.
    if (seen.has(spec.label)) continue;

    const direct = getBundledPrice(spec.slug, market);
    const row = direct
      ? {
          slug: spec.slug,
          name: BUNDLED_PRICE_BOOK[spec.slug].name,
          price: direct.p,
          currency: direct.c,
          verifiedAt: direct.v,
          source: direct.s ?? null,
        }
      : findInCategory(spec, market);

    if (!row) {
      missing.push(spec.label);
      continue;
    }
    seen.add(spec.label);
    materials.push({
      slug: row.slug,
      label: spec.label,
      unit: spec.unit,
      price: row.price,
      currency: row.currency,
      verifiedAt: row.verifiedAt,
      source: row.source,
    });
  }

  return {
    market,
    countryName: getCountryName(market) ?? market,
    currency,
    currencySymbol,
    bookVersion: BUNDLED_BOOK_VERSION,
    materials,
    missing,
  };
}

/** The markets the strip can be built for: every market the book prices. */
export function stripMarkets(): string[] {
  const markets = new Set<string>();
  for (const material of Object.values(BUNDLED_PRICE_BOOK)) {
    for (const code of Object.keys(material.markets)) markets.add(code);
  }
  return Array.from(markets).sort();
}
