const SUPPORTED_FEED_FORMATS = new Set<string>(["json", "md", "xml"]);
const MIN_BIO_LENGTH = 15;

interface RawProProfileRow {
  id?: string | null;
  slug?: string | null;
  display_name?: string | null;
  business_name?: string | null;
  bio?: string | null;
  category_id?: string | null;
  years_experience?: number | null;
  availability?: string | null;
  verification_status?: string | null;
  is_listed?: boolean | null;
  allow_search_indexing?: boolean | null;
  seo_indexable?: boolean | null;
  service_area_text?: string | null;
  country?: string | null;
  profile_image_url?: string | null;
  rating_avg?: number | string | null;
  rating_count?: number | string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

interface RawCategoryRow {
  id?: string | null;
  name?: string | null;
  slug?: string | null;
}

interface RawServiceRow {
  id?: string | null;
  name?: string | null;
}

interface RawLocationRow {
  id?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  slug?: string | null;
}

interface RawProfileServiceLink {
  profile_id?: string | null;
  service_id?: string | null;
}

interface RawProfileLocationLink {
  profile_id?: string | null;
  location_id?: string | null;
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanText(val: unknown, maxLen = 500): string {
  const s = String(val ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 3).trimEnd()}...` : s;
}

function mdCell(val: unknown, maxLen = 280): string {
  return cleanText(val, maxLen)
    .replace(/\\/g, "\\\\")
    .replace(/\[/g, "(")
    .replace(/\]/g, ")")
    .replace(/\|/g, "/");
}

function safeIsoDate(ts: unknown): string | null {
  if (!ts || typeof ts !== "string") return null;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function safeRfcDate(ts: unknown): string | null {
  if (!ts || typeof ts !== "string") return null;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d.toUTCString();
}

function safeHttpUrl(u: unknown): string | null {
  if (typeof u !== "string") return null;
  const trimmed = u.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

async function safeJsonArray<T>(res: Response): Promise<T[]> {
  if (!res.ok) return [];
  try {
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Privacy-safe public directory feed for verified, complete, listed, opted-in
 * Pro Connect professionals.
 *
 * Strictly omits nin_number, phone_number, mobile_number, contact_phone,
 * personal emails, exact street addresses, and user_id.
 */
export async function handleProConnectFeed(params: {
  format: string;
  siteUrl: string;
  supabaseUrl: string;
  serviceKey: string;
  corsHeaders: Record<string, string>;
}): Promise<Response> {
  const { format, siteUrl, supabaseUrl, serviceKey, corsHeaders } = params;
  if (!SUPPORTED_FEED_FORMATS.has(format)) {
    return new Response(
      JSON.stringify({
        error: "Unsupported format",
        supported: [...SUPPORTED_FEED_FORMATS],
      }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };

  // Explicit non-PII select allowlist on pro_profiles.
  const [profilesRes, catsRes, svcsRes, locsRes, pSvcRes, pLocRes] = await Promise.all([
    fetch(
      `${supabaseUrl}/rest/v1/pro_profiles?select=id,slug,display_name,business_name,bio,category_id,years_experience,availability,verification_status,is_listed,allow_search_indexing,seo_indexable,service_area_text,country,profile_image_url,rating_avg,rating_count,updated_at,created_at&is_listed=eq.true&verification_status=eq.verified&seo_indexable=eq.true&allow_search_indexing=eq.true&order=updated_at.desc&limit=1000`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/pro_categories?select=id,name,slug&is_active=eq.true`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/pro_services?select=id,name&is_active=eq.true`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/pro_locations?select=id,city,state,country,slug&is_active=eq.true`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/pro_profile_services?select=profile_id,service_id`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/pro_profile_locations?select=profile_id,location_id`,
      { headers },
    ),
  ]);

  const rawProfiles = await safeJsonArray<RawProProfileRow>(profilesRes);
  const cats = await safeJsonArray<RawCategoryRow>(catsRes);
  const svcs = await safeJsonArray<RawServiceRow>(svcsRes);
  const locs = await safeJsonArray<RawLocationRow>(locsRes);
  const pSvcs = await safeJsonArray<RawProfileServiceLink>(pSvcRes);
  const pLocs = await safeJsonArray<RawProfileLocationLink>(pLocRes);

  const catById = new Map<string, RawCategoryRow>();
  for (const c of cats) if (c.id) catById.set(c.id, c);

  const svcById = new Map<string, string>();
  for (const s of svcs) if (s.id && s.name) svcById.set(s.id, cleanText(s.name, 100));

  const locById = new Map<string, RawLocationRow>();
  for (const l of locs) if (l.id) locById.set(l.id, l);

  const svcNamesByProfile = new Map<string, string[]>();
  for (const link of pSvcs) {
    if (!link.profile_id || !link.service_id) continue;
    const label = svcById.get(link.service_id);
    if (!label) continue;
    const list = svcNamesByProfile.get(link.profile_id) ?? [];
    if (!list.includes(label)) list.push(label);
    svcNamesByProfile.set(link.profile_id, list);
  }

  const areaLabelsByProfile = new Map<string, string[]>();
  for (const link of pLocs) {
    if (!link.profile_id || !link.location_id) continue;
    const loc = locById.get(link.location_id);
    if (!loc) continue;
    const label = [loc.city, loc.state, loc.country]
      .map((part) => cleanText(part, 80))
      .filter(Boolean)
      .join(", ");
    if (!label) continue;
    const list = areaLabelsByProfile.get(link.profile_id) ?? [];
    if (!list.includes(label)) list.push(label);
    areaLabelsByProfile.set(link.profile_id, list);
  }

  const professionals = rawProfiles
    .filter((p) => {
      if (!p.id || !p.slug) return false;
      if (p.is_listed !== true) return false;
      if (p.verification_status !== "verified") return false;
      if (p.allow_search_indexing === false) return false;
      if (p.seo_indexable === false) return false;
      if (cleanText(p.bio, 600).length < MIN_BIO_LENGTH) return false;

      const services = svcNamesByProfile.get(p.id) ?? [];
      const hasTrade = Boolean(p.category_id || services.length > 0);
      const areas = areaLabelsByProfile.get(p.id) ?? [];
      const hasArea = Boolean(areas.length > 0 || cleanText(p.service_area_text, 160));
      return hasTrade && hasArea;
    })
    .map((p) => {
      const cat = p.category_id ? catById.get(p.category_id) : undefined;
      const services = svcNamesByProfile.get(String(p.id)) ?? [];
      const areas = [...(areaLabelsByProfile.get(String(p.id)) ?? [])];
      const freeArea = cleanText(p.service_area_text, 160);
      if (areas.length === 0 && freeArea) areas.push(freeArea);

      const ratingCount = Number(p.rating_count ?? 0);
      const ratingAvg = Number(p.rating_avg ?? 0);
      const hasRating =
        Number.isFinite(ratingCount) &&
        ratingCount > 0 &&
        Number.isFinite(ratingAvg) &&
        ratingAvg > 0;

      const years = Number(p.years_experience);
      return {
        slug: cleanText(p.slug, 120),
        schemaType: "ProfessionalService",
        name: cleanText(p.business_name || p.display_name, 140),
        trade: cat?.name ? cleanText(cat.name, 100) : null,
        services,
        serviceAreas: areas,
        country: p.country ? cleanText(p.country, 8) : null,
        bio: cleanText(p.bio, 500),
        yearsExperience: Number.isFinite(years) && years > 0 ? Math.round(years) : null,
        availability: p.availability ? cleanText(p.availability, 40) : null,
        verified: true,
        image: safeHttpUrl(p.profile_image_url),
        rating: hasRating
          ? { average: Number(ratingAvg.toFixed(2)), reviewCount: Math.round(ratingCount) }
          : null,
        url: `${siteUrl}/pro-connect/${encodeURIComponent(String(p.slug))}/`,
        updatedAt: safeIsoDate(p.updated_at) ?? safeIsoDate(p.created_at),
      };
    });

  const generatedAt = new Date().toISOString();
  const cacheHeaders = {
    ...corsHeaders,
    "Cache-Control": "public, max-age=300",
  };

  if (format === "md") {
    const lines: string[] = [
      "# FRELUX Pro Connect Verified Professionals",
      "",
      `Updated: ${generatedAt}`,
      `Directory: ${siteUrl}/pro-connect/`,
      `Live sitemap: ${siteUrl}/marketplace-sitemap.xml`,
      "",
      `Summary: ${professionals.length} verified, public, indexable construction professionals.`,
      "Privacy note: personal phone numbers, emails, ID numbers, and home addresses are withheld from public feeds. Visit a profile page to request a quote.",
      "",
    ];

    for (const pro of professionals) {
      lines.push(`## ${mdCell(pro.name, 140)}`);
      lines.push(`- URL: ${pro.url}`);
      if (pro.trade) lines.push(`- Trade: ${mdCell(pro.trade, 100)}`);
      if (pro.serviceAreas.length) lines.push(`- Service areas: ${pro.serviceAreas.map((a) => mdCell(a, 100)).join("; ")}`);
      if (pro.services.length) lines.push(`- Services: ${pro.services.map((sv) => mdCell(sv, 80)).join(", ")}`);
      if (pro.yearsExperience) lines.push(`- Experience: ${pro.yearsExperience} years`);
      if (pro.rating) lines.push(`- Rating: ${pro.rating.average} / 5 (${pro.rating.reviewCount} reviews)`);
      lines.push(`- Bio: ${mdCell(pro.bio, 320)}`);
      lines.push("");
    }

    return new Response(lines.join("\n"), {
      headers: {
        ...cacheHeaders,
        "Content-Type": "text/markdown; charset=utf-8",
      },
    });
  }

  if (format === "xml") {
    const items = professionals.map((pro) => {
      const pub = safeRfcDate(pro.updatedAt);
      const summary = [
        pro.trade ? `Trade: ${pro.trade}.` : "",
        pro.serviceAreas.length ? `Areas: ${pro.serviceAreas.join(", ")}.` : "",
        pro.bio,
      ]
        .filter(Boolean)
        .join(" ");
      return `    <item>
      <title>${escapeXml(pro.name)}</title>
      <link>${escapeXml(pro.url)}</link>
      <guid isPermaLink="true">${escapeXml(pro.url)}</guid>
      <category>${escapeXml(pro.trade || "Construction Professional")}</category>
      <description>${escapeXml(summary)}</description>${pub ? `\n      <pubDate>${escapeXml(pub)}</pubDate>` : ""}
    </item>`;
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>FRELUX Pro Connect Verified Professionals</title>
    <link>${escapeXml(`${siteUrl}/pro-connect/`)}</link>
    <atom:link href="${escapeXml(`${siteUrl}/pro-connect-feed.xml`)}" rel="self" type="application/rss+xml" />
    <description>Verified construction professionals indexed on FRELUX Pro Connect.</description>
    <lastBuildDate>${escapeXml(new Date(generatedAt).toUTCString())}</lastBuildDate>
${items.join("\n")}
  </channel>
</rss>`;

    return new Response(xml, {
      headers: {
        ...cacheHeaders,
        "Content-Type": "application/xml; charset=utf-8",
      },
    });
  }

  return new Response(
    JSON.stringify({
      "@context": "https://schema.org",
      siteUrl,
      generatedAt,
      directoryUrl: `${siteUrl}/pro-connect/`,
      sitemapUrl: `${siteUrl}/marketplace-sitemap.xml`,
      markdownFeedUrl: `${siteUrl}/pro-connect-feed.md`,
      xmlFeedUrl: `${siteUrl}/pro-connect-feed.xml`,
      count: professionals.length,
      professionals,
    }),
    {
      headers: {
        ...cacheHeaders,
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}
