import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import MarketplaceCategoryLocationPage from "../marketplace/MarketplaceCategoryLocationPage";

/**
 * Behaviour: a visitor opens /marketplace/:categorySlug/:locationSlug (for
 * example /marketplace/painting/ikeja-lagos). The page and the real currency
 * formatting run; only the category, location, listing and professional
 * reads, SEO and page chrome stand in.
 */

const fetchCategories = vi.fn();
const fetchLocations = vi.fn();
const fetchListings = vi.fn();
const searchProfessionals = vi.fn();
const seo = vi.hoisted(() => ({ calls: [] as Array<Record<string, unknown>> }));

vi.mock("@/lib/pro-connect", () => ({
  fetchCategories: (...a: unknown[]) => fetchCategories(...a),
  fetchLocations: (...a: unknown[]) => fetchLocations(...a),
  searchProfessionals: (...a: unknown[]) => searchProfessionals(...a),
}));
vi.mock("@/lib/marketplace", () => ({
  fetchListings: (...a: unknown[]) => fetchListings(...a),
}));
vi.mock("@/lib/seo", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo")>()),
  useSeo: (meta: Record<string, unknown>) => {
    seo.calls.push(meta);
  },
}));
const lang = vi.hoisted(() => ({
  dictionary: {} as Record<string, string>,
}));
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (v: string) => lang.dictionary[v] ?? v }),
}));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title, subtitle }: { title?: string; subtitle?: string }) => (
    <header>
      <h1>{title}</h1>
      {subtitle ? <p>{subtitle}</p> : null}
    </header>
  ),
}));

const painting = {
  id: "c1",
  slug: "painting",
  name: "Painting",
  description: null,
};
const tiling = { id: "c2", slug: "tiling", name: "Tiling", description: null };
// A state-level row with no city sits first, as `order(state, city)` returns it.
const lagosState = { id: "l0", slug: "lagos", city: null, state: "Lagos" };
const ikeja = { id: "l1", slug: "ikeja-lagos", city: "Ikeja", state: "Lagos" };
const aba = { id: "l2", slug: "aba-abia", city: "Aba", state: "Abia" };

const listing = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `job-${n}`,
  title: `Job ${n}`,
  budget_min: null,
  budget_max: null,
  currency: "NGN",
  ...extra,
});
const pro = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `p${n}`,
  slug: `pro-${n}`,
  display_name: `pro ${n}`,
  business_name: `Pro ${n} Ltd`,
  verification_status: "unverified",
  ...extra,
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/marketplace/tiling/aba-abia">go aba</Link>
      <Routes>
        <Route
          path="/marketplace/:categorySlug/:locationSlug"
          element={<MarketplaceCategoryLocationPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

const lastSeo = () => seo.calls[seo.calls.length - 1];

beforeEach(() => {
  seo.calls = [];
  lang.dictionary = {};
  fetchCategories.mockReset().mockResolvedValue([painting, tiling]);
  fetchLocations.mockReset().mockResolvedValue([lagosState, ikeja, aba]);
  fetchListings.mockReset().mockResolvedValue({ listings: [], total: 0 });
  searchProfessionals
    .mockReset()
    .mockResolvedValue({ profiles: [], total: 0, hasMore: false });
});

describe("Marketplace category + location page (behaviour)", () => {
  it("asks for the category and city in the query, counts every match and shows more from where the list ends", async () => {
    fetchListings.mockResolvedValueOnce({
      listings: [
        listing(1, { budget_min: 50000, budget_max: 120000 }),
        listing(2, { budget_max: 900, currency: "GHS" }),
      ],
      total: 14,
    });
    renderAt("/marketplace/painting/ikeja-lagos");
    expect(
      await screen.findByRole("heading", {
        name: /painting jobs in ikeja, lagos/i,
      }),
    ).toHaveTextContent("(14)");
    expect(fetchListings).toHaveBeenCalledWith({
      category_id: "c1",
      location_state: "Lagos",
      location_city: "Ikeja",
      limit: 12,
    });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Painting in Ikeja, Lagos",
    );
    expect(screen.getByText("₦50,000 – ₦120,000")).toBeInTheDocument();
    expect(screen.getByText(/Up to/)).toHaveTextContent(/900/);
    expect(lastSeo().noIndex).toBe(false);

    fetchListings.mockResolvedValueOnce({
      listings: [listing(2), listing(3)],
      total: 14,
    });
    fireEvent.click(screen.getByRole("button", { name: /show more \(12\)/i }));
    await screen.findByText("Job 3");
    expect(fetchListings).toHaveBeenLastCalledWith({
      category_id: "c1",
      location_state: "Lagos",
      location_city: "Ikeja",
      limit: 12,
      offset: 2,
    });
    // A row that shifted onto the next page is not shown twice.
    expect(screen.getAllByText("Job 2")).toHaveLength(1);
  });

  it("a failed category read offers Try again instead of 'Page Not Found' or a spinner that never stops", async () => {
    fetchCategories.mockRejectedValueOnce(new Error("offline"));
    renderAt("/marketplace/painting/ikeja-lagos");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load this page/i,
    );
    expect(screen.queryByText(/page not found/i)).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(lastSeo().noIndex).toBe(true);
    expect(fetchCategories).toHaveBeenCalledWith({ throwOnError: true });
    expect(fetchLocations).toHaveBeenCalledWith(undefined, {
      throwOnError: true,
    });

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(
      await screen.findByRole("heading", {
        name: /painting jobs in ikeja, lagos/i,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a failed listings read is stated with Try again", async () => {
    fetchListings.mockRejectedValueOnce(new Error("timeout"));
    renderAt("/marketplace/painting/ikeja-lagos");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load this page/i,
    );
    fetchListings.mockResolvedValueOnce({ listings: [listing(7)], total: 1 });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Job 7")).toBeInTheDocument();
  });

  it("an unknown category is not indexed and offers a way back", async () => {
    renderAt("/marketplace/roofing/ikeja-lagos");
    expect(
      await screen.findByRole("heading", { name: /page not found/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /back to marketplace/i }),
    ).toHaveAttribute("href", "/marketplace/");
    expect(lastSeo().noIndex).toBe(true);
    expect(fetchListings).not.toHaveBeenCalled();
  });

  it("a slug matching only the city opens it even when a state-level row with no city comes first", async () => {
    renderAt("/marketplace/painting/ikeja");
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Painting in Ikeja, Lagos",
    );
    expect(screen.getByText(/no active painting jobs/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /post a job/i })).toHaveAttribute(
      "href",
      "/marketplace/post/",
    );
  });

  it("professionals are searched by category and state, headed by the state, and Show more skips repeats", async () => {
    searchProfessionals.mockResolvedValueOnce({
      profiles: [pro(1, { verification_status: "verified" }), pro(2)],
      total: 3,
      hasMore: true,
    });
    renderAt("/marketplace/painting/ikeja-lagos");
    const heading = await screen.findByRole("heading", {
      name: /painting professionals in lagos/i,
    });
    expect(heading).toHaveTextContent("(3)");
    expect(searchProfessionals).toHaveBeenCalledWith({
      categoryId: "c1",
      state: "Lagos",
      pageSize: 20,
      throwOnError: true,
    });
    expect(screen.getByRole("link", { name: /pro 1 ltd/i })).toHaveTextContent(
      /verified/i,
    );

    searchProfessionals.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: /show more \(1\)/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load more professionals/i,
    );

    searchProfessionals.mockResolvedValueOnce({
      profiles: [pro(2), pro(3)],
      total: 3,
      hasMore: false,
    });
    fireEvent.click(screen.getByRole("button", { name: /show more/i }));
    await screen.findByText("Pro 3 Ltd");
    expect(searchProfessionals).toHaveBeenLastCalledWith({
      categoryId: "c1",
      state: "Lagos",
      pageSize: 20,
      page: 2,
      throwOnError: true,
    });
    expect(screen.getAllByText("Pro 2 Ltd")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /show more/i })).toBeNull();
  });

  it("a slow answer for the page just left cannot replace the new one", async () => {
    let releaseFirst: (v: unknown) => void = () => {};
    fetchListings
      .mockImplementationOnce(
        () => new Promise((resolve) => (releaseFirst = resolve)),
      )
      .mockResolvedValueOnce({
        listings: [listing(9, { title: "Aba tiling" })],
        total: 1,
      });
    renderAt("/marketplace/painting/ikeja-lagos");
    await waitFor(() => expect(fetchListings).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("link", { name: "go aba" }));
    expect(await screen.findByText("Aba tiling")).toBeInTheDocument();
    releaseFirst({
      listings: [listing(1, { title: "Ikeja painting" })],
      total: 1,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("Ikeja painting")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Tiling in Aba, Abia",
    );
  });

  it("headings, empty states and badges go through translation", async () => {
    lang.dictionary = {
      "{category} jobs in {place}": "Travaux de {category} à {place}",
      "{category} professionals in {place}": "Pros de {category} à {place}",
      Verified: "Vérifié",
    };
    searchProfessionals.mockResolvedValueOnce({
      profiles: [pro(1, { verification_status: "verified" })],
      total: 1,
      hasMore: false,
    });
    renderAt("/marketplace/painting/ikeja-lagos");
    expect(
      await screen.findByRole("heading", {
        name: /travaux de painting à ikeja, lagos/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /pros de painting à lagos/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/vérifié/i)).toBeInTheDocument();
  });
  it("a failed professionals read says so with Try again, keeps the jobs, and never claims nobody is listed", async () => {
    fetchListings.mockResolvedValueOnce({
      listings: [listing(1, { title: "Ikeja painting" })],
      total: 1,
    });
    searchProfessionals.mockRejectedValueOnce(new Error("offline"));
    renderAt("/marketplace/painting/ikeja-lagos");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load professionals for this location/i,
    );
    expect(screen.getByText("Ikeja painting")).toBeInTheDocument();
    expect(screen.queryByText(/no painting professionals listed/i)).toBeNull();
    expect(lastSeo().noIndex).toBe(false);

    searchProfessionals.mockResolvedValueOnce({
      profiles: [pro(5)],
      total: 1,
      hasMore: false,
    });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Pro 5 Ltd")).toBeInTheDocument();
    expect(searchProfessionals).toHaveBeenLastCalledWith({
      categoryId: "c1",
      state: "Lagos",
      pageSize: 20,
      throwOnError: true,
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("search title, description and breadcrumb names go through translation", async () => {
    lang.dictionary = {
      "{category} in {place}, FRELUX Marketplace":
        "{category} à {place}, FRELUX Marketplace",
      "Find {category} professionals and job listings in {place}. Post a job and get bids from verified local pros on FRELUX.":
        "Trouvez des pros {category} à {place}.",
      Home: "Accueil",
    };
    renderAt("/marketplace/painting/ikeja-lagos");
    await screen.findByRole("heading", { name: /painting jobs in ikeja/i });
    await waitFor(() =>
      expect(lastSeo().title).toBe("Painting à Ikeja, Lagos, FRELUX Marketplace"),
    );
    expect(lastSeo().description).toBe("Trouvez des pros Painting à Ikeja, Lagos.");
    expect(JSON.stringify(lastSeo().structuredData)).toContain("Accueil");
  });

  it("a not-found page's search title is translated too", async () => {
    lang.dictionary = {
      "Page Not Found, FRELUX Marketplace": "Page introuvable, FRELUX Marketplace",
    };
    renderAt("/marketplace/unknown/ikeja-lagos");
    await waitFor(() =>
      expect(lastSeo().title).toBe("Page introuvable, FRELUX Marketplace"),
    );
    expect(lastSeo().noIndex).toBe(true);
  });
});
