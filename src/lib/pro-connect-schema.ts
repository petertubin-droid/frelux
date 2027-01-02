import type {
  DbProLocation,
  DbProProfile,
  DbProService,
} from "@/types/pro-connect";
import { SITE_URL } from "@/lib/site-config";
import { hasProfilePhoto } from "@/lib/pro-profile-photo";

const MIN_BIO_LENGTH = 15;

function normalizeOrigin(origin?: string): string {
  return String(origin || SITE_URL).trim().replace(/\/+$/, "");
}

function safeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.href
      : undefined;
  } catch {
    return undefined;
  }
}

export interface ProSchemaOptions {
  services?: Array<Pick<DbProService, "name">>;
  locations?: Array<Pick<DbProLocation, "city" | "state" | "country">>;
  hasTrade?: boolean;
  hasArea?: boolean;
  siteUrl?: string;
}

/**
 * Mirrors the database anti-thin and opt-out rules so the page meta robots tag,
 * structured data, sitemap, and AI feed always agree.
 */
export function isProProfileIndexable(
  profile: Partial<DbProProfile> | null | undefined,
  opts: Pick<ProSchemaOptions, "services" | "locations" | "hasTrade" | "hasArea"> = {},
): boolean {
  if (!profile) return false;
  if (profile.is_listed !== true) return false;
  if (profile.verification_status !== "verified") return false;
  if (profile.allow_search_indexing === false) return false;
  if (profile.seo_indexable === false) return false;
  if (!profile.slug || !profile.slug.trim()) return false;

  const bio = String(profile.bio ?? "").trim();
  if (bio.length < MIN_BIO_LENGTH) return false;
  // A profile photo is part of the minimum (migration 20270102220000).
  if (!hasProfilePhoto(profile)) return false;

  const hasTrade =
    opts.hasTrade ??
    Boolean(profile.category_id || (opts.services && opts.services.length > 0));
  const hasArea =
    opts.hasArea ??
    Boolean(
      profile.service_area_text?.trim() ||
        (opts.locations && opts.locations.length > 0),
    );

  return hasTrade && hasArea;
}

/**
 * Privacy-safe ProfessionalService (LocalBusiness subtype) JSON-LD for an
 * eligible Pro Connect profile.
 *
 * Strictly omits personal phone numbers, WhatsApp numbers, private emails, NIN
 * numbers, exact street addresses, and internal user IDs. Only emits ratings
 * when real reviews exist (rating_count > 0 && rating_avg > 0).
 */
export function proProfileSchema(
  profile: Partial<DbProProfile> | null | undefined,
  opts: ProSchemaOptions = {},
): Record<string, unknown> | undefined {
  if (!isProProfileIndexable(profile, opts) || !profile) return undefined;

  const origin = normalizeOrigin(opts.siteUrl);
  const url = `${origin}/pro-connect/${encodeURIComponent(String(profile.slug))}/`;
  const name =
    profile.business_name?.trim() || profile.display_name?.trim() || "";
  if (!name) return undefined;

  const images = [
    safeHttpUrl(profile.profile_image_url),
    safeHttpUrl(profile.cover_image_url),
  ].filter((x): x is string => Boolean(x));

  const services = (opts.services ?? [])
    .map((s) => s.name?.trim())
    .filter((n): n is string => Boolean(n));

  const cleanAreaServed: Array<{
    "@type": "Place";
    name: string;
    address: Record<string, string>;
  }> = [];
  const seenAreas = new Set<string>();
  for (const loc of opts.locations ?? []) {
    const city = loc.city?.trim() || "";
    const state = loc.state?.trim() || "";
    const country = loc.country?.trim() || profile.country?.trim() || "";
    const label = [city, state, country].filter(Boolean).join(", ");
    if (!label || seenAreas.has(label.toLowerCase())) continue;
    seenAreas.add(label.toLowerCase());
    cleanAreaServed.push({
      "@type": "Place",
      name: label,
      address: {
        "@type": "PostalAddress",
        ...(city ? { addressLocality: city } : {}),
        ...(state ? { addressRegion: state } : {}),
        ...(country ? { addressCountry: country } : {}),
      },
    });
  }

  if (cleanAreaServed.length === 0 && profile.service_area_text?.trim()) {
    cleanAreaServed.push({
      "@type": "Place",
      name: profile.service_area_text.trim(),
      address: {
        "@type": "PostalAddress",
        ...(profile.country?.trim()
          ? { addressCountry: profile.country.trim() }
          : {}),
      },
    });
  }

  const ratingCount = Number(profile.rating_count ?? 0);
  const ratingAvg = Number(profile.rating_avg ?? 0);
  const hasRealRating =
    Number.isFinite(ratingCount) &&
    ratingCount > 0 &&
    Number.isFinite(ratingAvg) &&
    ratingAvg > 0;

  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name,
    description: redactContacts(String(profile.bio ?? "")),
    url,
    ...(images.length ? { image: images } : {}),
    ...(services.length ? { serviceType: services } : {}),
    ...(cleanAreaServed.length ? { areaServed: cleanAreaServed } : {}),
    ...(services.length
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: "Construction Services",
            itemListElement: services.map((svc) => ({
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: svc,
              },
            })),
          },
        }
      : {}),
    hasCredential: {
      "@type": "EducationalOccupationalCredential",
      name: "FRELUX Verified Professional",
    },
    ...(hasRealRating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: ratingAvg.toFixed(2),
            reviewCount: Math.round(ratingCount),
            bestRating: "5",
            worstRating: "1",
          },
        }
      : {}),
  };
}

const EMAIL_RE = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi;
const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/g;

/**
 * Phone numbers and e-mails a professional typed into free text are kept out
 * of structured data and meta tags (same rule as
 * scripts/lib/pro-connect-seo-page.mjs), so search results cannot be scraped
 * for them.
 */
export function redactContacts(text: string): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(EMAIL_RE, "[contact via FRELUX]")
    .replace(PHONE_RE, (m) =>
      m.replace(/\D/g, "").length >= 9 ? "[contact via FRELUX]" : m,
    );
}
