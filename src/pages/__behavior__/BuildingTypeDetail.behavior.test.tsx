import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Site-wide batch: one building type (/building-types/:slug). Market, SEO,
// ads and the plan gallery are mocked; the catalogue and area maths are real.
//
// Hand-worked on the Office Suite schedule (3.0 m walls):
//   Open Office 8.0 x 6.0 = 48.0 m² floor; wall 2 x (8 + 6) x 3 = 84.0 m²
//   Toilet & Bath 2.0 x 1.5, two of them = 6.0 m² floor; 2 x 3.5 x 3 x 2 = 42.0 m²
//   48 m² / 0.09290304 = 516.67 -> 517 sq ft; 84 m² -> 904 sq ft
//   6 m² -> 65 sq ft; 42 m² -> 452 sq ft
//   whole type: 101.6 m² floor (1,094 sq ft), 307.8 m² wall (3,313 sq ft),
//   7 spaces in 6 room types

const state = vi.hoisted(() => ({
  unit: "sqm" as "sqm" | "sqft",
  planAreas: [] as number[],
  seo: null as { title: string; description: string } | null,
}));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG" },
    preferredAreaUnit: state.unit,
  }),
}));
vi.mock("@/lib/seo", () => ({
  SITE_URL: "https://frelux.test",
  useBreadcrumbJsonLd: () => undefined,
  useSeo: (meta: { title: string; description: string }) => {
    state.seo = meta;
  },
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/plans/PlanGallery", () => ({ default: () => null }));
vi.mock("@/hooks/usePublishedPlanPresets", () => ({
  usePublishedPlanPresets: () => undefined,
}));
vi.mock("@/lib/plans/published-presets", () => ({
  plansForProgramme: () =>
    state.planAreas.map((floorAreaM2) => ({ floorAreaM2 })),
}));

import BuildingTypeDetail from "@/pages/BuildingTypeDetail";

const page = (slug = "office-suite") => (
  <MemoryRouter initialEntries={[`/building-types/${slug}`]}>
    <Routes>
      <Route path="/building-types/:slug" element={<BuildingTypeDetail />} />
    </Routes>
  </MemoryRouter>
);
const rowFor = (room: string) =>
  within(screen.getByRole("cell", { name: room }).closest("tr")!)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
const stat = (label: string) =>
  screen.getByText(label).parentElement!.querySelector("dd")!.textContent;

describe("Building type page behaviour", () => {
  beforeEach(() => {
    state.unit = "sqm";
    state.planAreas = [60, 75, 90, 110, 130, 150];
    state.seo = null;
  });

  it("works the office suite out to 101.6 m² of floor and 307.8 m² of wall", () => {
    render(page());
    expect(stat("Floor area")).toBe("101.6 m²");
    expect(stat("Gross wall area")).toBe("307.8 m²");
    expect(stat("Wall height")).toBe("3.0 m");
    expect(stat("Room types")).toBe("6");
  });

  it("prints each room's floor and wall area in m², counting grouped rooms", () => {
    render(page());
    expect(
      screen.getByRole("columnheader", { name: "Floor (m²)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Wall (m²)" }),
    ).toBeInTheDocument();
    expect(rowFor("Open Office")).toEqual([
      "Open Office",
      "8.0",
      "6.0",
      "3.0",
      "1",
      "48.0",
      "84.0",
    ]);
    expect(rowFor("Toilet & Bath")).toEqual([
      "Toilet & Bath",
      "2.0",
      "1.5",
      "3.0",
      "2",
      "6.0",
      "42.0",
    ]);
  });

  it("converts the table to square feet under a sq ft heading, not m² figures", () => {
    state.unit = "sqft";
    render(page());
    expect(
      screen.getByRole("columnheader", { name: "Floor (sq ft)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Wall (sq ft)" }),
    ).toBeInTheDocument();
    expect(rowFor("Open Office").slice(5)).toEqual(["517", "904"]);
    expect(rowFor("Toilet & Bath").slice(5)).toEqual(["65", "452"]);
    // Lengths stay in metres, as their headings say.
    expect(rowFor("Open Office").slice(1, 4)).toEqual(["8.0", "6.0", "3.0"]);
  });

  it("shows the totals in square feet for a sq ft market", () => {
    state.unit = "sqft";
    render(page());
    expect(stat("Floor area")).toBe("1,094 sq ft");
    expect(stat("Gross wall area")).toBe("3,313 sq ft");
  });

  it("follows a market change instead of keeping the first market's unit", () => {
    const view = render(page());
    expect(stat("Floor area")).toBe("101.6 m²");
    state.unit = "sqft";
    view.rerender(page());
    expect(stat("Floor area")).toBe("1,094 sq ft");
    expect(rowFor("Open Office").slice(5)).toEqual(["517", "904"]);
    state.unit = "sqm";
    view.rerender(page());
    expect(stat("Floor area")).toBe("101.6 m²");
    expect(rowFor("Open Office").slice(5)).toEqual(["48.0", "84.0"]);
  });

  it("answers the size question with the same totals and all 7 spaces", () => {
    render(page());
    expect(
      screen.getByText(
        /about 101\.6 m² of floor across 7 spaces, with a 3\.0 m wall height/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^About 307\.8 m² of gross wall area/),
    ).toBeInTheDocument();
  });

  it("describes the plans by how many are listed and their smallest and largest size", () => {
    // An admin-published 45 m² plan is listed after the built-in six.
    state.planAreas = [60, 75, 90, 110, 130, 150, 45];
    render(page());
    expect(state.seo!.description).toContain(
      "Seven design plans, 45 m² to 150 m², each priced",
    );
  });

  it("says one design plan, and nothing about plans when a market has none", () => {
    state.planAreas = [82.4];
    const view = render(page());
    expect(state.seo!.description).toContain("One design plan, 82 m² to 82 m²");
    state.planAreas = [];
    view.rerender(page());
    expect(state.seo!.description).not.toMatch(
      /undefined|Infinity|design plan/,
    );
    expect(state.seo!.description.length).toBeGreaterThan(20);
  });

  it("says so when the building type is not in the library", () => {
    render(page("moon-base"));
    expect(
      screen.getByRole("heading", { name: "Building type not found" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(state.seo!.title).toBe("Building type not found | FRELUX");
  });

  it("leads a house page with what it costs to build, not its room sizes", () => {
    render(page("3br-bungalow"));
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Cost of building a 3 Bedroom Bungalow",
      }),
    ).toBeInTheDocument();
    expect(state.seo!.title).toMatch(/^Cost of Building a 3 Bedroom Bungalow/);
  });

  it("gives the 4 bedroom duplex its own cost page", () => {
    render(page("4br-duplex"));
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Cost of building a 4 Bedroom Duplex",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Building type not found" })).toBeNull();
    expect(state.seo!.title).toMatch(/^Cost of Building a 4 Bedroom Duplex/);
    expect(screen.getByRole("cell", { name: "Staircase" })).toBeInTheDocument();
  });

  it("keeps the plain name on a building that is not a house", () => {
    render(page("office-suite"));
    expect(
      screen.getByRole("heading", { level: 1, name: "Office Suite" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /cost of building/i })).toBeNull();
  });
});

describe("Building type page: Track My Build link", () => {
  beforeEach(() => {
    state.unit = "sqm";
    state.planAreas = [60, 75, 90, 110, 130, 150];
    state.seo = null;
  });

  it("asks a visitor on a house page if they are building one and links to Track My Build", () => {
    render(page("3br-bungalow"));
    const box = screen.getByTestId("track-my-build-link");
    const link = within(box).getByRole("link", { name: "Track My Build" });
    expect(link.getAttribute("href")).toBe("/track-my-build");
    expect(box.textContent).toMatch(/^Building a 3 bedroom bungalow\? Once work starts/);
  });

  it("leaves the homeowner tracker off a non-residential type", () => {
    render(page("office-suite"));
    expect(screen.queryByTestId("track-my-build-link")).toBeNull();
  });
});
