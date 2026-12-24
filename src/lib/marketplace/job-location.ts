/**
 * The countries a marketplace job can be filed under, and the currency its
 * budget is read in.
 *
 * The job form used to offer the 32-country product list plus "Other".
 * Visitors in the 11 FRELUX markets missing from that list (Austria, Belgium,
 * Denmark, Finland, Ireland, Malaysia, Norway, the Philippines, Pakistan,
 * Portugal, Thailand) opened on "Other", and "Other" was posted with no
 * country, so the column default (`location_country DEFAULT 'NG'`) filed the
 * job under Nigeria. Every market FRELUX runs in is now on the list, so a job
 * is always posted with the country it is in.
 */
import {
  ALL_43_MARKET_PROFILES,
  uiLocaleFor,
} from "@/lib/international/market-context";
import { canonicalMarketCode } from "@/lib/international/market-codes";

export interface JobCountry {
  code: string;
  name: string;
  currency: string;
}

export const JOB_COUNTRIES: readonly JobCountry[] = ALL_43_MARKET_PROFILES.map(
  (p) => ({
    code: p.country_code.toUpperCase(),
    name: p.country_name,
    currency: p.currency_code.toUpperCase(),
  }),
);

const BY_CODE = new Map(JOB_COUNTRIES.map((c) => [c.code, c]));

export function isJobCountry(code: string | null | undefined): boolean {
  return !!code && BY_CODE.has(canonicalMarketCode(code, ""));
}

/** The country a visitor's job opens on: their own market. */
export function jobCountryForMarket(
  marketCode: string | null | undefined,
): string {
  const code = canonicalMarketCode(marketCode, "NG");
  return BY_CODE.has(code) ? code : "NG";
}

/** The currency a job in this country is budgeted and bid in. */
export function jobCurrencyFor(code: string, fallback: string): string {
  return BY_CODE.get(canonicalMarketCode(code, ""))?.currency ?? fallback;
}

function displayNames(locale: string): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames([locale], { type: "region" });
  } catch {
    return null;
  }
}

/** Country names in the visitor's language, sorted for that language. */
export function jobCountryOptions(language: string): JobCountry[] {
  const locale = uiLocaleFor(language);
  const names = displayNames(locale);
  return JOB_COUNTRIES.map((c) => {
    let name = c.name;
    try {
      name = names?.of(c.code) || c.name;
    } catch {
      name = c.name;
    }
    return { ...c, name };
  }).sort((a, b) => a.name.localeCompare(b.name, locale));
}

export function jobCountryName(code: string, language: string): string {
  return (
    jobCountryOptions(language).find((c) => c.code === code)?.name ??
    BY_CODE.get(code)?.name ??
    code
  );
}
