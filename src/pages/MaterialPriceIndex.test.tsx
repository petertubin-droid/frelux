/**
 * Material Price Index page tests.
 *
 * The statistics and the resolver have their own unit tests. These pin the
 * page wiring: a figure appears only when the sample gate is met, the basis is
 * labelled honestly, and submissions go through the edge function rather than
 * writing a price directly.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const queries = vi.hoisted(() => ({
  fetchCities: vi.fn(),
  fetchListings: vi.fn(),
  fetchMaterialHistory: vi.fn(),
}));

vi.mock("@/lib/price-index/queries", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/price-index/queries")
  >("@/lib/price-index/queries");
  return { ...actual, ...queries };
});

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke } },
}));

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: () => undefined,
}));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import MaterialPriceIndex from "./MaterialPriceIndex";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const city = (slug: string, name: string) => ({
  slug,
  country_code: "NG",
  name,
  state: null,
  is_active: true,
  sort_order: 0,
});

let seq = 0;
const listing = (over: Record<string, unknown> = {}) => {
  seq += 1;
  return {
    price_id: `p-${seq}`,
    material_id: "m-cement",
    name: "Dangote 3X cement, 50 kg bag",
    slug: "ng-cement-dangote-3x-50kg",
    category: "cement",
    sale_unit: "50 kg bag",
    price: 50000,
    currency: "NGN",
    price_kind: "retail",
    market: "NG",
    city_slug: "lagos",
    supplier_name: `Depot ${seq}`,
    source_url: null,
    price_source: "supplier price list",
    effective_date: "2026-10-28",
    verified_at: null,
    verification_status: "reported",
    supporting_submissions: 1,
    ...over,
  };
};

function renderPage() {
  return render(
    <MemoryRouter>
      <MaterialPriceIndex />
    </MemoryRouter>,
  );
}

describe("MaterialPriceIndex page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queries.fetchCities.mockResolvedValue({
      cities: [city("lagos", "Lagos"), city("kano", "Kano")],
      error: null,
    });
    queries.fetchMaterialHistory.mockResolvedValue({ points: [], error: null });
  });

  it("publishes a median once three independent prices agree", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: [
        listing({ price: 50000 }),
        listing({ price: 51000 }),
        listing({ price: 52000 }),
      ],
      error: null,
    });

    renderPage();

    const rows = await screen.findAllByText(/Dangote 3X cement/);
    expect(rows.length).toBeGreaterThan(0);
    expect(screen.getAllByText(/51,000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/3 prices/).length).toBeGreaterThan(0);
  });

  it("publishes one price only as a labelled estimate, never as verified", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: [listing({ price: 50000 })],
      error: null,
    });

    renderPage();

    // One observation is shown, because a promoted price is usable, but it
    // carries the estimated badge and never the three-source one.
    expect(await screen.findByText("Estimated Range")).toBeInTheDocument();
    expect(screen.queryByText("3-Source Verified")).not.toBeInTheDocument();
  });

  it("labels a national figure as a national median", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: [
        listing({ city_slug: "lagos", price: 50000 }),
        listing({ city_slug: "kano", price: 52000 }),
        listing({ city_slug: "lagos", price: 51000 }),
      ],
      error: null,
    });

    renderPage();
    await screen.findAllByText(/Dangote 3X cement/);

    expect(screen.getAllByText("National median").length).toBeGreaterThan(0);
  });

  it("shows the source and verification state beside a figure", async () => {
    queries.fetchListings.mockResolvedValue({
      // One named depot, so the source column has one answer to show.
      listings: [
        listing({ supplier_name: "Iyana Ipaja depot" }),
        listing({ supplier_name: "Iyana Ipaja depot" }),
        listing({ supplier_name: "Iyana Ipaja depot" }),
      ],
      error: null,
    });

    renderPage();

    expect(await screen.findByText("Iyana Ipaja depot")).toBeInTheDocument();
    expect(screen.getByText(/Reported, unverified/)).toBeInTheDocument();
  });

  it("sends submissions through the edge function, never straight to a price", async () => {
    queries.fetchListings.mockResolvedValue({ listings: [], error: null });
    invoke.mockResolvedValue({ data: { ok: true }, error: null });

    renderPage();
    await screen.findByText(/No qualifying price for this selection/);

    fireEvent.change(
      screen.getByPlaceholderText("Dangote 3X cement, 50 kg bag"),
      { target: { value: "BUA cement, 50 kg bag" } },
    );
    fireEvent.change(screen.getByPlaceholderText("52000"), {
      target: { value: "51000" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit price/i }));

    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith(
        "price-index-submit",
        expect.objectContaining({
          body: expect.objectContaining({
            market: "NG",
            item_name: "BUA cement, 50 kg bag",
            price: 51000,
          }),
        }),
      );
    });
  });

  it("refuses to submit without a price", async () => {
    queries.fetchListings.mockResolvedValue({ listings: [], error: null });

    renderPage();
    await screen.findByText(/No qualifying price for this selection/);

    fireEvent.change(
      screen.getByPlaceholderText("Dangote 3X cement, 50 kg bag"),
      { target: { value: "BUA cement" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /Submit price/i }));

    expect(
      await screen.findByText(/Enter the material and a price above zero/),
    ).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("surfaces a load failure instead of showing zeros", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: [],
      error: "permission denied",
    });

    renderPage();

    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  });
});

it("formats non-NGN rows with their actual currency", async () => {
  queries.fetchListings.mockResolvedValue({
    listings: [
      listing({ currency: "USD", price: 120 }),
      listing({ currency: "USD", price: 125 }),
      listing({ currency: "USD", price: 130 }),
    ],
    error: null,
  });

  renderPage();

  const rows = await screen.findAllByText(/Dangote 3X cement/);
  expect(rows.length).toBeGreaterThan(0);
  expect(screen.getAllByText(/\$125/).length).toBeGreaterThan(0);
});

describe("MaterialPriceIndex pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queries.fetchCities.mockResolvedValue({ cities: [], error: null });
    queries.fetchMaterialHistory.mockResolvedValue({ points: [], error: null });
  });

  /** Thirteen materials, each with three agreeing prices, so every one lists. */
  const thirteenMaterials = () => {
    const rows: Record<string, unknown>[] = [];
    for (let m = 1; m <= 13; m += 1) {
      for (let i = 0; i < 3; i += 1) {
        rows.push(
          listing({
            material_id: `m-${m}`,
            name: `Material ${String(m).padStart(2, "0")}`,
            slug: `material-${m}`,
            price: 1000 + m * 10 + i,
          }),
        );
      }
    }
    return rows;
  };

  it("splits the book into pages of twelve with crawlable links", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: thirteenMaterials(),
      error: null,
    });

    renderPage();

    expect(await screen.findByText(/Material 01/)).toBeInTheDocument();
    expect(screen.queryByText(/Material 13/)).toBeNull();
    expect(screen.getByText(/Showing 1 to 12 of 13/)).toBeInTheDocument();

    const next = screen.getByRole("link", { name: "Next" });
    expect(next).toHaveAttribute("href", "/material-price-index/page/2");
  });

  it("shows the last page at its own URL", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: thirteenMaterials(),
      error: null,
    });

    render(
      <MemoryRouter initialEntries={["/material-price-index/page/2"]}>
        <Routes>
          <Route
            path="/material-price-index/page/:page"
            element={<MaterialPriceIndex />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Material 13/)).toBeInTheDocument();
    expect(screen.queryByText(/Material 01/)).toBeNull();
    expect(screen.getByText(/Showing 13 to 13 of 13/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/material-price-index",
    );
  });
});
