/**
 * /marketplace-sitemap.xml and the marketplace AI/crawler feeds.
 *
 * The sitemap lists only marketplace pages (hubs, populated categories and
 * places, every public shop, goods listing, job and supplier), read live from
 * the database, served from the canonical host as application/xml.
 *
 * ?format=json|md|xml relays the catalogue feed built by the Supabase
 * `sitemap` function and fixes the media type (Supabase serves its XML as
 * text/plain), so /marketplace-feed.* are answered with the right type.
 */
import { collectMarketplaceUrls, urlsetXml } from "../../scripts/lib/marketplace-sitemap.mjs";

const FEED_TYPES = {
  json: "application/json; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  xml: "application/rss+xml; charset=utf-8",
};

export function createHandler({ fetchImpl = globalThis.fetch, env = process.env, now = () => new Date() } = {}) {
  const siteUrl = () =>
    String(env.SITE_URL || env.VITE_SITE_URL || "https://freluxtools.com").replace(/\/+$/, "");
  const dbUrl = () => String(env.VITE_SUPABASE_URL || env.SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = () => env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || "";

  return async function handler(event = {}) {
    const format = String(event.queryStringParameters?.format || "").trim().toLowerCase();

    if (format) {
      const type = FEED_TYPES[format];
      if (!type || !dbUrl()) {
        return { statusCode: 404, headers: { "Content-Type": "text/plain; charset=utf-8" }, body: "Unknown feed" };
      }
      try {
        const res = await fetchImpl(`${dbUrl()}/functions/v1/sitemap?format=${format}`, {
          headers: anonKey() ? { apikey: anonKey(), Authorization: `Bearer ${anonKey()}` } : {},
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return {
          statusCode: 200,
          headers: { "Content-Type": type, "Cache-Control": "public, max-age=300, must-revalidate" },
          body: await res.text(),
        };
      } catch {
        return {
          statusCode: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "300" },
          body: "Feed temporarily unavailable",
        };
      }
    }

    const today = now().toISOString().slice(0, 10);
    const getJson = async (q) => {
      if (!dbUrl() || !anonKey()) return [];
      const res = await fetchImpl(`${dbUrl()}/rest/v1/${q}`, {
        headers: { apikey: anonKey(), Authorization: `Bearer ${anonKey()}` },
      });
      return res.ok ? res.json() : [];
    };
    const urls = await collectMarketplaceUrls({ getJson, today });
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=900, must-revalidate",
      },
      body: urlsetXml(siteUrl(), urls),
    };
  };
}

export const handler = createHandler();
