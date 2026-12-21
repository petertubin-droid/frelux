import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook } from "@testing-library/react";

// Behaviour of the structured data the hydrated page ends with, as a crawler
// that runs JavaScript would read it after the static HTML.

const faq = (q: string) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: "a" },
    },
  ],
});

function addStatic(id: string, data: object) {
  const el = document.createElement("script");
  el.type = "application/ld+json";
  el.id = id;
  el.textContent = JSON.stringify(data);
  document.head.appendChild(el);
}

function blocks() {
  return Array.from(
    document.head.querySelectorAll('script[type="application/ld+json"]'),
  ).map((el) => ({ id: el.id, data: JSON.parse(el.textContent || "{}") }));
}

async function loadSeoAt(path: string) {
  window.history.replaceState({}, "", path);
  vi.resetModules();
  return (await import("../seo")).useSeo;
}

describe("useSeo structured data after hydration", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
  });

  it("keeps the prerendered FAQ and does not add a second one on the landing page", async () => {
    const useSeo = await loadSeoAt("/zz-schema-landing");
    addStatic("faq-structured-data", faq("How many blocks?"));
    addStatic("prerender-sd-0", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [],
    });
    renderHook(() =>
      useSeo({
        title: "Landing",
        description: "d",
        canonicalPath: "/zz-schema-landing",
        structuredDataArray: [
          faq("How many blocks?"),
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Landing",
          },
        ],
      }),
    );
    const faqs = blocks().filter((b) => b.data["@type"] === "FAQPage");
    expect(faqs).toHaveLength(1);
    expect(faqs[0].id).toBe("faq-structured-data");
    expect(blocks().some((b) => b.data["@type"] === "WebPage")).toBe(true);
  });

  it("removes the landing page's static blocks after a client-side navigation", async () => {
    const useSeo = await loadSeoAt("/zz-schema-first");
    addStatic("faq-structured-data", faq("A question about the first page"));
    addStatic("prerender-sd-0", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      name: "first",
    });
    const { rerender } = renderHook(
      (p: { path: string; q: string }) =>
        useSeo({
          title: p.path,
          description: "d",
          canonicalPath: p.path,
          structuredDataArray: [faq(p.q)],
        }),
      { initialProps: { path: "/zz-schema-first", q: "First page question" } },
    );
    window.history.pushState({}, "", "/zz-schema-second");
    rerender({ path: "/zz-schema-second", q: "Second page question" });
    const all = blocks();
    expect(all.find((b) => b.id === "faq-structured-data")).toBeUndefined();
    expect(all.find((b) => b.id === "prerender-sd-0")).toBeUndefined();
    const faqs = all.filter((b) => b.data["@type"] === "FAQPage");
    expect(faqs).toHaveLength(1);
    expect(faqs[0].data.mainEntity[0].name).toBe("Second page question");
  });

  it("never adds a second site organization, website or retired type", async () => {
    const useSeo = await loadSeoAt("/zz-schema-identity");
    renderHook(() =>
      useSeo({
        title: "Identity",
        description: "d",
        canonicalPath: "/zz-schema-identity",
        structuredDataArray: [
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "FRELUX SMART CALC",
            url: "https://freluxtools.com",
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            url: "https://freluxtools.com",
            potentialAction: { "@type": "SearchAction" },
          },
          { "@context": "https://schema.org", "@type": "HowTo", name: "x" },
          {
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Paint Calculator",
            url: "https://freluxtools.com/paint-calculator/",
            offers: { "@type": "Offer", price: "0" },
          },
        ],
      }),
    );
    const types = blocks().map((b) => b.data["@type"]);
    expect(types).toEqual(["SoftwareApplication"]);
    expect(blocks()[0].data.offers.priceCurrency).toBe("USD");
  });
});
