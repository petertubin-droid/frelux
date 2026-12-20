/**
 * Behavioural tests for the maintenance planner page.
 *
 * Profile "Exterior emulsion, coastal": service life 8–12 years, re-coat
 * every 4–6 years, inspection yearly, re-coat 35% and redecoration 100% of
 * the installed cost. Installed 2026-01-15 for 100,000.
 *   nth re-coat falls in [n x 4, n x 6]: 4–6, 8–12, 12–18, 16–24, 20–30
 *   each re-coat 0.35 x 100,000 = 35,000; redecoration at 8–12 = 100,000
 *   earliest-occurrence milestones (an event counts once its range starts):
 *     year 3: 0;  year 5: 35,000;  year 10: 2 x 35,000 + 100,000 = 170,000
 *     year 20: 5 x 35,000 + 100,000 = 275,000 (6 events)
 * Profile "tile / any": life 20–25, inspection every 2 years, no re-coat.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { setDisplayCurrencyState } from "@/lib/international/fx-display";

configure({ asyncUtilTimeout: 8000 });

function profile(over: Record<string, unknown>) {
  return {
    id: "mp-1",
    finish_category: "paint",
    surface_type: "exterior",
    service_life_min_years: 8,
    service_life_max_years: 12,
    maintenance_interval_min_years: 4,
    maintenance_interval_max_years: 6,
    inspection_interval_years: 1,
    maintenance_cost_factor: 0.35,
    replacement_cost_factor: 1.0,
    description: "Exterior emulsion, coastal",
    source_reference: "Manufacturer datasheet X-2026",
    is_active: true,
    sort_order: 0,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    ...over,
  };
}

const PROFILES = [
  profile({}),
  profile({
    id: "mp-2",
    finish_category: "tile",
    surface_type: "any",
    service_life_min_years: 20,
    service_life_max_years: 25,
    maintenance_interval_min_years: null,
    maintenance_interval_max_years: null,
    inspection_interval_years: 2,
    maintenance_cost_factor: 0.1,
    description: "Porcelain floor tile",
  }),
];

const save = vi.hoisted(() => vi.fn());
vi.mock("@/lib/estimation/queries", () => ({
  fetchMaintenanceProfiles: vi.fn(() =>
    Promise.resolve({ data: PROFILES, error: null }),
  ),
  saveMaintenancePlan: save,
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/achievements", () => ({ trackCalculation: vi.fn() }));
vi.mock("@/lib/smart-defaults", () => ({ trackRecentTool: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import MaintenancePlanner from "@/pages/MaintenancePlanner";

beforeEach(() => {
  save.mockReset();
  save.mockResolvedValue({ data: null, error: null });
});
afterEach(() => {
  setDisplayCurrencyState("NGN", { enabled: false, rates: {} });
});

async function renderPage() {
  render(
    <MemoryRouter>
      <MaintenancePlanner />
    </MemoryRouter>,
  );
  await screen.findByRole("option", { name: "paint" });
}

function set(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fill({
  category = "paint",
  surface = "exterior",
  cost = "100000",
  horizon = "10",
} = {}) {
  set(/^Finish category/, category);
  if (surface) set(/^Surface type/, surface);
  set(/^Installed cost/, cost);
  set(/^Install \/ apply date/, "2026-01-15");
  set(/^Horizon/, horizon);
}

function plan() {
  fireEvent.click(screen.getByRole("button", { name: "Plan Maintenance" }));
}

function milestone(year: number): string {
  const card = screen.getByText(`YEAR ${year}`).parentElement!;
  return card.querySelector("p.text-xl")!.textContent!;
}

function rows(type: string): string[] {
  return screen
    .getAllByRole("row")
    .filter((r) => r.textContent!.toLowerCase().startsWith(type))
    .map((r) =>
      within(r)
        .getAllByRole("cell")
        .slice(1)
        .map((c) => c.textContent)
        .join(" | "),
    );
}

describe("maintenance planner page, behaviour", () => {
  it("plans a painted facade over 10 years, the second re-coat from year 8", async () => {
    await renderPage();
    fill();
    plan();
    expect(milestone(3)).toBe("₦0");
    expect(milestone(5)).toBe("₦35,000");
    expect(milestone(10)).toBe("₦170,000");
    expect(rows("maintenance cycle")).toEqual([
      "years 4–6 | 2030-01-15 → 2032-01-15 | ₦35,000",
      // was "years 10–12": a 4-year cadence makes it due from year 8
      "years 8–12 | 2034-01-15 → 2038-01-15 | ₦35,000",
    ]);
    expect(rows("full redecoration")).toEqual([
      "years 8–12 | 2034-01-15 → 2038-01-15 | ₦100,000",
    ]);
    expect(rows("inspection")).toHaveLength(10);
  });

  it("adds a milestone at a 20-year horizon", async () => {
    await renderPage();
    fill({ horizon: "20" });
    plan();
    expect(milestone(10)).toBe("₦170,000");
    expect(milestone(20)).toBe("₦275,000");
    expect(
      screen.getByText("YEAR 20").parentElement!,
    ).toHaveTextContent("6 event(s) budgeted");
    expect(rows("maintenance cycle")).toHaveLength(5);
  });

  it("does not show a year-10 milestone on a 5-year plan", async () => {
    await renderPage();
    fill({ horizon: "5" });
    plan();
    expect(milestone(3)).toBe("₦0");
    expect(milestone(5)).toBe("₦35,000");
    expect(screen.queryByText("YEAR 10")).toBeNull();
  });

  it("clears the plan when an input changes, so Save never stores a mismatched schedule", async () => {
    await renderPage();
    fill();
    plan();
    expect(milestone(10)).toBe("₦170,000");
    set(/^Installed cost/, "200000");
    expect(screen.queryByText("YEAR 10")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save Plan" })).toBeNull();
    plan();
    expect(milestone(10)).toBe("₦340,000");
    fireEvent.click(screen.getByRole("button", { name: "Save Plan" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0]).toMatchObject({
      initial_cost: 200000,
      currency: "NGN",
      horizon_years: 10,
    });
  });

  it("drops the old surface when the category changes", async () => {
    await renderPage();
    fill();
    set(/^Finish category/, "tile");
    expect(screen.getByLabelText(/^Surface type/)).toHaveValue("");
    plan();
    expect(screen.getByText(/Matched profile: tile \/ any/)).toBeInTheDocument();
    // 20–25 year life is outside a 10-year plan; inspections every 2 years
    expect(rows("full redecoration")).toHaveLength(0);
    expect(rows("inspection")).toHaveLength(5);
    expect(milestone(10)).toBe("₦0");
  });

  it("plans and saves a US visitor's dollars as typed", async () => {
    setDisplayCurrencyState("USD", { enabled: true, rates: { USD: 0.00065 } });
    await renderPage();
    expect(screen.getByText(/Installed cost \(optional\) \(\$\)/)).toBeInTheDocument();
    fill({ cost: "10000" });
    plan();
    expect(milestone(10)).toBe("$17,000");
    expect(screen.queryByText(/₦/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save Plan" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0]).toMatchObject({
      initial_cost: 10000,
      currency: "USD",
    });
  });

  it("refuses a blank horizon instead of quietly planning 10 years", async () => {
    await renderPage();
    fill({ horizon: "" });
    plan();
    expect(
      screen.getByText("Horizon must be a positive number of years (max 100)."),
    ).toBeInTheDocument();
    expect(screen.queryByText("YEAR 10")).toBeNull();
  });
});
