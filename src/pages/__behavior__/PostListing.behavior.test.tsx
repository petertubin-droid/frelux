import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { LISTING_DRAFT_KEY } from "@/lib/marketplace/listing-draft";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { PAUSED_ACCOUNT_MESSAGE } from "@/lib/trust-safety/trust-safety-client";

/**
 * Site-wide batch S23: a client posting a job for professionals to bid on.
 *
 * The page, the listing rules (`@/lib/marketplace/listing-rules`), the country
 * and region lists and the currency symbols are real. Sign-in, the insert
 * (`createListing`), the saved locations, the location picker and SEO stand
 * in, so every test reads exactly what the page would post.
 */

const createListing = vi.fn();
const auth = vi.hoisted(() => ({
  current: { user: { id: "client-1" } as { id: string } | null },
}));
const market = vi.hoisted(() => ({
  current: { marketCode: "NG", currencyCode: "NGN" },
}));

vi.mock("@/lib/marketplace", async () => {
  const actual =
    await vi.importActual<Record<string, unknown>>("@/lib/marketplace");
  return {
    ...actual,
    createListing: (...args: unknown[]) => createListing(...args),
  };
});

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: auth.current.user, profile: null, loading: false }),
}));

vi.mock("@/lib/pro-connect", () => ({ fetchLocations: vi.fn(async () => []) }));

vi.mock("@/lib/international/market-context", async () => {
  const actual = await vi.importActual<Record<string, unknown>>(
    "@/lib/international/market-context",
  );
  return {
    ...actual,
    useMarket: () => ({
      market: {
        ...(actual.NIGERIA_DEFAULTS as object),
        ...market.current,
      },
      marketCode: market.current.marketCode,
    }),
  };
});

vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

vi.mock("@/components/ui/LocationPicker", () => ({
  default: ({
    onLocationChange,
  }: {
    onLocationChange: (l: unknown) => void;
  }) => (
    <>
      <button
        type="button"
        onClick={() =>
          onLocationChange({
            latitude: 5.6,
            longitude: -0.19,
            country: "GH",
            state: "Greater Accra",
            city: "Accra",
          })
        }
      >
        use Accra
      </button>
      <button
        type="button"
        onClick={() =>
          onLocationChange({
            latitude: 6.45,
            longitude: 3.47,
            country: "NG",
            state: "Lagos",
            city: "Lekki",
          })
        }
      >
        use Lekki
      </button>
      <button
        type="button"
        onClick={() =>
          onLocationChange({
            latitude: 6.13,
            longitude: 1.22,
            country: "TG",
            state: "Maritime",
            city: "Lomé",
          })
        }
      >
        use Lomé
      </button>
    </>
  ),
}));

function Where() {
  const l = useLocation();
  return <p data-testid="where">{`${l.pathname}${l.search}`}</p>;
}

async function renderForm(path = "/marketplace/post/") {
  const { default: PostListing } =
    await import("@/pages/marketplace/PostListing");
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/marketplace/post/" element={<PostListing />} />
        <Route path="/marketplace/:id/" element={<Where />} />
        <Route path="/login" element={<Where />} />
        <Route path="/marketplace" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

const type = (label: RegExp | string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pick = type;
const postJob = () =>
  fireEvent.click(screen.getByRole("button", { name: /post job/i }));

async function sent() {
  await waitFor(() => expect(createListing).toHaveBeenCalledTimes(1));
  return createListing.mock.calls[0][0] as Record<string, unknown>;
}

beforeEach(() => {
  auth.current = { user: { id: "client-1" } };
  market.current = { marketCode: "NG", currencyCode: "NGN" };
  createListing.mockReset();
  createListing.mockResolvedValue({ id: "job-77" });
  sessionStorage.clear();
});

describe("Post a job (S23)", () => {
  it("posts a Nigerian tiling job exactly as typed and opens it", async () => {
    await renderForm();
    type(/job title/i, "  Tile 2 bathrooms in Lekki  ");
    type("Description", "  About 24 m² of floor and wall  ");
    pick("Project Type", "tiling");
    pick("Urgency", "urgent");
    type("Budget Min (₦)", "450,000");
    type("Budget Max (₦)", "600000");
    pick("State / Region", "Lagos");
    type("City", " Lekki ");
    type("Area", "Phase 1");
    postJob();
    const row = await sent();
    expect(row).toMatchObject({
      user_id: "client-1",
      title: "Tile 2 bathrooms in Lekki",
      description: "About 24 m² of floor and wall",
      project_type: "tiling",
      urgency: "urgent",
      budget_min: 450000,
      budget_max: 600000,
      currency: "NGN",
      location_country: "NG",
      location_state: "Lagos",
      location_city: "Lekki",
      location_area: "Phase 1",
    });
    expect(row.estimate_ref).toBeUndefined();
    const days =
      (Date.parse(row.expires_at as string) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/marketplace/job-77/",
    );
  });

  it("a US visitor's job is filed in the United States with a dollar budget", async () => {
    market.current = { marketCode: "US", currencyCode: "USD" };
    await renderForm();
    expect(screen.getByLabelText("Country")).toHaveValue("US");
    type(/job title/i, "Repaint living room");
    type("Budget Max ($)", "1500");
    postJob();
    expect(await sent()).toMatchObject({
      location_country: "US",
      currency: "USD",
      budget_max: 1500,
    });
  });

  it("a region never travels to another country, and a picked location moves the job", async () => {
    await renderForm();
    pick("Country", "GH");
    pick("State / Region", "Greater Accra");
    pick("Country", "NG");
    expect(screen.getByLabelText("State / Region")).toHaveValue("");

    fireEvent.click(screen.getByRole("button", { name: "use Accra" }));
    expect(screen.getByLabelText("Country")).toHaveValue("GH");
    expect(screen.getByLabelText("State / Region")).toHaveValue(
      "Greater Accra",
    );
    expect(screen.getByLabelText("City")).toHaveValue("Accra");
    type(/job title/i, "Screed a shop floor");
    postJob();
    expect(await sent()).toMatchObject({
      location_country: "GH",
      location_state: "Greater Accra",
      location_city: "Accra",
      latitude: 5.6,
      longitude: -0.19,
    });
  });

  it("refuses budgets that cannot be real and names the problem", async () => {
    await renderForm();
    type(/job title/i, "Ceiling job");
    type("Budget Min (₦)", "-50000");
    postJob();
    expect(
      await screen.findByText(/minimum budget has to be more than zero/i),
    ).toBeInTheDocument();

    type("Budget Min (₦)", "800000");
    type("Budget Max (₦)", "300000");
    postJob();
    expect(
      await screen.findByText(/maximum budget is below the minimum/i),
    ).toBeInTheDocument();

    type("Budget Max (₦)", "50k");
    postJob();
    expect(
      await screen.findByText(/maximum budget is not a number/i),
    ).toBeInTheDocument();
    expect(createListing).not.toHaveBeenCalled();

    type("Budget Max (₦)", "900000");
    postJob();
    expect(await sent()).toMatchObject({
      budget_min: 800000,
      budget_max: 900000,
    });
  });

  it("takes the job over from the painting estimator link, even without an estimate reference", async () => {
    await renderForm(
      "/marketplace/post/?estimate_ref=&project_type=painting&budget_min=180000&budget_max=240000&title=Painting 3 rooms",
    );
    expect(screen.getByLabelText(/job title/i)).toHaveValue("Painting 3 rooms");
    expect(screen.getByLabelText("Budget Min (₦)")).toHaveValue("180000");
    expect(screen.getByLabelText("Budget Max (₦)")).toHaveValue("240000");
    expect(
      screen.getByText(/pre-filled from your estimate/i),
    ).toBeInTheDocument();
    postJob();
    const row = await sent();
    expect(row).toMatchObject({
      title: "Painting 3 rooms",
      project_type: "painting",
      budget_min: 180000,
      budget_max: 240000,
    });
    expect(row.estimate_ref).toBeUndefined();
  });

  it("keeps the estimate reference and ignores a trade or budget the form cannot post", async () => {
    await renderForm(
      "/marketplace/post/?estimate_ref=EST-2026-0042&project_type=roofing&budget_min=abc&title=Roof",
    );
    expect(screen.getByLabelText("Project Type")).toHaveValue("painting");
    expect(screen.getByLabelText("Budget Min (₦)")).toHaveValue("");
    postJob();
    expect(await sent()).toMatchObject({
      estimate_ref: "EST-2026-0042",
      project_type: "painting",
      budget_min: undefined,
    });
  });

  it("a signed-out visitor is sent to sign in and brought back to the same form", async () => {
    auth.current = { user: null };
    await renderForm("/marketplace/post/?project_type=tiling&title=Tiles");
    postJob();
    const where = await screen.findByTestId("where");
    const url = new URL(where.textContent ?? "", "https://x.invalid");
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("redirect")).toBe(
      "/marketplace/post/?project_type=tiling&title=Tiles",
    );
    expect(createListing).not.toHaveBeenCalled();
  });

  it("a failed post keeps the form, shows why, and a second try posts once", async () => {
    // The real message assertNotPaused gives createListing, through the
    // page's real error filter.
    createListing.mockRejectedValueOnce(new Error(PAUSED_ACCOUNT_MESSAGE));
    await renderForm();
    type(/job title/i, "Multi-trade fit-out");
    postJob();
    expect(
      await screen.findByText(/paused pending a review.*submit an appeal/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/job title/i)).toHaveValue(
      "Multi-trade fit-out",
    );
    postJob();
    await waitFor(() => expect(createListing).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/marketplace/job-77/",
    );
  });

  it("a fast double click posts the job once", async () => {
    let finish: (v: unknown) => void = () => {};
    createListing.mockImplementation(() => new Promise((r) => (finish = r)));
    await renderForm();
    type(/job title/i, "Paint a fence");
    const button = screen.getByRole("button", { name: /post job/i });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(createListing).toHaveBeenCalledTimes(1);
    finish({ id: "job-9" });
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/marketplace/job-9/",
    );
  });

  it("a blank title cannot be posted and Cancel goes back to the marketplace", async () => {
    await renderForm();
    type(/job title/i, "   ");
    expect(screen.getByRole("button", { name: /post job/i })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/marketplace",
    );
    expect(createListing).not.toHaveBeenCalled();
  });

  it("everything typed before sign-in comes back on the same form and posts", async () => {
    auth.current = { user: null };
    const link = "/marketplace/post/?project_type=tiling&title=Tiles";
    await renderForm(link);
    type(/job title/i, "Tile the kitchen and two baths");
    type("Description", "About 30 m², old tiles to strip");
    pick("Urgency", "urgent");
    pick("Country", "GH");
    pick("State / Region", "Ashanti");
    type("City", "Kumasi");
    type("Area", "Adum");
    type("Budget Min (GH₵)", "9000");
    type("Budget Max (GH₵)", "12000");
    postJob();
    expect(await screen.findByTestId("where")).toHaveTextContent("/login");
    expect(createListing).not.toHaveBeenCalled();

    cleanup();
    auth.current = { user: { id: "client-1" } };
    await renderForm(link);
    expect(
      screen.getByText(/we kept what you typed before signing in/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/job title/i)).toHaveValue(
      "Tile the kitchen and two baths",
    );
    expect(screen.getByLabelText("Country")).toHaveValue("GH");
    expect(screen.getByLabelText("State / Region")).toHaveValue("Ashanti");
    postJob();
    expect(await sent()).toMatchObject({
      title: "Tile the kitchen and two baths",
      description: "About 30 m², old tiles to strip",
      project_type: "tiling",
      urgency: "urgent",
      budget_min: 9000,
      budget_max: 12000,
      currency: "GHS",
      location_country: "GH",
      location_state: "Ashanti",
      location_city: "Kumasi",
      location_area: "Adum",
    });
    // Posted, so the draft never comes back a second time.
    expect(sessionStorage.getItem(LISTING_DRAFT_KEY)).toBeNull();
  });

  it("a draft from a different estimator link is not poured into this job", async () => {
    auth.current = { user: null };
    await renderForm("/marketplace/post/?project_type=tiling&title=Tiles");
    type(/job title/i, "Tile job");
    postJob();
    await screen.findByTestId("where");
    cleanup();
    auth.current = { user: { id: "client-1" } };
    await renderForm("/marketplace/post/?project_type=painting&title=Paint");
    expect(screen.getByLabelText(/job title/i)).toHaveValue("Paint");
    expect(
      screen.queryByText(/we kept what you typed/i),
    ).not.toBeInTheDocument();
  });

  it("Cancel throws the kept draft away", async () => {
    auth.current = { user: null };
    await renderForm();
    type(/job title/i, "Fence");
    postJob();
    await screen.findByTestId("where");
    cleanup();
    auth.current = { user: { id: "client-1" } };
    await renderForm();
    expect(screen.getByLabelText(/job title/i)).toHaveValue("Fence");
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    await screen.findByTestId("where");
    expect(sessionStorage.getItem(LISTING_DRAFT_KEY)).toBeNull();
  });

  it("the budget is in the currency of the job's country, and says so when it changes", async () => {
    await renderForm();
    type(/job title/i, "Plaster a shop");
    type("Budget Min (₦)", "5000");
    expect(screen.queryByText(/budget is now in/i)).not.toBeInTheDocument();
    pick("Country", "GH");
    expect(screen.getByLabelText("Budget Min (GH₵)")).toHaveValue("5000");
    expect(
      screen.getByText(/budget is now in GHS, the currency of Ghana/i),
    ).toBeInTheDocument();
    // Typing the amount again confirms it is in cedis.
    type("Budget Min (GH₵)", "6000");
    expect(screen.queryByText(/budget is now in/i)).not.toBeInTheDocument();
    postJob();
    expect(await sent()).toMatchObject({
      currency: "GHS",
      budget_min: 6000,
      location_country: "GH",
    });
  });

  it("a picked location abroad moves the budget currency too, and back again", async () => {
    await renderForm();
    fireEvent.click(screen.getByRole("button", { name: "use Accra" }));
    expect(screen.getByLabelText("Budget Max (GH₵)")).toBeInTheDocument();
    pick("Country", "NG");
    type("Budget Max (₦)", "70000");
    type(/job title/i, "Roof repair in Lagos");
    postJob();
    expect(await sent()).toMatchObject({
      currency: "NGN",
      budget_max: 70000,
      location_country: "NG",
    });
  });
});

describe("Post a job, follow-up (S23c)", () => {
  it("an Austrian visitor's job is filed in Austria in euros, not under Nigeria", async () => {
    // Austria is a FRELUX market but was not on the old country list: the
    // form opened on Other, posted no country, and the column default filed
    // the job under NG.
    market.current = { marketCode: "AT", currencyCode: "EUR" };
    await renderForm();
    expect(screen.getByLabelText("Country")).toHaveValue("AT");
    type(/job title/i, "Fliesen im Bad");
    type("Budget Max (€)", "4000");
    postJob();
    expect(await sent()).toMatchObject({
      location_country: "AT",
      currency: "EUR",
      budget_max: 4000,
    });
  });

  it("offers every FRELUX market as a country and never posts a job without one", async () => {
    const { ALL_43_MARKET_PROFILES } = await import(
      "@/lib/international/market-context"
    );
    await renderForm();
    const select = screen.getByLabelText("Country") as HTMLSelectElement;
    const codes = [...select.options].map((o) => o.value);
    expect(codes).not.toContain("OTHER");
    expect([...codes].sort()).toEqual(
      ALL_43_MARKET_PROFILES.map((p) => p.country_code.toUpperCase()).sort(),
    );
    for (const code of ["PH", "PK", "MY", "TH", "IE", "PT", "BE", "DK", "FI", "NO", "AT"]) {
      expect(codes).toContain(code);
    }
  });

  it("a Philippine job is budgeted in pesos", async () => {
    await renderForm();
    const { currencySymbolOrCode } = await import(
      "@/lib/international/currency-format"
    );
    pick("Country", "PH");
    expect(
      screen.getByLabelText(`Budget Min (${currencySymbolOrCode("PHP")})`),
    ).toBeInTheDocument();
    type(/job title/i, "Repaint a house in Cebu");
    postJob();
    expect(await sent()).toMatchObject({
      location_country: "PH",
      currency: "PHP",
    });
  });

  it("Accra's coordinates do not travel with a job moved back to Nigeria", async () => {
    await renderForm();
    fireEvent.click(screen.getByRole("button", { name: "use Accra" }));
    pick("Country", "NG");
    type(/job title/i, "Tiling in Lagos");
    postJob();
    const job = await sent();
    expect(job.location_country).toBe("NG");
    expect(job.latitude).toBeUndefined();
    expect(job.longitude).toBeUndefined();
  });

  it("a picked place in the job's own country keeps its coordinates", async () => {
    await renderForm();
    fireEvent.click(screen.getByRole("button", { name: "use Lekki" }));
    type(/job title/i, "Screed a floor in Lekki");
    postJob();
    expect(await sent()).toMatchObject({
      location_country: "NG",
      latitude: 6.45,
      longitude: 3.47,
      location_city: "Lekki",
    });
  });

  it("a picked place outside every FRELUX market fills nothing", async () => {
    await renderForm();
    fireEvent.click(screen.getByRole("button", { name: "use Lomé" }));
    expect(screen.getByLabelText("Country")).toHaveValue("NG");
    expect(screen.getByLabelText("City")).toHaveValue("");
    type(/job title/i, "Paint a fence");
    postJob();
    const job = await sent();
    expect(job.location_country).toBe("NG");
    expect(job.location_state).toBeUndefined();
    expect(job.location_city).toBeUndefined();
    expect(job.latitude).toBeUndefined();
  });

  it("a budget problem is announced to screen readers", async () => {
    await renderForm();
    type(/job title/i, "Paint a hall");
    type("Budget Min (₦)", "-5");
    postJob();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /minimum budget/i,
    );
    expect(createListing).not.toHaveBeenCalled();
  });

  it("an old draft filed under Other opens on the visitor's own country", async () => {
    sessionStorage.setItem(
      LISTING_DRAFT_KEY,
      JSON.stringify({
        v: 1,
        search: "",
        savedAt: Date.now(),
        draft: { title: "Old draft", country: "OTHER", countryChosen: true },
      }),
    );
    market.current = { marketCode: "IE", currencyCode: "EUR" };
    await renderForm();
    expect(screen.getByLabelText("Country")).toHaveValue("IE");
  });

  it("shows the form in the visitor's language (French)", async () => {
    localStorage.setItem("frelux_lang", "fr");
    try {
      const { LanguageProvider } = await import("@/lib/i18n");
      const { default: PostListing } = await import(
        "@/pages/marketplace/PostListing"
      );
      render(
        <LanguageProvider>
          <MemoryRouter initialEntries={["/marketplace/post/"]}>
            <Routes>
              <Route path="/marketplace/post/" element={<PostListing />} />
              <Route path="/marketplace/:id/" element={<Where />} />
            </Routes>
          </MemoryRouter>
        </LanguageProvider>,
      );
      expect(
        await screen.findByRole("heading", { name: "Publier un chantier" }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText("Titre du chantier *")).toBeInTheDocument();
      expect(screen.getByLabelText("Budget min. (₦)")).toBeInTheDocument();
      expect(
        screen.getByRole("option", { name: "Tous corps d'état" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Allemagne" })).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText("Titre du chantier *"), {
        target: { value: "Carrelage" },
      });
      fireEvent.change(screen.getByLabelText("Budget min. (₦)"), {
        target: { value: "abc" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: /publier le chantier/i }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Ce budget minimum n'est pas un nombre",
      );
      expect(screen.queryByText("Post Job")).not.toBeInTheDocument();
    } finally {
      localStorage.removeItem("frelux_lang");
    }
  });
});
