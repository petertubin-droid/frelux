/**
 * The price announcement a scan publishes.
 *
 * When the scanner writes a new material price, the site says so on the notice
 * strip for two days: a price that moves silently is the one thing a buyer
 * cannot forgive. This module owns the window and the wording so the script
 * that publishes the notice, the strip that shows it and the prerender that
 * bakes it into the HTML all agree on what "48 hours" and "updated prices"
 * mean.
 *
 * The message is built from the applied changes only. A scan that found nothing
 * publishes nothing, because a notice claiming movement that did not happen is
 * worse than silence.
 */

/** How long a price announcement stays on the strip. */
export const PRICE_NOTICE_WINDOW_HOURS = 48;

export interface PriceUpdate {
  market: string;
  /** Material slug, e.g. cement-per-bag. */
  material: string;
  currency: string;
  /** The price the book held before the scan. */
  from: number;
  /** The price the scan recorded. */
  to: number;
  retailer?: string;
}

export interface ComposedPriceNotice {
  message: string;
  count: number;
  markets: string[];
  /** Largest absolute percentage move in the batch, for sorting and tests. */
  biggestMovePct: number;
}

const money = (value: number, currency: string) => {
  // A price with cents keeps both decimals, so 15.5 reads as 15.50 rather than
  // looking like a different number next to 12.99.
  const cents = Math.round(value * 100) % 100 !== 0;
  const text = value.toLocaleString("en-GB", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${text} ${currency}`;
};

const dayLabel = (now: Date) =>
  now.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

/**
 * Turn applied price changes into one line of strip copy.
 *
 * Returns null when nothing was applied. The five biggest moves are named and
 * the rest are counted, so a big scan cannot push the strip past a few lines of
 * readable text.
 */
export function composePriceNotice(
  updates: PriceUpdate[],
  now: Date = new Date(),
  limit = 5,
): ComposedPriceNotice | null {
  const applied = (updates ?? []).filter(
    (u) =>
      u &&
      Number.isFinite(u.from) &&
      Number.isFinite(u.to) &&
      u.from > 0 &&
      u.to > 0 &&
      u.currency,
  );
  if (applied.length === 0) return null;

  const markets = [...new Set(applied.map((u) => u.market))].sort();
  const moves = applied
    .map((u) => ({ ...u, movePct: Math.abs((u.to - u.from) / u.from) * 100 }))
    .sort((a, b) => b.movePct - a.movePct);

  const named = moves.slice(0, limit).map((u) => {
    const direction = u.to > u.from ? "+" : "";
    return `${u.market} ${u.material} ${money(u.from, u.currency)} to ${money(
      u.to,
      u.currency,
    )} (${direction}${u.movePct.toFixed(1)}%)`;
  });

  const remaining = moves.length - named.length;
  const head = `Prices updated ${dayLabel(now)}: ${applied.length} ${
    applied.length === 1 ? "material" : "materials"
  } across ${markets.length} ${markets.length === 1 ? "market" : "markets"} (${markets.join(
    ", ",
  )}).`;
  const tail =
    remaining > 0 ? ` And ${remaining} more in the price index.` : "";

  return {
    message: `${head} ${named.join("; ")}.${tail}`,
    count: applied.length,
    markets,
    biggestMovePct: moves[0].movePct,
  };
}

/**
 * Whether a price announcement is still inside its 48 hour window.
 *
 * A missing timestamp counts as fresh, because the setting predates the column:
 * an operator who typed a price line by hand should see it rather than have it
 * silently dropped.
 */
export function isPriceNoticeFresh(
  at: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!at) return true;
  const stamped = new Date(at).getTime();
  if (Number.isNaN(stamped)) return true;
  return now.getTime() - stamped < PRICE_NOTICE_WINDOW_HOURS * 3600_000;
}

/** When a notice published now stops showing. */
export function priceNoticeExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + PRICE_NOTICE_WINDOW_HOURS * 3600_000);
}
