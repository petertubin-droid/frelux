/**
 * /market/:code: one landing page per market. It must show that market's own
 * defaults from the bundle, pick that market once for the visitor (and then
 * leave the choice to them), carry the same title and description as the
 * prerendered HTML, and turn an unknown code into a clear, unindexed page.
 * Bundles are real; the market context, SEO hooks, ads and header are mocked.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const market = vi.hoisted(() => ({ code: "US", setMarket: vi.fn(async () => undefined) }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: market.code, setMarket: market.setMarket }),
}));
const seo = vi.hoisted(() => ({ meta: [] as unknown[], crumbs: [] as unknown[] }));
vi.mock("@/lib/seo", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo")>()),
  useSeo: (m: unknown) => seo.meta.push(m),
  useBreadcrumbJsonLd: (c: unknown) => seo.crumbs.push(c),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import MarketLanding from "@/pages/MarketLanding";
import { MARKET_BUNDLES } from "@/lib/international/markets";
import { marketLandingRoutes } from "../../../scripts/market-landing-data.mjs";
import { marketLandingDescription } from "../../../scripts/lib/market-description.mjs";

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="/market/:code" element={<MarketLanding />} /></Routes>
    </MemoryRouter>,
  );
const last = <T,>(a: T[]) => a[a.length - 1];

beforeEach(() => {
  market.code = "US";
  market.setMarket.mockClear();
  seo.meta = [];
  seo.crumbs = [];
});

describe("Market landing page", () => {
  it("shows Nigeria's own defaults from its bundle", () => {
    const ng = MARKET_BUNDLES.NG;
    at("/market/ng");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`Construction Calculator for ${ng.masonry.countryName}`);
    expect(screen.getByText(`${ng.cementBagWeightKg} kg`)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`^${ng.wallFinishing.currency} \\(`))).toBeInTheDocument();
    expect(screen.getByText(ng.electrical.nominalVoltage)).toBeInTheDocument();
    expect(screen.getByText(ng.plumbing.waterSupplyMaterial)).toBeInTheDocument();
    const du = ng.masonry.defaultUnit;
    expect(screen.getByText(new RegExp(`${du.lengthMm} × ${du.heightMm} × ${du.widthMm} mm`))).toBeInTheDocument();
  });

  it("renders a page for every market in the bundle registry", () => {
    for (const code of Object.keys(MARKET_BUNDLES)) {
      const { unmount } = at(`/market/${code.toLowerCase()}`);
      expect(screen.getByRole("heading", { level: 1 }).textContent, code).toContain(MARKET_BUNDLES[code].masonry.countryName);
      unmount();
    }
  });

  it("selects the visited market for the calculators", () => {
    at("/market/ng");
    expect(market.setMarket).toHaveBeenCalledTimes(1);
    expect(market.setMarket).toHaveBeenCalledWith("NG");
  });

  it("does not undo a market the visitor then picks in the header", () => {
    const view = at("/market/ng");
    market.code = "NG";
    view.rerender(
      <MemoryRouter initialEntries={["/market/ng"]}>
        <Routes><Route path="/market/:code" element={<MarketLanding />} /></Routes>
      </MemoryRouter>,
    );
    market.code = "GB"; // visitor switches market in the dropdown
    view.rerender(
      <MemoryRouter initialEntries={["/market/ng"]}>
        <Routes><Route path="/market/:code" element={<MarketLanding />} /></Routes>
      </MemoryRouter>,
    );
    expect(market.setMarket).toHaveBeenCalledTimes(1);
  });

  it("does not reselect a market that is already active", () => {
    market.code = "NG";
    at("/market/ng");
    expect(market.setMarket).not.toHaveBeenCalled();
  });

  it("carries the prerendered title, description and lower-case canonical", () => {
    at("/market/NG");
    const pre = marketLandingRoutes.find((m: { code: string }) => m.code === "NG");
    expect(last(seo.meta)).toEqual({
      title: "Construction Calculator for Nigeria | FRELUX SMART CALC",
      description: marketLandingDescription(pre),
      canonicalPath: "/market/ng",
    });
    expect(last(seo.crumbs)).toEqual([
      { name: "Markets", path: "/global-markets" },
      { name: "Nigeria", path: "/market/ng" },
    ]);
  });

  it("turns an unknown code into a clear, unindexed page without selecting a market", () => {
    at("/market/zz");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Market not available");
    expect(screen.getByText("ZZ")).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`All ${Object.keys(MARKET_BUNDLES).length} supported markets`))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all markets" })).toHaveAttribute("href", "/global-markets");
    expect(last(seo.meta)).toMatchObject({ noIndex: true });
    expect(last(seo.crumbs)).toEqual([]);
    expect(market.setMarket).not.toHaveBeenCalled();
  });

  it("links to the main tools", () => {
    at("/market/gb");
    for (const [name, href] of [
      ["Build-to-Roof Estimator", "/build-to-roof-estimator"],
      ["BOQ Generator", "/boq-generator"],
      ["All Tools", "/construction-tools"],
    ]) expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  });
});
