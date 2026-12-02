import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ConstructionTools from "@/pages/ConstructionTools";
import {
  CONSTRUCTION_TOOLS,
  TOOL_CATEGORIES,
} from "@/config/construction-tools";
import { DEFAULT_MARKET_CODE } from "@/lib/international/market-context";
import { getMarketToolCopy } from "@/lib/globalization/construction-terminology";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
});

function renderPage(route = "/construction-tools") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path="/construction-tools" element={<ConstructionTools />} />
        <Route path="/tools/:category" element={<ConstructionTools />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ConstructionTools", () => {
  it("renders without crashing", () => {
    const { container } = renderPage();
    expect(container.innerHTML).not.toBe("");
  });

  it("shows the whole library on one page, grouped by category", () => {
    renderPage();
    for (const tool of CONSTRUCTION_TOOLS) {
      const localized = getMarketToolCopy(tool.slug, DEFAULT_MARKET_CODE, tool);
      expect(screen.getAllByText(localized.title).length).toBeGreaterThan(0);
    }
    for (const category of TOOL_CATEGORIES) {
      const count = CONSTRUCTION_TOOLS.filter(
        (tool) => tool.category === category.id,
      ).length;
      if (count === 0) continue;
      const heading = screen.getByRole("heading", {
        name: new RegExp(`^${category.label}`),
      });
      expect(heading).toBeTruthy();
      expect(heading.textContent).toContain(String(count));
    }
  });

  it("links every tool in the registry, so none is reachable only by search", () => {
    const { container } = renderPage();
    const missing = CONSTRUCTION_TOOLS.filter(
      (tool) => container.querySelector(`a[href="${tool.to}"]`) === null,
    ).map((tool) => tool.to);
    expect(missing).toEqual([]);
  });

  it("does not page the library behind next and previous controls", () => {
    renderPage();
    expect(screen.queryByRole("button", { name: /^next$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^previous$/i })).toBeNull();
    expect(screen.queryByText(/Section 1 of/i)).toBeNull();
  });

  it("opens with a numbered band of the most used tools", () => {
    const { container } = renderPage();
    const band = screen.getByRole("heading", { name: /most used/i })
      .parentElement as HTMLElement;
    const items = within(band).getAllByRole("listitem");
    const featured = CONSTRUCTION_TOOLS.filter((tool) => tool.featured);
    expect(items.length).toBe(Math.min(featured.length, 6));
    expect(items[0].textContent).toContain("1");
    expect(container.querySelectorAll("ol > li").length).toBe(items.length);
  });

  it("search narrows the list and reports how many matched", async () => {
    renderPage();
    const input = await screen.findByLabelText(/Search construction tools/i);
    fireEvent.change(input, { target: { value: "solar" } });
    expect(await screen.findByText("Solar PV Estimator")).toBeTruthy();
    expect(screen.queryByText("Paint Calculator")).toBeNull();
    expect(screen.getByText(/tool[s]? found/i)).toBeTruthy();
  });

  it("a category route shows that category only", async () => {
    renderPage("/tools/finishes");
    expect(
      await screen.findByRole("heading", { name: /^Materials & Finishes/ }),
    ).toBeTruthy();
    const structureTool = CONSTRUCTION_TOOLS.find(
      (tool) => tool.category === "structure",
    );
    expect(structureTool).toBeTruthy();
    const copy = getMarketToolCopy(
      structureTool!.slug,
      DEFAULT_MARKET_CODE,
      structureTool!,
    );
    expect(screen.queryByText(copy.title)).toBeNull();
  });

  it("keeps every tool description long enough to explain itself", () => {
    for (const tool of CONSTRUCTION_TOOLS) {
      expect(tool.does.length).toBeGreaterThan(20);
      expect(tool.enters.length).toBeGreaterThan(5);
      expect(tool.gets.length).toBeGreaterThan(5);
    }
  });

  it("uses the price index arrangement: callout, three figures, labelled filters", async () => {
    renderPage();
    // The explanation callout that opens the page.
    expect(
      await screen.findByText(/Every FRELUX calculator on one page/i),
    ).toBeTruthy();
    // Three summary figures, each labelled and explained.
    // "Tools" also appears inside other copy, so presence is what matters.
    for (const label of ["Tools", "Categories", "Markets"]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    // Labelled filters, not a full-width search box above two chip rows.
    expect(screen.getByLabelText(/Filter by category/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/Filter by construction domain/i),
    ).toBeTruthy();
    expect(screen.getByLabelText(/Search construction tools/i)).toBeTruthy();
  });
});
