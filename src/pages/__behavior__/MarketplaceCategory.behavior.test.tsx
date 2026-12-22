import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";

/**
 * Site-wide batch S20: a marketplace category (`/marketplace/category/:slug`).
 *
 * The page, the listing card, the quick-contact dialog, `listingPriceText`
 * and `formatByCode` are real. Only the category, product and job reads, SEO
 * (recorded), the location picker and ad slots stand in.
 */

const m = vi.hoisted(() => ({
  fetchProductCategories: vi.fn(),
  searchProducts: vi.fn(),
  fetchCategories: vi.fn(),
  fetchListings: vi.fn(),
  seo: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/marketplace-products", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/marketplace-products")>()),
  fetchProductCategories: (...a: unknown[]) => m.fetchProductCategories(...a),
  searchProducts: (...a: unknown[]) => m.searchProducts(...a),
}));
vi.mock("@/lib/pro-connect", () => ({
  fetchCategories: (...a: unknown[]) => m.fetchCategories(...a),
  fetchLocations: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/lib/marketplace", () => ({
  fetchListings: (...a: unknown[]) => m.fetchListings(...a),
}));
vi.mock("@/lib/seo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/seo")>()),
  useSeo: (o: Record<string, unknown>) => {
    m.seo.push(o);
  },
}));
vi.mock("@/components/ui/LocationPicker", () => ({ default: () => null }));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import MarketplaceCategoryPage from "@/pages/marketplace/MarketplaceCategoryPage";

type Row = Record<string, unknown>;

function product(over: Row = {}): Row {
  return {
    id: "p1",
    seller_id: "s1",
    title: "Dangote cement 50kg",
    description: "Fresh stock",
    category_id: "pc-cement",
    listing_kind: "material",
    price: 13000,
    compare_at_price: 14000,
    currency: "NGN",
    negotiable: false,
    condition: "new",
    quantity: 40,
    unit: "bag",
    images: ["a.jpg"],
    location_state: "Lagos",
    location_country: "NG",
    location_city: "Ikeja",
    location_area: null,
    delivery_available: true,
    pickup_available: true,
    specs: { supplier_name: "Eze Building Materials", contact_phone: "+234 803 000 0000" },
    tags: [],
    brand: null,
    category: { slug: "cement-aggregates", name: "Cement, Sand & Aggregates" },
    seller: { full_name: "Eze Obi" },
    ...over,
  };
}

function job(over: Row = {}): Row {
  return {
    id: "job-1",
    title: "Tile a 40 m² living room",
    description: "Porcelain, 600 × 600.",
    project_type: "tiling",
    budget_min: 250000,
    budget_max: 400000,
    currency: "NGN",
    location_city: "Ikeja",
    urgency: "urgent",
    ...over,
  };
}

const PRODUCT_CATS = [
  { id: "pc-cement", slug: "cement-aggregates", name: "Cement, Sand & Aggregates", seo_description: "Cement and sand from Lagos depots." },
];
const PRO_CATS = [
  { id: "pro-tiling", slug: "tiling", name: "Tiling", description: "Tilers and tile jobs." },
];

let goTo: (path: string) => void = () => {};
function Nav() {
  const navigate = useNavigate();
  goTo = navigate;
  return null;
}

function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Nav />
      <Routes>
        <Route path="/marketplace/category/:categorySlug" element={<MarketplaceCategoryPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const lastSeo = () => m.seo[m.seo.length - 1];

beforeEach(() => {
  vi.clearAllMocks();
  m.seo.length = 0;
  m.fetchProductCategories.mockResolvedValue(PRODUCT_CATS);
  m.fetchCategories.mockResolvedValue(PRO_CATS);
  m.searchProducts.mockResolvedValue({ products: [product()], total: 1 });
  m.fetchListings.mockResolvedValue({ listings: [] });
});

describe("marketplace category page", () => {
  it("a product category lists its suppliers, reads only that category and indexes them", async () => {
    open("/marketplace/category/cement-aggregates");
    expect(await screen.findByText("Dangote cement 50kg")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Cement, Sand & Aggregates" })).toBeInTheDocument();
    expect(screen.getByText("Showing 1 listing in Cement, Sand & Aggregates")).toBeInTheDocument();
    // 13,000 was 14,000 → (14,000 − 13,000) / 14,000 = 7.1% → 7% off
    expect(screen.getByText(/₦13,000/)).toBeInTheDocument();

    expect(m.searchProducts).toHaveBeenCalledWith({ category_id: "pc-cement", limit: 50 });
    // A product-category id is never used to read Pro Connect jobs.
    expect(m.fetchListings).not.toHaveBeenCalled();
    expect(m.fetchCategories).not.toHaveBeenCalled();

    const seo = lastSeo();
    expect(seo.title).toBe("Cement, Sand & Aggregates - Suppliers & Prices | FRELUX Marketplace");
    expect(seo.description).toBe("Cement and sand from Lagos depots.");
    expect(seo.canonicalPath).toBe("/marketplace/category/cement-aggregates");
    const list = (seo.structuredData as Row[])[1].mainEntity as Row;
    expect(list.numberOfItems).toBe(1);
    expect((list.itemListElement as Row[])[0].url).toBe("https://freluxtools.com/marketplace/products/p1");
  });

  it("Call Depot opens the supplier's contact card for that listing", async () => {
    open("/marketplace/category/cement-aggregates");
    fireEvent.click(await screen.findByRole("button", { name: /Call Depot/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Eze Building Materials")).toBeInTheDocument();
    expect(within(dialog).getByText("Dangote cement 50kg")).toBeInTheDocument();
  });

  it("a trade category with jobs and no products opens on the jobs, with the budget in the job's currency", async () => {
    m.fetchListings.mockResolvedValue({
      listings: [job(), job({ id: "job-2", title: "Re-tile a bathroom", budget_min: null, budget_max: 1500, currency: "GHS", urgency: "standard", location_city: "Accra" })],
    });
    open("/marketplace/category/tiling");
    const first = await screen.findByRole("link", { name: /Tile a 40 m² living room/ });
    expect(first).toHaveAttribute("href", "/marketplace/job-1/");
    expect(within(first).getByText("₦250,000 – ₦400,000")).toBeInTheDocument();
    expect(within(first).getByText("Urgent")).toBeInTheDocument();
    const second = screen.getByRole("link", { name: /Re-tile a bathroom/ });
    expect(within(second).getByText(/^Up to GH₵\s?1,500$/)).toBeInTheDocument();
    expect(within(second).queryByText("Urgent")).toBeNull();

    expect(m.fetchListings).toHaveBeenCalledWith({ category_id: "pro-tiling", limit: 50 });
    // A trade-category id is never used to read products.
    expect(m.searchProducts).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Project Jobs & Bids/ })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: /Building Materials & Supplies/ }));
    expect(screen.getByText("No active material supplier listings in this category yet")).toBeInTheDocument();
  });

  it("a known category nobody has listed in shows the empty state with next steps, not an unfiltered list", async () => {
    m.fetchProductCategories.mockResolvedValue([]);
    m.fetchCategories.mockResolvedValue([]);
    open("/marketplace/category/roofing");
    expect(await screen.findByText("No active material supplier listings in this category yet")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Roofing Sheets & Gutters" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /List Materials as a Supplier/ })).toHaveAttribute("href", "/marketplace/products/post/");
    expect(m.searchProducts).not.toHaveBeenCalled();
    expect(m.fetchListings).not.toHaveBeenCalled();
  });

  it("an unknown slug says the category was not found", async () => {
    open("/marketplace/category/no-such-thing");
    expect(await screen.findByRole("heading", { name: "Category Not Found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Marketplace/ })).toHaveAttribute("href", "/marketplace/");
  });

  it("an outage during the lookup is not reported as 'not found', and Try again recovers", async () => {
    m.fetchProductCategories.mockRejectedValueOnce(new Error("offline"));
    m.fetchCategories.mockRejectedValueOnce(new Error("offline"));
    m.fetchListings.mockResolvedValue({ listings: [job()] });
    open("/marketplace/category/tiling");
    expect(await screen.findByRole("heading", { name: "This category could not be loaded" })).toBeInTheDocument();
    expect(screen.queryByText("Category Not Found")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: /Tile a 40 m² living room/ })).toBeInTheDocument();
  });

  it("an outage on a built-in category keeps its name but never claims nobody sells it", async () => {
    m.fetchProductCategories.mockRejectedValueOnce(new Error("offline"));
    m.fetchCategories.mockRejectedValueOnce(new Error("offline"));
    open("/marketplace/category/cement-aggregates");
    expect(await screen.findByText("Supplier listings could not be loaded")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Cement, Sand & Aggregates" })).toBeInTheDocument();
    expect(screen.queryByText("No active material supplier listings in this category yet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Dangote cement 50kg")).toBeInTheDocument();
  });

  it("a failed listing read is not shown as an empty category", async () => {
    m.searchProducts.mockRejectedValueOnce(new Error("timeout"));
    open("/marketplace/category/cement-aggregates");
    expect(await screen.findByText("Supplier listings could not be loaded")).toBeInTheDocument();
    expect(screen.queryByText("No active material supplier listings in this category yet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Dangote cement 50kg")).toBeInTheDocument();
  });

  it("moving from a jobs category to a product category opens on the products", async () => {
    m.fetchListings.mockResolvedValue({ listings: [job()] });
    open("/marketplace/category/tiling");
    await screen.findByRole("link", { name: /Tile a 40 m² living room/ });
    m.fetchListings.mockResolvedValue({ listings: [] });
    act(() => goTo("/marketplace/category/cement-aggregates"));
    expect(await screen.findByText("Dangote cement 50kg")).toBeInTheDocument();
    expect(screen.queryByText("No Active Job Listings")).toBeNull();
    expect(screen.queryByRole("link", { name: /Tile a 40 m² living room/ })).toBeNull();
  });

  it("a slow answer for the category the visitor left never lands on the new one", async () => {
    let releaseCement!: (v: unknown) => void;
    m.searchProducts.mockImplementationOnce(
      () => new Promise((r) => (releaseCement = r)),
    );
    m.fetchProductCategories.mockResolvedValue([
      ...PRODUCT_CATS,
      { id: "pc-roof", slug: "roofing", name: "Roofing Sheets & Gutters" },
    ]);
    open("/marketplace/category/cement-aggregates");
    await waitFor(() => expect(m.searchProducts).toHaveBeenCalledTimes(1));

    m.searchProducts.mockResolvedValueOnce({
      products: [product({ id: "p2", title: "Aluminium long-span 0.55 mm", category: { slug: "roofing" } })],
      total: 1,
    });
    act(() => goTo("/marketplace/category/roofing"));
    expect(await screen.findByText("Aluminium long-span 0.55 mm")).toBeInTheDocument();

    await act(async () => {
      releaseCement({ products: [product()], total: 1 });
    });
    expect(screen.queryByText("Dangote cement 50kg")).toBeNull();
    expect(screen.getByText("Showing 1 listing in Roofing Sheets & Gutters")).toBeInTheDocument();
  });
});
