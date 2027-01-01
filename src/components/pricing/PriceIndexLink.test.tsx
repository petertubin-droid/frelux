import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PriceIndexLink from "@/components/pricing/PriceIndexLink";

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (s: string) => s }),
}));

function renderIt(props: { hideSelfLink?: boolean } = {}) {
  return render(
    <MemoryRouter>
      <PriceIndexLink {...props} />
    </MemoryRouter>,
  );
}

describe("PriceIndexLink", () => {
  it("links to the page that actually lists the prices", () => {
    // /prices and /material-prices prerender as shells with no figures in the
    // HTML. /material-price-index carries a real table, so the shells must
    // point at it.
    renderIt();
    const link = screen.getByRole("link", { name: /open the price index/i });
    expect(link).toHaveAttribute("href", "/material-price-index");
  });

  it("is a heading and a sentence a reader can follow, not a bare link", () => {
    renderIt();
    expect(
      screen.getByRole("heading", { level: 2, name: /material price index/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/every material in the price book/i),
    ).toBeInTheDocument();
    // The block names its own heading, so the region is announced properly.
    const section = screen.getByTestId("price-index-link");
    expect(section.tagName).toBe("SECTION");
    expect(section).toHaveAttribute(
      "aria-labelledby",
      "price-index-link-heading",
    );
  });

  it("offers the market hub, and not a link to the page it is on", () => {
    const { unmount } = renderIt();
    expect(
      screen.getByRole("link", { name: /prices by market/i }),
    ).toHaveAttribute("href", "/prices");
    unmount();

    renderIt({ hideSelfLink: true });
    expect(
      screen.queryByRole("link", { name: /prices by market/i }),
    ).not.toBeInTheDocument();
    // The index link survives: that is the point of the block.
    expect(
      screen.getByRole("link", { name: /open the price index/i }),
    ).toBeInTheDocument();
  });

  it("decorative icons are hidden from screen readers", () => {
    const { container } = renderIt();
    for (const svg of Array.from(container.querySelectorAll("svg"))) {
      expect(svg.getAttribute("aria-hidden")).toBe("true");
    }
  });
});
