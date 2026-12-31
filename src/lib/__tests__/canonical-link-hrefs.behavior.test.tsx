import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { canonicalAppHref, installCanonicalLinkHrefs } from "@/lib/canonical-link-hrefs";

const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));
let stop: (() => void) | undefined;
afterEach(() => {
  stop?.();
  stop = undefined;
  cleanup();
});

describe("canonicalAppHref", () => {
  it.each([
    ["/learn/what-is-mineral-stone-paint", "/learn/what-is-mineral-stone-paint/"],
    ["/paint-calculator?unit=m#results", "/paint-calculator/?unit=m#results"],
    ["https://freluxtools.com/tools", "https://freluxtools.com/tools/"],
    ["https://www.freluxtools.com/learn/x", "https://www.freluxtools.com/learn/x/"],
  ])("%s -> %s", (from, to) => {
    expect(canonicalAppHref(from)).toBe(to);
  });

  it.each([
    "/",
    "/learn/",
    "/sitemap.xml",
    "/images/plan.png",
    "#faq",
    "?tab=2",
    "//cdn.example.com/x",
    "https://example.com/page",
    "mailto:hi@freluxtools.com",
    "tel:+234",
    "/api/report",
    "/functions/v1/x",
    "",
  ])("leaves %s as written", (href) => {
    expect(canonicalAppHref(href)).toBe(href);
  });
});

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

describe("links rendered by the app", () => {
  it("a React Router link carries the served address and still navigates", async () => {
    stop = installCanonicalLinkHrefs(document);
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Link to="/learn/cement-sand-ratio-screeding-explained">Screed ratio</Link>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    await flush();
    const link = screen.getByRole("link", { name: "Screed ratio" });
    expect(link).toHaveAttribute("href", "/learn/cement-sand-ratio-screeding-explained/");
    fireEvent.click(link);
    expect(screen.getByTestId("where").textContent).toBe(
      "/learn/cement-sand-ratio-screeding-explained",
    );
  });

  it("fixes links that appear later and links whose target changes", async () => {
    stop = installCanonicalLinkHrefs(document);
    function Toggle() {
      const [slug, setSlug] = useState<string | null>(null);
      return (
        <MemoryRouter>
          <button onClick={() => setSlug((s) => (s ? "types-of-pop-ceiling-designs-and-patterns" : "what-is-mineral-stone-paint"))}>
            next
          </button>
          {slug && <Link to={`/learn/${slug}`}>Guide</Link>}
        </MemoryRouter>
      );
    }
    render(<Toggle />);
    fireEvent.click(screen.getByText("next"));
    await flush();
    expect(screen.getByRole("link", { name: "Guide" })).toHaveAttribute(
      "href",
      "/learn/what-is-mineral-stone-paint/",
    );
    fireEvent.click(screen.getByText("next"));
    await flush();
    expect(screen.getByRole("link", { name: "Guide" })).toHaveAttribute(
      "href",
      "/learn/types-of-pop-ceiling-designs-and-patterns/",
    );
  });

  it("leaves files, other sites and opted-out anchors alone", async () => {
    stop = installCanonicalLinkHrefs(document);
    render(
      <div>
        <a href="/sitemap.xml">sitemap</a>
        <a href="https://example.com/x">elsewhere</a>
        <a href="/learn/x" data-keep-href="">kept</a>
      </div>,
    );
    await flush();
    expect(screen.getByText("sitemap")).toHaveAttribute("href", "/sitemap.xml");
    expect(screen.getByText("elsewhere")).toHaveAttribute("href", "https://example.com/x");
    expect(screen.getByText("kept")).toHaveAttribute("href", "/learn/x");
  });

  it("stops watching when asked", async () => {
    installCanonicalLinkHrefs(document)();
    render(<a href="/tools">tools</a>);
    await flush();
    expect(screen.getByText("tools")).toHaveAttribute("href", "/tools");
  });
});
