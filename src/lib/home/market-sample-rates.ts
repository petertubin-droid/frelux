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

/** Both views of one market's book: the material slugs themselves, and the
 *  trade roles the engines already map to a market's own product. */
interface MarketBook {
  slugs: Record<string, SampleRate>;
  roles: Record<string, SampleRate>;
}

const cache = new Map<string, MarketBook>();
const inflight = new Map<string, Promise<MarketBook>>();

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

async function fetchMarketBook(marketCode: string): Promise<MarketBook> {
  const market = (marketCode || "NG").toUpperCase();
  const cached = cache.get(market);
  if (cached) return cached;
  const running = inflight.get(market);
  if (running) return running;

  const request = (async () => {
    const slugs: Record<string, SampleRate> = {};
    const roles: Record<string, SampleRate> = {};
    // Every row, plain or branded, because a role names one exact product: the
    // US stud role points at us-stud-2x4x8, which carries a brand.
    const everySlug = new Map<string, SampleRate>();
    // The market's own currency, so a role that points at another country's
    // product cannot price this market's sample in the wrong money.
    const currencyCount = new Map<string, number>();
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
        const price = priceOf(row);
        if (price === null) continue;
        const rate: SampleRate = {
          p: price,
          c: row.currency ?? "NGN",
          v: (row.last_verified_at ?? "").slice(0, 10),
          s:
            row.verification_status === "verified"
              ? `${market} verified market price`
              : `${market} recorded market price`,
        };
        everySlug.set(row.material_slug, rate);
        const code = row.currency ?? "";
        if (code) currencyCount.set(code, (currencyCount.get(code) ?? 0) + 1);
        // Only the unvaried record describes the material the sample prices; a
        // branded or differently specified row is a different product.
        if ((row.brand ?? "") !== "" || (row.specification ?? "") !== "") {
          continue;
        }
        const existing = slugs[row.material_slug];
        // A verified row outranks an unverified one for the same material.
        const verified = row.verification_status === "verified";
        if (
          existing &&
          verified === false &&
          existing.s?.includes("verified")
        ) {
          continue;
        }
        slugs[row.material_slug] = {
          p: price,
          c: row.currency ?? "NGN",
          v: (row.last_verified_at ?? "").slice(0, 10),
          s: verified
            ? `${market} verified market price`
            : `${market} recorded market price`,
        };
      }

      // Trade roles: the engines already know that this market's stud is a
      // 2x4x8 at a named merchant, or that its primer is a named tin. The
      // homepage sample asks for the same roles, so it prices the same product
      // the calculators do instead of a slug no market stocks.
      const { data: roleData } = await supabase
        .from("market_material_roles")
        .select("role, material_slug")
        .eq("market", market)
        .eq("is_active", true)
        .limit(2000);
      for (const role of (roleData ?? []) as Array<{
        role: string | null;
        material_slug: string | null;
      }>) {
        if (!role.role || !role.material_slug) continue;
        const rate = everySlug.get(role.material_slug);
        if (!rate) continue;
        const home = [...currencyCount.entries()].sort(
          (a, b) => b[1] - a[1],
        )[0]?.[0];
        if (home && rate.c !== home) continue;
        roles[role.role] = {
          ...rate,
          s: `${market} ${role.role} price, ${role.material_slug}`,
        };
      }
    } catch {
      // A missing or unreachable price book is not a reason to break the
      // homepage: the bundled book still answers.
    }
    const book: MarketBook = { slugs, roles };
    cache.set(market, book);
    inflight.delete(market);
    return book;
  })();

  inflight.set(market, request);
  return request;
}

/** The market's direct material rows, as the tests and callers expect them. */
export async function fetchMarketSampleRates(
  marketCode: string,
): Promise<Record<string, SampleRate>> {
  return (await fetchMarketBook(marketCode)).slugs;
}

/**
 * A resolver for the builder, or null when the market has no recorded rows.
 *
 * A key of the form `role:<role>` asks for a trade role, which resolves to the
 * market's own product. A plain key is read as a material slug first, then as a
 * role name, so a sample can ask for "timber-stud" and get the market's stud.
 */
export async function marketSampleResolver(
  marketCode: string,
): Promise<SampleRateResolver | null> {
  const book = await fetchMarketBook(marketCode);
  if (
    Object.keys(book.slugs).length === 0 &&
    Object.keys(book.roles).length === 0
  ) {
    return null;
  }
  return (key: string) => {
    if (key.startsWith("role:")) return book.roles[key.slice(5)] ?? null;
    return book.slugs[key] ?? book.roles[key] ?? null;
  };
}
