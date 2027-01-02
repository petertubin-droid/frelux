import "./index.ts";
import { getHandler, installDeno, resetCapture } from "../_shared/testing/harness.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const handler = getHandler();

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  resetCapture();
  installDeno({
    SUPABASE_URL: "https://test-project.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
    SITE_URL: "https://freluxtools.com",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sitemap edge function", () => {
  it("emits valid XML with canonical trailing slashes and escapes translations", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string | URL) => {
      const s = String(url);
      if (s.includes("/rest/v1/paint_colors")) {
        return Promise.resolve(jsonRes([{ slug: "warm-white", updated_at: "2026-01-15T10:00:00Z" }]));
      }
      if (s.includes("/rest/v1/learn_articles")) {
        return Promise.resolve(jsonRes([{ slug: "paint-guide", published_at: "2026-02-01T00:00:00Z", updated_at: "2026-02-02T00:00:00Z" }]));
      }
      if (s.includes("/rest/v1/content_translations")) {
        return Promise.resolve(
          jsonRes([{ locale: "fr&x", content_key: "paint<guide>" }]),
        );
      }
      return Promise.resolve(jsonRes([]));
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await handler(new Request("https://edge.local/sitemap", { method: "GET" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/xml");

    const xml = await res.text();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<loc>https://freluxtools.com/colors/paint/warm-white/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/learn/paint-guide/</loc>");
    expect(xml).toContain("<lastmod>2026-01-15</lastmod>");
    // Regression: translation locale/content_key must be XML-escaped.
    expect(xml).toContain("fr&amp;x/learn/paint&lt;guide&gt;/");
    expect(xml).not.toContain("paint<guide>");
  });

  it("intersects pro coverage per profile_id and selects category/location ids (no cartesian leak)", async () => {
    const requestedUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string | URL) => {
        const s = String(url);
        requestedUrls.push(s);
        if (s.includes("/rest/v1/pro_categories")) {
          return Promise.resolve(
            jsonRes([
              { id: "cat-plumbing", slug: "plumbing", name: "Plumbing", seo_indexable: true },
              { id: "cat-electrical", slug: "electrical", name: "Electrical", seo_indexable: true },
              { id: "cat-hidden", slug: "hidden", name: "Hidden", seo_indexable: false },
            ]),
          );
        }
        if (s.includes("/rest/v1/pro_locations")) {
          return Promise.resolve(
            jsonRes([
              { id: "loc-lagos", slug: "lagos", state: "Lagos", city: "Lagos", seo_indexable: true },
              { id: "loc-abuja", slug: "abuja", state: "FCT", city: "Abuja", seo_indexable: true },
              { id: "loc-hidden", slug: "hidden-city", state: "X", city: "Y", seo_indexable: false },
            ]),
          );
        }
        // Regression: supply comes from indexable profiles (their own trade
        // + their own places). The old lookup keyed service ids as if they
        // were category ids, so no /pro/ page ever matched.
        if (s.includes("/rest/v1/pro_profiles") && s.includes("pro_profile_locations")) {
          return Promise.resolve(
            jsonRes([
              { category_id: "cat-plumbing", pro_profile_locations: [{ location_id: "loc-lagos" }] },
              { category_id: "cat-electrical", pro_profile_locations: [{ location_id: "loc-abuja" }] },
              { category_id: "cat-hidden", pro_profile_locations: [{ location_id: "loc-hidden" }] },
            ]),
          );
        }
        return Promise.resolve(jsonRes([]));
      }),
    );

    const res = await handler(new Request("https://edge.local/sitemap", { method: "GET" }));
    expect(res.status).toBe(200);
    const xml = await res.text();

    // Regression: pro_categories & pro_locations must request `id`.
    expect(requestedUrls.find((u) => u.includes("pro_categories"))).toContain("select=id,");
    expect(requestedUrls.find((u) => u.includes("pro_locations"))).toContain("select=id,");

    const supply = requestedUrls.find((u) => u.includes("pro_profile_locations"))!;
    expect(supply).toContain("verification_status=eq.verified");
    expect(supply).toContain("seo_indexable=eq.true");
    expect(supply).toContain("allow_search_indexing=eq.true");

    // True per-profile pairs are emitted.
    expect(xml).toContain("<loc>https://freluxtools.com/pro/plumbing/lagos/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/pro/electrical/abuja/</loc>");
    // False cartesian pairs MUST NOT be emitted.
    expect(xml).not.toContain("/pro/plumbing/abuja/");
    expect(xml).not.toContain("/pro/electrical/lagos/");
    // Non-indexable rows are excluded.
    expect(xml).not.toContain("/pro/hidden/");
    expect(xml).not.toContain("/hidden-city/");
  });

  it("degrades gracefully when upstream fetches fail or timestamps are null/invalid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string | URL) => {
        const s = String(url);
        if (s.includes("/rest/v1/paint_colors")) {
          return Promise.resolve(
            jsonRes([
              { slug: "null-date", updated_at: null },
              { slug: "bad-date", updated_at: "not-a-date" },
            ]),
          );
        }
        if (s.includes("/rest/v1/color_combinations")) {
          return Promise.resolve(jsonRes({ message: "db error" }, 500));
        }
        if (s.includes("/rest/v1/learn_articles")) {
          return Promise.resolve(jsonRes({ error: "unexpected object" }, 200));
        }
        return Promise.resolve(jsonRes([]));
      }),
    );

    const res = await handler(new Request("https://edge.local/sitemap", { method: "GET" }));
    expect(res.status).toBe(200);
    const xml = await res.text();
    expect(xml).toContain("<loc>https://freluxtools.com/colors/paint/null-date/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/colors/paint/bad-date/</loc>");
    expect(xml).not.toContain("Invalid Date");
    expect(xml).not.toContain("<lastmod>null</lastmod>");
  });

  it("lists current and upcoming marketplace shops, goods, jobs and only populated categories", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string | URL) => {
        const sUrl = String(url);
        if (sUrl.includes("/rest/v1/marketplace_products")) {
          return Promise.resolve(
            jsonRes([
              {
                id: "849a0fa4-f233-48e9-8a6d-51f180a0eaa6",
                updated_at: "2026-12-30T10:00:00Z",
                seo_indexable: true,
                listing_kind: "shop",
                category_id: "cat-chem",
                status: "active",
                admin_removed: false,
              },
              {
                id: "new-cement-001",
                updated_at: "2027-01-02T12:00:00Z",
                seo_indexable: true,
                listing_kind: "material",
                category_id: "cat-cement",
                status: "active",
                admin_removed: false,
              },
              {
                id: "removed-item",
                updated_at: "2027-01-02T12:00:00Z",
                seo_indexable: true,
                listing_kind: "material",
                category_id: "cat-empty",
                status: "removed",
                admin_removed: false,
              },
              {
                id: "admin-hidden",
                updated_at: "2027-01-02T12:00:00Z",
                seo_indexable: true,
                listing_kind: "shop",
                category_id: "cat-empty",
                status: "active",
                admin_removed: true,
              },
              {
                id: "noindex-item",
                updated_at: "2027-01-02T12:00:00Z",
                seo_indexable: false,
                listing_kind: "material",
                category_id: "cat-empty",
                status: "active",
                admin_removed: false,
              },
              {
                id: "xml&<test>",
                updated_at: "2027-01-02T12:00:00Z",
                seo_indexable: true,
                listing_kind: "material",
                category_id: null,
                status: "active",
                admin_removed: false,
              },
            ]),
          );
        }
        if (sUrl.includes("/rest/v1/marketplace_product_categories")) {
          return Promise.resolve(
            jsonRes([
              { id: "cat-chem", slug: "chemicals", seo_indexable: true, is_active: true },
              { id: "cat-cement", slug: "cement-aggregates", seo_indexable: true, is_active: true },
              { id: "cat-empty", slug: "unused-category", seo_indexable: true, is_active: true },
            ]),
          );
        }
        if (sUrl.includes("/rest/v1/pro_categories")) {
          return Promise.resolve(
            jsonRes([
              { id: "pro-chem", slug: "chemicals", name: "Chemicals", seo_indexable: true },
            ]),
          );
        }
        if (sUrl.includes("/rest/v1/marketplace_listings")) {
          return Promise.resolve(
            jsonRes([
              {
                id: "job-001",
                title: "Duplex Painting",
                updated_at: "2027-01-02T09:00:00Z",
                seo_indexable: true,
                is_active: true,
                admin_removed: false,
              },
            ]),
          );
        }
        return Promise.resolve(jsonRes([]));
      }),
    );

    const res = await handler(new Request("https://edge.local/sitemap", { method: "GET" }));
    expect(res.status).toBe(200);
    const xml = await res.text();

    // Marketplace hub + current shop + upcoming material + job listing
    expect(xml).toContain("<loc>https://freluxtools.com/marketplace/products/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/marketplace/products/849a0fa4-f233-48e9-8a6d-51f180a0eaa6/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/marketplace/products/new-cement-001/</loc>");
    expect(xml).toContain("<loc>https://freluxtools.com/marketplace/job-001/</loc>");

    // Excluded listings
    expect(xml).not.toContain("removed-item");
    expect(xml).not.toContain("admin-hidden");
    expect(xml).not.toContain("noindex-item");

    // XML escaping
    expect(xml).toContain("xml&amp;&lt;test&gt;/");
    expect(xml).not.toContain("xml&<test>");

    // Populated categories emitted once; empty category omitted
    expect(xml).toContain("<loc>https://freluxtools.com/marketplace/category/cement-aggregates/</loc>");
    expect(xml).not.toContain("/marketplace/category/unused-category/");
    const chemMatches = xml.match(/<loc>https:\/\/freluxtools\.com\/marketplace\/category\/chemicals\/<\/loc>/g) ?? [];
    expect(chemMatches.length).toBe(1);
  });
});

describe("marketplace feed formats via sitemap endpoint", () => {
  function seedFeedFetch(overrides: Record<string, Response> = {}) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string | URL) => {
        const sUrl = String(url);
        if (sUrl.includes("/rest/v1/marketplace_products")) {
          if (overrides.products) return Promise.resolve(overrides.products);
          return Promise.resolve(
            jsonRes([
              {
                id: "849a0fa4-f233-48e9-8a6d-51f180a0eaa6",
                title: "Superb-pec chemicals",
                description: "Waterproofing and construction chemicals supplier",
                category_id: "cat-chem",
                listing_kind: "shop",
                business_name: "Superb-pec",
                opening_hours: "Mon to Sat, 8am to 6pm",
                contact_phone: "+234 816 540 2995",
                address: "Orlu road Amakaohia",
                price: null,
                currency: "NGN",
                images: ["https://cdn.example.com/superb-pec.jpg"],
                primary_image_idx: 0,
                location_city: "Owerri",
                location_state: "Imo",
                location_country: "NG",
                delivery_available: true,
                pickup_available: true,
                status: "active",
                admin_removed: false,
                seo_indexable: true,
                updated_at: "2026-12-30T10:00:00Z",
                seller_id: "secret-seller-id",
                admin_notes: "internal-note-never-public",
                specs: { contact_phone: "+234 816 540 2995", contact_email: "private@example.com" },
              },
              {
                id: "prod-cement-1",
                title: "Dangote Cement <script>alert(1)</script> | 50kg",
                description: "Grade 42.5R & fresh batch",
                category_id: "cat-cement",
                listing_kind: "material",
                price: 9500,
                currency: "NGN",
                condition: "new",
                quantity: 50,
                unit: "bag",
                brand: "Dangote",
                images: ["javascript:alert(1)", "https://cdn.example.com/cement.jpg"],
                primary_image_idx: 0,
                location_city: "Lagos",
                location_state: "Lagos",
                location_country: "NG",
                delivery_available: true,
                pickup_available: true,
                status: "active",
                admin_removed: false,
                seo_indexable: true,
                updated_at: "2027-01-02T09:30:00Z",
                seller_id: "private-id-2",
              },
              {
                id: "removed-prod",
                title: "Should Never Appear",
                status: "removed",
                admin_removed: false,
                seo_indexable: true,
              },
              {
                id: "admin-removed-prod",
                title: "Admin Removed Never Appear",
                status: "active",
                admin_removed: true,
                seo_indexable: true,
              },
              {
                id: "noindex-prod",
                title: "Noindex Never Appear",
                status: "active",
                admin_removed: false,
                seo_indexable: false,
              },
            ]),
          );
        }
        if (sUrl.includes("/rest/v1/marketplace_listings")) {
          if (overrides.listings) return Promise.resolve(overrides.listings);
          return Promise.resolve(
            jsonRes([
              {
                id: "job-99",
                title: "4BR Duplex Roof Work",
                description: "Supply and install stone-coated tiles",
                category_id: "cat-cement",
                project_type: "multi_trade",
                location_city: "Abuja",
                location_state: "FCT",
                location_country: "NG",
                budget_min: 1000000,
                budget_max: 2000000,
                currency: "NGN",
                status: "open",
                is_active: true,
                admin_removed: false,
                seo_indexable: true,
                updated_at: "2027-01-02T08:00:00Z",
                user_id: "private-user-id",
              },
            ]),
          );
        }
        if (sUrl.includes("/rest/v1/marketplace_product_categories")) {
          if (overrides.categories) return Promise.resolve(overrides.categories);
          return Promise.resolve(
            jsonRes([
              { id: "cat-chem", slug: "chemicals", name: "Chemicals", is_active: true, seo_indexable: true },
              { id: "cat-cement", slug: "cement-aggregates", name: "Cement & Aggregates", is_active: true, seo_indexable: true },
              { id: "cat-empty", slug: "empty-cat", name: "Empty Category", is_active: true, seo_indexable: true },
            ]),
          );
        }
        return Promise.resolve(jsonRes([]));
      }),
    );
  }

  it("returns structured JSON catalog excluding private fields, removed rows, and empty categories", async () => {
    seedFeedFetch();
    const res = await handler(new Request("https://edge.local/sitemap?format=json", { method: "GET" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/json");
    const raw = await res.text();
    const body = JSON.parse(raw);

    expect(body.counts).toEqual({
      shops: 1,
      products: 1,
      serviceListings: 1,
      categories: 2,
    });
    expect(body.shops[0]).toMatchObject({
      name: "Superb-pec",
      schemaType: "HardwareStore",
      openingHours: "Mon to Sat, 8am to 6pm",
      telephone: "+234 816 540 2995",
      address: "Orlu road Amakaohia",
    });
    expect(body.products[0]).toMatchObject({
      schemaType: "Product",
      price: 9500,
      currency: "NGN",
      brand: "Dangote",
      availability: "https://schema.org/InStock",
      image: "https://cdn.example.com/cement.jpg",
    });
    expect(raw).not.toContain("secret-seller-id");
    expect(raw).not.toContain("internal-note-never-public");
    expect(raw).not.toContain("private@example.com");
    expect(raw).not.toContain("private-user-id");
    expect(raw).not.toContain("javascript:");
    expect(raw).not.toContain("removed-prod");
    expect(raw).not.toContain("admin-removed-prod");
    expect(raw).not.toContain("noindex-prod");
    expect(raw).not.toContain("empty-cat");
  });

  it("returns AI-readable Markdown catalog", async () => {
    seedFeedFetch();
    const res = await handler(new Request("https://edge.local/sitemap?format=md", { method: "GET" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/markdown");
    const md = await res.text();
    expect(md).toContain("# FRELUX Marketplace Live Catalog");
    expect(md).toContain("Superb-pec chemicals");
    expect(md).toContain("NGN 9500.00 / bag");
    expect(md).toContain("4BR Duplex Roof Work");
    expect(md).not.toContain("empty-cat");
  });

  it("returns valid escaped RSS XML feed", async () => {
    seedFeedFetch();
    const res = await handler(new Request("https://edge.local/sitemap?format=xml", { method: "GET" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/xml");
    const xml = await res.text();
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(xml).not.toContain("<script>");
    expect(xml).toContain("Grade 42.5R &amp; fresh batch");
  });

  it("rejects unsupported formats and non-GET requests on feed mode", async () => {
    seedFeedFetch();
    expect(
      (await handler(new Request("https://edge.local/sitemap?format=csv", { method: "GET" }))).status,
    ).toBe(400);
    expect(
      (await handler(new Request("https://edge.local/sitemap?format=json", { method: "POST" }))).status,
    ).toBe(405);
  });

  it("degrades gracefully when upstream tables fail", async () => {
    seedFeedFetch({
      listings: jsonRes({ error: "db outage" }, 500),
      categories: jsonRes({ unexpected: true }, 200),
    });
    const res = await handler(new Request("https://edge.local/sitemap?format=json", { method: "GET" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.counts.shops).toBe(1);
    expect(body.counts.products).toBe(1);
    expect(body.counts.serviceListings).toBe(0);
    expect(body.counts.categories).toBe(0);
  });
});

describe("Pro Connect feed and sitemap privacy guardrails", () => {
  function seedProFetch(overrides: Record<string, Response> = {}) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string | URL) => {
        const sUrl = String(url);
        if (sUrl.includes("/rest/v1/pro_profiles")) {
          if (overrides.profiles) return Promise.resolve(overrides.profiles);
          return Promise.resolve(
            jsonRes([
              {
                id: "pro-good",
                slug: "kingjoe",
                display_name: "kingjoe",
                business_name: "Kingjoe <script>x</script>",
                bio: "Experienced painter and POP ceiling installer in Owerri.",
                category_id: "cat-paint",
                years_experience: 10,
                availability: "available",
                verification_status: "verified",
                is_listed: true,
                allow_search_indexing: true,
                seo_indexable: true,
                country: "NG",
                profile_image_url: "https://cdn.example.com/kingjoe.jpg",
                rating_avg: 4.9,
                rating_count: 5,
                updated_at: "2027-01-02T10:00:00Z",
                user_id: "secret-uid-1",
                nin_number: "99988877766",
                phone_number: "+2349000000001",
                mobile_number: "+2349000000002",
                contact_phone: "+2349000000003",
              },
              {
                id: "pro-optout",
                slug: "hidden-pro",
                display_name: "Hidden Pro",
                bio: "Complete verified bio but opted out of search indexing.",
                category_id: "cat-paint",
                verification_status: "verified",
                is_listed: true,
                allow_search_indexing: false,
                seo_indexable: false,
                service_area_text: "Lagos",
              },
              {
                id: "pro-thin",
                slug: "thin-pro",
                display_name: "Thin Pro",
                bio: "",
                category_id: "cat-paint",
                verification_status: "verified",
                is_listed: true,
                allow_search_indexing: true,
                seo_indexable: true,
                service_area_text: "Lagos",
              },
              {
                id: "pro-unverified",
                slug: "unverified-pro",
                display_name: "Unverified Pro",
                bio: "Has enough bio text but is not verified yet.",
                category_id: "cat-paint",
                verification_status: "unverified",
                is_listed: true,
                allow_search_indexing: true,
                seo_indexable: true,
                service_area_text: "Abuja",
              },
            ]),
          );
        }
        if (sUrl.includes("/rest/v1/pro_categories")) {
          return Promise.resolve(jsonRes([{ id: "cat-paint", name: "Painting", slug: "painting" }]));
        }
        if (sUrl.includes("/rest/v1/pro_services")) {
          return Promise.resolve(jsonRes([{ id: "svc-pop", name: "POP Ceiling" }]));
        }
        if (sUrl.includes("/rest/v1/pro_locations")) {
          return Promise.resolve(jsonRes([{ id: "loc-ow", city: "Owerri", state: "Imo", country: "NG", slug: "owerri" }]));
        }
        if (sUrl.includes("/rest/v1/pro_profile_services")) {
          return Promise.resolve(jsonRes([{ profile_id: "pro-good", service_id: "svc-pop" }]));
        }
        if (sUrl.includes("/rest/v1/pro_profile_locations")) {
          return Promise.resolve(jsonRes([{ profile_id: "pro-good", location_id: "loc-ow" }]));
        }
        return Promise.resolve(jsonRes([]));
      }),
    );
  }

  it("includes only verified, listed, opted-in pro profiles in sitemap XML", async () => {
    seedProFetch();
    const res = await handler(new Request("https://edge.local/sitemap", { method: "GET" }));
    expect(res.status).toBe(200);
    const xml = await res.text();
    expect(xml).toContain("<loc>https://freluxtools.com/pro-connect/kingjoe/</loc>");
    expect(xml).not.toContain("/pro-connect/hidden-pro/");
    expect(xml).not.toContain("/pro-connect/unverified-pro/");
  });

  it("serves privacy-safe JSON, Markdown, and escaped XML Pro Connect feeds", async () => {
    seedProFetch();

    const jsonResObj = await handler(new Request("https://edge.local/sitemap?feed=pro&format=json"));
    expect(jsonResObj.status).toBe(200);
    const raw = await jsonResObj.text();
    const body = JSON.parse(raw);
    expect(body.count).toBe(1);
    expect(body.professionals[0]).toMatchObject({
      slug: "kingjoe",
      schemaType: "ProfessionalService",
      trade: "Painting",
      services: ["POP Ceiling"],
      serviceAreas: ["Owerri, Imo, NG"],
      rating: { average: 4.9, reviewCount: 5 },
    });
    // Strict PII check
    for (const secret of ["secret-uid-1", "99988877766", "2349000000001", "2349000000002", "2349000000003"]) {
      expect(raw).not.toContain(secret);
    }

    const md = await (await handler(new Request("https://edge.local/sitemap?feed=pro&format=md"))).text();
    expect(md).toContain("# FRELUX Pro Connect Verified Professionals");
    expect(md).toContain("Owerri, Imo, NG");
    expect(md).not.toContain("99988877766");

    const xml = await (await handler(new Request("https://edge.local/sitemap?feed=pro&format=xml"))).text();
    expect(xml).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(xml).not.toContain("<script>");
    expect(xml).not.toContain("hidden-pro");
    expect(xml).not.toContain("thin-pro");
    expect(xml).not.toContain("unverified-pro");
  });

  it("rejects bad format or non-GET methods on Pro Connect feed", async () => {
    seedProFetch();
    expect((await handler(new Request("https://edge.local/sitemap?feed=pro&format=yaml"))).status).toBe(400);
    expect((await handler(new Request("https://edge.local/sitemap?feed=pro&format=json", { method: "POST" }))).status).toBe(405);
  });
});
