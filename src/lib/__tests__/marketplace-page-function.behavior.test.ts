import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createHandler } from "../../../netlify/functions/marketplace-page.js";

const SHOP_ID = "849a0fa4-f233-48e9-8a6d-51f180a0eaa6";
const JOB_ID = "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f";
const SITE = "https://freluxtools.com";
const ENV = {
  SITE_URL: SITE,
  VITE_SUPABASE_URL: "https://db.example.supabase.co",
  VITE_SUPABASE_ANON_KEY: "anon-test",
};

const SHELL = `<!doctype html><html lang="en"><head>
  <title>FRELUX: Building Cost in Nigeria</title>
  <meta name="description" content="Home" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="https://freluxtools.com/" />
  <meta property="og:url" content="https://freluxtools.com/" />
  <script type="module" src="/assets/index-abc.js"></script>
</head><body>
    <div id="root">
      <main><h1>Home hero</h1></main>
    </div>
</body></html>`;

const newShop = {
  id: SHOP_ID,
  listing_kind: "shop",
  title: "Nnewi Roofing Depot",
  business_name: "Nnewi Roofing Depot",
  description: "Aluminium roofing sheets and accessories",
  status: "active",
  admin_removed: false,
  seo_indexable: true,
  seo_title: null,
  seo_description: null,
  location_city: "Nnewi",
  location_state: "Anambra",
  location_country: "NG",
  images: [],
  updated_at: "2027-01-02T15:00:00Z",
};

const res = (body: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => String(body),
    json: async () => body,
  }) as unknown as Response;

function setup(rows: (table: string) => unknown[] | Error) {
  const fetchImpl = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.endsWith("/index.html")) return res(SHELL);
    const table = url.includes("/marketplace_listings") ? "marketplace_listings" : "marketplace_products";
    const out = rows(table);
    if (out instanceof Error) throw out;
    return res(out);
  });
  const run = createHandler({ fetchImpl: fetchImpl as never, env: ENV });
  const handler = (event: { queryStringParameters?: Record<string, string> }) =>
    run(event) as Promise<{ statusCode: number; headers: Record<string, string>; body: string }>;
  return { fetchImpl, handler };
}

describe("on-demand marketplace pages for listings posted after the last build", () => {
  it("serves a brand-new shop with its own title, canonical, markup and text", async () => {
    const { handler, fetchImpl } = setup(() => [newShop]);
    const out = await handler({ queryStringParameters: { kind: "product", id: SHOP_ID } });
    expect(out.statusCode).toBe(200);
    expect(out.headers["Content-Type"]).toContain("text/html");
    expect(out.body).toContain("<title>Nnewi Roofing Depot | FRELUX Marketplace</title>");
    expect(out.body).toContain(`<link rel="canonical" href="${SITE}/marketplace/products/${SHOP_ID}/" />`);
    expect(out.body).not.toContain('href="https://freluxtools.com/"');
    expect(out.body).toContain('"@type":"HardwareStore"');
    expect(out.body).toContain("Aluminium roofing sheets and accessories");
    expect(out.body).not.toContain("Home hero");
    // The app still boots on top of the crawler content.
    expect(out.body).toContain('<script type="module" src="/assets/index-abc.js"></script>');
    const dbCall = fetchImpl.mock.calls.find(([u]) => String(u).includes("/rest/v1/"))!;
    expect(String(dbCall[0])).toContain(`/rest/v1/marketplace_products?`);
    expect(String(dbCall[0])).toContain(`id=eq.${SHOP_ID}`);
    expect(dbCall[1]?.headers).toMatchObject({ apikey: "anon-test" });
  });

  it("serves a brand-new open job as a JobPosting", async () => {
    const { handler } = setup((t) =>
      t === "marketplace_listings"
        ? [{ id: JOB_ID, title: "Tile a shop floor", status: "open", is_active: true, admin_removed: false, seo_indexable: true, location_city: "Aba" }]
        : [],
    );
    const out = await handler({ queryStringParameters: { kind: "job", id: JOB_ID } });
    expect(out.statusCode).toBe(200);
    expect(out.body).toContain(`<link rel="canonical" href="${SITE}/marketplace/${JOB_ID}/" />`);
    expect(out.body).toContain('"@type":"JobPosting"');
  });

  it("answers 404 noindex without a canonical when the listing is gone or withheld", async () => {
    for (const rows of [[], [{ ...newShop, seo_indexable: false }], [{ ...newShop, status: "removed" }]]) {
      const { handler } = setup(() => rows);
      const out = await handler({ queryStringParameters: { kind: "product", id: SHOP_ID } });
      expect(out.statusCode).toBe(404);
      expect(out.headers["X-Robots-Tag"]).toBe("noindex, follow");
      expect(out.body).toContain('content="noindex, follow"');
      expect(out.body).not.toContain('rel="canonical"');
      expect(out.body).toContain('src="/assets/index-abc.js"');
    }
  });

  it("asks crawlers to retry instead of dropping the page when the database is down", async () => {
    const { handler } = setup(() => new Error("network down"));
    const out = await handler({ queryStringParameters: { kind: "product", id: SHOP_ID } });
    expect(out.statusCode).toBe(503);
    expect(out.headers["Retry-After"]).toBe("300");
    expect(out.headers["Netlify-CDN-Cache-Control"]).toBe("no-store");
    expect(out.body).toContain('src="/assets/index-abc.js"');
  });

  it("hands app routes such as /marketplace/post back to the app untouched, without a database call", async () => {
    const { handler, fetchImpl } = setup(() => [newShop]);
    for (const id of ["post", "my-listings", "my", "products", "category"]) {
      const out = await handler({ queryStringParameters: { kind: "job", id } });
      expect(out.statusCode).toBe(200);
      expect(out.body).toBe(SHELL);
    }
    expect(fetchImpl.mock.calls.some(([u]) => String(u).includes("/rest/v1/"))).toBe(false);
  });

  it("reuses the fetched app shell between requests", async () => {
    const { handler, fetchImpl } = setup(() => [newShop]);
    await handler({ queryStringParameters: { kind: "product", id: SHOP_ID } });
    await handler({ queryStringParameters: { kind: "product", id: SHOP_ID } });
    expect(fetchImpl.mock.calls.filter(([u]) => String(u).endsWith("/index.html"))).toHaveLength(1);
  });
});

describe("netlify routing for listing pages", () => {
  const toml = readFileSync(resolve(__dirname, "../../../netlify.toml"), "utf8");
  const rules = [...toml.matchAll(/\[\[redirects\]\]\s*\n([\s\S]*?)(?=\n\s*\[\[|\n\s*\[[a-z]|$)/g)].map((m) => {
    const block = m[1];
    return {
      from: block.match(/from\s*=\s*"([^"]+)"/)?.[1],
      to: block.match(/to\s*=\s*"([^"]+)"/)?.[1],
      force: /force\s*=\s*true/.test(block),
    };
  });
  const indexOf = (from: string) => rules.findIndex((r) => r.from === from);

  it("sends unbuilt shop, goods and job pages to the renderer before the app-shell rules", () => {
    for (const [from, kind] of [
      ["/marketplace/products/:id", "product"],
      ["/marketplace/products/:id/", "product"],
      ["/marketplace/:id", "job"],
      ["/marketplace/:id/", "job"],
    ]) {
      const i = indexOf(from);
      expect(i, from).toBeGreaterThan(-1);
      expect(rules[i].to).toBe(`/.netlify/functions/marketplace-page?kind=${kind}&id=:id`);
      // Not forced, so pages the build already wrote are served as files first.
      expect(rules[i].force).toBe(false);
      expect(i).toBeLessThan(indexOf("/marketplace/*"));
      expect(i).toBeLessThan(indexOf("/marketplace/*/*"));
    }
  });
});
