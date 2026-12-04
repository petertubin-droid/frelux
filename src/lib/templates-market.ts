/**
 * Market × template SEO layer.
 *
 * Every curated template is globalized to all 32 FRELUX markets as a real,
 * crawlable page:
 *
 *   /market/<code>/templates            market template hub
 *   /market/<code>/templates/<slug>     market template detail
 *
 * These pages are not thin duplicates of /templates/<slug>: the title,
 * description, canonical and body copy are built from the market profile
 * (country, currency, unit system, local terminology), and the template
 * itself is adapted by templates-global (units + market wording). Each page
 * declares the full hreflang alternate set so Google can consolidate the
 * family instead of guessing.
 *
 * The generic /templates/<slug> page stays the x-default member.
 */
import { marketHreflang } from "../../scripts/lib/market-hreflang.mjs";
import type {
  MarketProfile,
  PreferredAreaUnit,
  PreferredLengthUnit,
  ResolvedMarketContext,
} from "@/types/international";
import {
  BUILTIN_MARKET_PROFILES,
  uiLocaleFor,
} from "@/lib/international/market-context";
import { SITE_URL } from "@/lib/seo";
import {
  marketTemplateCopy,
  marketTemplateTradeNames,
} from "@/lib/globalization/template-names";

export interface TemplateSeoSource {
  name: string;
  slug: string;
  type: string;
  description?: string | null;
  seoDescription?: string | null;
}

/**
 * Visible, active markets, in alphabetical country order.
 *
 * Order is a ranking signal as much as a visual one: whatever sits first in a
 * list that appears on every page is read as the site's home market. Sorting
 * by country name keeps the list complete and stable without promoting one
 * market above the rest. `sort_order` in the profile data stays as editorial
 * metadata; it no longer decides what a visitor or a crawler sees first.
 */
export function listTemplateMarkets(): MarketProfile[] {
  return BUILTIN_MARKET_PROFILES.filter(
    (p) => p.is_visible && p.status === "active",
  ).sort((a, b) => a.country_name.localeCompare(b.country_name, "en"));
}

/** Honest lookup: null for unknown markets, never a silent fallback. */
export function getTemplateMarketProfile(
  code?: string | null,
): MarketProfile | null {
  if (!code) return null;
  const upper = code.toUpperCase();
  return listTemplateMarkets().find((p) => p.country_code === upper) ?? null;
}

/** Build the resolved context the calculators and template layer expect. */
export function resolveTemplateMarketContext(
  profile: MarketProfile,
): ResolvedMarketContext {
  return {
    marketCode: profile.country_code,
    countryName: profile.country_name,
    currencyCode: profile.currency_code,
    currencySymbol: profile.currency_symbol,
    measurementSystem: profile.default_measurement_system,
    defaultLengthUnit: profile.default_length_unit as PreferredLengthUnit,
    defaultAreaUnit: profile.default_area_unit as PreferredAreaUnit,
    supportedLengthUnits:
      profile.supported_length_units as PreferredLengthUnit[],
    supportedAreaUnits: profile.supported_area_units as PreferredAreaUnit[],
    defaultLanguage: profile.default_language,
    uiLocale: uiLocaleFor(profile.default_language),
    localTerminology: profile.local_terminology,
    status: profile.status,
    profileVersion: profile.profile_version,
  };
}

/**
 * Markets that get crawlable market-template pages.
 *
 * Publishing is a claim: these pages tell a reader (and a crawler) that FRELUX
 * prices this market locally. The eleven markets added commercially in
 * November 2026 (AT, BE, DK, FI, IE, MY, NO, PH, PK, PT, TH) carry a skeleton
 * price book of 8 to 24 lines, so their pages are withheld until the book is
 * real - thin generated pages are the pattern search engines treat as low
 * value, and AdSense approval depends on not shipping them.
 *
 * The set is derived from the built-in profiles, which are the markets with a
 * full local book; the readiness report names the rest and their depth.
 */
export const PUBLISHED_MARKET_CODES: readonly string[] = Object.freeze(
  BUILTIN_MARKET_PROFILES.map((p) => p.country_code),
);

export function marketTemplatesPath(code: string): string {
  return `/market/${code.toLowerCase()}/templates`;
}

export function marketTemplatePath(code: string, slug: string): string {
  return `/market/${code.toLowerCase()}/templates/${slug}`;
}

function unitWords(profile: MarketProfile): string {
  switch (profile.default_measurement_system) {
    case "imperial":
      return "feet and inches";
    case "metric":
      return "metres";
    default:
      return "metres or feet";
  }
}

/** The full hreflang alternate set for one template across all markets. */
export function templateMarketAlternates(
  slug: string,
): { hreflang: string; href: string }[] {
  const alternates = listTemplateMarkets().map((p) => ({
    hreflang: marketHreflang(p.country_code),
    href: `${SITE_URL}${marketTemplatePath(p.country_code, slug)}/`,
  }));
  alternates.push({
    hreflang: "x-default",
    href: `${SITE_URL}/templates/${slug}/`,
  });
  return alternates;
}

export function buildMarketTemplateSeo(
  template: TemplateSeoSource,
  profile: MarketProfile,
): {
  title: string;
  description: string;
  canonicalPath: string;
  alternates: { hreflang: string; href: string }[];
} {
  const country = profile.country_name;
  // The slug is the indexed identity and never changes; the words do. A US
  // visitor gets the trade they would search for, not the Nigerian one.
  const local = marketTemplateCopy(template, profile.country_code);
  const source =
    template.seoDescription ||
    local.description ||
    template.description ||
    `${local.name} project`;
  const trimmed = source.trim().replace(/\s+/g, " ");
  const why = trimmed.length > 96 ? `${trimmed.slice(0, 93)}...` : trimmed;

  return {
    title: `${local.name} Template for ${country} (${profile.currency_code}) | FRELUX`,
    description:
      `Run the ${local.name} template in ${country}: ${why} ` +
      `Quantities in ${unitWords(profile)} and costs in ${profile.currency_code}, ` +
      `priced from live ${country} material prices.`,
    canonicalPath: marketTemplatePath(profile.country_code, template.slug),
    alternates: templateMarketAlternates(template.slug),
  };
}

export function buildMarketTemplatesHubSeo(profile: MarketProfile): {
  title: string;
  description: string;
  canonicalPath: string;
  alternates: { hreflang: string; href: string }[];
} {
  const country = profile.country_name;
  const names = marketTemplateTradeNames(profile.country_code);
  const tradeList = `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  const alternates = listTemplateMarkets().map((p) => ({
    hreflang: marketHreflang(p.country_code),
    href: `${SITE_URL}${marketTemplatesPath(p.country_code)}/`,
  }));
  alternates.push({ hreflang: "x-default", href: `${SITE_URL}/templates/` });

  return {
    title: `Construction Estimate Templates for ${country} | FRELUX`,
    description:
      `Pre-configured ${tradeList} estimate templates ` +
      `for ${country}. Each template opens the calculator with ${unitWords(profile)} ` +
      `dimensions and ${profile.currency_code} cost estimates from live local prices.`,
    canonicalPath: marketTemplatesPath(profile.country_code),
    alternates,
  };
}
