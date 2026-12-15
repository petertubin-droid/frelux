import { resolveRebarStockLength } from "@/config/steel-stock";

/**
 * Small display rules for the Build-to-Roof screen, kept out of the page so
 * they can be tested on their own.
 */

/** The rebar stock length the market sells, as the screen prints it ("6.1 m"). */
export function rebarStockLabel(marketCode: string): string {
  return `${resolveRebarStockLength(marketCode).lengthM} m`;
}

/**
 * Currency for a document sent to the Document Studio. The estimate's prices
 * are in the selected market's currency, so the document must be too; naira is
 * only the fallback when the market has no currency code (audit item 36).
 */
export function studioCurrencyFor(market: { currencyCode?: string | null }): string {
  const code = (market.currencyCode ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : "NGN";
}
