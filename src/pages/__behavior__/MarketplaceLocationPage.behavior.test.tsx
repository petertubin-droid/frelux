import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import MarketplaceLocationPage from "../marketplace/MarketplaceLocationPage";

/**
 * Behaviour: a visitor opens /marketplace/sellers/:locationSlug. The page and
 * the real currency formatting run; only the location, listing and
 * professional reads, SEO and page chrome stand in.
 */

const fetchLocations = vi.fn();
const fetchListings = vi.fn();
const searchProfessionals = vi.fn();

vi.mock("@/lib/pro-connect", () => ({
  fetchLocations: (...a: unknown[]) => fetchLocations(...a),
  searchProfessionals: (...a: unknown[]) => searchProfessionals(...a),
}));
vi.mock("@/lib/marketplace", () => ({
  fetchListings: (...a: unknown[]) => fetchListings(...a),
}));
vi.mock("@/lib/seo", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo")>()),
  useSeo: () => {},
}));
const lang = vi.hoisted(() => ({
  dictionary: {} as Record<string, string>,
}));
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (v: string) => lang.dictionary[v] ?? v }),
}));
vi.mock("@/components/ui/LocationPicker", () => ({ default: () => null }));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({
    title,
    subtitle,
    children,
  }: {
    title?: string;
    subtitle?: string;
    children?: React.ReactNode;
  }) => (
    <header>
      <h1>{title}</h1>
      {subtitle ? <p>{subtitle}</p> : null}
      {children}
    </header>
  ),
}));

const ikeja = {
  id: "l1",
  slug: "ikeja-lagos",
  city: "Ikeja",
  state: "Lagos",
  seo_description: null,
};
const aba = {
  id: "l2",
  slug: "aba-abia",
  city: "Aba",
  state: "Abia",
  seo_description: null,
};

const listing = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `job-${n}`,
  title: `Job ${n}`,
  project_type: "painting",
  budget_min: null,
  budget_max: null,
  currency: "NGN",
  ...extra,
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/marketplace/sellers/aba-abia">go aba</Link>
      <Routes>
        <Route
          path="/marketplace/sellers/:locationSlug"
          element={<MarketplaceLocationPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  lang.dictionary = {};
  fetchLocations.mockReset().mockResolvedValue([ikeja, aba]);
  fetchListings.mockReset();
  searchProfessionals
    .mockReset()
    .mockResolvedValue({ profiles: [], total: 0, hasMore: false });
});

describe("Marketplace location page (behaviour)", () => {
  it("lists the city's jobs with budgets, asks for the city in the query, and counts every match", async () => {
    fetchListings.mockResolvedValueOnce({
      listings: [
        listing(1, { budget_min: 50000, budget_max: 120000 }),
        listing(2, { budget_min: 300, currency: "USD" }),
        listing(3),
      ],
      total: 15,
    });
    renderAt("/marketplace/sellers/ikeja-lagos");
    expect(
      await screen.findByRole("heading", {
        name: /job listings in ikeja, lagos/i,
      }),
    ).toHaveTextContent("(15)");
    expect(fetchListings).toHaveBeenCalledWith({
      location_state: "Lagos",
      location_city: "Ikeja",
      limit: 12,
    });
    expect(screen.getByText("₦50,000 – ₦120,000")).toBeInTheDocument();
    expect(screen.getByText(/From \$300/)).toBeInTheDocument();
    expect(screen.getByText("Budget negotiable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /job 1/i })).toHaveAttribute(
      "href",
      "/marketplace/job-1/",
    );

    // Show more asks for the next page from where the list ends.
    fetchListings.mockResolvedValueOnce({
      listings: [listing(4), listing(5)],
      total: 15,
    });
    fireEvent.click(screen.getByRole("button", { name: /show more \(12\)/i }));
    await screen.findByText("Job 5");
    expect(fetchListings).toHaveBeenLastCalledWith({
      location_state: "Lagos",
      location_city: "Ikeja",
      limit: 12,
      offset: 3,
    });
  });

  it("a failed Show more says so and keeps the button for another try", async () => {
    fetchListings.mockResolvedValueOnce({ listings: [listing(1)], total: 2 });
    renderAt("/marketplace/sellers/ikeja-lagos");
    await screen.findByText("Job 1");
    fetchListings.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: /show more/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load more/i,
    );
    fetchListings.mockResolvedValueOnce({ listings: [listing(2)], total: 2 });
    fireEvent.click(screen.getByRole("button", { name: /show more/i }));
    await screen.findByText("Job 2");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("professionals are searched by state and the heading names the state", async () => {
    fetchListings.mockResolvedValue({ listings: [], total: 0 });
    searchProfessionals.mockResolvedValue({
      profiles: [
        {
          id: "p1",
          slug: "ada-tiles",
          display_name: "ada",
          business_name: "Ada Tiles",
          verification_status: "verified",
        },
      ],
      total: 34,
      hasMore: true,
    });
    renderAt("/marketplace/sellers/ikeja-lagos");
    const heading = await screen.findByRole("heading", {
      name: /professionals in lagos/i,
    });
    expect(heading).toHaveTextContent("(34)");
    expect(searchProfessionals).toHaveBeenCalledWith({
      state: "Lagos",
      pageSize: 20,
    });
    expect(screen.getByRole("link", { name: /ada tiles/i })).toHaveAttribute(
      "href",
      "/pro-connect/ada-tiles/",
    );
    expect(screen.getByText(/no active job listings/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /post the first job/i }),
    ).toHaveAttribute("href", "/marketplace/post/");
  });

  it("a slug that matches only the city name still opens the location", async () => {
    fetchListings.mockResolvedValue({ listings: [], total: 0 });
    renderAt("/marketplace/sellers/aba");
    // The page shows a "Loading…" heading first: wait for the real one.
    expect(
      await screen.findByRole("heading", { level: 1, name: /Aba, Abia/ }),
    ).toBeInTheDocument();
  });

  it("an unknown location says so with a way back", async () => {
    renderAt("/marketplace/sellers/atlantis");
    expect(await screen.findByText(/location not found/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /back to marketplace/i }),
    ).toHaveAttribute("href", "/marketplace/");
    expect(fetchListings).not.toHaveBeenCalled();
  });

  it("a failed read shows an error with Try again instead of spinning forever", async () => {
    fetchLocations.mockRejectedValueOnce(new Error("network down"));
    fetchListings.mockResolvedValue({ listings: [listing(1)], total: 1 });
    renderAt("/marketplace/sellers/ikeja-lagos");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load this location/i,
    );
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Job 1")).toBeInTheDocument();
  });

  it("moving to another location drops the old jobs, even when the old answer arrives late", async () => {
    let finishIkeja!: (v: unknown) => void;
    fetchListings.mockImplementation((p: { location_city?: string }) =>
      p.location_city === "Ikeja"
        ? new Promise((r) => (finishIkeja = r))
        : Promise.resolve({
            listings: [listing(9, { title: "Aba job" })],
            total: 1,
          }),
    );
    renderAt("/marketplace/sellers/ikeja-lagos");
    await waitFor(() => expect(finishIkeja).toBeTypeOf("function"));
    fireEvent.click(screen.getByRole("link", { name: "go aba" }));
    await screen.findByText("Aba job");
    finishIkeja({ listings: [listing(1, { title: "Ikeja job" })], total: 1 });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("Ikeja job")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Aba, Abia",
    );
  });

  const pro = (n: number) => ({
    id: `p${n}`,
    slug: `pro-${n}`,
    display_name: `pro ${n}`,
    business_name: `Pro ${n}`,
    verification_status: "unverified",
  });

  it("Show more under professionals loads the next page and hides when all are shown", async () => {
    fetchListings.mockResolvedValue({ listings: [], total: 0 });
    searchProfessionals
      .mockResolvedValueOnce({
        profiles: Array.from({ length: 20 }, (_, i) => pro(i + 1)),
        total: 23,
        hasMore: true,
      })
      // p20 repeats, as if the list shifted between pages.
      .mockResolvedValueOnce({
        profiles: [pro(20), pro(21), pro(22), pro(23)],
        total: 23,
        hasMore: false,
      });
    renderAt("/marketplace/sellers/ikeja-lagos");
    const more = await screen.findByRole("button", { name: "Show more (3)" });
    fireEvent.click(more);
    await screen.findByRole("link", { name: /pro 23/i });
    expect(searchProfessionals).toHaveBeenLastCalledWith({
      state: "Lagos",
      pageSize: 20,
      page: 2,
    });
    expect(
      screen.getAllByRole("link", { name: /^p\s*pro \d+$/i }),
    ).toHaveLength(23);
    expect(screen.queryByRole("button", { name: /show more/i })).toBeNull();
  });

  it("a failed professionals Show more says so and retries the same page", async () => {
    fetchListings.mockResolvedValue({ listings: [], total: 0 });
    searchProfessionals
      .mockResolvedValueOnce({
        profiles: Array.from({ length: 20 }, (_, i) => pro(i + 1)),
        total: 21,
        hasMore: true,
      })
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        profiles: [pro(21)],
        total: 21,
        hasMore: false,
      });
    renderAt("/marketplace/sellers/ikeja-lagos");
    fireEvent.click(
      await screen.findByRole("button", { name: "Show more (1)" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load more professionals/i,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show more (1)" }));
    await screen.findByRole("link", { name: /pro 21/i });
    expect(searchProfessionals).toHaveBeenLastCalledWith({
      state: "Lagos",
      pageSize: 20,
      page: 2,
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("headings, subtitle and badges follow the visitor's language", async () => {
    lang.dictionary = {
      "Job listings in {place}": "Offres à {place}",
      "Professionals in {place}": "Professionnels à {place}",
      "Find construction professionals and job listings in {place}.":
        "Trouvez des pros à {place}.",
      Verified: "Vérifié",
    };
    fetchListings.mockResolvedValue({ listings: [listing(1)], total: 1 });
    searchProfessionals.mockResolvedValue({
      profiles: [{ ...pro(1), verification_status: "verified" }],
      total: 1,
      hasMore: false,
    });
    renderAt("/marketplace/sellers/ikeja-lagos");
    expect(
      await screen.findByRole("heading", { name: /offres à ikeja, lagos/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /professionnels à lagos/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Trouvez des pros à Ikeja, Lagos."),
    ).toBeInTheDocument();
    expect(screen.getByText(/vérifié/i)).toBeInTheDocument();
    expect(screen.queryByText(/job listings in/i)).toBeNull();
  });
});
