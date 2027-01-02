/**
 * On-demand crawler page for marketplace listings published after the last
 * build.
 *
 * The build (scripts/prerender.mjs) writes a static page for every shop, goods
 * listing and job that exists at build time, and Netlify serves those files
 * first. A listing published later has no file yet, so netlify.toml rewrites
 * /marketplace/products/:id/ and /marketplace/:id/ here instead of handing the
 * home-page shell (home title, canonical "/") to search engines, AI crawlers
 * and link previews. This function reads the public row and answers with the
 * same page the next build will write (scripts/lib/marketplace-seo-page.mjs).
 *
 *  - public listing        -> 200, the listing's own head, structured data and text
 *  - gone / withheld       -> 404, noindex, no canonical (the app still loads)
 *  - not a listing id      -> 200, the unchanged app shell (e.g. /marketplace/post)
 *  - database unreachable  -> 503 + Retry-After so crawlers come back, app still loads
 */
import {
  applyNotFoundToShell,
  applyPageToShell,
  buildJobPage,
  buildProductPage,
  isListingId,
  JOB_SELECT,
  PRODUCT_SELECT,
} from "../../scripts/lib/marketplace-seo-page.mjs";

const SHELL_TTL_MS = 5 * 60 * 1000;

const FALLBACK_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>FRELUX Marketplace</title>
    <meta name="description" content="FRELUX Marketplace" />
    <meta name="robots" content="index, follow" />
  </head>
  <body>
    <div id="root">
    </div>
  </body>
</html>`;

export function createHandler({ fetchImpl = globalThis.fetch, env = process.env, now = Date.now } = {}) {
  let shellCache = null;

  const siteUrl = () =>
    String(env.SITE_URL || env.VITE_SITE_URL || env.URL || "https://freluxtools.com").replace(/\/+$/, "");

  async function loadShell() {
    if (shellCache && now() - shellCache.at < SHELL_TTL_MS) return shellCache.html;
    try {
      const res = await fetchImpl(`${siteUrl()}/index.html`, {
        headers: { "User-Agent": "FRELUX-marketplace-page" },
      });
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

  async function loadRow(kind, id) {
    const url = env.VITE_SUPABASE_URL || env.SUPABASE_URL;
    const key = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error("database not configured");
    const table = kind === "job" ? "marketplace_listings" : "marketplace_products";
    const select = kind === "job" ? JOB_SELECT : PRODUCT_SELECT;
    const res = await fetchImpl(
      `${String(url).replace(/\/+$/, "")}/rest/v1/${table}?select=${select}&id=eq.${encodeURIComponent(id)}&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" } },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    return Array.isArray(rows) ? (rows[0] ?? null) : null;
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

  return async function handler(event = {}) {
    const q = event.queryStringParameters || {};
    const kind = q.kind === "job" ? "job" : "product";
    const id = String(q.id || "").trim().replace(/\/+$/, "");
    const shell = await loadShell();

    if (!isListingId(id)) return html(200, shell);

    let row;
    try {
      row = await loadRow(kind, id);
    } catch {
      return html(503, shell, {
        "Retry-After": "300",
        "Netlify-CDN-Cache-Control": "no-store",
      });
    }

    const page =
      row && (kind === "job" ? buildJobPage(row, { siteUrl: siteUrl() }) : buildProductPage(row, { siteUrl: siteUrl() }));
    if (!page) {
      return html(404, applyNotFoundToShell(shell, { siteUrl: siteUrl() }), {
        "X-Robots-Tag": "noindex, follow",
      });
    }
    return html(200, applyPageToShell(shell, page), {
      ...(page.lastmod && !Number.isNaN(Date.parse(page.lastmod))
        ? { "Last-Modified": new Date(page.lastmod).toUTCString() }
        : {}),
    });
  };
}

export const handler = createHandler();
