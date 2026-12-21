import { describe, it, expect } from "vitest";
import {
  normalizeSchemaList,
  webPageNode,
  hasPageNode,
  articleAuthorNode,
  ORG_ID,
  WEBSITE_ID,
} from "../../../scripts/lib/site-schema.mjs";

const ctx = "https://schema.org";

describe("site schema normaliser", () => {
  it("drops retired HowTo and SpecialAnnouncement blocks", () => {
    const { list, report } = normalizeSchemaList([
      { "@context": ctx, "@type": "HowTo", name: "Mix concrete" },
      { "@context": ctx, "@type": "SpecialAnnouncement", name: "Notice" },
      { "@context": ctx, "@type": "BreadcrumbList", itemListElement: [] },
    ]);
    expect(list.map((n) => n["@type"])).toEqual(["BreadcrumbList"]);
    expect(report.dropped).toEqual(["HowTo", "SpecialAnnouncement"]);
  });

  it("drops a nested HowTo but keeps the page that held it", () => {
    const { list } = normalizeSchemaList([
      {
        "@context": ctx,
        "@type": "WebPage",
        name: "Guide",
        hasPart: [
          { "@type": "HowTo", name: "x" },
          { "@type": "WebPageElement" },
        ],
      },
    ]);
    expect(list[0].hasPart).toEqual([{ "@type": "WebPageElement" }]);
  });

  it("removes a sitelinks SearchAction and keeps other actions", () => {
    const { list } = normalizeSchemaList([
      {
        "@context": ctx,
        "@type": "CollectionPage",
        url: "https://freluxtools.com/calculators/",
        potentialAction: [
          { "@type": "SearchAction", target: "x" },
          { "@type": "ViewAction", target: "y" },
        ],
      },
    ]);
    expect(list[0].potentialAction).toEqual({
      "@type": "ViewAction",
      target: "y",
    });
  });

  it("never restates the site identity the template graph already carries", () => {
    const { list } = normalizeSchemaList([
      {
        "@context": ctx,
        "@type": "Organization",
        name: "FRELUX SMART CALC",
        url: "https://freluxtools.com",
      },
      { "@context": ctx, "@type": "WebSite", url: "https://freluxtools.com/" },
      {
        "@context": ctx,
        "@type": "WebApplication",
        name: "FRELUX",
        url: "https://freluxtools.com",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": ctx,
        "@graph": [{ "@type": "Organization", "@id": ORG_ID }],
      },
      {
        "@context": ctx,
        "@type": "SoftwareApplication",
        name: "Paint Calculator",
        url: "https://freluxtools.com/paint-calculator/",
      },
    ]);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe("Paint Calculator");
  });

  it("turns a nested brand organization into a reference to the site one", () => {
    const { list } = normalizeSchemaList([
      {
        "@context": ctx,
        "@type": "Article",
        headline: "h",
        author: { "@type": "Organization", name: "FRELUX Editorial Desk" },
        publisher: {
          "@type": "Organization",
          name: "FRELUX SMART CALC",
          logo: "x",
        },
        isPartOf: { "@type": "WebSite", url: "https://freluxtools.com" },
      },
    ]);
    expect(list[0].author).toEqual({ "@id": ORG_ID });
    expect(list[0].publisher).toEqual({ "@id": ORG_ID });
    expect(list[0].isPartOf).toEqual({ "@id": WEBSITE_ID });
  });

  it("leaves a third-party organization alone", () => {
    const seller = { "@type": "Organization", name: "Dangote Cement Depot" };
    const { list } = normalizeSchemaList([
      {
        "@context": ctx,
        "@type": "Product",
        name: "Cement",
        offers: {
          "@type": "Offer",
          price: "9000",
          priceCurrency: "NGN",
          seller,
        },
      },
    ]);
    expect(list[0].offers.seller).toEqual(seller);
  });

  it("merges every FAQPage into one, without repeating a question", () => {
    const q = (name: string) => ({
      "@type": "Question",
      name,
      acceptedAnswer: { "@type": "Answer", text: "a" },
    });
    const { list } = normalizeSchemaList([
      {
        "@context": ctx,
        "@type": "FAQPage",
        mainEntity: [q("How many blocks?"), q("What mix?")],
      },
      { "@context": ctx, "@type": "BreadcrumbList", itemListElement: [] },
      {
        "@context": ctx,
        "@type": "FAQPage",
        mainEntity: [q("What mix?"), q("How thick?")],
      },
    ]);
    const faqs = list.filter((n) => n["@type"] === "FAQPage");
    expect(faqs).toHaveLength(1);
    expect(faqs[0].mainEntity.map((x: { name: string }) => x.name)).toEqual([
      "How many blocks?",
      "What mix?",
      "How thick?",
    ]);
  });

  it("gives a free offer a currency and never guesses one for a real price", () => {
    const { list, report } = normalizeSchemaList([
      {
        "@context": ctx,
        "@type": "SoftwareApplication",
        name: "Tile Calculator",
        url: "https://freluxtools.com/tile-calculator/",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": ctx,
        "@type": "Product",
        name: "Tiles",
        offers: { "@type": "Offer", price: "12.50" },
      },
    ]);
    expect(list[0].offers.priceCurrency).toBe("USD");
    expect(list[1].offers.priceCurrency).toBeUndefined();
    expect(report.repairedOffers).toBe(1);
    expect(report.unpricedOffers).toBe(1);
  });

  it("does not invent ratings, reviews or prices", () => {
    const input = [
      {
        "@context": ctx,
        "@type": "SoftwareApplication",
        name: "Paint Calculator",
        url: "https://freluxtools.com/paint-calculator/",
      },
    ];
    const { list } = normalizeSchemaList(input);
    const text = JSON.stringify(list);
    expect(text).not.toMatch(/aggregateRating|review|"price"/i);
  });

  it("drops an exact duplicate block", () => {
    const b = {
      "@context": ctx,
      "@type": "BreadcrumbList",
      itemListElement: [],
    };
    expect(normalizeSchemaList([b, { ...b }]).list).toHaveLength(1);
  });
});

describe("page nodes and authors", () => {
  it("builds a WebPage joined to the site graph", () => {
    const page = webPageNode({
      url: "https://freluxtools.com/verify/",
      name: "Verify",
      description: "d",
    });
    expect(page["@id"]).toBe("https://freluxtools.com/verify/#webpage");
    expect(page.isPartOf).toEqual({ "@id": WEBSITE_ID });
    expect(page.publisher).toEqual({ "@id": ORG_ID });
  });

  it("recognises a page that already describes itself", () => {
    expect(hasPageNode([{ "@type": "CollectionPage" }])).toBe(true);
    expect(
      hasPageNode([{ "@type": ["Article"] }, { "@type": "FAQPage" }]),
    ).toBe(false);
  });

  it("uses a named author when there is one and the organization otherwise", () => {
    expect(articleAuthorNode("Ada Okafor")).toEqual({
      "@type": "Person",
      name: "Ada Okafor",
    });
    expect(articleAuthorNode("FRELUX SMART CALC")).toEqual({ "@id": ORG_ID });
    expect(articleAuthorNode("  ")).toEqual({ "@id": ORG_ID });
  });
});
