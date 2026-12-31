// =========================================================
// Shared currency presentation API (DUP-08 consolidation).
//
// ONE place decides how a monetary amount is *displayed*:
//   - symbol resolution from the verified DISPLAY_CURRENCIES metadata
//   - symbol/amount joining (space for multi-character symbols)
//   - decimal precision (0, 2, adaptive, or currency-native minor units)
//   - grouping + rounding via toLocaleString
//
// Conversion and arithmetic STAY in their authoritative layers:
//   - monetary conversion: src/lib/international/fx-display.ts
//     (formatByCode/formatWithSymbol never convert; conversion-aware
//      wrappers in lib/utils.ts call fx-display exactly once)
//   - minor/major unit math: src/lib/international/currency-units.ts
//
// Previously four page-local formatters and two library functions
// each carried their own copies of this logic.
// =========================================================

import { DISPLAY_CURRENCIES } from "./fx-display";
import { currencyMinorUnits } from "./currency-units";

/** Verified symbol metadata keyed by ISO code (NGN -> "₦", GHS -> "GH₵", ...). */
const CURRENCY_SYMBOLS: Record<string, string> = Object.fromEntries(
  DISPLAY_CURRENCIES.map((c) => [c.code, c.symbol]),
);

/**
 * Active UI language, set by LanguageProvider (i18n.tsx) so grouping and
 * decimal separators follow the visitor's chosen locale (i18n batch
 * 2026-10-23): a French visitor sees "₦1 250 000", a German visitor
 * "₦1.250.000". Null (tests, SSR, pre-hydration) keeps the previous
 * en-US default, so every existing call site and snapshot is unchanged
 * unless a language is actually active.
 */
let activeLocale: string | null = null;

/** Set by the i18n LanguageProvider; pass null to restore the default. */
export function setActiveCurrencyLocale(locale: string | null): void {
  activeLocale = locale && locale.trim() ? locale.trim() : null;
}

/** The locale amounts are shown in now, so typed amounts can be read the same way. */
export function activeNumberLocale(): string {
  return displayLocale();
}

/** The language the visitor chose, or null when none is active yet. */
export function activeLanguageLocale(): string | null {
  return activeLocale;
}

/** Grouping locale for display: explicit option > active UI language > en-US. */
function displayLocale(explicit?: string): string {
  return explicit ?? activeLocale ?? "en-US";
}

/** Decimal presentation modes. */
export type CurrencyDecimals = 0 | 2 | "auto" | "native";

/**
 * Currencies whose minor unit is a thousandth, for display only.
 *
 * The payments registry models 0 or 2 decimals because those are the currencies
 * the rails charge in, and KWD/BHD/OMR are not chargeable today. Presentation
 * still has to print the currency's real minor units, so a KWD figure is shown
 * as 12.500 rather than silently rounded to 12.50 (which reads as a different
 * amount to anyone reconciling in that currency). Payment maths is untouched.
 */
const THREE_DECIMAL_DISPLAY = new Set([
  "BHD",
  "IQD",
  "JOD",
  "KWD",
  "LYD",
  "OMR",
  "TND",
]);

export interface CurrencyFormatOptions {
  /**
   * - 0: whole amounts only ({0, 0})
   * - 2: always two decimals ({2, 2})
   * - "auto": trailing decimals up to 2 ({0, 2})
   * - "native": the currency's own minor units (JPY/KRW -> 0, others -> 2)
   * @default 0
   */
  decimals?: CurrencyDecimals;
  /** Locale used for grouping/rounding. @default "en-US" */
  locale?: string;
}

/** Verified symbol for a currency code, or null when unknown. */
export function getCurrencySymbol(code: string): string | null {
  return CURRENCY_SYMBOLS[String(code ?? "").toUpperCase()] ?? null;
}

/**
 * Symbol for display, falling back to the code itself ("USD 1,200") when the
 * currency has no known symbol. Never guesses a symbol from another market.
 */
export function currencySymbolOrCode(code: string): string {
  const trimmed = String(code ?? "").trim();
  if (!trimmed) return "";
  return getCurrencySymbol(trimmed) ?? trimmed.toUpperCase();
}

/** Multi-character symbols get a space between symbol and amount. */
function joinSymbol(symbol: string, formatted: string): string {
  return symbol.length === 1
    ? `${symbol}${formatted}`
    : `${symbol} ${formatted}`;
}

function decimalDigits(
  decimals: CurrencyDecimals,
  code: string,
): { min: number; max: number } {
  switch (decimals) {
    case 0:
      return { min: 0, max: 0 };
    case 2:
      return { min: 2, max: 2 };
    case "auto":
      return { min: 0, max: 2 };
    case "native": {
      if (THREE_DECIMAL_DISPLAY.has(code)) return { min: 3, max: 3 };
      const units = currencyMinorUnits(code);
      return { min: units, max: units };
    }
  }
}

/** Invalid input never renders as "NaN": it renders as zero. */
function safeAmount(amount: number): number {
  return typeof amount === "number" && !isNaN(amount) ? amount : 0;
}

/**
 * Format a monetary amount with a currency CODE (NGN, USD, GHS, ...).
 * A blank code renders as ISO "XXX" (no currency) — never a market default.
 * The symbol is resolved from the verified currency metadata; unknown
 * codes fall back to the raw code as the symbol (e.g. "XYZ 1,234"),
 * never a guessed symbol.
 */
export function formatByCode(
  amount: number,
  code: string = "XXX",
  options: CurrencyFormatOptions = {},
): string {
  // Blank/missing codes are a data error: render the ISO 4217 "no
  // currency" code (XXX) rather than silently defaulting to any
  // single market's currency (i18n mandate: no NG fallback).
  const upper = String(code || "XXX").toUpperCase();
  const symbol = CURRENCY_SYMBOLS[upper] || upper;
  const { min, max } = decimalDigits(options.decimals ?? 0, upper);
  const formatted = safeAmount(amount).toLocaleString(
    displayLocale(options.locale),
    {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    },
  );
  return joinSymbol(symbol, formatted);
}

/**
 * Amount with the ISO code as its marker ("NGN 600,000.00").
 *
 * Accounting surfaces use the code rather than a symbol because a ledger mixes
 * currencies and "$" alone is ambiguous (USD, CAD, AUD, ...). Minor units follow
 * the currency unless the caller asks otherwise, so a reconciled figure is never
 * silently rounded to whole units.
 */
export function formatWithCode(
  amount: number,
  code: string = "XXX",
  options: CurrencyFormatOptions = {},
): string {
  const upper = String(code || "XXX").toUpperCase();
  const { min, max } = decimalDigits(options.decimals ?? "native", upper);
  const formatted = safeAmount(amount).toLocaleString(
    displayLocale(options.locale),
    { minimumFractionDigits: min, maximumFractionDigits: max },
  );
  return `${upper} ${formatted}`;
}

/**
 * Format a monetary amount with a caller-supplied SYMBOL ("₦", "$", "GH₵").
 * Symbol mode joins TIGHT (legacy market-page style: "GH₵1,234") and never
 * converts; use when the presentation layer already knows the symbol.
 * Otherwise prefer formatByCode (auto-spaced, metadata-resolved).
 */
export function formatWithSymbol(
  amount: number,
  // No market default: an unspecified currency renders as the US dollar,
  // which is the neutral international unit, never as naira.
  symbol: string = "$",
  options: CurrencyFormatOptions = {},
): string {
  // Zero decimals by default, as before: call sites that want minor units ask
  // for them. Only the fallback symbol changed, not the number.
  const { min, max } = decimalDigits(options.decimals ?? 0, "NGN");
  const formatted = safeAmount(amount).toLocaleString(
    displayLocale(options.locale),
    {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    },
  );
  return `${symbol || "$"}${formatted}`;
}
