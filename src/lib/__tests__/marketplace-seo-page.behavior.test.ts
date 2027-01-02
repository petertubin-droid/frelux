import { describe, expect, it } from "vitest";
import {
  applyNotFoundToShell,
  applyPageToShell,
  buildJobPage,
  buildProductPage,
  formatListedPrice,
  isListingId,
} from "../../../scripts/lib/marketplace-seo-page.mjs";

const SITE = "https://freluxtools.com";
const SHOP_ID = "849a0fa4-f233-48e9-8a6d-51f180a0eaa6";
const GOODS_ID = "2b6f1c1e-4a8d-4f7e-9c10-0c3a1f8e5d21";
const JOB_ID = "7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f";

// The one live shop as stored today: no price, a published phone number.
const shop = (over: Record<string, unknown> = {}) => ({
  id: SHOP_ID,
  listing_kind: "shop",
  title: "Superb-pec chemicals",
  business_name: "Superb-pec",
  description: "We sell all kinds of paint chemicals and materials",
  price: null,
  currency: "NGN",
  unit: "bag",
  quantity: 1,
  status: "active",
  admin_removed: false,
  seo_indexable: true,
  seo_title: "Superb-pec chemicals - Superb-pec | FRELUX Marketplace",
  seo_description: null,
  opening_hours: "Mon to Sat, 8am to 6pm",
  contact_phone: "+234 816 540 2995",
  address: "Orlu road Amakaohia",
  location_city: "Owerri",
  location_state: "Imo",
  location_country: "NG",
  latitude: 5.485,
  longitude: 7.035,
  images: ["https://cdn.example.com/shop.jpg"],
  primary_image_idx: 0,
  delivery_available: true,
  pickup_available: true,
  specs: {},
  updated_at: "2027-01-02T07:08:50.908Z",
  category: { name: "Painting Materials", slug: "painting-materials" },
  ...over,
});

const goods = (over: Record<string, unknown> = {}) => ({
  ...shop(),
  id: GOODS_ID,
  listing_kind: "material",
  title: "Dangote cement 50kg",
  business_name: null,
  seo_title: null,
  price: 9500,
  currency: "ngn",
  quantity: 40,
  condition: "new",
  specs: { supplier_name: "Owerri Depot" },
  ...over,
});

const job = (over: Record<string, unknown> = {}) => ({
  id: JOB_ID,
  title: "Plaster a 3-bedroom bungalow",
  description: "Internal and external plastering",
  status: "open",
  is_active: true,
  admin_removed: false,
  seo_indexable: true,
  budget_min: 400000,
  budget_max: 650000,
  currency: "NGN",
  location_city: "Enugu",
  location_state: "Enugu",
  location_country: "NG",
  created_at: "2027-01-01T09:00:00Z",
  updated_at: "2027-01-02T09:00:00Z",
  ...over,
});

const SHELL = `<!doctype html><html lang="en"><head>
  <title>FRELUX: Building Cost in Nigeria</title>
  <meta name="description" content="Home page" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="https://freluxtools.com/" />
  <link rel="alternate" hreflang="fr" href="https://freluxtools.com/fr/" />
  <meta property="og:title" content="Home" />
  <meta property="og:url" content="https://freluxtools.com/" />
  <meta property="og:type" content="website" />
  <meta name="twitter:title" content="Home" />
  <script type="application/ld+json">{"@type":"Organization"}</script>
  <script type="application/ld+json" id="prerender-sd-0">{"@type":"WebPage","name":"Home"}</script>
  <script type="application/ld+json" id="faq-structured-data">{"@type":"FAQPage"}</script>
</head><body>
    <div id="root">
      <main><h1>Home hero</h1></main>
    </div>
</body></html>`;

const ldBlocks = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) =>
    JSON.parse(m[1]),
  );

describe("price formatting for crawler pages", () => {
  it("never turns a missing or zero price into a listed price", () => {
    expect(formatListedPrice(null, "NGN")).toBeNull();
    expect(formatListedPrice(undefined, "NGN")).toBeNull();
    expect(formatListedPrice("", "NGN")).toBeNull();
    expect(formatListedPrice(0, "NGN")).toBeNull();
    expect(formatListedPrice(-5, "NGN")).toBeNull();
    expect(formatListedPrice(100, "")).toBeNull();
    expect(formatListedPrice(100, "naira")).toBeNull();
    expect(formatListedPrice(9500, "ngn")).toMatch(/9,500/);
  });

  it("recognises listing ids and rejects app routes", () => {
    expect(isListingId(SHOP_ID)).toBe(true);
    for (const route of ["post", "my-listings", "products", "my", "new", "", "../etc"]) {
      expect(isListingId(route)).toBe(false);
    }
  });
});

describe("shop pages", () => {
  it("describes a shop as a HardwareStore with its real details and no price, rating or phone", () => {
    const page = buildProductPage(shop(), { siteUrl: SITE })!;
    expect(page.kind).toBe("shop");
    expect(page.url).toBe(`${SITE}/marketplace/products/${SHOP_ID}/`);
    expect(page.title).toBe("Superb-pec chemicals - Superb-pec | FRELUX Marketplace");
    const [store, crumbs] = page.structuredData as Record<string, any>[];
    expect(store["@type"]).toBe("HardwareStore");
    expect(store.name).toBe("Superb-pec");
    expect(store.openingHours).toBe("Mon to Sat, 8am to 6pm");
    expect(store.address).toMatchObject({ streetAddress: "Orlu road Amakaohia", addressLocality: "Owerri" });
    expect(store.geo).toMatchObject({ latitude: 5.485, longitude: 7.035 });
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    const all = JSON.stringify(page.structuredData) + page.contentHtml;
    expect(all).not.toMatch(/"Product"|offers|priceCurrency|rating|review/i);
    expect(all).not.toContain("0.00");
    expect(all).not.toContain("816 540 2995");
    expect(page.contentHtml).toContain("Opening hours");
    expect(page.contentHtml).toContain("Owerri, Imo, NG");
    expect(page.contentHtml).toContain("offered by the shop");
  });

  it("falls back to a descriptive title when the shop has no SEO title yet", () => {
    const page = buildProductPage(shop({ seo_title: "", seo_description: "" }), { siteUrl: SITE })!;
    expect(page.title).toBe("Superb-pec chemicals | FRELUX Marketplace");
    expect(page.description).toContain("Superb-pec, building supply shop");
    expect(page.description).toContain("in Owerri, Imo, NG");
  });
});

describe("goods pages", () => {
  it("describes priced goods as a Product with an Offer at the listing URL", () => {
    const page = buildProductPage(goods(), { siteUrl: SITE })!;
    const product = (page.structuredData as Record<string, any>[])[0];
    expect(product["@type"]).toBe("Product");
    expect(product.offers).toMatchObject({
      url: `${SITE}/marketplace/products/${GOODS_ID}/`,
      price: "9500.00",
      priceCurrency: "NGN",
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { name: "Owerri Depot" },
    });
    expect(page.title).toBe("Dangote cement 50kg from Owerri Depot | FRELUX Marketplace");
    expect(page.ogType).toBe("product");
    expect(page.contentHtml).toContain("Listed price");
  });

  it("publishes unpriced goods without Product markup or a made-up price", () => {
    const page = buildProductPage(goods({ price: null }), { siteUrl: SITE })!;
    const types = (page.structuredData as Record<string, any>[]).map((b) => b["@type"]);
    expect(types).toEqual(["BreadcrumbList"]);
    expect(page.contentHtml).toContain("not listed; ask the supplier");
    expect(page.contentHtml).not.toContain("Listed price");
  });

  it("marks sold-out goods out of stock", () => {
    const page = buildProductPage(goods({ quantity: 0 }), { siteUrl: SITE })!;
    expect((page.structuredData as Record<string, any>[])[0].offers.availability).toBe(
      "https://schema.org/OutOfStock",
    );
  });

  it("escapes seller text so it cannot break the page", () => {
    const page = buildProductPage(goods({ title: `<script>alert(1)</script>`, description: `a "b" & c` }), {
      siteUrl: SITE,
    })!;
    expect(page.contentHtml).not.toContain("<script>");
    expect(page.contentHtml).toContain("&lt;script&gt;");
    expect(page.contentHtml).toContain("a &quot;b&quot; &amp; c");
  });

  it("publishes nothing for listings that are not public", () => {
    for (const over of [
      { status: "removed" },
      { status: "sold" },
      { status: "draft" },
      { admin_removed: true },
      { seo_indexable: false },
      { id: "not-a-uuid" },
      { title: "" },
    ]) {
      expect(buildProductPage(goods(over), { siteUrl: SITE })).toBeNull();
      expect(buildProductPage(shop(over), { siteUrl: SITE })).toBeNull();
    }
  });
});

describe("job pages", () => {
  it("describes an open job as a JobPosting with its budget and location", () => {
    const page = buildJobPage(job(), { siteUrl: SITE })!;
    expect(page.url).toBe(`${SITE}/marketplace/${JOB_ID}/`);
    const posting = (page.structuredData as Record<string, any>[])[0];
    expect(posting["@type"]).toBe("JobPosting");
    expect(posting.baseSalary).toMatchObject({ currency: "NGN", minValue: 400000, maxValue: 650000 });
    expect(posting.jobLocation.address).toMatchObject({ addressLocality: "Enugu", addressCountry: "NG" });
    expect(page.contentHtml).toContain("Open for bids");
  });

  it("keeps awarded jobs listed but no longer advertises them as open postings", () => {
    const page = buildJobPage(job({ status: "awarded" }), { siteUrl: SITE })!;
    const types = (page.structuredData as Record<string, any>[]).map((b) => b["@type"]);
    expect(types).toEqual(["BreadcrumbList"]);
    expect(page.contentHtml).toContain("Awarded");
  });

  it("publishes nothing for closed, hidden or withheld jobs", () => {
    for (const over of [
      { status: "cancelled" },
      { status: "expired" },
      { status: "completed" },
      { is_active: false },
      { admin_removed: true },
      { seo_indexable: false },
    ]) {
      expect(buildJobPage(job(over), { siteUrl: SITE })).toBeNull();
    }
  });
});

describe("putting a listing into the site shell", () => {
  it("replaces the home page head and body with the listing's own", () => {
    const page = buildProductPage(shop(), { siteUrl: SITE })!;
    const html = applyPageToShell(SHELL, page);
    expect(html).toContain("<title>Superb-pec chemicals - Superb-pec | FRELUX Marketplace</title>");
    expect(html).toContain(`<link rel="canonical" href="${SITE}/marketplace/products/${SHOP_ID}/" />`);
    expect(html).toContain(`<meta property="og:url" content="${SITE}/marketplace/products/${SHOP_ID}/" />`);
    expect(html).toContain('<meta property="og:image" content="https://cdn.example.com/shop.jpg" />');
    expect(html).toMatch(/<meta name="robots" content="index, follow/);
    expect(html).not.toContain('href="https://freluxtools.com/"');
    expect(html).not.toContain("hreflang");
    expect(html).not.toContain("Home hero");
    expect(html).toContain("<h1>Superb-pec chemicals</h1>");
    const types = ldBlocks(html).map((b) => b["@type"]);
    expect(types).toEqual(["Organization", "HardwareStore", "BreadcrumbList"]);
  });

  it("serves a withdrawn listing as noindex with no canonical and no home content", () => {
    const html = applyNotFoundToShell(SHELL, { siteUrl: SITE });
    expect(html).toContain('<meta name="robots" content="noindex, follow" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain("Home hero");
    expect(html).toContain("Listing not available");
    expect(ldBlocks(html).map((b) => b["@type"])).toEqual(["Organization"]);
  });
});
