/**
 * Behaviour of the crawler page for Pro Connect profiles and trade + place
 * pages (netlify/functions/pro-connect-page.js). What a search engine
 * receives for each kind of URL.
 */
import { describe, it, expect } from "vitest";
import { createHandler as createHandlerJs } from "../../../netlify/functions/pro-connect-page.js";

type PageResponse = { statusCode: number; body: string; headers: Record<string, string | undefined> };
const createHandler = createHandlerJs as unknown as (o: unknown) => (e: unknown) => Promise<PageResponse>;
import { redactContacts, buildProProfilePage } from "../../../scripts/lib/pro-connect-seo-page.mjs";
import { proCoverageFromProfiles } from "../../../supabase/functions/_shared/pro-coverage";
import { redactContacts as redactTs } from "@/lib/pro-connect-schema";

const SHELL = `<!doctype html><html lang="en"><head><title>Home</title><meta name="description" content="home" /><meta name="robots" content="index, follow" /><link rel="canonical" href="https://freluxtools.com/" /></head><body>
    <div id="root">
    </div>
  </body></html>`;

const owerri = { slug: "owerri-new-owerri", area: "New Owerri", city: "Owerri", state: "Imo", country: "NG" };
const pro = (over: Record<string, unknown> = {}) => ({
  slug: "chidi-pop",
  display_name: "Chidi Okafor",
  business_name: "Chidi POP Works",
  bio: "POP ceiling installer. Call 08031234567 or chidi@example.com for a quote.",
  profile_image_url: "https://cdn.example.com/chidi.jpg",
  years_experience: 8,
  verification_status: "verified",
  is_listed: true,
  allow_search_indexing: true,
  seo_indexable: true,
  seo_title: null,
  seo_description: null,
  country: "NG",
  service_area_text: "Owerri",
  rating_avg: 4.5,
  rating_count: 2,
  updated_at: "2027-01-01T00:00:00Z",
  category: { name: "POP Installers", slug: "pop-installers" },
  pro_profile_services: [{ service: { name: "POP Ceiling" } }],
  pro_profile_locations: [{ location: owerri }],
  ...over,
});

type Db = { profiles?: unknown[]; fail?: boolean };
function setup(db: Db) {
  const calls: string[] = [];
  const fetchImpl = async (url: string) => {
    calls.push(url);
    if (url.endsWith("/index.html")) return new Response(SHELL, { status: 200 });
    if (db.fail) return new Response("down", { status: 500 });
    const u = new URL(url);
    const table = u.pathname.split("/").pop();
    if (table === "pro_categories")
      return Response.json(
        u.searchParams.get("slug") === "eq.pop-installers"
          ? [{ id: "cat-pop", slug: "pop-installers", name: "POP Installers", seo_indexable: true }]
          : [],
      );
    if (table === "pro_locations") return Response.json([{ id: "loc-1", ...owerri, seo_indexable: true }]);
    if (table === "pro_profiles") {
      const slug = u.searchParams.get("slug");
      const rows = (db.profiles ?? []) as Array<{ slug: string }>;
      return Response.json(slug ? rows.filter((r) => `eq.${r.slug}` === slug) : rows);
    }
    return Response.json([]);
  };
  const handler = createHandler({
    fetchImpl,
    env: { SITE_URL: "https://freluxtools.com", VITE_SUPABASE_URL: "https://db.example", VITE_SUPABASE_ANON_KEY: "anon" },
  });
  return { handler, calls };
}

const robots = (body: string) => /<meta name="robots" content="([^"]*)"/.exec(body)?.[1];
const canonical = (body: string) => /<link rel="canonical" href="([^"]*)"/.exec(body)?.[1];

describe("Pro Connect crawler pages", () => {
  it("an indexable profile gets its own title, canonical, schema and text", async () => {
    const { handler } = setup({ profiles: [pro()] });
    const res = await handler({ queryStringParameters: { slug: "chidi-pop" } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("<title>Chidi POP Works | POP Installers in Owerri, Imo | FRELUX Pro Connect</title>");
    expect(canonical(res.body)).toBe("https://freluxtools.com/pro-connect/chidi-pop/");
    expect(robots(res.body)).toMatch(/^index/);
    expect(res.headers["X-Robots-Tag"]).toBeUndefined();
    expect(res.body).toContain('"@type":"ProfessionalService"');
    expect(res.body).toContain('"aggregateRating"');
    expect(res.body).toContain("<h1>Chidi POP Works</h1>");
    // Internal links: the trade + place page and the trade's calculators.
    expect(res.body).toContain('href="/pro/pop-installers/owerri-new-owerri/"');
    expect(res.body).toContain('href="/pop-ceiling-calculator/"');
  });

  it("never prints a phone number or e-mail, even one typed into the bio", async () => {
    const { handler } = setup({ profiles: [pro()] });
    const res = await handler({ queryStringParameters: { slug: "chidi-pop" } });
    expect(res.body).not.toContain("08031234567");
    expect(res.body).not.toContain("chidi@example.com");
    expect(res.body).toContain("[contact via FRELUX]");
    expect(res.body).not.toMatch(/nin_number|contact_phone|mobile_number|tel:|mailto:/);
  });

  it("a listed but thin or opted-out profile is served with noindex", async () => {
    for (const over of [{ bio: "Hi" }, { profile_image_url: null }, { profile_image_url: "  " }, { profile_image_url: "http://cdn.example.com/c.jpg" }, { allow_search_indexing: false }, { verification_status: "pending" }, { pro_profile_locations: [], service_area_text: "" }]) {
      const { handler } = setup({ profiles: [pro(over)] });
      const res = await handler({ queryStringParameters: { slug: "chidi-pop" } });
      expect(res.statusCode).toBe(200);
      expect(robots(res.body)).toBe("noindex, follow");
      expect(res.headers["X-Robots-Tag"]).toBe("noindex, follow");
    }
  });

  it("missing or unlisted profiles are 404 noindex", async () => {
    for (const profiles of [[], [pro({ is_listed: false })]]) {
      const { handler } = setup({ profiles });
      const res = await handler({ queryStringParameters: { slug: "chidi-pop" } });
      expect(res.statusCode).toBe(404);
      expect(res.headers["X-Robots-Tag"]).toBe("noindex, follow");
    }
  });

  it("app routes get the unchanged shell and never query the database", async () => {
    const { handler, calls } = setup({ profiles: [] });
    const res = await handler({ queryStringParameters: { slug: "register/" } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe(SHELL);
    expect(calls.some((c) => c.includes("/rest/v1/"))).toBe(false);
  });

  it("an outage answers 503 with Retry-After so crawlers come back", async () => {
    const { handler } = setup({ fail: true });
    const res = await handler({ queryStringParameters: { slug: "chidi-pop" } });
    expect(res.statusCode).toBe(503);
    expect(res.headers["Retry-After"]).toBe("300");
  });

  it("a trade + place page with a verified pro is indexed and lists them", async () => {
    const { handler } = setup({ profiles: [pro()] });
    const res = await handler({ queryStringParameters: { kind: "trade", category: "pop-installers", location: "owerri-new-owerri/" } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("<title>POP Installers in Owerri, Imo | FRELUX Pro Connect</title>");
    expect(canonical(res.body)).toBe("https://freluxtools.com/pro/pop-installers/owerri-new-owerri/");
    expect(robots(res.body)).toBe("index, follow");
    expect(res.body).toContain('"@type":"ItemList"');
    expect(res.body).toContain('href="/pro-connect/chidi-pop/"');
    // The city-only address used by the sitemap resolves to the same page.
    const city = await handler({ queryStringParameters: { kind: "trade", category: "pop-installers", location: "owerri" } });
    expect(robots(city.body)).toBe("index, follow");
  });

  it("an empty trade + place page is noindex, an unknown trade is 404", async () => {
    const { handler } = setup({ profiles: [pro({ bio: "short" })] });
    const empty = await handler({ queryStringParameters: { kind: "trade", category: "pop-installers", location: "owerri" } });
    expect(robots(empty.body)).toBe("noindex, follow");
    expect(empty.body).not.toContain('"@type":"ItemList"');
    const unknown = await handler({ queryStringParameters: { kind: "trade", category: "astronauts", location: "owerri" } });
    expect(unknown.statusCode).toBe(404);
  });
});

describe("contact redaction", () => {
  it("masks phone numbers and e-mails but keeps years and counts", () => {
    for (const fn of [redactContacts, redactTs]) {
      const out = fn("Call +234 803 123 4567 / 09122007381, mail a.b@x.co. Since 2019, 15 years, 2024-2025.");
      expect(out).not.toMatch(/803|09122007381|a\.b@x\.co/);
      expect(out).toContain("2019");
      expect(out).toContain("15 years");
      expect(out).toContain("2024-2025");
    }
  });

  it("shows public portfolio photos with alt text and drops unsafe image URLs", () => {
    const page = buildProProfilePage(
      pro({
        profile_image_url: null,
        pro_portfolio_items: [
          { title: "Duplex ceiling", sort_order: 1, image_urls: ["https://cdn.example/a.jpg", "javascript:alert(1)"] },
        ],
      }),
    );
    expect(page!.contentHtml).toContain('<img src="https://cdn.example/a.jpg" alt="Duplex ceiling"');
    expect(page!.contentHtml).not.toContain("javascript:");
    expect(page!.ogImage).toBe("https://cdn.example/a.jpg");
    expect(JSON.stringify(page!.structuredData)).toContain("https://cdn.example/a.jpg");
  });

  it("the page builder returns null for unlisted rows", () => {
    expect(buildProProfilePage(pro({ is_listed: false }))).toBeNull();
  });
});

describe("sitemap supply for trade + place pages", () => {
  it("pairs each profile's category with its own locations only", () => {
    const cov = proCoverageFromProfiles([
      { category_id: "c1", pro_profile_locations: [{ location_id: "l1" }, { location_id: "l2" }] },
      { category_id: "c2", pro_profile_locations: [] },
      { category_id: "", pro_profile_locations: [{ location_id: "l9" }] },
    ]);
    expect([...cov].sort()).toEqual(["c1|l1", "c1|l2"]);
  });
});
