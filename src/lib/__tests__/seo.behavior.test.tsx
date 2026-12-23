import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useBreadcrumbJsonLd, useFaqJsonLd, useSeo } from "@/lib/seo";

function SeoProbe(props: Parameters<typeof useSeo>[0]) {
  useSeo(props);
  return null;
}

function FaqProbe({ items }: { items: { question: string; answer: string }[] }) {
  useFaqJsonLd(items);
  return null;
}

function BreadcrumbProbe({ items }: { items: { name: string; path: string }[] }) {
  useBreadcrumbJsonLd(items);
  return null;
}

describe("website SEO hook behavior and regressions", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    window.history.replaceState({}, "", "/paint-calculator/");
  });

  afterEach(() => {
    document.head.innerHTML = "";
  });

  it("normalizes canonicalPath without double trailing slashes or missing leading slashes", () => {
    const { rerender } = render(
      <SeoProbe title="Paint" description="Desc" canonicalPath="/paint-calculator/" />,
    );
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://freluxtools.com/paint-calculator/",
    );
    expect(document.head.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(
      "https://freluxtools.com/paint-calculator/",
    );

    rerender(<SeoProbe title="Tile" description="Desc" canonicalPath="tile-calculator" />);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://freluxtools.com/tile-calculator/",
    );

    rerender(<SeoProbe title="Home" description="Desc" canonicalPath="/" />);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://freluxtools.com/",
    );
  });

  it("removes stale meta[name=keywords] when navigating to a page without keywords", () => {
    const { rerender } = render(
      <SeoProbe
        title="Page A"
        description="A"
        canonicalPath="/a"
        keywords="paint, primer, walls"
      />,
    );
    expect(document.head.querySelector('meta[name="keywords"]')?.getAttribute("content")).toBe(
      "paint, primer, walls",
    );

    rerender(<SeoProbe title="Page B" description="B" canonicalPath="/b" />);
    expect(document.head.querySelector('meta[name="keywords"]')).toBeNull();
  });

  it("skips injecting #faq-jsonld when prerendered #faq-structured-data already exists", () => {
    const staticScript = document.createElement("script");
    staticScript.id = "faq-structured-data";
    staticScript.type = "application/ld+json";
    staticScript.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [],
    });
    document.head.appendChild(staticScript);

    const items = [{ question: "How much paint?", answer: "Measure area first." }];
    const { rerender } = render(<FaqProbe items={items} />);
    expect(document.getElementById("faq-jsonld")).toBeNull();

    staticScript.remove();
    rerender(<FaqProbe items={[...items, { question: "Coats?", answer: "Two coats." }]} />);
    const injected = document.getElementById("faq-jsonld");
    expect(injected).not.toBeNull();
    const parsed = JSON.parse(injected?.textContent ?? "{}");
    expect(parsed["@type"]).toBe("FAQPage");
    expect(parsed.mainEntity).toHaveLength(2);
  });

  it("normalizes breadcrumb item URLs without double trailing slashes or missing leading slashes", () => {
    render(
      <BreadcrumbProbe
        items={[
          { name: "Learn", path: "/learn/" },
          { name: "Guides", path: "learn/guides" },
        ]}
      />,
    );
    const script = document.getElementById("breadcrumb-jsonld");
    expect(script).not.toBeNull();
    const parsed = JSON.parse(script?.textContent ?? "{}");
    expect(parsed.itemListElement[1].item).toBe("https://freluxtools.com/learn/");
    expect(parsed.itemListElement[2].item).toBe("https://freluxtools.com/learn/guides/");
  });
});
