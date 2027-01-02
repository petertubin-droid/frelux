import { describe, it, expect } from "vitest";
import {
  organizationSchema,
  siteGraph,
  breadcrumbSchema,
  faqSchema,
  productSchema,
  howToSchema,
  webPageSchema,
  SCHEMA_IDS,
} from "./structured-data";

// The canonical origin lives in site-config so a domain switch never
// needs a test edit. Never hardcode the host here.
import { SITE_URL } from "@/lib/site-config";
const SITE_NAME = "FRELUX";

describe("organizationSchema", () => {
  it("returns the one Organization entity with a stable @id", () => {
    const schema = organizationSchema();
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("Organization");
    expect(schema["@id"]).toBe(SCHEMA_IDS.organization);
  });

  it("carries the legal entity and its brand aliases", () => {
    const schema = organizationSchema();
    expect(schema.name).toBe("FRELUX DIGITAL TECHNOLOGIES LIMITED");
    expect(schema.alternateName).toContain("FRELUX");
    expect(schema.url).toBe(SITE_URL);
  });

  it("declares a logo and only verified official social profiles", () => {
    const schema = organizationSchema() as Record<string, unknown>;
    expect(String(schema.logo)).toContain("/logo-mark.png");
    expect(schema.sameAs).toEqual([
      "https://x.com/freluxtools",
      "https://www.youtube.com/@freluxtools",
      "https://www.instagram.com/freluxtools/",
    ]);
  });

  it("does not invent a price or a rating for the platform", () => {
    const schema = organizationSchema() as Record<string, unknown>;
    expect(schema.offers).toBeUndefined();
    expect(schema.aggregateRating).toBeUndefined();
  });
});

describe("siteGraph", () => {
  // The graph is a union of node shapes, so tests read it as loose records and
  // assert on the fields each type actually carries.
  const graph = siteGraph() as unknown as {
    "@context": string;
    "@graph": Array<Record<string, unknown>>;
  };
  const byType = (type: string) =>
    graph["@graph"].find((node) => node["@type"] === type) as Record<
      string,
      unknown
    >;

  it("emits one node per entity type", () => {
    expect(graph["@context"]).toBe("https://schema.org");
    expect(graph["@graph"].map((n) => n["@type"]).sort()).toEqual([
      "Organization",
      "Service",
      "SoftwareApplication",
      "WebSite",
    ]);
  });

  it("links every node to the organization by @id", () => {
    expect(byType("WebSite").publisher).toEqual({
      "@id": SCHEMA_IDS.organization,
    });
    expect(byType("SoftwareApplication").publisher).toEqual({
      "@id": SCHEMA_IDS.organization,
    });
    expect(byType("Service").provider).toEqual({
      "@id": SCHEMA_IDS.organization,
    });
  });

  it("declares the site language and keeps the app part of the site", () => {
    expect(byType("WebSite").inLanguage).toBe("en");
    expect(byType("SoftwareApplication").isPartOf).toEqual({
      "@id": SCHEMA_IDS.website,
    });
  });
});

describe("breadcrumbSchema", () => {
  it("returns a BreadcrumbList with correct @context and @type", () => {
    const schema = breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Colors", path: "/colors" },
    ]);
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("BreadcrumbList");
  });

  it("maps items to ListItem entries with correct positions (1-based)", () => {
    const items = [
      { name: "Home", path: "/" },
      { name: "Colors", path: "/colors" },
      { name: "Navy", path: "/colors/navy" },
    ];
    const schema = breadcrumbSchema(items);
    expect(schema.itemListElement).toHaveLength(3);
    schema.itemListElement.forEach((el, index) => {
      expect(el["@type"]).toBe("ListItem");
      expect(el.position).toBe(index + 1);
      expect(el.name).toBe(items[index].name);
      expect(el.item).toBe(`${SITE_URL}${items[index].path}`);
    });
  });

  it("builds fully-qualified item URLs from paths", () => {
    const schema = breadcrumbSchema([{ name: "Blog", path: "/blog/post-1" }]);
    expect(schema.itemListElement[0].item).toBe(`${SITE_URL}/blog/post-1`);
  });

  it("handles an empty array (no items)", () => {
    const schema = breadcrumbSchema([]);
    expect(schema["@type"]).toBe("BreadcrumbList");
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema.itemListElement).toEqual([]);
  });

  it("handles a single item with position 1", () => {
    const schema = breadcrumbSchema([{ name: "Home", path: "/" }]);
    expect(schema.itemListElement).toHaveLength(1);
    expect(schema.itemListElement[0]).toEqual({
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: `${SITE_URL}/`,
    });
  });
});

describe("faqSchema", () => {
  it("returns a FAQPage with correct @context and @type", () => {
    const schema = faqSchema([
      { question: "What is paint?", answer: "A liquid coating." },
    ]);
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("FAQPage");
  });

  it("maps items to Question/Answer structures", () => {
    const items = [
      { question: "How much paint do I need?", answer: "Use the calculator." },
      { question: "What colors are popular?", answer: "Neutral tones." },
    ];
    const schema = faqSchema(items);
    expect(schema.mainEntity).toHaveLength(2);
    schema.mainEntity.forEach((entity, i) => {
      expect(entity["@type"]).toBe("Question");
      expect(entity.name).toBe(items[i].question);
      expect(entity.acceptedAnswer["@type"]).toBe("Answer");
      expect(entity.acceptedAnswer.text).toBe(items[i].answer);
    });
  });

  it("handles an empty array", () => {
    const schema = faqSchema([]);
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema.mainEntity).toEqual([]);
  });

  it("handles a single item", () => {
    const schema = faqSchema([
      { question: "One question?", answer: "One answer." },
    ]);
    expect(schema.mainEntity).toHaveLength(1);
    expect(schema.mainEntity[0].name).toBe("One question?");
    expect(schema.mainEntity[0].acceptedAnswer.text).toBe("One answer.");
  });
});

describe("productSchema (colour reference entity)", () => {
  // Search Console "Product snippets" warned about missing aggregateRating
  // and review on Product markup (2026-10-10). A paint colour is not a
  // merchant product and FRELUX never fabricates ratings, so colour pages
  // emit a DefinedTerm instead of a Product.
  it("returns a DefinedTerm, never a Product", () => {
    const schema = productSchema({
      name: "Navy Blue",
      description: "A deep navy paint color.",
      slug: "navy-blue",
    });
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("DefinedTerm");
    expect(schema["@type"]).not.toBe("Product");
  });

  it("builds the url from the slug", () => {
    const schema = productSchema({
      name: "Navy Blue",
      description: "desc",
      slug: "navy-blue",
    });
    expect(schema.url).toBe(`${SITE_URL}/colors/navy-blue`);
  });

  it("belongs to a DefinedTermSet named after the category", () => {
    const withCat = productSchema({
      name: "A",
      description: "d",
      slug: "a",
      category: "Living Room",
    });
    expect(withCat.inDefinedTermSet).toMatchObject({
      "@type": "DefinedTermSet",
      name: `${SITE_NAME} Living Room colours`,
    });
    const withoutCat = productSchema({
      name: "A",
      description: "d",
      slug: "a",
    });
    expect(withoutCat.inDefinedTermSet.name).toBe(`${SITE_NAME} paint colours`);
  });

  it("never carries rating, review or offer fields", () => {
    const schema = productSchema({ name: "A", description: "d", slug: "a" });
    expect(schema).not.toHaveProperty("aggregateRating");
    expect(schema).not.toHaveProperty("review");
    expect(schema).not.toHaveProperty("offers");
  });

  it("includes image when provided and omits it when not", () => {
    const withImage = productSchema({
      name: "A",
      description: "d",
      slug: "a",
      image: "https://example.com/img.png",
    });
    expect(withImage.image).toBe("https://example.com/img.png");

    const withoutImage = productSchema({
      name: "A",
      description: "d",
      slug: "a",
    });
    expect(withoutImage).not.toHaveProperty("image");
  });
});

describe("howToSchema", () => {
  it("returns a HowTo schema with correct @context and @type", () => {
    const schema = howToSchema({
      name: "How to paint a wall",
      description: "Step by step.",
      steps: [{ name: "Prep", text: "Clean the wall." }],
      slug: "paint-wall",
    });
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("HowTo");
  });

  it("maps steps to HowToStep entries with 1-based positions", () => {
    const steps = [
      { name: "Prep", text: "Clean." },
      { name: "Prime", text: "Apply primer." },
      { name: "Paint", text: "Apply paint." },
    ];
    const schema = howToSchema({
      name: "T",
      description: "D",
      steps,
      slug: "s",
    });
    expect(schema.step).toHaveLength(3);
    schema.step.forEach((s, i) => {
      expect(s["@type"]).toBe("HowToStep");
      expect(s.position).toBe(i + 1);
      expect(s.name).toBe(steps[i].name);
      expect(s.text).toBe(steps[i].text);
    });
  });

  it("includes a HowToTool referencing the site name", () => {
    const schema = howToSchema({
      name: "T",
      description: "D",
      steps: [],
      slug: "s",
    });
    expect(schema.tool).toMatchObject({
      "@type": "HowToTool",
      name: SITE_NAME,
    });
  });

  it("handles an empty steps array", () => {
    const schema = howToSchema({
      name: "T",
      description: "D",
      steps: [],
      slug: "s",
    });
    expect(schema.step).toEqual([]);
  });
});

describe("webPageSchema", () => {
  it("returns a WebPage schema with correct @context and @type", () => {
    const schema = webPageSchema({
      name: "About",
      description: "About us",
      path: "/about",
    });
    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("WebPage");
  });

  it("builds the url from the path", () => {
    const schema = webPageSchema({
      name: "About",
      description: "About us",
      path: "/about",
    });
    expect(schema.url).toBe(`${SITE_URL}/about`);
  });

  it("includes name and description", () => {
    const schema = webPageSchema({
      name: "Contact",
      description: "Get in touch",
      path: "/contact",
    });
    expect(schema.name).toBe("Contact");
    expect(schema.description).toBe("Get in touch");
  });

  it("includes breadcrumb (BreadcrumbList) when provided and non-empty", () => {
    const schema = webPageSchema({
      name: "Color",
      description: "A color page",
      path: "/colors/navy",
      breadcrumbs: [{ name: "Colors", path: "/colors" }],
    });
    expect(schema.breadcrumb).toBeDefined();
    expect((schema.breadcrumb as { "@type": string })["@type"]).toBe(
      "BreadcrumbList",
    );
  });

  it("omits breadcrumb when not provided", () => {
    const schema = webPageSchema({
      name: "About",
      description: "About",
      path: "/about",
    });
    expect(schema).not.toHaveProperty("breadcrumb");
  });

  it("omits breadcrumb when provided as an empty array", () => {
    const schema = webPageSchema({
      name: "About",
      description: "About",
      path: "/about",
      breadcrumbs: [],
    });
    expect(schema).not.toHaveProperty("breadcrumb");
  });
});

describe("All schemas share @context", () => {
  it("every exported schema function sets @context to https://schema.org", () => {
    expect(organizationSchema()["@context"]).toBe("https://schema.org");
    expect(breadcrumbSchema([])["@context"]).toBe("https://schema.org");
    expect(faqSchema([])["@context"]).toBe("https://schema.org");
    expect(
      productSchema({ name: "A", description: "d", slug: "a" })["@context"],
    ).toBe("https://schema.org");
    expect(
      howToSchema({ name: "A", description: "d", steps: [], slug: "a" })[
        "@context"
      ],
    ).toBe("https://schema.org");
    expect(siteGraph()["@context"]).toBe("https://schema.org");
    expect(
      webPageSchema({ name: "A", description: "d", path: "/" })["@context"],
    ).toBe("https://schema.org");
  });
});
