/**
 * Crawler pages for Pro Connect profiles and trade + place pages.
 *
 * netlify.toml rewrites /pro-connect/:slug/ and /pro/:category/:location/
 * here (non-forced, above the SPA rules) so search engines, AI crawlers and
 * link previews get the page's own title, canonical, structured data and text
 * instead of the home-page shell. The app still boots on top of it.
 *
 *  - indexable profile / page with supply -> 200, index
 *  - listed but thin profile / empty page -> 200, noindex
 *  - missing or unlisted profile          -> 404, noindex
 *  - app route (/pro-connect/register...) -> 200, unchanged app shell
 *  - database unreachable                 -> 503 + Retry-After, app shell
 */
import { applyNotFoundToShell, applyPageToShell } from "../../scripts/lib/marketplace-seo-page.mjs";
import {
  buildProProfilePage,
  buildProTradeCityPage,
  isProSlug,
  PROFILE_SELECT,
  RESERVED_PRO_CONNECT_PATHS,
} from "../../scripts/lib/pro-connect-seo-page.mjs";

const SHELL_TTL_MS = 5 * 60 * 1000;
const FALLBACK_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>FRELUX Pro Connect</title>
    <meta name="description" content="FRELUX Pro Connect" />
    <meta name="robots" content="index, follow" />
  </head>
  <body>
    <div id="root">
    </div>
  </body>
</html>`;

const slugOf = (v) =>
  String(v ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function createHandler({ fetchImpl = globalThis.fetch, env = process.env, now = Date.now } = {}) {
  let shellCache = null;
  const siteUrl = () =>
    String(env.SITE_URL || env.VITE_SITE_URL || env.URL || "https://freluxtools.com").replace(/\/+$/, "");

  async function loadShell() {
    if (shellCache && now() - shellCache.at < SHELL_TTL_MS) return shellCache.html;
    try {
      const res = await fetchImpl(`${siteUrl()}/index.html`, { headers: { "User-Agent": "FRELUX-pro-connect-page" } });
      if (res.ok) {
        const html = await res.text();
        if (html.includes('<div id="root">')) {
          shellCache = { at: now(), html };
          return html;
        }
      }
    } catch {
      /* fall through */
    }
    return shellCache?.html ?? FALLBACK_SHELL;
  }

  async function rest(pathAndQuery) {
    const url = env.VITE_SUPABASE_URL || env.SUPABASE_URL;
    const key = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error("database not configured");
    const res = await fetchImpl(`${String(url).replace(/\/+$/, "")}/rest/v1/${pathAndQuery}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  }

  const html = (statusCode, body, extra = {}) => ({
    statusCode,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      ...extra,
    },
    body,
  });
  const unavailable = (shell) =>
    html(503, shell, { "Retry-After": "300", "Netlify-CDN-Cache-Control": "no-store" });
  const notFound = (shell) =>
    html(404, applyNotFoundToShell(shell, { siteUrl: siteUrl() }), { "X-Robots-Tag": "noindex, follow" });
  const page = (shell, p) =>
    html(200, applyPageToShell(shell, p), {
      ...(p.indexable ? {} : { "X-Robots-Tag": "noindex, follow" }),
      ...(p.lastmod && !Number.isNaN(Date.parse(p.lastmod)) ? { "Last-Modified": new Date(p.lastmod).toUTCString() } : {}),
    });

  async function profile(shell, slug) {
    if (RESERVED_PRO_CONNECT_PATHS.has(slug.toLowerCase()) || !isProSlug(slug)) return html(200, shell);
    let rows;
    try {
      rows = await rest(`pro_profiles?select=${PROFILE_SELECT}&slug=eq.${encodeURIComponent(slug)}&limit=1`);
    } catch {
      return unavailable(shell);
    }
    const p = buildProProfilePage(rows[0], { siteUrl: siteUrl() });
    return p ? page(shell, p) : notFound(shell);
  }

  async function tradeCity(shell, categorySlug, locationSlug) {
    if (!isProSlug(categorySlug) || !isProSlug(locationSlug)) return notFound(shell);
    try {
      const [cats, locs] = await Promise.all([
        rest(`pro_categories?select=id,slug,name,seo_indexable&slug=eq.${encodeURIComponent(categorySlug)}&is_active=eq.true&limit=1`),
        rest(`pro_locations?select=id,slug,area,city,state,country,seo_title,seo_indexable&is_active=eq.true`),
      ]);
      const category = cats[0];
      const location =
        locs.find((l) => l.slug === locationSlug) || locs.find((l) => l.city && slugOf(l.city) === locationSlug);
      if (!category || !location) return notFound(shell);
      const profiles = await rest(
        `pro_profiles?select=${PROFILE_SELECT}&category_id=eq.${encodeURIComponent(category.id)}&is_listed=eq.true&order=rating_avg.desc&limit=200`,
      );
      const sameCity = (l) =>
        l &&
        (l.slug === location.slug ||
          (slugOf(l.city) === slugOf(location.city) && slugOf(l.state) === slugOf(location.state)));
      const here = profiles.filter((p) =>
        (p.pro_profile_locations ?? []).some((pl) => sameCity(pl?.location)),
      );
      return page(shell, buildProTradeCityPage({ category, location, profiles: here }, { siteUrl: siteUrl() }));
    } catch {
      return unavailable(shell);
    }
  }

  return async function handler(event = {}) {
    const q = event.queryStringParameters || {};
    const shell = await loadShell();
    const trim = (v) => String(v || "").trim().replace(/\/+$/, "");
    if (q.kind === "trade") return tradeCity(shell, trim(q.category), trim(q.location));
    return profile(shell, trim(q.slug));
  };
}

export const handler = createHandler();
