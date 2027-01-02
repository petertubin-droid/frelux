/**
 * Marketplace URLs for the live sitemaps.
 *
 * Shared by netlify/functions/sitemap.js (/sitemap.xml) and
 * netlify/functions/marketplace-sitemap.js (/marketplace-sitemap.xml). Both
 * read the database on each request, so a shop, goods listing or job appears
 * in the sitemap as soon as it is published, and leaves it as soon as it is
 * sold out of view, removed, withheld by an admin or marked non-indexable.
 *
 * getJson(pathAndQuery) must resolve to an array (an empty one on failure):
 * a failing table drops only its own URLs, never the rest of the sitemap.
 */

const day = (ts) =>
  ts && !Number.isNaN(Date.parse(ts)) ? new Date(ts).toISOString().slice(0, 10) : null;

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const newest = (a, b) => (!a ? b : !b ? a : a > b ? a : b);

export const MARKETPLACE_QUERIES = {
  products:
    "marketplace_products?select=id,updated_at,category_id,listing_kind&status=eq.active&admin_removed=eq.false&seo_indexable=not.is.false&order=updated_at.desc&limit=5000",
  jobs:
    "marketplace_listings?select=id,category_id,location_city,updated_at&is_active=eq.true&admin_removed=eq.false&seo_indexable=not.is.false&status=in.(open,awarded,in_progress)&order=updated_at.desc&limit=5000",
  productCategories:
    "marketplace_product_categories?select=id,slug,updated_at&is_active=eq.true&seo_indexable=not.is.false&limit=500",
  proCategories: "pro_categories?select=id,slug&is_active=eq.true&limit=500",
  suppliers:
    "supplier_profiles?select=public_slug,updated_at&is_active=eq.true&public_slug=not.is.null&order=updated_at.desc&limit=5000",
};

export async function collectMarketplaceUrls({ getJson, today, proCatSlugById } = {}) {
  const todayDay = today || new Date().toISOString().slice(0, 10);
  const safe = async (q) => {
    try {
      const rows = await getJson(q);
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  };
  const [products, jobs, productCats, proCats, suppliers] = await Promise.all([
    safe(MARKETPLACE_QUERIES.products),
    safe(MARKETPLACE_QUERIES.jobs),
    safe(MARKETPLACE_QUERIES.productCategories),
    proCatSlugById ? Promise.resolve(null) : safe(MARKETPLACE_QUERIES.proCategories),
    safe(MARKETPLACE_QUERIES.suppliers),
  ]);
  const proSlug = proCatSlugById ?? new Map((proCats ?? []).map((c) => [c.id, c.slug]));
  const productCatById = new Map(productCats.filter((c) => c.id && c.slug).map((c) => [c.id, c.slug]));

  const urls = [];
  const seen = new Set();
  const add = (path, lastmod, changefreq, priority) => {
    if (!path || seen.has(path)) return;
    seen.add(path);
    urls.push({ path, lastmod: lastmod || todayDay, changefreq, priority });
  };

  let newestProduct = null;
  const productCatLastmod = new Map();
  const itemUrls = [];
  for (const p of products) {
    if (!p?.id) continue;
    const lm = day(p.updated_at) || todayDay;
    newestProduct = newest(newestProduct, lm);
    const slug = productCatById.get(p.category_id);
    if (slug) productCatLastmod.set(slug, newest(productCatLastmod.get(slug), lm));
    itemUrls.push([
      `/marketplace/products/${encodeURIComponent(p.id)}/`,
      lm,
      "daily",
      p.listing_kind === "shop" ? "0.8" : "0.7",
    ]);
  }

  let newestJob = null;
  const jobCat = new Map();
  const jobCity = new Map();
  const jobPair = new Map();
  for (const j of jobs) {
    if (!j?.id) continue;
    const lm = day(j.updated_at) || todayDay;
    newestJob = newest(newestJob, lm);
    const cat = proSlug.get(j.category_id);
    const city = slugify(j.location_city);
    if (cat) jobCat.set(cat, newest(jobCat.get(cat), lm));
    if (city) jobCity.set(city, newest(jobCity.get(city), lm));
    if (cat && city) jobPair.set(`${cat}/${city}`, newest(jobPair.get(`${cat}/${city}`), lm));
    itemUrls.push([`/marketplace/${encodeURIComponent(j.id)}/`, lm, "daily", "0.6"]);
  }

  // Hubs first, then populated category and place pages, then each listing.
  add("/marketplace/", newest(newestProduct, newestJob), "daily", "0.8");
  add("/marketplace/products/", newestProduct, "daily", "0.8");
  for (const [slug, lm] of productCatLastmod) add(`/marketplace/category/${slug}/`, lm, "daily", "0.7");
  for (const [slug, lm] of jobCat) add(`/marketplace/category/${slug}/`, lm, "daily", "0.6");
  for (const [city, lm] of jobCity) add(`/marketplace/sellers/${city}/`, lm, "weekly", "0.5");
  for (const [pair, lm] of jobPair) add(`/marketplace/${pair}/`, lm, "weekly", "0.5");
  for (const args of itemUrls) add(...args);
  for (const s of suppliers) {
    const slug = String(s?.public_slug || "").trim();
    if (slug) add(`/suppliers/${encodeURIComponent(slug)}/`, day(s.updated_at), "weekly", "0.6");
  }
  return urls;
}

export function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function urlsetXml(siteUrl, urls) {
  const site = String(siteUrl).replace(/\/+$/, "");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(`${site}${u.path}`)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>`;
}
