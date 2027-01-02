import { describe, expect, it, vi } from "vitest";
import { collectMarketplaceUrls } from "../../../scripts/lib/marketplace-sitemap.mjs";
import { createHandler } from "../../../netlify/functions/marketplace-sitemap.js";

const SHOP = "849a0fa4-f233-48e9-8a6d-51f180a0eaa6";
const CEMENT = "2b6f1c1e-4a8d-4f7e-9c10-0c3a1f8e5d21";
const JOB = "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f";

const tables: Record<string, unknown[]> = {
  marketplace_products: [
    { id: SHOP, updated_at: "2027-01-02T07:08:50Z", category_id: "pc-paint", listing_kind: "shop" },
    { id: CEMENT, updated_at: "2027-01-02T15:00:00Z", category_id: "pc-cement", listing_kind: "material" },
  ],
  marketplace_listings: [
    { id: JOB, category_id: "pro-tilers", location_city: "Port Harcourt", updated_at: "2026-12-30T10:00:00Z" },
  ],
  marketplace_product_categories: [
    { id: "pc-paint", slug: "painting-materials" },
    { id: "pc-cement", slug: "cement-aggregates" },
    { id: "pc-empty", slug: "roofing" },
  ],
  pro_categories: [{ id: "pro-tilers", slug: "tilers" }],
  supplier_profiles: [{ public_slug: "owerri-depot", updated_at: "2026-12-20T00:00:00Z" }, { public_slug: null }],
};

const getJsonFrom = (data: Record<string, unknown[] | Error>) =>
  vi.fn(async (q: string) => {
    const table = q.split("?")[0];
    const rows = data[table];
    if (rows instanceof Error) throw rows;
    return rows ?? [];
  });

describe("live marketplace sitemap URLs", () => {
  it("lists every public shop, goods listing, job, populated category, place and supplier", async () => {
    const urls = await collectMarketplaceUrls({ getJson: getJsonFrom(tables), today: "2027-01-02" });
    const byPath = new Map(urls.map((u) => [u.path, u]));
    for (const path of [
      "/marketplace/",
      "/marketplace/products/",
      `/marketplace/products/${SHOP}/`,
      `/marketplace/products/${CEMENT}/`,
      `/marketplace/${JOB}/`,
      "/marketplace/category/painting-materials/",
      "/marketplace/category/cement-aggregates/",
      "/marketplace/category/tilers/",
      "/marketplace/sellers/port-harcourt/",
      "/marketplace/tilers/port-harcourt/",
      "/suppliers/owerri-depot/",
    ]) {
      expect(byPath.has(path), path).toBe(true);
    }
    expect(byPath.get(`/marketplace/products/${SHOP}/`)!.priority).toBe("0.8");
    expect(byPath.get(`/marketplace/products/${CEMENT}/`)!.lastmod).toBe("2027-01-02");
    // A hub or category is as fresh as its newest listing, not "today" every time.
    expect(byPath.get("/marketplace/category/painting-materials/")!.lastmod).toBe("2027-01-02");
    expect(byPath.get("/marketplace/category/tilers/")!.lastmod).toBe("2026-12-30");
    expect(urls).toHaveLength(new Set(urls.map((u) => u.path)).size);
  });

  it("leaves out empty categories", async () => {
    const urls = await collectMarketplaceUrls({ getJson: getJsonFrom(tables), today: "2027-01-02" });
    expect(urls.some((u) => u.path === "/marketplace/category/roofing/")).toBe(false);
  });

  it("asks the database only for public, indexable rows", async () => {
    const getJson = getJsonFrom(tables);
    await collectMarketplaceUrls({ getJson, today: "2027-01-02" });
    const queries = getJson.mock.calls.map(([q]) => q);
    const products = queries.find((q) => q.startsWith("marketplace_products?"))!;
    expect(products).toContain("status=eq.active");
    expect(products).toContain("admin_removed=eq.false");
    expect(products).toContain("seo_indexable=not.is.false");
    const jobs = queries.find((q) => q.startsWith("marketplace_listings?"))!;
    expect(jobs).toContain("is_active=eq.true");
    expect(jobs).toContain("status=in.(open,awarded,in_progress)");
    expect(jobs).toContain("seo_indexable=not.is.false");
  });

  it("keeps the other marketplace URLs when one table fails", async () => {
    const urls = await collectMarketplaceUrls({
      getJson: getJsonFrom({ ...tables, marketplace_listings: new Error("timeout") }),
      today: "2027-01-02",
    });
    expect(urls.some((u) => u.path === `/marketplace/products/${SHOP}/`)).toBe(true);
    expect(urls.some((u) => u.path === `/marketplace/${JOB}/`)).toBe(false);
  });
});

const ENV = { SITE_URL: "https://freluxtools.com", VITE_SUPABASE_URL: "https://db.example.co", VITE_SUPABASE_ANON_KEY: "anon" };
const res = (body: unknown, status = 200) =>
  ({ ok: status < 300, status, json: async () => body, text: async () => String(body) }) as unknown as Response;

describe("/marketplace-sitemap.xml and feeds", () => {
  it("serves a marketplace-only XML sitemap on the canonical host", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      const table = url.split("/rest/v1/")[1]?.split("?")[0] ?? "";
      return res(tables[table] ?? []);
    });
    const handler = createHandler({ fetchImpl: fetchImpl as never, env: ENV, now: () => new Date("2027-01-02T12:00:00Z") });
    const out = await handler({});
    expect(out.statusCode).toBe(200);
    expect(out.headers["Content-Type"]).toBe("application/xml; charset=utf-8");
    expect(out.body).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(out.body).toContain(`<loc>https://freluxtools.com/marketplace/products/${SHOP}/</loc>`);
    const locs = [...out.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.every((l) => /^https:\/\/freluxtools\.com\/(marketplace|suppliers)\//.test(l))).toBe(true);
  });

  it("still serves a valid sitemap when the database is not reachable", async () => {
    const handler = createHandler({ fetchImpl: vi.fn(async () => res([], 500)) as never, env: ENV });
    const out = await handler({});
    expect(out.statusCode).toBe(200);
    expect(out.body).toContain("<urlset");
    expect(out.body).toContain("<loc>https://freluxtools.com/marketplace/</loc>");
  });

  it("relays each feed with the right media type", async () => {
    const fetchImpl = vi.fn(async (_url: string) => res("<rss/>"));
    const handler = createHandler({ fetchImpl: fetchImpl as never, env: ENV });
    const expected: Record<string, string> = {
      json: "application/json; charset=utf-8",
      md: "text/markdown; charset=utf-8",
      xml: "application/rss+xml; charset=utf-8",
    };
    for (const [format, type] of Object.entries(expected)) {
      const out = await handler({ queryStringParameters: { format } });
      expect(out.statusCode).toBe(200);
      expect(out.headers["Content-Type"]).toBe(type);
    }
    expect(fetchImpl.mock.calls.map(([u]) => u)).toContain("https://db.example.co/functions/v1/sitemap?format=xml");
    expect((await handler({ queryStringParameters: { format: "csv" } })).statusCode).toBe(404);
  });

  it("asks crawlers to retry when the feed source is down", async () => {
    const handler = createHandler({ fetchImpl: vi.fn(async () => res("", 502)) as never, env: ENV });
    const out = await handler({ queryStringParameters: { format: "json" } });
    expect(out.statusCode).toBe(503);
    expect(out.headers["Retry-After"]).toBe("300");
  });
});
