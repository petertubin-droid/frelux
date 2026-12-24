/**
 * Material Price Index, behavioural tests.
 *
 * Each case is a visitor doing something and a figure worked out by hand:
 * which price basis a city shows, how the evidence filter splits the book,
 * what the coverage counter says, and what the submission form sends for a
 * market other than Nigeria.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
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
vi.mock("@/lib/supabase", () => ({ supabase: { functions: { invoke } } }));

const marketState = vi.hoisted(() => ({
  code: "NG",
  countryName: "Nigeria",
  currencyCode: "NGN",
}));
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => {
      const base = actual.useMarket();
      return {
        ...base,
        marketCode: marketState.code,
        market: {
          ...base.market,
          marketCode: marketState.code,
          countryName: marketState.countryName,
          currencyCode: marketState.currencyCode,
        },
      };
    },
  };
});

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

import MaterialPriceIndex from "../MaterialPriceIndex";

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
    slug: "ng-cement",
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

const renderPage = (path = "/material-price-index") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/material-price-index" element={<MaterialPriceIndex />} />
        <Route
          path="/material-price-index/page/:page"
          element={<MaterialPriceIndex />}
        />
      </Routes>
    </MemoryRouter>,
  );

const select = (label: string) =>
  screen.getByLabelText(label) as HTMLSelectElement;

beforeEach(() => {
  vi.clearAllMocks();
  marketState.code = "NG";
  marketState.countryName = "Nigeria";
  marketState.currencyCode = "NGN";
  queries.fetchCities.mockResolvedValue({
    cities: [
      city("lagos", "Lagos"),
      city("kano", "Kano"),
      city("abuja", "Abuja"),
    ],
    error: null,
  });
  queries.fetchMaterialHistory.mockResolvedValue({ points: [], error: null });
});

describe("Material Price Index, behaviour", () => {
  it("keeps a three-source national figure over one lone city quote", async () => {
    // National: Kano 50,000, Abuja 51,000, Kano 52,000 from three depots and
    // one Lagos quote of 80,000. Four values, so no outlier rule (needs 5):
    // median of 50,000 / 51,000 / 52,000 / 80,000 = 51,500.
    queries.fetchListings.mockResolvedValue({
      listings: [
        listing({ city_slug: "kano", price: 50000 }),
        listing({ city_slug: "abuja", price: 51000 }),
        listing({ city_slug: "kano", price: 52000 }),
        listing({ city_slug: "lagos", price: 80000 }),
      ],
      error: null,
    });
    renderPage();
    await screen.findAllByText(/Dangote 3X cement/);

    fireEvent.change(select("Market city"), { target: { value: "lagos" } });

    const row = screen.getByRole("button", { name: /Dangote 3X cement/ });
    expect(within(row).getByText("National median")).toBeInTheDocument();
    expect(within(row).getByText(/51,500/)).toBeInTheDocument();
    expect(within(row).queryByText(/^₦80,000$/)).toBeNull();
  });

  it("uses the city once the city itself has three independent sources", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: [
        listing({ city_slug: "kano", price: 50000 }),
        listing({ city_slug: "kano", price: 51000 }),
        listing({ city_slug: "kano", price: 52000 }),
        listing({ city_slug: "lagos", price: 60000 }),
        listing({ city_slug: "lagos", price: 61000 }),
        listing({ city_slug: "lagos", price: 62000 }),
      ],
      error: null,
    });
    renderPage();
    await screen.findAllByText(/Dangote 3X cement/);

    fireEvent.change(select("Market city"), { target: { value: "lagos" } });

    const row = screen.getByRole("button", { name: /Dangote 3X cement/ });
    expect(within(row).getByText("Lagos")).toBeInTheDocument();
    expect(within(row).getByText(/61,000/)).toBeInTheDocument();
  });

  const threeKinds = () => [
    // Cement: three verified depots -> "3-Source Verified".
    ...[50000, 51000, 52000].map((price) =>
      listing({ price, verification_status: "verified" }),
    ),
    // Sand: three reported depots -> "3-Source".
    ...[20000, 21000, 22000].map((price) =>
      listing({
        material_id: "m-sand",
        name: "Sharp sand, tonne",
        category: "sand",
        price,
      }),
    ),
    // Steel: one depot -> "Estimated Range".
    listing({
      material_id: "m-steel",
      name: "12 mm bar",
      category: "steel",
      price: 9000,
    }),
  ];

  it("splits the book by evidence with the Evidence filter", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: threeKinds(),
      error: null,
    });
    renderPage();
    await screen.findAllByText(/Dangote 3X cement/);

    const names = () =>
      screen
        .queryAllByRole("button", { pressed: false })
        .map((b) => b.textContent ?? "")
        .filter((t) => /cement|sand|bar/.test(t));

    expect(names()).toHaveLength(3);
    fireEvent.change(select("Evidence"), {
      target: { value: "three_source" },
    });
    expect(names()).toHaveLength(2);
    fireEvent.change(select("Evidence"), { target: { value: "verified" } });
    expect(names()).toEqual([expect.stringMatching(/Dangote/)]);
    fireEvent.change(select("Evidence"), { target: { value: "estimated" } });
    expect(names()).toEqual([expect.stringMatching(/12 mm bar/)]);
  });

  it("counts every material the table shows, and says how many have three sources", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: threeKinds(),
      error: null,
    });
    renderPage();
    await screen.findAllByText(/Dangote 3X cement/);

    const stat = screen.getByText("Materials with a figure").parentElement!;
    expect(within(stat).getByText("3")).toBeInTheDocument();
    expect(
      within(stat).getByText(/2 backed by three independent sources/),
    ).toBeInTheDocument();
  });

  it("finds a material when the search has a trailing space, and explains an empty filter", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: threeKinds(),
      error: null,
    });
    renderPage();
    await screen.findAllByText(/Dangote 3X cement/);

    const search = screen.getByPlaceholderText(/Cement, 12 mm bar/);
    fireEvent.change(search, { target: { value: "cement " } });
    expect(
      screen.getByRole("button", { name: /Dangote 3X cement/ }),
    ).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "granite" } });
    expect(
      screen.getByText(/No priced material matches these filters/),
    ).toBeInTheDocument();
  });

  it("returns to page one when a filter changes on /page/2", async () => {
    const rows: Record<string, unknown>[] = [];
    for (let m = 1; m <= 13; m += 1) {
      for (let i = 0; i < 3; i += 1) {
        rows.push(
          listing({
            material_id: `m-${m}`,
            name: `Material ${String(m).padStart(2, "0")}`,
            price: 1000 + m * 10 + i,
          }),
        );
      }
    }
    queries.fetchListings.mockResolvedValue({ listings: rows, error: null });
    renderPage("/material-price-index/page/2");
    expect(
      await screen.findByText(/Showing 13 to 13 of 13/),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Cement, 12 mm bar/), {
      target: { value: "Material" },
    });

    expect(
      await screen.findByText(/Showing 1 to 12 of 13/),
    ).toBeInTheDocument();
  });

  it("never shows one material's history line under another's name", async () => {
    queries.fetchListings.mockResolvedValue({
      listings: threeKinds(),
      error: null,
    });
    let finishSand: (v: unknown) => void = () => {};
    queries.fetchMaterialHistory.mockImplementation((id: string) =>
      id === "m-cement"
        ? Promise.resolve({
            points: [
              { observed_at: "2026-09-01", price: 48000 },
              { observed_at: "2026-10-01", price: 51000 },
            ],
            error: null,
          })
        : new Promise((resolve) => {
            finishSand = resolve;
          }),
    );
    renderPage();
    await screen.findAllByText(/Dangote 3X cement/);

    fireEvent.click(screen.getByRole("button", { name: /Dangote 3X cement/ }));
    expect(
      await screen.findByRole("img", { name: /Price history from/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Dangote 3X cement/ }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: /Sharp sand/ }));
    expect(
      screen.getByText("Price history: Sharp sand, tonne"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: /Price history from/ }),
    ).toBeNull();
    expect(screen.getByText(/Loading the price history/)).toBeInTheDocument();

    await act(async () => {
      finishSand({ points: [], error: null });
    });
    expect(
      screen.getByText(/No recorded price changes yet/),
    ).toBeInTheDocument();
  });

  it("submits in the market's own currency, for the whole country when it has no cities", async () => {
    marketState.code = "GH";
    marketState.countryName = "Ghana";
    marketState.currencyCode = "GHS";
    queries.fetchCities.mockResolvedValue({ cities: [], error: null });
    queries.fetchListings.mockResolvedValue({ listings: [], error: null });
    invoke.mockResolvedValue({ data: { ok: true }, error: null });
    renderPage();
    await screen.findByText(/No price has been collected for Ghana yet/);

    expect(screen.getByText("Price (GHS)")).toBeInTheDocument();
    expect(screen.queryByText("Price (NGN)")).toBeNull();

    fireEvent.change(
      screen.getByPlaceholderText("Portland cement, 50 kg bag"),
      {
        target: { value: "Ghacem cement, 50 kg bag" },
      },
    );
    fireEvent.change(screen.getByPlaceholderText("52000"), {
      target: { value: "1,250" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit price/ }));

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    expect(invoke.mock.calls[0][1].body).toMatchObject({
      market: "GH",
      city_slug: null,
      item_name: "Ghacem cement, 50 kg bag",
      price: 1250,
    });
  });

  it("refuses a source link that is not a web address, and recovers from a dropped connection", async () => {
    queries.fetchListings.mockResolvedValue({ listings: [], error: null });
    renderPage();
    await screen.findByText(/No price has been collected/);

    fireEvent.change(
      screen.getByPlaceholderText("Dangote 3X cement, 50 kg bag"),
      {
        target: { value: "BUA cement" },
      },
    );
    fireEvent.change(screen.getByPlaceholderText("52000"), {
      target: { value: "51000" },
    });
    fireEvent.change(screen.getByPlaceholderText("https://"), {
      target: { value: "my receipt" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit price/ }));
    expect(screen.getByText(/must be a full web address/)).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText("https://"), {
      target: { value: "" },
    });
    invoke.mockRejectedValueOnce(new Error("Failed to fetch"));
    fireEvent.click(screen.getByRole("button", { name: /Submit price/ }));
    expect(await screen.findByText(/could not be saved/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Submit price/ })).toBeEnabled();
  });
});
