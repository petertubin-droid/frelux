import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { DbCalculatorTemplate } from "@/types/database";

// Site-wide batch: the market template hub (/market/:code/templates). The
// template read, SEO and i18n are mocked; market profiles, paths and the
// per-market template copy are real.

const api = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/lib/templates", async (orig) => ({
  ...(await orig<typeof import("@/lib/templates")>()),
  getPublicTemplates: () => api.load(),
}));
vi.mock("@/lib/seo", () => ({
  SITE_URL: "https://frelux.test",
  useSeo: () => undefined,
}));
vi.mock("@/lib/i18n", async (orig) => ({
  ...(await orig<typeof import("@/lib/i18n")>()),
  useLanguage: () => ({
    language: "en",
    setLanguage: () => {},
    loadedLanguage: "en",
    t: (key: string) => key,
  }),
}));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title, subtitle }: { title: string; subtitle?: string }) => (
    <header>
      <h1>{title}</h1>
      <p data-testid="subtitle">{subtitle}</p>
    </header>
  ),
}));

import MarketTemplates from "@/pages/MarketTemplates";
import { listTemplateMarkets } from "@/lib/templates-market";

const template = (
  id: string,
  calculator_type: DbCalculatorTemplate["calculator_type"],
  slug: string | null,
): DbCalculatorTemplate => ({
  id,
  user_id: null,
  calculator_type,
  name: `Template ${id}`,
  description: `Description ${id}`,
  input_data: {
    unit: "meters",
    rooms: [{ name: "Lounge", length: 5, width: 4, height: 3 }],
  },
  schema_version: 1,
  visibility: "public",
  is_favorite: false,
  is_featured: false,
  is_published: true,
  display_order: 0,
  slug,
  seo_title: null,
  seo_description: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

const THREE = [
  template("a", "paint", "lounge-repaint"),
  template("b", "tile", "bathroom-floor"),
  template("c", "paint", "office-walls"),
];

const page = (code = "gh") => (
  <MemoryRouter initialEntries={[`/market/${code}/templates`]}>
    <Routes>
      <Route path="/market/:code/templates" element={<MarketTemplates />} />
    </Routes>
  </MemoryRouter>
);
/** Links to a single template page, wherever they sit on the hub. */
const templateLinks = () =>
  [...document.querySelectorAll('a[href*="/templates/"]')]
    .map((a) => a.getAttribute("href")!)
    .filter((href) => href.startsWith("/market/"));

describe("Market template hub behaviour", () => {
  beforeEach(() => {
    api.load.mockReset();
    api.load.mockResolvedValue(THREE);
  });

  it("lists every template once, under its calculator, linked to this market's page", async () => {
    render(page("gh"));
    const painting = await screen.findByRole("region", {
      name: "Painting templates",
    });
    const tiling = screen.getByRole("region", { name: "Tiling templates" });
    expect(
      within(painting)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual([
      "/market/gh/templates/lounge-repaint",
      "/market/gh/templates/office-walls",
    ]);
    expect(
      within(tiling)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/market/gh/templates/bathroom-floor"]);
    expect(templateLinks()).toHaveLength(3);
  });

  it("never links to a template that has no page of its own", async () => {
    api.load.mockResolvedValue([
      ...THREE,
      template("d", "tile", null),
      template("e", "pop", ""),
    ]);
    render(page("gh"));
    await screen.findByRole("region", { name: "Painting templates" });
    expect(templateLinks()).toHaveLength(3);
    expect(templateLinks().join(" ")).not.toMatch(
      /undefined|null|\/templates\/$/,
    );
    // A calculator whose only template has no page gets no empty heading.
    expect(screen.queryByRole("region", { name: /POP Ceiling/ })).toBeNull();
  });

  it("says so when a market has no templates, instead of a blank page", async () => {
    api.load.mockResolvedValue([]);
    render(page("gh"));
    expect(
      await screen.findByText(/No templates are published for Ghana yet/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Browse all templates" }),
    ).toHaveAttribute("href", "/templates/");
    expect(templateLinks()).toHaveLength(0);
  });

  it("names a failed load and loads the list on Try again", async () => {
    api.load.mockRejectedValueOnce(new Error("network down"));
    render(page("gh"));
    const alert = await screen.findByRole("alert");
    expect(templateLinks()).toHaveLength(0);
    expect(screen.queryByText(/No templates are published/)).toBeNull();
    await userEvent.click(
      within(alert).getByRole("button", { name: "Try again" }),
    );
    await screen.findByRole("region", { name: "Painting templates" });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(templateLinks()).toHaveLength(3);
    expect(api.load).toHaveBeenCalledTimes(2);
  });

  it("announces loading until the templates arrive", async () => {
    let finish: (list: DbCalculatorTemplate[]) => void = () => {};
    api.load.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(page("gh"));
    expect(screen.getByRole("status")).toHaveTextContent("Loading templates");
    finish(THREE);
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  });

  it("names the units each market really works in", async () => {
    const words = {
      imperial: "feet and inches",
      metric: "metres",
      mixed: "metres or feet",
    };
    const markets = listTemplateMarkets();
    const us = markets.find((m) => m.country_code === "US")!;
    expect(us.default_measurement_system).toBe("imperial");
    for (const system of ["imperial", "metric", "mixed"] as const) {
      const market = markets.find(
        (m) => m.default_measurement_system === system,
      );
      if (!market) continue;
      const view = render(page(market.country_code.toLowerCase()));
      expect(screen.getByTestId("subtitle").textContent).toContain(
        `shown in ${words[system]} and costed in ${market.currency_code}`,
      );
      await screen.findByRole("region", { name: "Painting templates" });
      view.unmount();
    }
  });

  it("counts the markets it really covers when the market is unknown", () => {
    render(page("zz"));
    expect(
      screen.getByRole("heading", { name: "Market Not Covered Yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        new RegExp(
          `publishes templates for ${listTemplateMarkets().length} markets`,
        ),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Supported markets" }),
    ).toHaveAttribute("href", "/global-markets");
  });
});
