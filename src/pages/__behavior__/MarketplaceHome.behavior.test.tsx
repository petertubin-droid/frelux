/**
 * Behavioural tests for the marketplace home (/marketplace): a visitor reads
 * job listings, filters them, switches to materials and shops, sorts and
 * searches products, and recovers when loading fails. The data layer is
 * mocked; each test checks what the visitor sees and which query runs.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

const job = (id: string, title: string, extra = {}) => ({
  id,
  title,
  description: `${title} description`,
  project_type: "painting",
  budget_min: null,
  budget_max: null,
  currency: "NGN",
  created_at: new Date().toISOString(),
  location_city: "Ikeja",
  location_state: "Lagos",
  is_featured: false,
  ...extra,
});
const product = (id: string, title: string) => ({ id, title });

const fetchListings = vi.fn();
const searchProducts = vi.fn();
vi.mock("@/lib/marketplace", () => ({
  fetchListings: (...a: unknown[]) => fetchListings(...a),
}));
vi.mock("@/lib/marketplace-products", () => ({
  fetchProductCategories: vi.fn(async () => []),
  searchProducts: (...a: unknown[]) => searchProducts(...a),
}));
vi.mock("@/components/marketplace/PremiumListingCard", () => ({
  default: ({ product }: { product: { title: string } }) => (
    <article data-testid="product-card">{product.title}</article>
  ),
}));
vi.mock("@/lib/location-discovery", () => ({
  findNearbyListings: vi.fn(async () => []),
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/map/MapPanel", () => ({
  MapPanel: () => <div data-testid="map-panel" />,
}));

import MarketplaceHome from "@/pages/marketplace/MarketplaceHome";

const last = (fn: ReturnType<typeof vi.fn>) =>
  fn.mock.calls[fn.mock.calls.length - 1][0];

function renderAt(path = "/marketplace") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <MarketplaceHome />
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  fetchListings.mockReset();
  searchProducts.mockReset();
  fetchListings.mockResolvedValue({
    listings: [job("j1", "Paint a duplex"), job("j2", "Tile a kitchen")],
    total: 2,
  });
  searchProducts.mockResolvedValue({
    products: [product("p1", "Dulux Weathershield 20L")],
    total: 1,
  });
});

describe("Marketplace: jobs", () => {
  it("shows the job listings with their budget and place", async () => {
    renderAt("/marketplace?tab=jobs");
    expect(await screen.findByText("Paint a duplex")).toBeTruthy();
    expect(screen.getByText("Tile a kitchen")).toBeTruthy();
    expect(screen.getByText("2 jobs found")).toBeTruthy();
    expect(screen.getAllByText("Budget negotiable").length).toBe(2);
    expect(screen.getAllByText(/Ikeja, Lagos/).length).toBeGreaterThan(0);
    // Products are asked for once, for the tab badge's count only.
    expect(searchProducts).toHaveBeenCalledTimes(1);
    expect(last(searchProducts)).toMatchObject({ limit: 1, offset: 0 });
  });

  it("formats a budget range", async () => {
    fetchListings.mockResolvedValue({
      listings: [
        job("j1", "Paint a duplex", { budget_min: 50000, budget_max: 80000 }),
      ],
      total: 1,
    });
    renderAt("/marketplace?tab=jobs");
    await screen.findByText("Paint a duplex");
    expect(screen.getByText(/50,000.*80,000/)).toBeTruthy();
  });

  it("searches jobs by the typed text", async () => {
    renderAt("/marketplace?tab=jobs");
    await screen.findByText("Paint a duplex");
    fireEvent.change(screen.getByRole("textbox", { name: "Search jobs" }), {
      target: { value: "roof" },
    });
    await waitFor(() => expect(last(fetchListings).search).toBe("roof"));
    expect(last(fetchListings).offset).toBe(0);
  });

  it("filters jobs by trade", async () => {
    renderAt("/marketplace?tab=jobs");
    await screen.findByText("Paint a duplex");
    const trade = screen.queryByRole("combobox", { name: "Filter by trade" });
    if (!trade)
      fireEvent.click(screen.getAllByRole("button", { name: /Filters/ })[0]);
    fireEvent.change(
      screen.getByRole("combobox", { name: "Filter by trade" }),
      {
        target: { value: "tiling" },
      },
    );
    await waitFor(() =>
      expect(last(fetchListings).project_type).toBe("tiling"),
    );
  });

  it("says so when no job matches", async () => {
    fetchListings.mockResolvedValue({ listings: [], total: 0 });
    renderAt("/marketplace?tab=jobs");
    expect(await screen.findByText("No jobs found")).toBeTruthy();
    expect(screen.getByText(/Post a Job/)).toBeTruthy();
  });

  // Load More used to refetch the first page (offset 0), so visitors saw the
  // same jobs twice. It must ask for the jobs after the ones already shown.
  it("loads the next jobs after the ones already shown", async () => {
    fetchListings
      .mockResolvedValueOnce({
        listings: [job("j1", "Paint a duplex")],
        total: 2,
      })
      .mockResolvedValue({ listings: [job("j2", "Tile a kitchen")], total: 2 });
    renderAt("/marketplace?tab=jobs");
    fireEvent.click(await screen.findByRole("button", { name: "Load More" }));
    expect(await screen.findByText("Tile a kitchen")).toBeTruthy();
    expect(screen.getByText("Paint a duplex")).toBeTruthy();
    expect(last(fetchListings).offset).toBe(1);
    expect(screen.queryByRole("button", { name: "Load More" })).toBeNull();
  });

  it("explains a failed load and retries on request", async () => {
    fetchListings.mockRejectedValueOnce(new Error("offline"));
    renderAt("/marketplace?tab=jobs");
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /could not load the marketplace/,
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Paint a duplex")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Marketplace: materials and shops", () => {
  it("switches to products from the tab and remembers it in the URL", async () => {
    renderAt("/marketplace?tab=jobs");
    await screen.findByText("Paint a duplex");
    fireEvent.click(screen.getByRole("tab", { name: /Materials & shops/ }));
    expect(await screen.findByText("Dulux Weathershield 20L")).toBeTruthy();
    expect(
      screen
        .getByRole("tab", { name: /Materials & shops/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
    expect(last(searchProducts)).toMatchObject({
      sort: "newest",
      offset: 0,
      limit: 24,
    });
  });

  it("opens on products from ?tab=products and counts the listings", async () => {
    renderAt("/marketplace?tab=products");
    expect(await screen.findByText("Dulux Weathershield 20L")).toBeTruthy();
    expect(screen.getByText(/1\s+listing\b/)).toBeTruthy();
    // Jobs are asked for once, for the Jobs badge's count only.
    expect(fetchListings).toHaveBeenCalledTimes(1);
    expect(last(fetchListings)).toMatchObject({ limit: 1, offset: 0 });
  });

  // A shop listed by its owner or by an admin was readable by everyone but sat
  // behind a "Materials & shops 0" tab, because the marketplace opened on an
  // empty Jobs board. It now opens on the listings.
  it("opens on materials and shops by default", async () => {
    renderAt("/marketplace");
    expect(await screen.findByText("Dulux Weathershield 20L")).toBeTruthy();
    expect(
      screen
        .getByRole("tab", { name: /Materials & shops/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("lands on the listings from the All listings link", async () => {
    renderAt("/marketplace/products/");
    expect(await screen.findByText("Dulux Weathershield 20L")).toBeTruthy();
    expect(screen.queryByText("Paint a duplex")).toBeNull();
  });

  it("counts both tabs without opening the other one", async () => {
    renderAt("/marketplace");
    await screen.findByText("Dulux Weathershield 20L");
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /Jobs/ }).textContent).toContain(
        "2",
      ),
    );
    expect(
      screen.getByRole("tab", { name: /Materials & shops/ }).textContent,
    ).toContain("1");
  });

  it("keeps the dark hero search box dark with readable text", async () => {
    renderAt("/marketplace");
    const box = await screen.findByRole("textbox", {
      name: "Search the marketplace",
    });
    // Important modifiers: the site-wide field rule (white fill, black text)
    // otherwise outranks plain utilities and blanks the box out.
    expect(box.className).toContain("!bg-transparent");
    expect(box.className).toContain("!text-white");
  });

  it("sorts products by price", async () => {
    renderAt("/marketplace?tab=products");
    await screen.findByText("Dulux Weathershield 20L");
    fireEvent.change(screen.getByRole("combobox", { name: "Sort products" }), {
      target: { value: "price_low" },
    });
    await waitFor(() => expect(last(searchProducts).sort).toBe("price_low"));
  });

  it("searches products by the typed text", async () => {
    renderAt("/marketplace?tab=products");
    await screen.findByText("Dulux Weathershield 20L");
    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Search products, brands, materials",
      }),
      { target: { value: "cement" } },
    );
    await waitFor(() => expect(last(searchProducts).search).toBe("cement"));
  });

  it("shows only shops when the visitor asks for shops", async () => {
    renderAt("/marketplace?tab=products");
    await screen.findByText("Dulux Weathershield 20L");
    fireEvent.click(screen.getByRole("button", { name: "Shops" }));
    await waitFor(() => expect(last(searchProducts).listing_kind).toBe("shop"));
  });

  it("says so when no product matches and offers to sell one", async () => {
    searchProducts.mockResolvedValue({ products: [], total: 0 });
    renderAt("/marketplace?tab=products");
    expect(await screen.findByText("No products found")).toBeTruthy();
    expect(screen.getByText("Sell a Product")).toBeTruthy();
  });

  it("explains a failed product load", async () => {
    searchProducts.mockRejectedValue(new Error("offline"));
    renderAt("/marketplace?tab=products");
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /could not load these products/,
    );
  });
});
