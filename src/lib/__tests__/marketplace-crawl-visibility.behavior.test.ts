import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../../..");
const read = (rel: string) => readFileSync(resolve(root, rel), "utf8");

describe("marketplace automatic crawl visibility contract", () => {
  it("exposes live marketplace sitemap and keeps AI crawlers enabled in robots.txt", () => {
    const robots = read("public/robots.txt");
    expect(robots).toContain("Sitemap: https://freluxtools.com/sitemap.xml");
    expect(robots).toContain("Sitemap: https://freluxtools.com/marketplace-sitemap.xml");
    expect(robots).toContain("Allow: /marketplace");
    expect(robots).toContain("Allow: /marketplace/products/");
    for (const bot of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]) {
      expect(robots).toContain(`User-agent: ${bot}`);
    }
  });

  it("advertises marketplace hubs and live AI feeds in llms.txt without em dashes", () => {
    const llms = read("public/llms.txt");
    expect(llms).toContain("https://freluxtools.com/marketplace/");
    expect(llms).toContain("https://freluxtools.com/marketplace/products/");
    expect(llms).toContain("https://freluxtools.com/marketplace-sitemap.xml");
    expect(llms).toContain("https://freluxtools.com/marketplace-feed.md");
    expect(llms).toContain("https://freluxtools.com/marketplace-feed.json");
    expect(llms).toContain("https://freluxtools.com/marketplace-feed.xml");
    const section = llms.split("## Marketplace")[1]?.split("## Reference")[0] ?? "";
    expect(section).not.toMatch(/[—–]/);
  });

  it("no longer blocks /marketplace or /marketplace/category/* with edge noindex headers", () => {
    const headers = read("public/_headers");
    expect(headers).not.toMatch(/^\/marketplace\s*$/m);
    expect(headers).not.toContain("/marketplace/category/*");

    const thin = read("scripts/lib/thin-pages.mjs");
    expect(thin).not.toContain('["/marketplace",');
    expect(thin).not.toContain('["/marketplace/category",');
  });

  it("proxies live marketplace sitemap and AI feeds on the canonical host in netlify.toml", () => {
    const toml = read("netlify.toml");
    for (const path of [
      "/marketplace-sitemap.xml",
      "/marketplace-feed.json",
      "/marketplace-feed.md",
      "/marketplace-feed.xml",
    ]) {
      expect(toml).toContain(`from = "${path}"`);
    }
    expect(toml).toContain('to = "/.netlify/functions/marketplace-sitemap"');
    expect(toml).toContain("/.netlify/functions/marketplace-sitemap?format=json");
    expect(toml).toContain("/.netlify/functions/marketplace-sitemap?format=md");
    expect(toml).toContain("/.netlify/functions/marketplace-sitemap?format=xml");
  });

  it("wires build-time sitemap generation for marketplace products, listings, and populated categories", () => {
    const script = read("scripts/generate-sitemap.mjs");
    expect(script).toContain('"/marketplace/products"');
    expect(script).toContain("/rest/v1/marketplace_products?");
    expect(script).toContain("/rest/v1/marketplace_listings?");
    expect(script).toContain("/rest/v1/marketplace_product_categories?");
    expect(script).toContain("usedMarketplaceCatIds.has(pc.id)");
    expect(script).toContain("learnRoutes.push");
  });

  it("wires database auto-SEO and safe IndexNow triggers for current and upcoming listings", () => {
    const sql = read("supabase/migrations/20270102160000_marketplace_auto_crawl_seo.sql");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.marketplace_seo_config");
    expect(sql).toContain("FORCE ROW LEVEL SECURITY");
    expect(sql).toContain("REVOKE ALL ON TABLE public.marketplace_seo_config FROM PUBLIC, anon, authenticated");
    expect(sql).toContain("CREATE TRIGGER trg_mp_auto_seo");
    expect(sql).toContain("CREATE TRIGGER trg_ml_auto_seo");
    expect(sql).toContain("CREATE TRIGGER trg_mp_notify_indexnow");
    expect(sql).toContain("CREATE TRIGGER trg_ml_notify_indexnow");
    expect(sql).toContain("https://api.indexnow.org/indexnow");
    expect(sql).toContain("EXCEPTION WHEN OTHERS THEN");
    expect(sql).toContain("SET search_path = public");
    expect(sql).toContain("UPDATE public.marketplace_products");
    expect(sql).toContain("UPDATE public.marketplace_listings");
    expect(sql).not.toMatch(/[—–]/);
  });

  it("keeps ProductDetail using unified shop/goods schema and MarketplaceCategoryPage noIndexing empty categories", () => {
    const pd = read("src/pages/marketplace/ProductDetail.tsx");
    expect(pd).toContain("marketplaceListingSchema(product)");
    expect(pd).toContain("canonicalPath: `/marketplace/products/${id}/`");
    expect(pd).toContain("product?.seo_indexable === false");

    const cat = read("src/pages/marketplace/MarketplaceCategoryPage.tsx");
    expect(cat).toContain("products.length === 0 &&");
    expect(cat).toContain("jobListings.length === 0");
  });
});
