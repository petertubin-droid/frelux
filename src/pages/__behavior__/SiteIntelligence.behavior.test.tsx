/**
 * Site & Soil Intelligence `/site-intelligence`: what a visitor does.
 *
 * The page, the real foundation scenario engine, the real price resolver and
 * real currency formatting run. Only the network stands in: the site/report
 * queries, the price-index read, screening, place search and sign-in. The
 * soil test classifier is replaced by a probe so the depth it receives can be
 * read.
 *
 * Hand-worked figures (NG, metres):
 *   8 piles × 12 m = 96 m; concrete 8 × π × 0.225² × 12 = 15.27 m³;
 *   excavation 8 × π × 0.35² × 12 = 36.95 m³; steel 15.27 × 80 = 1,221.6 kg.
 *   Abuja medians (Lagos has none): cement ₦5,000/bag, sand ₦20,000/m³,
 *   granite ₦30,000/m³, 12 mm bar ₦8,000.
 *   cement 15.27 × 6.5 = 99.255 bags → ₦496,275
 *   sand 15.27 × 0.45 = 6.8715 m³ → ₦137,430
 *   granite 15.27 × 0.9 = 13.743 m³ → ₦412,290
 *   bars 1,221.6 / 10.66 = 114.5966 → ₦916,772.98
 *   piling 96 m × ₦20,000 = ₦1,920,000
 *   total ₦3,882,767.98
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
import { MemoryRouter } from "react-router-dom";

const market = vi.hoisted(() => ({
  current: {
    marketCode: "NG",
    market: { currencyCode: "NGN" },
    preferredAreaUnit: "sqm",
    preferredLengthUnit: "meters",
  },
}));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => market.current,
  useSeoOfferCurrency: () => market.current.market.currencyCode,
}));

const queries = vi.hoisted(() => ({
  fetchSoilClassifications: vi.fn(),
  fetchSites: vi.fn(),
  fetchReports: vi.fn(),
  fetchMyProjects: vi.fn(),
  saveSite: vi.fn(),
  uploadReport: vi.fn(),
  signedReportUrl: vi.fn(),
}));
vi.mock("@/lib/site-intelligence/queries", () => queries);

const screeningMock = vi.hoisted(() => ({ buildScreening: vi.fn() }));
vi.mock("@/lib/site-intelligence/screening", () => ({
  buildScreening: screeningMock.buildScreening,
  slopeBand: () => "Level",
}));

const priceQueries = vi.hoisted(() => ({ fetchListings: vi.fn() }));
vi.mock("@/lib/price-index/queries", () => priceQueries);

const geocode = vi.hoisted(() => ({ searchPlaces: vi.fn() }));
vi.mock("@/lib/map/geocode", () => geocode);

vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));
vi.mock("@/lib/price-index/use-project-city", () => ({
  useProjectCity: () => ({ citySlug: "lagos" }),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }),
    },
  },
}));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const mapPick = vi.hoisted(() => ({
  next: { lat: 6.5, lon: 3.4 },
  view: null as null | { lat: number; lon: number; zoom: number },
}));
vi.mock("@/components/map/GlobeMap", () => ({
  GlobeMap: ({
    onPickCoordinate,
    center,
    zoom,
  }: {
    onPickCoordinate: (c: { lat: number; lon: number }) => void;
    center: { lat: number; lon: number };
    zoom: number;
  }) => {
    mapPick.view = { ...center, zoom };
    return (
      <button type="button" onClick={() => onPickCoordinate(mapPick.next)}>
        Pick map point
      </button>
    );
  },
}));

// The real dictionaries load lazily; a stand-in translator proves every
// visitor-facing string on the page goes through the language layer.
const lang = vi.hoisted(() => ({
  dict: {} as Record<string, string>,
}));
vi.mock("@/lib/i18n", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/i18n")>();
  const t = (key: string) => lang.dict[key] ?? key;
  return {
    ...actual,
    tx: t,
    useLanguage: () => ({
      language: "en",
      setLanguage: () => {},
      loadedLanguage: "en",
      t,
    }),
  };
});

const classifier = vi.hoisted(() => ({ depths: [] as (number | null)[] }));
vi.mock("@/components/site-intelligence/SoilTestClassifier", () => ({
  SoilTestClassifier: ({
    foundationDepthM,
  }: {
    foundationDepthM: number | null;
  }) => {
    classifier.depths.push(foundationDepthM);
    return <p data-testid="classifier-depth">{String(foundationDepthM)}</p>;
  },
}));

import SiteIntelligence from "../SiteIntelligence";

const today = new Date().toISOString().slice(0, 10);
const listing = (
  slug: string,
  materialId: string,
  unit: string,
  price: number,
  n: number,
  city = "abuja",
) => ({
  price_id: `${slug}-${n}`,
  material_id: materialId,
  name: slug,
  slug,
  category: "x",
  sale_unit: unit,
  price,
  currency: "NGN",
  price_kind: "retail" as const,
  market: "NG",
  city_slug: city,
  supplier_name: `Depot ${n}`,
  source_url: null,
  price_source: null,
  effective_date: today,
  verified_at: null,
  verification_status: "verified" as const,
  supporting_submissions: 1,
});
const three = (slug: string, id: string, unit: string, price: number) => [
  listing(slug, id, unit, price - 100, 1),
  listing(slug, id, unit, price, 2),
  listing(slug, id, unit, price + 100, 3),
];
const ABUJA_LISTINGS = [
  ...three("ng-cement-dangote-3x-50kg", "m-cem", "50 kg bag", 5000),
  ...three("ng-aggregate-sharp-sand", "m-sand", "m³", 20000),
  ...three("ng-aggregate-granite-34", "m-gran", "m³", 30000),
  ...three("ng-rebar-12mm-12m", "m-bar", "12 m bar", 8000),
];

const screeningResult = {
  latitude: 6.5,
  longitude: 3.4,
  elevation_m: {
    value: 12,
    confidence: "screening",
    source: "DEM",
    limitation: null,
  },
  slope_degrees: {
    value: 1,
    confidence: "screening",
    source: "DEM",
    limitation: null,
  },
  coastal_distance_km: {
    value: 40,
    confidence: "screening",
    source: "c",
    limitation: null,
  },
  flood_exposure: {
    value: null,
    confidence: "unknown",
    source: null,
    limitation: null,
  },
  drainage_note: {
    value: null,
    confidence: "unknown",
    source: null,
    limitation: null,
  },
  groundwater_note: {
    value: null,
    confidence: "unknown",
    source: null,
    limitation: null,
  },
  erosion_note: {
    value: null,
    confidence: "unknown",
    source: null,
    limitation: null,
  },
  regional_profile: null,
  regional_soil: null,
  generated_at: "2026-12-23T00:00:00Z",
};

const site = (id: string, label: string) => ({
  id,
  user_id: "u1",
  project_id: null,
  label,
  latitude: 9.05,
  longitude: 7.49,
  address: label,
  country_code: "NG",
  city_slug: null,
  soil_classification_id: null,
  soil_source: "not_stated",
  screening: {},
  notes: null,
  created_at: "2026-12-01T00:00:00Z",
});

function renderPage() {
  return render(
    <MemoryRouter>
      <SiteIntelligence />
    </MemoryRouter>,
  );
}

const box = (name: RegExp) => screen.getByLabelText(name) as HTMLInputElement;
const type = (name: RegExp, value: string) =>
  fireEvent.change(box(name), { target: { value } });
const compare = () =>
  fireEvent.click(screen.getByRole("button", { name: /Compare scenarios/i }));
const row = (name: RegExp) => screen.getByRole("row", { name });

beforeEach(() => {
  vi.clearAllMocks();
  classifier.depths = [];
  mapPick.next = { lat: 6.5, lon: 3.4 };
  mapPick.view = null;
  lang.dict = {};
  market.current = {
    marketCode: "NG",
    market: { currencyCode: "NGN" },
    preferredAreaUnit: "sqm",
    preferredLengthUnit: "meters",
  };
  queries.fetchSoilClassifications.mockResolvedValue([]);
  queries.fetchSites.mockResolvedValue([]);
  queries.fetchReports.mockResolvedValue([]);
  queries.fetchMyProjects.mockResolvedValue([]);
  queries.signedReportUrl.mockResolvedValue(null);
  screeningMock.buildScreening.mockResolvedValue(screeningResult);
  geocode.searchPlaces.mockResolvedValue([]);
  // Honours the city filter like the database does.
  priceQueries.fetchListings.mockImplementation(
    async (opts: { citySlug?: string | null } = {}) => ({
      listings: opts.citySlug
        ? ABUJA_LISTINGS.filter((l) => l.city_slug === opts.citySlug)
        : ABUJA_LISTINGS,
      error: null,
      cached: false,
      cache_age_ms: 0,
    }),
  );
});

describe("Site Intelligence: foundation comparison", () => {
  it("prices the pile option from the national median when the city has no prices, hand-worked to ₦3,882,767.98", async () => {
    renderPage();
    type(/Allowable bearing capacity \(kN\/m²\)/, "150");
    type(/Piling rate \(NGN per m\)/, "20000");
    compare();

    const pile = await waitFor(() => row(/Pile foundation/));
    expect(within(pile).getByText("36.95 m³")).toBeInTheDocument();
    expect(within(pile).getByText("15.27 m³")).toBeInTheDocument();
    expect(within(pile).getByText("1221.6 kg")).toBeInTheDocument();
    expect(within(pile).getByText("₦3,882,767.98")).toBeInTheDocument();
    // The whole market is read; the resolver picks city or national itself.
    expect(priceQueries.fetchListings).toHaveBeenCalledWith(
      expect.not.objectContaining({ citySlug: "lagos" }),
    );
    expect(
      screen.getByText(/national median where the city has too few prices/),
    ).toBeInTheDocument();
  });

  it("still compares strip, pad and raft when the pile count is cleared, and says why piles were skipped", async () => {
    renderPage();
    type(/Allowable bearing capacity \(kN\/m²\)/, "150");
    type(/^Pile count$/, "");
    compare();

    const pile = await waitFor(() => row(/Pile foundation/));
    expect(pile).toHaveTextContent(
      /Not compared: Enter a pile count and depth/,
    );
    for (const name of [
      /Strip foundation/,
      /Pad foundation/,
      /Raft foundation/,
    ]) {
      expect(within(row(name)).getAllByText(/m³$/).length).toBe(2);
    }
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("names blank or invalid boxes instead of costing a footing for no load", async () => {
    renderPage();
    type(/Allowable bearing capacity \(kN\/m²\)/, "150");
    type(/Wall load/, "");
    type(/Founding depth/, "-1");
    type(/Pile count/, "2.5");
    compare();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Check these boxes: Founding depth, Wall load, Pile count.",
    );
    expect(priceQueries.fetchListings).not.toHaveBeenCalled();
    expect(screen.queryByRole("row", { name: /Strip foundation/ })).toBeNull();
  });

  it("outside Nigeria leaves materials unpriced instead of quoting naira, and labels rates in the visitor's currency", async () => {
    market.current = {
      marketCode: "US",
      market: { currencyCode: "USD" },
      preferredAreaUnit: "sqft",
      preferredLengthUnit: "feet",
    };
    renderPage();
    // Starting figures are a real building in feet, not metric numbers.
    expect(box(/Founding depth \(ft\)/).value).toBe("3");
    expect(box(/Building length \(ft\)/).value).toBe("65");
    expect(box(/Area to improve \(sq ft\)/).value).toBe("1600");
    expect(screen.queryByText(/Common starting points/)).toBeNull();

    type(/Allowable bearing capacity \(kN\/m²\)/, "150");
    type(/Piling rate \(USD per ft\)/, "100");
    compare();

    const pile = await waitFor(() => row(/Pile foundation/));
    expect(pile).toHaveTextContent(
      "Incomplete: Cement, Sharp sand, Granite (3/4), Reinforcement, 12 mm",
    );
    expect(priceQueries.fetchListings).not.toHaveBeenCalled();
    expect(screen.getByRole("table")).not.toHaveTextContent("₦");
    expect(
      screen.getByText(/no material price index for this market yet/),
    ).toBeInTheDocument();
  });

  it("passes the founding depth to the soil screen in metres when the visitor types feet", async () => {
    market.current = {
      marketCode: "US",
      market: { currencyCode: "USD" },
      preferredAreaUnit: "sqft",
      preferredLengthUnit: "feet",
    };
    renderPage();
    type(/Founding depth \(ft\)/, "5");
    expect(
      Number(screen.getByTestId("classifier-depth").textContent),
    ).toBeCloseTo(1.524, 6);
  });
});

describe("Site Intelligence: sites, reports and verified bearing", () => {
  it("attaches a report to the site on screen, and refuses once a new unsaved point is picked", async () => {
    queries.fetchSites.mockResolvedValue([site("s-old", "Old plot")]);
    queries.saveSite.mockResolvedValue({
      site: site("s-new", "Map point"),
      error: null,
    });
    queries.uploadReport.mockResolvedValue({
      report: {
        id: "r1",
        project_site_id: "s-new",
        report_type: "soil_investigation",
        title: "SI",
        storage_path: "p",
        verification_status: "unverified",
        bearing_capacity_kpa: null,
      },
      error: null,
    });
    renderPage();
    await screen.findByText("Old plot");

    fireEvent.click(screen.getByRole("button", { name: "Pick map point" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Save this site" }),
    );
    await screen.findByText(/Saved as “Map point”/);
    expect(queries.saveSite.mock.calls[0][0]).not.toHaveProperty("id");

    const file = new File(["x"], "si.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText(/Document \(PDF/), {
      target: { files: [file] },
    });
    type(/Allowable bearing capacity stated in the report/, "abc");
    fireEvent.click(screen.getByRole("button", { name: /Attach report/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /must be a number above 0, or left blank/,
    );
    type(/Allowable bearing capacity stated in the report/, "");
    fireEvent.click(screen.getByRole("button", { name: /Attach report/ }));
    await screen.findByRole("status");
    expect(queries.uploadReport).toHaveBeenCalledTimes(1);
    expect(queries.uploadReport.mock.calls[0][0]).toMatchObject({
      siteId: "s-new",
      bearingCapacityKpa: null,
    });

    mapPick.next = { lat: 7, lon: 4 };
    fireEvent.click(screen.getByRole("button", { name: "Pick map point" }));
    fireEvent.change(screen.getByLabelText(/Document \(PDF/), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: /Attach report/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Save this site first, then attach the report to it.",
    );
    expect(queries.uploadReport).toHaveBeenCalledTimes(1);
  });

  it("offers a verified bearing only for the opened site, and only while the box holds that value", async () => {
    queries.fetchSites.mockResolvedValue([site("s-a", "Plot A")]);
    queries.fetchReports.mockImplementation(async (id?: string) =>
      id === "s-a"
        ? [
            {
              id: "r-a",
              project_site_id: "s-a",
              report_type: "bearing_capacity",
              title: "BC report",
              storage_path: "p",
              verification_status: "verified",
              bearing_capacity_kpa: 200,
            },
          ]
        : [],
    );
    renderPage();
    const source = () =>
      screen.getByLabelText(/Where the value came from/) as HTMLSelectElement;
    await screen.findByText("Plot A");
    expect(screen.queryByText(/A reviewed report gives/)).toBeNull();
    expect(
      (
        screen.getByRole("option", {
          name: /Verified report/,
        }) as HTMLOptionElement
      ).disabled,
    ).toBe(true);

    fireEvent.change(screen.getByLabelText(/Open a saved site/), {
      target: { value: "s-a" },
    });
    await screen.findByText(/A reviewed report gives 200 kN\/m²/);
    expect(queries.fetchReports).toHaveBeenCalledWith("s-a");

    fireEvent.change(source(), { target: { value: "report_verified" } });
    expect(box(/Allowable bearing capacity \(kN\/m²\)/).value).toBe("200");
    compare();
    expect(
      await screen.findByText(/taken from a report marked verified/),
    ).toBeInTheDocument();

    type(/Allowable bearing capacity \(kN\/m²\)/, "250");
    expect(source().value).toBe("user_assumption");
    compare();
    await waitFor(() =>
      expect(
        screen.queryByText(/taken from a report marked verified/),
      ).toBeNull(),
    );
    expect(
      screen.getByText(/unverified assumption entered by the user/),
    ).toBeInTheDocument();
  });
});

describe("Site Intelligence: location", () => {
  it("says when screening fails and loads it on Try again", async () => {
    screeningMock.buildScreening
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(screeningResult);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Pick map point" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Screening could not load for this location.",
    );
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("In plain terms")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("opens the map on the visitor's own country, and on the world for an unknown market", () => {
    market.current = { ...market.current, marketCode: "US" };
    const first = renderPage();
    expect(mapPick.view).toEqual({ lat: 39.8, lon: -98.6, zoom: 3 });
    first.unmount();

    market.current = { ...market.current, marketCode: "JP" };
    const second = renderPage();
    expect(mapPick.view).toEqual({ lat: 36.2, lon: 138.3, zoom: 5 });
    second.unmount();

    market.current = { ...market.current, marketCode: "ZZ" };
    renderPage();
    expect(mapPick.view).toEqual({ lat: 20, lon: 0, zoom: 2 });
  });

  it("zooms to the site once a point is picked", async () => {
    market.current = { ...market.current, marketCode: "GB" };
    mapPick.next = { lat: 51.5, lon: -0.12 };
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Pick map point" }));
    await waitFor(() =>
      expect(mapPick.view).toEqual({ lat: 51.5, lon: -0.12, zoom: 12 }),
    );
  });

  it("ignores a slow answer for an older search", async () => {
    let releaseFirst: (v: unknown) => void = () => {};
    geocode.searchPlaces
      .mockImplementationOnce(
        () => new Promise((resolve) => (releaseFirst = resolve)),
      )
      .mockResolvedValueOnce([{ label: "Abuja, FCT", lat: 9.06, lon: 7.49 }]);
    renderPage();
    const search = screen.getByLabelText(/Search an address/);
    fireEvent.change(search, { target: { value: "Ikeja" } });
    fireEvent.keyDown(search, { key: "Enter" });
    fireEvent.change(search, { target: { value: "Abuja" } });
    fireEvent.keyDown(search, { key: "Enter" });
    await screen.findByRole("button", { name: "Abuja, FCT" });
    await act(async () => {
      releaseFirst([{ label: "Ikeja, Lagos State", lat: 6.6, lon: 3.35 }]);
    });
    expect(
      screen.queryByRole("button", { name: "Ikeja, Lagos State" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Abuja, FCT" }),
    ).toBeInTheDocument();
  });
});

const step = (heading: RegExp) =>
  screen
    .getByRole("heading", { name: heading })
    .closest("section") as HTMLElement;

describe("Site Intelligence: messages sit in the step that caused them", () => {
  it("shows a comparison problem inside step 4, not at the foot of the page", async () => {
    renderPage();
    type(/Allowable bearing capacity \(kN\/m²\)/, "150");
    type(/Wall load/, "");
    compare();
    const alert = await screen.findByRole("alert");
    expect(step(/4\. Compare foundation options/)).toContainElement(alert);
    expect(step(/5\. Reports you already have/)).not.toContainElement(alert);
  });

  it("shows a report problem inside step 5, and a search problem inside step 1", async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /Attach report/ }),
    );
    const reportAlert = await screen.findByRole("alert");
    expect(reportAlert).toHaveTextContent(
      "Save this site first, then attach the report to it.",
    );
    expect(step(/5\. Reports you already have/)).toContainElement(reportAlert);

    const search = screen.getByLabelText(/Search an address/);
    fireEvent.change(search, { target: { value: "Nowhere at all" } });
    fireEvent.keyDown(search, { key: "Enter" });
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "No place matched that search.",
      ),
    );
    // Only the latest message shows, in the step it belongs to.
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(step(/1\. Where is the site\?/)).toContainElement(
      screen.getByRole("alert"),
    );
  });

  it("shows a save confirmation inside step 1", async () => {
    queries.saveSite.mockResolvedValue({
      site: site("s1", "Plot A"),
      error: null,
    });
    renderPage();
    await waitFor(() => expect(queries.fetchSites).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Pick map point" }));
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Save this site" }));
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Site saved.");
    expect(step(/1\. Where is the site\?/)).toContainElement(status);
  });
});

describe("Site Intelligence: language", () => {
  it("renders headings, buttons, box names and messages through the translator", async () => {
    lang.dict = {
      "4. Compare foundation options": "4. Comparer les options de fondation",
      "Compare scenarios": "Comparer les scénarios",
      "Wall load": "Charge du mur",
      "Founding depth": "Profondeur de fondation",
      "Check these boxes: {boxes}. Use a number above 0 (loads may be 0, pile count a whole number).":
        "Vérifiez ces cases : {boxes}. Saisissez un nombre supérieur à 0.",
      "Pile foundation": "Fondation sur pieux",
    };
    renderPage();
    expect(
      screen.getByRole("heading", {
        name: "4. Comparer les options de fondation",
      }),
    ).toBeInTheDocument();
    type(/Allowable bearing capacity \(kN\/m²\)/, "150");
    type(/Wall load/, "");
    type(/Profondeur de fondation/, "0");
    fireEvent.click(
      screen.getByRole("button", { name: "Comparer les scénarios" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Vérifiez ces cases : Profondeur de fondation, Charge du mur. Saisissez un nombre supérieur à 0.",
    );
  });
});
