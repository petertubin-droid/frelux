/**
 * Every recorded source URL, as a scan target.
 *
 * A price is only as good as the page it came from. The bundled book records a
 * source string beside each market price, and some of those strings carry the
 * URL the price was read from. Those URLs are the only prices on the site that
 * can be re-checked automatically, so they belong in the scanner and the
 * updater as targets rather than in a comment nobody re-reads.
 *
 * The registry is derived, never hand-listed: it reads the book, so a URL cannot
 * drift from the price it supports, and a row that gains a URL becomes scannable
 * with no second place to edit.
 *
 * The other half of the honesty is `unscannablePrices`: a row whose source is
 * prose ("UK merchants GBP16.16-GBP21.77 inc VAT, web survey") has no page to
 * fetch, and the index should say so instead of pretending the price refreshes
 * itself.
 */

import {
  BUNDLED_POP_MATERIALS,
  BUNDLED_PRICE_BOOK,
} from "./bundled-price-books";

export interface ScanSource {
  /** ISO market code the price belongs to. */
  market: string;
  materialSlug: string;
  materialName: string;
  /** The page the price was read from. */
  url: string;
  /** Date the price was observed, as recorded in the book. */
  observedAt: string;
  currency: string;
  /** The book's evidence grade for this price, e.g. "low" or "manual". */
  evidence: string | null;
  /** The full recorded source string, so the reader sees the context. */
  recordedSource: string;
}

export type PriceBook = typeof BUNDLED_PRICE_BOOK;

const URL_PATTERN = /https?:\/\/[^\s,;)"'<>]+/gi;

/** Every URL inside a recorded source string, punctuation trimmed. */
export function urlsInSource(source: string | null | undefined): string[] {
  if (!source) return [];
  const found = source.match(URL_PATTERN) ?? [];
  return found.map((url) => url.replace(/[.,;:]+$/, ""));
}

/**
 * The scan targets the book already implies, one per market, material and URL.
 *
 * A row that names the same page twice, or two rows that share a supplier page,
 * still produce separate targets: the scan result has to be applied to the price
 * of the material it supports.
 */
export function collectScanSources(
  book: PriceBook = BUNDLED_PRICE_BOOK,
): ScanSource[] {
  const sources: ScanSource[] = [];
  const seen = new Set<string>();
  for (const [materialSlug, material] of Object.entries(book)) {
    for (const [market, price] of Object.entries(material.markets ?? {})) {
      for (const url of urlsInSource(price.s)) {
        const key = `${market.toUpperCase()}|${materialSlug}|${url}`;
        if (seen.has(key)) continue;
        seen.add(key);
        sources.push({
          market: market.toUpperCase(),
          materialSlug,
          materialName: material.name,
          url,
          observedAt: price.v,
          currency: price.c,
          evidence: price.f,
          recordedSource: price.s ?? "",
        });
      }
    }
  }
  // The ceiling catalogue is a second book: one row per material per market,
  // with its source, date and evidence on the row rather than nested under a
  // market. A row seeded there carries the same obligation to be re-checkable.
  for (const row of BUNDLED_POP_MATERIALS) {
    const record = row as {
      id?: string;
      name?: string;
      market?: string;
      currency?: string;
      unitPrice?: number;
      source?: string;
      observedAt?: string;
      evidence?: string;
    };
    if (!record.name || !record.market) continue;
    if (!(Number(record.unitPrice ?? 0) > 0)) continue;
    for (const url of urlsInSource(record.source)) {
      const key = `${record.market.toUpperCase()}|${record.id ?? record.name}|${url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sources.push({
        market: record.market.toUpperCase(),
        materialSlug: record.id ?? record.name,
        materialName: record.name,
        url,
        observedAt: record.observedAt ?? "",
        currency: record.currency ?? "",
        evidence: record.evidence ?? null,
        recordedSource: record.source ?? "",
      });
    }
  }
  return sources.sort(
    (a, b) =>
      a.market.localeCompare(b.market) ||
      a.materialSlug.localeCompare(b.materialSlug),
  );
}

/** The targets for one market, which is what a market scan should fetch. */
export function scanSourcesForMarket(
  market: string,
  book: PriceBook = BUNDLED_PRICE_BOOK,
): ScanSource[] {
  const code = (market || "").trim().toUpperCase();
  if (!code) return [];
  return collectScanSources(book).filter((source) => source.market === code);
}

/** The targets for one material, across every market that recorded a URL. */
export function scanSourcesForMaterial(
  materialSlug: string,
  book: PriceBook = BUNDLED_PRICE_BOOK,
): ScanSource[] {
  return collectScanSources(book).filter(
    (source) => source.materialSlug === materialSlug,
  );
}

export interface UnscannablePrice {
  market: string;
  materialSlug: string;
  materialName: string;
  observedAt: string;
  reason: string;
}

/**
 * Priced rows with no page behind them.
 *
 * These are the prices the updater cannot refresh. They are not wrong for that,
 * but the index has to know which ones they are, because "priced and
 * re-checkable" and "priced from a survey note" are different claims.
 */
export function unscannablePrices(
  book: PriceBook = BUNDLED_PRICE_BOOK,
): UnscannablePrice[] {
  const rows: UnscannablePrice[] = [];
  for (const [materialSlug, material] of Object.entries(book)) {
    for (const [market, price] of Object.entries(material.markets ?? {})) {
      if (!(price.p > 0)) continue;
      if (urlsInSource(price.s).length > 0) continue;
      rows.push({
        market: market.toUpperCase(),
        materialSlug,
        materialName: material.name,
        observedAt: price.v,
        reason: price.s
          ? "source recorded without a URL: nothing for the updater to fetch"
          : "no source recorded: the price has no evidence to re-check",
      });
    }
  }
  return rows.sort(
    (a, b) =>
      a.market.localeCompare(b.market) ||
      a.materialSlug.localeCompare(b.materialSlug),
  );
}

export interface ScanSourceCoverage {
  markets: number;
  pricedRows: number;
  scannableRows: number;
  unscannableRows: number;
  /** Priced rows per market, and how many of them are re-checkable. */
  byMarket: Array<{
    market: string;
    priced: number;
    scannable: number;
    unscannable: number;
  }>;
}

/** One row per market: how much of its book the updater can actually refresh. */
export function scanSourceCoverage(
  book: PriceBook = BUNDLED_PRICE_BOOK,
): ScanSourceCoverage {
  const byMarket = new Map<string, { priced: number; scannable: number }>();
  for (const material of Object.values(book)) {
    for (const [market, price] of Object.entries(material.markets ?? {})) {
      if (!(price.p > 0)) continue;
      const code = market.toUpperCase();
      const row = byMarket.get(code) ?? { priced: 0, scannable: 0 };
      row.priced += 1;
      if (urlsInSource(price.s).length > 0) row.scannable += 1;
      byMarket.set(code, row);
    }
  }
  const rows = [...byMarket.entries()]
    .map(([market, row]) => ({
      market,
      priced: row.priced,
      scannable: row.scannable,
      unscannable: row.priced - row.scannable,
    }))
    .sort((a, b) => a.market.localeCompare(b.market));
  return {
    markets: rows.length,
    pricedRows: rows.reduce((sum, row) => sum + row.priced, 0),
    scannableRows: rows.reduce((sum, row) => sum + row.scannable, 0),
    unscannableRows: rows.reduce((sum, row) => sum + row.unscannable, 0),
    byMarket: rows,
  };
}
