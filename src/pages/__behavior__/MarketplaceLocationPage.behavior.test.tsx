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
vi.mock("@/lib/i18n", () => ({ useLanguage: () => ({ t: (v: string) => v }) }));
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
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Aba, Abia",
    );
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
});
