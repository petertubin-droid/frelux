import { getSupabase } from "@/lib/supabase-lazy";
import type { SampleRate, SampleRateResolver } from "./bungalow-sample";

/**
 * The visitor's own market price book, read once per market.
 *
 * The bundled book carries a handful of prices per market, which is enough to
 * demonstrate a method but not enough to price a house in New York or Leeds.
 * The database holds the market's own rows, so the homepage sample asks for
 * those first and only falls back to the bundled figure when the market has no
 * recorded price for a material.
 */

const cache = new Map<string, Record<string, SampleRate>>();
const inflight = new Map<string, Promise<Record<string, SampleRate>>>();

interface Row {
  material_slug: string | null;
  currency: string | null;
  // Postgres numeric arrives as a string over PostgREST, so both are accepted.
  current_price: number | string | null;
  median_price: number | string | null;
  supplier_price: number | string | null;
  local_estimate: number | string | null;
  verification_status: string | null;
  last_verified_at: string | null;
  brand: string | null;
  specification: string | null;
  unit: string | null;
}

/** A usable positive price, or null. Numeric strings are read as numbers. */
function asPrice(value: number | string | null): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function priceOf(row: Row): number | null {
  const candidates = [
    row.current_price,
    row.median_price,
    row.supplier_price,
    row.local_estimate,
  ];
  for (const value of candidates) {
    const price = asPrice(value);
    if (price !== null) return price;
  }
  return null;
}

export async function fetchMarketSampleRates(
  marketCode: string,
): Promise<Record<string, SampleRate>> {
  const market = (marketCode || "NG").toUpperCase();
  const cached = cache.get(market);
  if (cached) return cached;
  const running = inflight.get(market);
  if (running) return running;

  const request = (async () => {
    const rates: Record<string, SampleRate> = {};
    try {
      const supabase = await getSupabase();
      const { data } = await supabase
        .from("market_material_prices")
        .select(
          "material_slug, currency, current_price, median_price, supplier_price, local_estimate, verification_status, last_verified_at, brand, specification, unit",
        )
        .eq("market", market)
        .limit(5000);
      for (const row of (data ?? []) as Row[]) {
        if (!row.material_slug) continue;
        // Only the unvaried record describes the material the sample prices; a
        // branded or differently specified row is a different product.
        if ((row.brand ?? "") !== "" || (row.specification ?? "") !== "") {
          continue;
        }
        const price = priceOf(row);
        if (price === null) continue;
        const existing = rates[row.material_slug];
        // A verified row outranks an unverified one for the same material.
        const verified = row.verification_status === "verified";
        if (
          existing &&
          verified === false &&
          existing.s?.includes("verified")
        ) {
          continue;
        }
        rates[row.material_slug] = {
          p: price,
          c: row.currency ?? "NGN",
          v: (row.last_verified_at ?? "").slice(0, 10),
          s: verified
            ? `${market} verified market price`
            : `${market} recorded market price`,
        };
      }
    } catch {
      // A missing or unreachable price book is not a reason to break the
      // homepage: the bundled book still answers.
    }
    cache.set(market, rates);
    inflight.delete(market);
    return rates;
  })();

  inflight.set(market, request);
  return request;
}

/** A resolver for the builder, or null when the market has no recorded rows. */
export async function marketSampleResolver(
  marketCode: string,
): Promise<SampleRateResolver | null> {
  const rates = await fetchMarketSampleRates(marketCode);
  if (Object.keys(rates).length === 0) return null;
  return (slug: string) => rates[slug] ?? null;
}
