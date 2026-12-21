import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch: the Building types hub. Market, SEO and ads are mocked; the
// catalogue, area maths and number formatting are real.

const market = vi.hoisted(() => ({ unit: "sqm" as "sqm" | "sqft" }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ preferredAreaUnit: market.unit }),
}));
vi.mock("@/lib/seo", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo")>()),
  useSeo: () => undefined,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import BuildingTypes from "@/pages/BuildingTypes";
import {
  BUILDING_TYPE_CATALOGUE,
  buildingTypeFloorAreaM2,
} from "@/lib/measurement/building-type-catalogue";
import { formatNumber } from "@/lib/utils";

const page = () => (
  <MemoryRouter>
    <BuildingTypes />
  </MemoryRouter>
);
const cardFor = (key: string) =>
  document.querySelector(`a[href="/building-types/${key}"]`) as HTMLElement;

describe("Building types hub behaviour", () => {
  it("lists every catalogue type once, and the category chips add up to the catalogue", () => {
    market.unit = "sqm";
    render(page());
    for (const t of BUILDING_TYPE_CATALOGUE) expect(cardFor(t.key), t.key).not.toBeNull();
    const links = document.querySelectorAll('main a[href^="/building-types/"], ul a[href^="/building-types/"]');
    expect(new Set([...links].map((a) => a.getAttribute("href"))).size).toBe(BUILDING_TYPE_CATALOGUE.length);
    const chips = within(screen.getByRole("navigation", { name: "Building categories" })).getAllByRole("link");
    const sum = chips.reduce((n, a) => n + Number(/\((\d+)\)/.exec(a.textContent ?? "")![1]), 0);
    expect(sum).toBe(BUILDING_TYPE_CATALOGUE.length);
    for (const chip of chips) {
      const id = chip.getAttribute("href")!.slice(1);
      expect(document.getElementById(id), id).not.toBeNull();
    }
    expect(screen.getByText(new RegExp(`^${BUILDING_TYPE_CATALOGUE.length} building types are defined`))).toBeInTheDocument();
  });

  it("states each type's own room count and floor area in m², and says 1 bedroom, not 1 bedrooms", () => {
    market.unit = "sqm";
    render(page());
    for (const t of BUILDING_TYPE_CATALOGUE) {
      const text = cardFor(t.key).textContent ?? "";
      expect(text).toContain(`${t.rooms.length} room types`);
      expect(text).toContain(`${formatNumber(buildingTypeFloorAreaM2(t))} m² floor`);
      if (t.bedrooms === 1) expect(text).toMatch(/· 1 bedroom$/);
      if (t.bedrooms > 1) expect(text).toContain(`· ${t.bedrooms} bedrooms`);
      if (t.bedrooms === 0) expect(text).not.toMatch(/bedroom/);
    }
    expect(BUILDING_TYPE_CATALOGUE.some((t) => t.bedrooms === 1)).toBe(true);
  });

  it("reads floor areas in square feet for a sq ft market (1 m² = 10.7639 sq ft)", () => {
    market.unit = "sqft";
    render(page());
    const t = BUILDING_TYPE_CATALOGUE[0];
    const sqft = buildingTypeFloorAreaM2(t) / 0.09290304;
    expect(cardFor(t.key).textContent).toContain(`${formatNumber(sqft)} sq ft floor`);
  });

  it("follows a market change on the page instead of keeping the first market's unit", () => {
    market.unit = "sqm";
    const view = render(page());
    const t = BUILDING_TYPE_CATALOGUE[0];
    expect(cardFor(t.key).textContent).toContain(" m² floor");
    market.unit = "sqft";
    view.rerender(page());
    expect(cardFor(t.key).textContent).toContain(" sq ft floor");
    expect(cardFor(t.key).textContent).not.toContain(" m² floor");
  });

  it("publishes an ItemList whose count and URLs match the catalogue", () => {
    market.unit = "sqm";
    render(page());
    const ld = JSON.parse(document.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(ld.numberOfItems).toBe(BUILDING_TYPE_CATALOGUE.length);
    expect(ld.itemListElement).toHaveLength(BUILDING_TYPE_CATALOGUE.length);
    expect(ld.itemListElement[0].position).toBe(1);
    expect(ld.itemListElement[0].url).toMatch(new RegExp(`/building-types/${BUILDING_TYPE_CATALOGUE[0].key}/$`));
  });
});
