import { COUNTRY_OPTIONS } from "@/lib/international/countries";

const MARKET_CURRENCY: Record<string, string> = Object.fromEntries(
  COUNTRY_OPTIONS.flatMap((group) => group.countries).map((c) => [
    c.code,
    c.currency,
  ]),
);

/**
 * The supplier's own market currency. Listings and delivery fees used to be
 * NGN in Nigeria and USD everywhere else, so a Ghana supplier's cedi prices
 * were stored and shown as dollars.
 */
export function supplierCurrency(marketCode: string): string {
  const code =
    marketCode.toUpperCase() === "UK" ? "GB" : marketCode.toUpperCase();
  return MARKET_CURRENCY[code] ?? "USD";
}
