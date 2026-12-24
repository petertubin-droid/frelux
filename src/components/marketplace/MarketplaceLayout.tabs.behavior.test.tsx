import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import MarketplaceLayout from "@/components/marketplace/MarketplaceLayout";

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/marketplace" element={<MarketplaceLayout />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Marketplace tab bar", () => {
  it.each([
    ["/marketplace", "All"],
    ["/marketplace?tab=products&kind=material", "Materials"],
    ["/marketplace?tab=products&kind=shop", "Shops"],
    ["/marketplace?tab=jobs", "Jobs"],
  ])(
    "on %s lists all four tabs, Jobs included, and marks %s as current",
    (url, current) => {
      renderAt(url);
      const nav = screen.getByRole("navigation", {
        name: "Marketplace sections",
      });
      const tabs = within(nav).getAllByRole("link");
      expect(tabs.map((a) => a.textContent?.trim())).toEqual([
        "All",
        "Materials",
        "Shops",
        "Jobs",
      ]);
      expect(
        within(nav).getByRole("link", { current: "page" }),
      ).toHaveTextContent(current);
      expect(within(nav).getByRole("link", { name: "Jobs" })).toHaveAttribute(
        "href",
        "/marketplace?tab=jobs",
      );
    },
  );

  it.each([
    [
      "/marketplace",
      "List goods or a shop",
      "List",
      "/marketplace/products/post/",
    ],
    [
      "/marketplace?tab=products&kind=material",
      "Sell materials",
      "Sell",
      "/marketplace/products/post/",
    ],
    [
      "/marketplace?tab=products&kind=shop",
      "Add your shop",
      "Add shop",
      "/marketplace/products/post/?kind=shop",
    ],
  ])(
    "on %s the action reads %s (short: %s) on smaller screens",
    (url, full, short, href) => {
      renderAt(url);
      const action = screen.getByRole("link", { name: full });
      expect(action).toHaveAttribute("href", href);
      // The long label only shows from xl; below that the short one keeps the
      // tabs room so Jobs is never pushed out of view.
      expect(within(action).getByText(full)).toHaveClass("hidden", "xl:inline");
      expect(within(action).getByText(short)).toHaveClass(
        "hidden",
        "sm:inline",
        "xl:hidden",
      );
    },
  );

  it("keeps Dashboard reachable by name while it is icon-only", () => {
    renderAt("/marketplace");
    const dash = screen.getByRole("link", { name: "Dashboard" });
    expect(dash).toHaveAttribute("href", "/marketplace/seller-dashboard/");
    expect(within(dash).getByText("Dashboard")).toHaveClass(
      "hidden",
      "xl:inline",
    );
  });
});
