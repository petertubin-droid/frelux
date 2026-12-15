/**
 * Pure decision logic for the price scan: which market a row belongs to, how a
 * row is classified, what a fetched price means against the current one, and
 * which writes a run may make. No network and no file system here, so every
 * rule that can move a live price is unit tested
 * (src/lib/pricing/price-scan-plan.test.ts).
 */

// Market currency map, straight from the market registry the UI uses.
export const MARKET_CURRENCY = {
  NG: "NGN", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", DE: "EUR", FR: "EUR",
  IT: "EUR", ES: "EUR", PT: "EUR", IE: "EUR", NL: "EUR", BE: "EUR", AT: "EUR",
  IN: "INR", GH: "GHS", KE: "KES", ZA: "ZAR", AE: "AED", SA: "SAR", BR: "BRL",
  MX: "MXN", CN: "CNY", JP: "JPY", KR: "KRW", ID: "IDR", PH: "PHP", TH: "THB",
  MY: "MYR", SG: "SGD", PK: "PKR", EG: "EGP", TR: "TRY", PL: "PLN", SE: "SEK",
  DK: "DKK", NO: "NOK", FI: "EUR", CH: "CHF", NZ: "NZD", TZ: "TZS", ET: "ETB",
  CI: "XOF",
};

export const MAX_AGE_DAYS = 45;
/** Reject a fetched price more than 40% away from the current one. */
export const SANE_BAND = 0.4;
/** A move under half a percent is the same price, re-confirmed. */
export const UNCHANGED_BAND = 0.005;
export const MIN_MATCH_SCORE = 0.8;
/** Hard ceiling on price writes per run, so a bad feed cannot reprice a book. */
export const DEFAULT_MAX_APPLY = 40;

const DAY_MS = 86_400_000;

/**
 * The market a price row belongs to. The `market` column wins. Before it, every
 * EUR row was filed under DE because DE is the first EUR market in the map,
 * which hid FR, IT, ES and NL inside the German count. A row with no market and
 * a shared currency stays under its currency code rather than a guessed country.
 */
export function marketOf(row) {
  if (row.market) return String(row.market).toUpperCase();
  const markets = Object.keys(MARKET_CURRENCY).filter(
    (m) => MARKET_CURRENCY[m] === row.currency,
  );
  return markets.length === 1 ? markets[0] : String(row.currency || "UNKNOWN");
}

/**
 * Provenance lives in two columns: the reference seed wrote the sentence into
 * notes, while reviewed corrections record their evidence in price_source. A
 * price is an FX reference if either still says so.
 */
export const isFxReference = (...fields) =>
  fields.some((f) => /fx reference/i.test(f || ""));

export function ageInDays(iso, now = Date.now()) {
  const t = new Date(iso || "1970-01-01").getTime();
  return Number.isFinite(t) ? Math.floor((now - t) / DAY_MS) : Infinity;
}

export function classifyRow(row, now = Date.now(), maxAgeDays = MAX_AGE_DAYS) {
  if (isFxReference(row.notes, row.price_source)) return "fx_reference";
  if (ageInDays(row.effective_date, now) > maxAgeDays) return "stale";
  return "local_verified";
}

export function summariseMarkets(rows, now = Date.now(), maxAgeDays = MAX_AGE_DAYS) {
  const byMarket = {};
  for (const row of rows) {
    const market = marketOf(row);
    byMarket[market] ??= { total: 0, local_verified: 0, fx_reference: 0, stale: 0 };
    byMarket[market].total += 1;
    byMarket[market][classifyRow(row, now, maxAgeDays)] += 1;
  }
  return byMarket;
}

/** A market is verified only when its prices are its own and fresh. */
export function isMarketVerified(c) {
  return c.total >= 3 && c.fx_reference / c.total < 0.25 && c.stale / c.total < 0.25;
}

/** Sorted by market so the committed file only changes when a number does. */
export function verificationVerdict(byMarket, scannedAt, maxAgeDays = MAX_AGE_DAYS) {
  return {
    scanned_at: scannedAt,
    max_age_days: maxAgeDays,
    markets: Object.fromEntries(
      Object.entries(byMarket)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([market, c]) => [market, { ...c, verified: isMarketVerified(c) }]),
    ),
  };
}

/**
 * Relative move from the current price. Null when there is no usable current
 * price: the old code divided by null and produced Infinity, so every benchmark
 * (a material with no price yet) was rejected as out of band and the "first
 * price" path could never write anything.
 */
export function computeDrift(fetched, current) {
  if (!(Number(current) > 0) || !(Number(fetched) > 0)) return null;
  return Math.abs(fetched - current) / current;
}

export function evaluatePrice(fetched, current) {
  if (!(Number(fetched) > 0)) return { status: "unparsed", drift: null };
  const drift = computeDrift(fetched, current);
  if (drift === null) return { status: "first_price", drift: null };
  if (drift <= UNCHANGED_BAND) return { status: "unchanged", drift };
  if (drift <= SANE_BAND) return { status: "candidate", drift };
  return { status: "out_of_band", drift };
}

const WRITABLE = new Set(["candidate", "first_price", "unchanged"]);

const lowerMedian = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
};

/**
 * One decision per material and market. Several retailers can match the same
 * material, and the old apply loop wrote every one of them as a new active
 * price. Here the losers are marked `duplicate` and only the winner can write:
 *   - a re-confirmation (unchanged) beats a change, because a shop agreeing
 *     with the book is stronger evidence than another shop disagreeing;
 *   - among changes, the smallest move wins;
 *   - among first prices, the lower-median retailer price wins.
 */
export function resolveDuplicates(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!WRITABLE.has(row.status)) continue;
    const key = `${row.ref_id}|${row.market}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const winners = new Set();
  for (const group of groups.values()) {
    const unchanged = group.filter((r) => r.status === "unchanged");
    const changes = group.filter((r) => r.status === "candidate");
    const firsts = group.filter((r) => r.status === "first_price");
    let winner;
    if (unchanged.length) winner = unchanged[0];
    else if (changes.length) winner = [...changes].sort((a, b) => a.drift - b.drift)[0];
    else {
      const median = lowerMedian(firsts.map((r) => r.fetched_price));
      winner = firsts.find((r) => r.fetched_price === median);
    }
    winners.add(winner);
  }
  return rows.map((row) =>
    WRITABLE.has(row.status) && !winners.has(row) ? { ...row, status: "duplicate" } : row,
  );
}

/**
 * Turns resolved rows into the writes a run may make. Only a verified source
 * may write. Changes and first prices count against `maxApply`; anything past
 * the ceiling is reported as `deferred` and picked up by the next run.
 * Re-confirmations only refresh the date on the existing row, so they are not
 * capped: they never move a price.
 */
export function planWrites(rows, { maxApply = DEFAULT_MAX_APPLY } = {}) {
  const writes = [];
  const confirms = [];
  const decided = rows.map((row) => {
    if (!WRITABLE.has(row.status)) return row;
    if (row.source_verified !== true) return { ...row, status: "unverified_source" };
    if (row.status === "unchanged") {
      if (row.current_id) confirms.push(row);
      return row;
    }
    if (writes.length >= maxApply) return { ...row, status: "deferred" };
    writes.push(row);
    return row;
  });
  return { rows: decided, writes, confirms };
}

/** The new price row for one write. */
export function writePayload(row, today) {
  const was = row.current_price == null ? "no previous price" : `was ${row.current_price}`;
  return {
    price_type: "material",
    ref_id: row.ref_id,
    price: row.fetched_price,
    currency: row.currency,
    market: row.market,
    effective_date: today,
    source_url: row.url,
    notes: `Price scan ${today}: ${row.retailer} "${row.product}" (${was}).`,
    price_source: `Automated price scan ${today}: ${row.retailer}, ${row.url}, read live.`,
    is_active: true,
  };
}

/** The patch that re-dates an existing row a retailer has just confirmed. */
export function confirmPayload(row, today) {
  return {
    effective_date: today,
    notes: `Confirmed by price scan ${today}: ${row.retailer} "${row.product}" at ${row.fetched_price}.`,
    price_source: `Automated price scan ${today}: confirmed at ${row.retailer}, ${row.url}.`,
  };
}
