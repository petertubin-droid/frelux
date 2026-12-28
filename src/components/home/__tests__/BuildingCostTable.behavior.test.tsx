import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// The homepage cost table is the answer to "how much does building cost in
// Nigeria". Each house row now leads to the page that prices six plans of
// that house, so a visitor (and a crawler) can follow the figure to its proof.
vi.mock("@/lib/i18n", () => ({ useLanguage: () => ({ t: (s: string) => s }) }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: "NG" }),
}));
vi.mock("@/lib/home/market-sample-rates", () => ({
  marketSampleResolver: () => new Promise(() => {}),
}));

import BuildingCostTable from "@/components/home/BuildingCostTable";
import { buildBuildingCostTable } from "@/lib/home/building-cost-table";
import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";

const renderTable = () =>
  render(
    <MemoryRouter>
      <BuildingCostTable />
    </MemoryRouter>,
  );

describe("Homepage building cost table", () => {
  it("links each house row to its building-type page", () => {
    renderTable();
    const table = screen.getByRole("table", { name: /building cost by house type in/i });
    expect(
      within(table).getByRole("link", { name: "2 Bedroom Bungalow" }),
    ).toHaveAttribute("href", "/building-types/2br-bungalow/");
    expect(
      within(table).getByRole("link", { name: "3 Bedroom Bungalow" }),
    ).toHaveAttribute("href", "/building-types/3br-bungalow/");
    expect(
      within(table).getByRole("link", { name: "Mini Flat (Self-Contained)" }),
    ).toHaveAttribute("href", "/building-types/1br-apartment/");
  });

  it("links the 4 bedroom duplex row to its own page", () => {
    renderTable();
    const table = screen.getByRole("table", { name: /building cost by house type in/i });
    const duplex4 = within(table).getByRole("rowheader", { name: /4 bedroom duplex/i });
    expect(within(duplex4).getByRole("link")).toHaveAttribute(
      "href",
      "/building-types/4br-duplex/",
    );
  });

  it("links every row in the table to a page", () => {
    for (const row of buildBuildingCostTable("NG").rows) {
      expect(row.pagePath, row.key).not.toBeNull();
    }
  });

  it("never points a row at a page that is not in the catalogue", () => {
    for (const row of buildBuildingCostTable("NG").rows) {
      if (!row.pagePath) continue;
      const slug = row.pagePath.replace(/^\/building-types\//, "").replace(/\/$/, "");
      expect(findBuildingTypeProgramme(slug), row.pagePath).toBeDefined();
      expect(row.pagePath).toMatch(/^\/building-types\/[a-z0-9-]+\/$/);
    }
  });

  it("gives crawlers the same links in the prerendered table", async () => {
    const { HOME_COST_TABLE_HTML } = await import("../../../../scripts/lib/home-samples.mjs");
    for (const row of buildBuildingCostTable("NG").rows) {
      if (row.pagePath) expect(HOME_COST_TABLE_HTML).toContain(`<a href="${row.pagePath}">`);
    }
    expect(HOME_COST_TABLE_HTML).toContain('<a href="/building-types/4br-duplex/">');
  });
});
