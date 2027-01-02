import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { getSiteUrl } from "../_shared/site.ts";
import { serveWithCors } from "../_shared/serve.ts";
import { handleMarketplaceFeed } from "../_shared/marketplace-feed.ts";
import { handleProConnectFeed } from "../_shared/pro-connect-feed.ts";
import { proCoverageFromProfiles } from "../_shared/pro-coverage.ts";

const corsHeaders = {
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SITE_URL = getSiteUrl();

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Canonical URL form. Pages on the site are served with a trailing slash
 * (`/paint-calculator` 301s to `/paint-calculator/`), so a sitemap must list
 * the URL Google actually serves. Listing the redirect wastes crawl budget and
 * makes this file disagree with the /sitemap.xml Google is pointed at.
 */
function canonicalizeLocs(xml: string): string {
  return xml.replace(/<loc>([^<]+)<\/loc>/g, (_m, raw: string) => {
    const url = raw.trim();
    const [pathAndQuery, ...hashParts] = url.split("#");
    const [path, query] = pathAndQuery.split("?");
    // Real files (sitemap.xml, robots.txt, images) keep their exact form.
    if (/\/[^/]+\.[a-z0-9]{2,5}$/i.test(path)) return `<loc>${url}</loc>`;
    const canonical = path.endsWith("/") ? path : `${path}/`;
    const q = query ? `?${query}` : "";
    const h = hashParts.length ? `#${hashParts.join("#")}` : "";
    return `<loc>${canonical}${q}${h}</loc>`;
  });
}

serveWithCors(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    // Optional AI/crawler catalog feed (?format=json|md|xml), served from the
    // existing sitemap endpoint so no extra edge function slot is required.
    const reqUrl = new URL(req.url);
    const feedFormat = reqUrl.searchParams.get("format");
    const feedKind = (reqUrl.searchParams.get("feed") || "marketplace")
      .trim()
      .toLowerCase();
    if (feedFormat !== null) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        return new Response(JSON.stringify({ error: "Method not allowed" }), {
          status: 405,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const feedArgs = {
        format: feedFormat.trim().toLowerCase(),
        siteUrl: SITE_URL,
        supabaseUrl,
        serviceKey,
        corsHeaders,
      };
      if (feedKind === "pro") {
        return await handleProConnectFeed(feedArgs);
      }
      return await handleMarketplaceFeed(feedArgs);
    }

    const headers = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    };

    // Static public routes — only real routes that exist in App.tsx
    // No private, auth, admin, dashboard, or nonexistent URLs
    const staticUrls = [
      { loc: "/", priority: "1.0", changefreq: "weekly" },
      // The forum hub. Boards and answered threads are added below from the
      // read model, never from a guess.
      { loc: "/discussions", priority: "0.7", changefreq: "daily" },
      { loc: "/discussions/nigeria", priority: "0.7", changefreq: "daily" },
      { loc: "/paint-calculator", priority: "0.9", changefreq: "monthly" },
      { loc: "/cost-estimator", priority: "0.9", changefreq: "monthly" },
      { loc: "/screeding-calculator", priority: "0.9", changefreq: "monthly" },
      {
        loc: "/screeding-cost-estimator",
        priority: "0.8",
        changefreq: "monthly",
      },
      {
        loc: "/pop-ceiling-calculator",
        priority: "0.8",
        changefreq: "monthly",
      },
      {
        loc: "/pop-ceiling-cost-estimator",
        priority: "0.8",
        changefreq: "monthly",
      },
      { loc: "/tile-calculator", priority: "0.8", changefreq: "monthly" },
      { loc: "/tile-cost-estimator", priority: "0.8", changefreq: "monthly" },
      { loc: "/finish-estimator", priority: "0.7", changefreq: "monthly" },
      { loc: "/colors", priority: "0.8", changefreq: "weekly" },
      { loc: "/colors/compare", priority: "0.7", changefreq: "monthly" },
      { loc: "/ai-color-assistant", priority: "0.7", changefreq: "monthly" },
      { loc: "/learn", priority: "0.8", changefreq: "weekly" },
      { loc: "/templates", priority: "0.8", changefreq: "weekly" },
      { loc: "/contact", priority: "0.5", changefreq: "monthly" },
      { loc: "/about", priority: "0.5", changefreq: "monthly" },
      { loc: "/privacy-policy", priority: "0.3", changefreq: "yearly" },
      { loc: "/terms", priority: "0.3", changefreq: "yearly" },
      { loc: "/cookie-policy", priority: "0.3", changefreq: "yearly" },
      { loc: "/disclaimer", priority: "0.3", changefreq: "yearly" },
      { loc: "/ai-disclaimer", priority: "0.3", changefreq: "yearly" },
      { loc: "/marketplace", priority: "0.8", changefreq: "daily" },
      { loc: "/marketplace/products", priority: "0.8", changefreq: "daily" },
      { loc: "/pro-connect", priority: "0.8", changefreq: "daily" },
      { loc: "/global-markets", priority: "0.7", changefreq: "monthly" },
      { loc: "/escrow", priority: "0.6", changefreq: "monthly" },
      {
        loc: "/developers/merchant-webhooks",
        priority: "0.6",
        changefreq: "monthly",
      },
      {
        loc: "/build-to-roof-estimator",
        priority: "0.9",
        changefreq: "monthly",
      },
      { loc: "/image-estimator", priority: "0.8", changefreq: "monthly" },
      { loc: "/structural-calculator", priority: "0.8", changefreq: "monthly" },
      { loc: "/foundation-calculator", priority: "0.8", changefreq: "monthly" },
      { loc: "/project-timeline", priority: "0.7", changefreq: "monthly" },
      { loc: "/construction-sequence", priority: "0.7", changefreq: "monthly" },
    ];

    const urls: string[] = [];

    // Add static URLs
    for (const u of staticUrls) {
      urls.push(`  <url>
    <loc>${SITE_URL}${escapeXml(u.loc)}</loc>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`);
    }

    // Fetch dynamic public content in parallel
    const [
      colorsRes,
      palettesRes,
      articlesRes,
      categoriesRes,
      templatesRes,
      proCategoriesRes,
      proLocationsRes,
      proProfilesRes,
      marketplaceListingsRes,
      marketplaceProductsRes,
      marketplaceProductCategoriesRes,
      discussionBoardsRes,
      discussionThreadsRes,
    ] = await Promise.all([
      fetch(
        `${supabaseUrl}/rest/v1/paint_colors?select=slug,updated_at&is_active=eq.true&order=slug.asc`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/color_combinations?select=slug,updated_at&is_published=eq.true&order=slug.asc`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/learn_articles?select=slug,updated_at,published_at&status=eq.published&order=published_at.desc`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/learn_categories?select=slug,is_active&is_active=eq.true&order=sort_order.asc`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/calculator_templates?select=slug,updated_at&visibility=eq.public&is_published=eq.true&order=slug.asc`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/pro_categories?select=id,slug,name,seo_indexable&is_active=eq.true&seo_indexable=eq.true&order=sort_order.asc`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/pro_locations?select=id,slug,state,city,seo_indexable&is_active=eq.true&seo_indexable=eq.true&order=state.asc,city.asc`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/pro_profiles?select=slug,updated_at,seo_indexable,is_listed,verification_status,allow_search_indexing&is_listed=eq.true&verification_status=eq.verified&seo_indexable=eq.true&allow_search_indexing=eq.true&order=updated_at.desc&limit=1000`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/marketplace_listings?select=id,title,category_id,updated_at,seo_indexable,location_state,location_city&is_active=eq.true&admin_removed=eq.false&seo_indexable=eq.true&status=in.(open,awarded,in_progress)&order=updated_at.desc&limit=1000`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/marketplace_products?select=id,updated_at,seo_indexable,listing_kind,category_id,status,admin_removed&status=eq.active&admin_removed=eq.false&seo_indexable=eq.true&order=updated_at.desc&limit=1000`,
        { headers },
      ),
      fetch(
        `${supabaseUrl}/rest/v1/marketplace_product_categories?select=id,slug,seo_indexable,is_active&is_active=eq.true&seo_indexable=eq.true&order=sort_order.asc`,
        { headers },
      ),
      // Discussions. A board is listed only once it has a thread, and a thread
      // only when the database says it is indexable (at least one live reply),
      // which is the same rule the page's robots meta reads. An unanswered
      // thread is therefore absent here the moment it is created.
      fetch(`${supabaseUrl}/rest/v1/rpc/discussion_board_overview`, {
        method: "POST",
        headers,
        body: JSON.stringify({ p_country: "NG" }),
      }),
      fetch(`${supabaseUrl}/rest/v1/rpc/discussion_indexable_threads`, {
        method: "POST",
        headers,
        body: JSON.stringify({ p_limit: 20000 }),
      }),
    ]);

    const safeJsonArray = async <T>(res: Response): Promise<T[]> => {
      if (!res.ok) return [];
      try {
        const data = await res.json();
        return Array.isArray(data) ? (data as T[]) : [];
      } catch {
        return [];
      }
    };
    const safeLastmod = (ts: unknown): string | null => {
      if (!ts || typeof ts !== "string") return null;
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) return null;
      return d.toISOString().split("T")[0];
    };
    const lastmodTag = (ts: unknown): string => {
      const lm = safeLastmod(ts);
      return lm ? `\n    <lastmod>${lm}</lastmod>` : "";
    };

    // Add active paint colors — /colors/paint/{slug}
    const colors = await safeJsonArray<{
      slug: string;
      updated_at?: string | null;
    }>(colorsRes);
    for (const c of colors) {
      if (!c.slug) continue;
      const slug = escapeXml(c.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/colors/paint/${slug}</loc>${lastmodTag(c.updated_at)}
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`);
    }

    // Add published color palettes — /colors/{slug}
    const palettes = await safeJsonArray<{
      slug: string;
      updated_at?: string | null;
    }>(palettesRes);
    for (const p of palettes) {
      if (!p.slug) continue;
      const slug = escapeXml(p.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/colors/${slug}</loc>${lastmodTag(p.updated_at)}
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`);
    }

    // Add active learn categories — /learn/category/{slug}
    const categories = await safeJsonArray<{ slug: string }>(categoriesRes);
    for (const cat of categories) {
      if (!cat.slug) continue;
      const slug = escapeXml(cat.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/learn/category/${slug}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
    }

    // Add published learn articles — /learn/{slug}
    const articles = await safeJsonArray<{
      slug: string;
      updated_at?: string | null;
      published_at?: string | null;
    }>(articlesRes);
    for (const a of articles) {
      if (!a.slug) continue;
      const slug = escapeXml(a.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/learn/${slug}</loc>${lastmodTag(a.published_at ?? a.updated_at)}
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`);
    }

    // Reviewed translations: each published locale page is its own URL in
    // its own language, so it belongs in the sitemap alongside the English
    // original (they are linked by hreflang in the prerendered HTML).
    try {
      const trRes = await fetch(
        `${supabaseUrl}/rest/v1/content_translations?select=content_key,locale&status=eq.published`,
        { headers },
      );
      const trans = await safeJsonArray<{
        locale?: string;
        content_key?: string;
      }>(trRes);
      for (const t of trans) {
        if (!t.locale || !t.content_key) continue;
        const locale = escapeXml(t.locale);
        const contentKey = escapeXml(t.content_key);
        urls.push(`  <url>
    <loc>${SITE_URL}/${locale}/learn/${contentKey}/</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>`);
      }
    } catch {
      /* translations are additive; never break the sitemap */
    }

    // Add published public templates — /templates/{slug}
    const templates = await safeJsonArray<{
      slug: string;
      updated_at?: string | null;
    }>(templatesRes);
    for (const t of templates) {
      const slug = escapeXml(t.slug ?? "");
      if (!slug) continue; // skip templates without slugs
      urls.push(`  <url>
    <loc>${SITE_URL}/templates/${slug}</loc>${lastmodTag(t.updated_at)}
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>`);
    }

    // Add marketplace category pages — /marketplace/category/{slug}
    const proCategories = await safeJsonArray<{
      id?: string;
      slug: string;
      name: string;
      seo_indexable: boolean;
    }>(proCategoriesRes);
    for (const cat of proCategories) {
      if (!cat.slug || !cat.seo_indexable) continue;
      const slug = escapeXml(cat.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/marketplace/category/${slug}</loc>
    <changefreq>daily</changefreq>
    <priority>0.7</priority>
  </url>`);
    }

    // Add marketplace location pages — /marketplace/sellers/{slug}
    const proLocations = await safeJsonArray<{
      id?: string;
      slug: string;
      state: string;
      city: string;
      seo_indexable: boolean;
    }>(proLocationsRes);
    for (const loc of proLocations) {
      if (!loc.slug || !loc.seo_indexable) continue;
      const slug = escapeXml(loc.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/marketplace/sellers/${slug}</loc>
    <changefreq>daily</changefreq>
    <priority>0.7</priority>
  </url>`);
    }

    // Add verified, complete, opted-in pro profile pages: /pro-connect/{slug}
    const proProfiles = await safeJsonArray<{
      slug: string;
      updated_at?: string | null;
      seo_indexable: boolean;
      is_listed?: boolean;
      verification_status?: string;
      allow_search_indexing?: boolean;
    }>(proProfilesRes);
    for (const pro of proProfiles) {
      if (!pro.slug || !pro.seo_indexable) continue;
      if (pro.is_listed === false || pro.allow_search_indexing === false)
        continue;
      if (pro.verification_status && pro.verification_status !== "verified")
        continue;
      const slug = escapeXml(pro.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/pro-connect/${slug}</loc>${lastmodTag(pro.updated_at)}
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`);
    }

    // Add marketplace listing pages — /marketplace/{id}
    const marketplaceListings = await safeJsonArray<{
      id: string;
      title: string;
      category_id?: string | null;
      updated_at?: string | null;
      seo_indexable: boolean;
      is_active?: boolean;
      admin_removed?: boolean;
      location_state: string;
      location_city: string;
    }>(marketplaceListingsRes);
    const activeMarketplaceCategoryIds = new Set<string>();
    for (const listing of marketplaceListings) {
      if (!listing.id || !listing.seo_indexable) continue;
      if (listing.is_active === false || listing.admin_removed === true)
        continue;
      if (listing.category_id)
        activeMarketplaceCategoryIds.add(listing.category_id);
      const id = escapeXml(listing.id);
      urls.push(`  <url>
    <loc>${SITE_URL}/marketplace/${id}</loc>${lastmodTag(listing.updated_at)}
    <changefreq>daily</changefreq>
    <priority>0.6</priority>
  </url>`);
    }

    // Add marketplace shops & goods pages: /marketplace/products/{id}
    const marketplaceProducts = await safeJsonArray<{
      id: string;
      updated_at?: string | null;
      seo_indexable?: boolean;
      listing_kind?: string | null;
      category_id?: string | null;
      status?: string | null;
      admin_removed?: boolean;
    }>(marketplaceProductsRes);
    for (const prod of marketplaceProducts) {
      if (!prod.id || prod.seo_indexable === false) continue;
      if (prod.status && prod.status !== "active") continue;
      if (prod.admin_removed === true) continue;
      if (prod.category_id) activeMarketplaceCategoryIds.add(prod.category_id);
      const id = escapeXml(prod.id);
      const priority = prod.listing_kind === "shop" ? "0.8" : "0.7";
      urls.push(`  <url>
    <loc>${SITE_URL}/marketplace/products/${id}</loc>${lastmodTag(prod.updated_at)}
    <changefreq>daily</changefreq>
    <priority>${priority}</priority>
  </url>`);
    }

    // Add marketplace product categories that actually hold active inventory
    // (avoiding empty doorway pages).
    const marketplaceProductCategories = await safeJsonArray<{
      id?: string;
      slug: string;
      seo_indexable?: boolean;
      is_active?: boolean;
    }>(marketplaceProductCategoriesRes);
    for (const cat of marketplaceProductCategories) {
      if (
        !cat.id ||
        !cat.slug ||
        cat.seo_indexable === false ||
        cat.is_active === false
      )
        continue;
      if (!activeMarketplaceCategoryIds.has(cat.id)) continue;
      const slug = escapeXml(cat.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/marketplace/category/${slug}</loc>
    <changefreq>daily</changefreq>
    <priority>0.7</priority>
  </url>`);
    }

    // Real inventory for the programmatic matrices. A category x location
    // pair with nothing behind it is a doorway page: it ranks for nothing,
    // reads as empty to a visitor, and counts against AdSense's thin-content
    // policy. Both matrices are therefore driven by actual supply, not by the
    // cartesian product of taxonomies.
    const marketCoverage = new Set<string>();
    let proCoverage = new Set<string>();
    try {
      const [mktRes, proRes] = await Promise.all([
        fetch(
          `${supabaseUrl}/rest/v1/marketplace_listings?select=category_id,location_state,location_city&is_active=eq.true&admin_removed=eq.false&seo_indexable=eq.true`,
          { headers },
        ),
        // Only professionals whose own profile may be indexed count as supply
        // for a trade + place page, so the page never lists nobody.
        fetch(
          `${supabaseUrl}/rest/v1/pro_profiles?select=category_id,pro_profile_locations(location_id)&is_listed=eq.true&verification_status=eq.verified&seo_indexable=eq.true&allow_search_indexing=eq.true&limit=5000`,
          { headers },
        ),
      ]);
      if (mktRes.ok) {
        const rows = await safeJsonArray<Record<string, unknown>>(mktRes);
        // Listings carry a category uuid plus a free-text place; a pair counts
        // as covered when at least one indexable listing exists for it.
        for (const r of rows) {
          const cat = String(r.category_id ?? "");
          const loc = String(r.location_state ?? "").trim();
          if (cat && loc) marketCoverage.add(`${cat}|${loc}`);
        }
      }
      if (proRes.ok) {
        // The pages are /pro/{category}/{location}: a pair is covered when the
        // SAME indexable profile is in that trade AND works in that place.
        // (This used to key services against categories, which never matched,
        // so no trade + place page was ever listed.)
        proCoverage = proCoverageFromProfiles(
          await safeJsonArray<Record<string, unknown>>(proRes),
        );
      }
    } catch {
      // Coverage is an optimisation: on failure fall back to no programmatic
      // pages rather than emitting 1,200 empty ones.
    }
    proCoverage = proCoverage.size > 0 ? proCoverage : new Set<string>();

    const matrixHasInventory = (
      kind: "market" | "pro",
      catId: string,
      locId: string,
      catSlug: string,
      locSlug: string,
    ): boolean => {
      const set = kind === "pro" ? proCoverage : marketCoverage;
      if (set.size === 0) return false;
      return (
        set.has(`${catId}|${locId}`) ||
        set.has(`${catSlug}|${locSlug}`) ||
        set.has(`${catId}|${locSlug}`) ||
        set.has(`${catSlug}|${locId}`)
      );
    };

    // Marketplace category x location pages are intentionally NOT emitted.
    // They were a cartesian product (14 categories x 89 locations = 1,246
    // URLs) with no inventory check, so nearly every one served an empty
    // result set. Category pages and listing pages below carry the real
    // inventory instead.

    // Add pro category + location pages — /pro/{categorySlug}/{locationSlug}
    for (const cat of proCategories) {
      if (!cat.slug || !cat.seo_indexable) continue;
      for (const loc of proLocations) {
        if (!loc.slug || !loc.seo_indexable) continue;
        if (
          !matrixHasInventory(
            "pro",
            (cat as { id?: string }).id ?? "",
            (loc as { id?: string }).id ?? "",
            cat.slug,
            loc.slug,
          )
        )
          continue;
        const catSlug = escapeXml(cat.slug);
        const locSlug = escapeXml(loc.slug);
        urls.push(`  <url>
    <loc>${SITE_URL}/pro/${catSlug}/${locSlug}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.5</priority>
  </url>`);
      }
    }

    type DiscussionBoardRow = {
      slug?: string;
      thread_count?: number | string;
    };
    const discussionBoards =
      await safeJsonArray<DiscussionBoardRow>(discussionBoardsRes);
    const listedBoards = new Set<string>();
    for (const board of discussionBoards) {
      if (!board.slug) continue;
      if (Number(board.thread_count ?? 0) < 1) continue;
      listedBoards.add(board.slug);
      urls.push(`  <url>
    <loc>${SITE_URL}/discussions/nigeria/${escapeXml(board.slug)}</loc>
    <changefreq>daily</changefreq>
    <priority>0.6</priority>
  </url>`);
    }

    type DiscussionThreadRow = {
      country_slug?: string;
      board_slug?: string;
      thread_slug?: string;
      last_activity_at?: string;
    };
    const discussionThreads =
      await safeJsonArray<DiscussionThreadRow>(discussionThreadsRes);
    for (const thread of discussionThreads) {
      if (!thread.country_slug || !thread.board_slug || !thread.thread_slug)
        continue;
      urls.push(`  <url>
    <loc>${SITE_URL}/discussions/${escapeXml(thread.country_slug)}/${escapeXml(thread.board_slug)}/${escapeXml(thread.thread_slug)}</loc>${lastmodTag(thread.last_activity_at)}
    <changefreq>daily</changefreq>
    <priority>0.5</priority>
  </url>`);
    }

    const seenLocs = new Set<string>();
    const dedupedUrls = urls.filter((entry) => {
      const m = /<loc>([^<]+)<\/loc>/.exec(entry);
      if (!m) return true;
      const norm = canonicalizeLocs(`<loc>${m[1]}</loc>`);
      if (seenLocs.has(norm)) return false;
      seenLocs.add(norm);
      return true;
    });

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${dedupedUrls.join("\n")}
</urlset>`;

    return new Response(canonicalizeLocs(sitemap), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/xml",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: "Failed to generate sitemap" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
