import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import ProCategoryLocationPage from "../pro-connect/ProCategoryLocationPage";

/**
 * Site-wide batch C4: a visitor opens /pro/:categorySlug/:locationSlug (for
 * example /pro/painting/ikeja-lagos) to find professionals for a trade in a
 * place. The page runs as it is; only the category, location and
 * professional reads, SEO, the location picker, the ad slot and the page
 * header stand in, so each test reads exactly what the page asks for and
 * shows.
 */

const fetchCategories = vi.fn();
const fetchLocations = vi.fn();
const searchProfessionals = vi.fn();
const seo = vi.hoisted(() => ({ calls: [] as Array<Record<string, unknown>> }));
const lang = vi.hoisted(() => ({
  dictionary: {} as Record<string, string>,
  language: "en",
}));

vi.mock("@/lib/pro-connect", () => ({
  fetchCategories: (...a: unknown[]) => fetchCategories(...a),
  fetchLocations: (...a: unknown[]) => fetchLocations(...a),
  searchProfessionals: (...a: unknown[]) => searchProfessionals(...a),
}));
vi.mock("@/lib/seo", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo")>()),
  useSeo: (meta: Record<string, unknown>) => {
    seo.calls.push(meta);
  },
}));
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({
    t: (v: string) => lang.dictionary[v] ?? v,
    language: lang.language,
  }),
}));
vi.mock("@/components/ui/LocationPicker", () => ({ default: () => null }));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({
    title,
    subtitle,
    breadcrumbs,
  }: {
    title?: string;
    subtitle?: string;
    breadcrumbs?: Array<{ label: string; path?: string }>;
  }) => (
    <header>
      <nav aria-label="Breadcrumb">
        {breadcrumbs?.map((b) =>
          b.path ? (
            <a key={b.label} href={b.path}>
              {b.label}
            </a>
          ) : (
            <span key={b.label}>{b.label}</span>
          ),
        )}
      </nav>
      <h1>{title}</h1>
      {subtitle ? <p>{subtitle}</p> : null}
    </header>
  ),
}));

const painting = { id: "c1", slug: "painting", name: "Painting" };
const roofing = { id: "c3", slug: "roof-repair", name: "Roof Repair Experts" };
const pop = { id: "c4", slug: "pop-ceiling", name: "POP ceiling" };
// A state-level row with no city sits first, as `order(state, city)` returns it.
const lagosState = { id: "l0", slug: null, city: null, state: "Lagos" };
const ikeja = {
  id: "l1",
  slug: "ikeja-lagos",
  city: "Ikeja",
  state: "Lagos",
  country: "NG",
};
const accra = {
  id: "l2",
  slug: null,
  city: "Accra",
  state: "Greater Accra",
  country: "GH",
};

const pro = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `p${n}`,
  slug: `pro-${n}`,
  display_name: `pro ${n}`,
  business_name: `Pro ${n} Ltd`,
  verification_status: "unverified",
  rating_avg: 0,
  project_count: 0,
  years_experience: null,
  bio: null,
  profile_image_url: null,
  ...extra,
});
const pros = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => pro(from + i));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/pro/painting/accra">go accra</Link>
      <Link to="/pro/painting/ikeja-lagos">go ikeja</Link>
      <Routes>
        <Route
          path="/pro/:categorySlug/:locationSlug"
          element={<ProCategoryLocationPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

const lastSeo = () => seo.calls[seo.calls.length - 1];
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

beforeEach(() => {
  seo.calls = [];
  lang.dictionary = {};
  lang.language = "en";
  fetchCategories.mockReset().mockResolvedValue([painting, roofing, pop]);
  fetchLocations.mockReset().mockResolvedValue([lagosState, ikeja, accra]);
  searchProfessionals
    .mockReset()
    .mockResolvedValue({ profiles: [], total: 0, hasMore: false });
});

describe("Professionals by trade and place (behaviour)", () => {
  it("searches the trade in the city, counts every match and shows more from page 2", async () => {
    searchProfessionals
      .mockResolvedValueOnce({
        profiles: pros(1, 20),
        total: 23,
        hasMore: true,
      })
      .mockResolvedValueOnce({
        // Page 2 repeats the last of page 1 (a re-ranked row); it is shown once.
        profiles: [pro(20), ...pros(21, 3)],
        total: 23,
        hasMore: false,
      });
    renderAt("/pro/painting/ikeja-lagos");

    expect(
      await screen.findByRole("heading", { name: "Painters in Ikeja, Lagos" }),
    ).toBeInTheDocument();
    expect(searchProfessionals).toHaveBeenCalledWith({
      categoryId: "c1",
      country: "NG",
      state: "Lagos",
      city: "Ikeja",
      page: 1,
      pageSize: 20,
      throwOnError: true,
    });
    // The real total, not the size of the first page.
    expect(screen.getByText("23 professionals found")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(20);

    fireEvent.click(
      screen.getByRole("button", { name: "Show more (20 of 23)" }),
    );
    await waitFor(() =>
      expect(screen.getAllByRole("listitem")).toHaveLength(23),
    );
    expect(searchProfessionals).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, city: "Ikeja", categoryId: "c1" }),
    );
    expect(screen.getAllByText("Pro 20 Ltd")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /show more/i })).toBeNull();
  });

  it("finds a city by its name when the row has no slug, past a state row with no city", async () => {
    // The state row's missing city used to throw inside the lookup, so every
    // slug-less city ended on an endless spinner.
    searchProfessionals.mockResolvedValueOnce({
      profiles: [pro(1)],
      total: 1,
      hasMore: false,
    });
    renderAt("/pro/painting/accra");
    expect(
      await screen.findByRole("heading", {
        name: "Painters in Accra, Greater Accra",
      }),
    ).toBeInTheDocument();
    expect(searchProfessionals).toHaveBeenCalledWith(
      expect.objectContaining({ country: "GH", city: "Accra" }),
    );
    expect(screen.getByText("1 professional found")).toBeInTheDocument();
  });

  it("says a failed read failed, keeps it out of the index, and Try again recovers", async () => {
    fetchCategories.mockRejectedValueOnce(new Error("offline"));
    renderAt("/pro/painting/ikeja-lagos");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "We could not load professionals for this page.",
    );
    // An outage is not "this category doesn't exist".
    expect(screen.queryByText("Page Not Found")).toBeNull();
    expect(fetchCategories).toHaveBeenCalledWith({ throwOnError: true });
    expect(fetchLocations).toHaveBeenCalledWith(undefined, {
      throwOnError: true,
    });
    expect(lastSeo().noIndex).toBe(true);

    searchProfessionals.mockRejectedValueOnce(new Error("timeout"));
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    // A failed professionals search is an error too, not "No painters yet".
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/listed in/)).toBeNull();

    searchProfessionals.mockResolvedValueOnce({
      profiles: [pro(1)],
      total: 1,
      hasMore: false,
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Pro 1 Ltd")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(lastSeo().noIndex).toBe(false);
  });

  it("leaves Page Not Found behind when the visitor moves on to a real page", async () => {
    renderAt("/pro/plumbing/ikeja-lagos");
    expect(await screen.findByText("Page Not Found")).toBeInTheDocument();
    expect(lastSeo().noIndex).toBe(true);
    expect(searchProfessionals).not.toHaveBeenCalled();

    // The not-found flag was never cleared, so every later page stayed "Page
    // Not Found" until a reload.
    fireEvent.click(screen.getByRole("link", { name: "go accra" }));
    expect(
      await screen.findByRole("heading", { name: /Painters in Accra/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Page Not Found")).toBeNull();
  });

  it("drops a slower answer for the page the visitor just left", async () => {
    const ikejaAnswer = deferred<unknown>();
    searchProfessionals.mockImplementation((params: { city?: string }) =>
      params.city === "Ikeja"
        ? ikejaAnswer.promise
        : Promise.resolve({ profiles: [pro(9)], total: 1, hasMore: false }),
    );
    renderAt("/pro/painting/ikeja-lagos");
    await waitFor(() => expect(searchProfessionals).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("link", { name: "go accra" }));
    expect(await screen.findByText("Pro 9 Ltd")).toBeInTheDocument();

    ikejaAnswer.resolve({ profiles: pros(1, 3), total: 3, hasMore: false });
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("Pro 1 Ltd")).toBeNull();
    expect(screen.getByRole("heading", { name: /Accra/ })).toBeInTheDocument();
    expect(screen.getByText("1 professional found")).toBeInTheDocument();
  });

  it("names each card's facts once, with no stray 0 or leading dot", async () => {
    searchProfessionals.mockResolvedValueOnce({
      profiles: [
        pro(1, {
          rating_avg: 4.56,
          project_count: 1,
          years_experience: 1,
          verification_status: "verified",
          profile_image_url: "https://img.example/1.jpg",
        }),
        // No rating, 12 projects, 0 years: used to print "· 12 projects" and a bare "0".
        pro(2, { project_count: 12, years_experience: 0 }),
        pro(3, { years_experience: 7 }),
      ],
      total: 3,
      hasMore: false,
    });
    renderAt("/pro/painting/ikeja-lagos");
    const cards = await screen.findAllByRole("listitem");
    expect(cards[0]).toHaveTextContent(
      "4.6 rating · 1 project · 1 year of experience",
    );
    expect(within(cards[0]).getByText("Verified")).toBeInTheDocument();
    expect(within(cards[0]).getByRole("img")).toHaveAttribute(
      "alt",
      "Pro 1 Ltd profile photo",
    );
    expect(cards[1].textContent).toMatch(/12 projects$/);
    expect(cards[1].textContent).not.toMatch(/·\s*12|0$/);
    expect(within(cards[1]).queryByText("Verified")).toBeNull();
    expect(cards[2].textContent).toMatch(/Pro 3 Ltd7 years of experience$/);
    expect(within(cards[1]).getByRole("link")).toHaveAttribute(
      "href",
      "/pro-connect/pro-2/",
    );
  });

  it("names an unmapped trade from its category and keeps acronyms in sentences", async () => {
    renderAt("/pro/roof-repair/ikeja-lagos");
    // Old: "Roof-repair in Ikeja, Lagos" from the raw slug.
    expect(
      await screen.findByRole("heading", {
        name: "Roof Repair Experts in Ikeja, Lagos",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No roof repair experts listed in Ikeja, Lagos yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Register as a Pro" }),
    ).toHaveAttribute("href", "/pro-connect/register/");
  });

  it("keeps POP in capitals mid-sentence for the hyphenated slug", async () => {
    renderAt("/pro/pop-ceiling/ikeja-lagos");
    expect(
      await screen.findByRole("heading", {
        name: "POP Ceiling Installers in Ikeja, Lagos",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No POP ceiling installers listed in Ikeja, Lagos yet."),
    ).toBeInTheDocument();
  });

  it("speaks the visitor's language in the page, the cards and the search title", async () => {
    lang.language = "fr";
    lang.dictionary = {
      Painters: "Peintres",
      "{professionals} in {place}": "{professionals} à {place}",
      "{professionals} in {place}, FRELUX Pro Connect":
        "{professionals} à {place}, FRELUX Pro Connect",
      "{count} professionals found": "{count} professionnels trouvés",
      "{count} projects": "{count} projets",
      "Show more ({shown} of {total})": "Afficher plus ({shown} sur {total})",
      "Pro Connect": "Connexion Pro",
    };
    searchProfessionals.mockResolvedValueOnce({
      profiles: [pro(1, { project_count: 3 }), pro(2)],
      total: 1200,
      hasMore: true,
    });
    renderAt("/pro/painting/ikeja-lagos");
    expect(
      await screen.findByRole("heading", { name: "Peintres à Ikeja, Lagos" }),
    ).toBeInTheDocument();
    // French groups thousands with a narrow no-break space.
    expect(
      screen.getByText(/^1\s200 professionnels trouvés$/),
    ).toBeInTheDocument();
    expect(screen.getByText("3 projets")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Afficher plus (2 sur 1200)" }),
    ).toBeInTheDocument();
    expect(lastSeo().title).toBe("Peintres à Ikeja, Lagos, FRELUX Pro Connect");
    expect(screen.getByRole("link", { name: "Connexion Pro" })).toHaveAttribute(
      "href",
      "/pro-connect",
    );
    // The breadcrumb data no longer points at /pro/painting, which has no page.
    const crumbs = JSON.stringify(lastSeo().structuredData);
    expect(crumbs).not.toContain('"/pro/painting"');
    expect(crumbs).not.toContain('/pro/painting"');
  });

  it("keeps a location an admin marked not indexable out of search", async () => {
    fetchLocations.mockResolvedValueOnce([{ ...ikeja, seo_indexable: false }]);
    renderAt("/pro/painting/ikeja-lagos");
    await screen.findByRole("heading", { name: "Painters in Ikeja, Lagos" });
    await waitFor(() => expect(lastSeo().noIndex).toBe(true));
  });

  it("a failed Show more says so, keeps the list and retries the same page", async () => {
    searchProfessionals
      .mockResolvedValueOnce({
        profiles: pros(1, 20),
        total: 25,
        hasMore: true,
      })
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        profiles: pros(21, 5),
        total: 25,
        hasMore: false,
      });
    renderAt("/pro/painting/ikeja-lagos");
    const more = await screen.findByRole("button", {
      name: "Show more (20 of 25)",
    });
    fireEvent.click(more);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load more professionals. Try again.",
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(20);

    fireEvent.click(
      screen.getByRole("button", { name: "Show more (20 of 25)" }),
    );
    await waitFor(() =>
      expect(screen.getAllByRole("listitem")).toHaveLength(25),
    );
    const pages = searchProfessionals.mock.calls.map(
      (c) => (c[0] as { page: number }).page,
    );
    expect(pages).toEqual([1, 2, 2]);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
