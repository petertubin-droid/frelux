/**
 * Behavioural tests for the solar/PV estimator: a visitor picks a panel,
 * enters the roof (or an energy target) and the cable run, presses
 * "Estimate my installation" and reads the system and the materials take-off.
 *
 * Panel: 400 Wp, 2.0 m x 1.0 m (2 m²), ₦100,000. Rules: 5 sun hours, 0.2 loss,
 * DC/AC 1.25, 2 rails / 2 mid / 2 end clamps / 1 MC4 pair / 2 m DC cable per
 * panel, 10 panels per string, ₦10,000 labour per panel, 5 kWh battery units.
 *
 * 20 m² roof, 10 m cable run (hand-worked):
 *   panels floor(20 / 2) = 10; array 10 x 0.4 = 4 kWp
 *   energy 4 x 5 x 0.8 = 16 kWh/day; inverter 4 / 1.25 = 3.2 kW; 1 string
 *   rails 10 x 2 x 2.0 = 40 m; DC cable 10 x 2 + 2 x 10 = 40 m; AC cable 10 m
 *   materials 1,000,000 + 160,000 + 20,000 + 20,000 + 20,000 + 60,000 + 25,000
 *     + 10,000 + 15,000 + 40,000 + 30,000 + 480,000 = 1,880,000
 *   labour 10 x 10,000 = 100,000; total ₦1,980,000
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const PRICES: Record<string, number> = {
  mounting_rail_per_m: 4000,
  mid_clamp: 1000,
  end_clamp: 1000,
  mc4_connector_pair: 2000,
  dc_cable_per_m: 1500,
  ac_cable_per_m: 2500,
  dc_breaker: 10000,
  ac_breaker: 15000,
  surge_protector: 20000,
  earthing_kit: 30000,
  inverter_price_per_kw: 150000,
  battery_unit: 500000,
};
const RULES: Record<string, number> = {
  peak_sun_hours_day: 5,
  system_loss_factor: 0.2,
  inverter_dc_ac_ratio: 1.25,
  rails_per_panel: 2,
  mid_clamps_per_panel: 2,
  end_clamps_per_panel: 2,
  mc4_pairs_per_panel: 1,
  dc_cable_per_panel_m: 2,
  string_size_max: 10,
  labor_cost_per_panel_naira: 10000,
  rounding_decimals: 2,
  battery_unit_capacity_kwh: 5,
};
/** Component keys a test leaves unpriced. */
const unpriced = new Set<string>();

vi.mock("@/lib/estimation/queries", () => ({
  fetchSolarPanelModels: vi.fn(async () => ({
    data: [
      {
        id: "p-400",
        model_name: "Test Mono 400",
        watt_peak: 400,
        length_m: 2,
        width_m: 1,
        unit_price_naira: 100000,
        is_active: true,
      },
    ],
    error: null,
  })),
  fetchSolarComponentPrices: vi.fn(async () => ({
    data: Object.entries(PRICES)
      .filter(([k]) => !unpriced.has(k))
      .map(([component_key, price_naira]) => ({ component_key, price_naira })),
    error: null,
  })),
  fetchCalcRules: vi.fn(async () => ({
    data: Object.entries(RULES).map(([rule_key, value]) => ({
      rule_key,
      rule_value: { value },
    })),
    error: null,
  })),
  createEstimate: vi.fn(),
  createEstimateItem: vi.fn(),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

beforeEach(() => unpriced.clear());

async function renderPage() {
  const { default: SolarPvEstimator } = await import(
    "@/pages/SolarPvEstimator"
  );
  render(
    <MemoryRouter>
      <SolarPvEstimator />
    </MemoryRouter>,
  );
  await screen.findByRole("option", { name: /Test Mono 400: 400 Wp/ });
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "p-400" },
  });
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { selector: "input" }), {
    target: { value },
  });

const estimate = () =>
  fireEvent.click(
    screen.getByRole("button", { name: /Estimate my installation/i }),
  );

/** Cells of the take-off row for a material, as the visitor reads them. */
function takeoff(): HTMLElement | null {
  return (
    screen
      .queryAllByRole("table")
      .find((t) => within(t).queryByText("Line cost")) ?? null
  );
}

function row(label: string): string[] {
  const table = takeoff();
  if (!table) throw new Error("no take-off table");
  const cell = within(table).getByText(label);
  return Array.from(cell.closest("tr")!.querySelectorAll("td")).map(
    (td) => td.textContent ?? "",
  );
}

/** The figure printed under a summary card heading ("Panels", "Inverter"…). */
function card(title: string): string {
  const heading = screen.getByText(title, { selector: "p" });
  return heading.parentElement!.textContent ?? "";
}

describe("Solar/PV estimator: visitor estimates an installation", () => {
  it("fits a 20 m² roof with a 10 m run: 10 panels, 4 kWp, ₦1,980,000", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    fireEvent.click(screen.getByRole("button", { name: "Metres" }));
    type(/Usable roof area/i, "20");
    type(/Cable run, array to inverter/i, "10");
    estimate();

    expect(await screen.findByText("4 kWp array")).toBeTruthy();
    expect(card("Panels")).toContain("10");
    expect(card("Daily energy")).toContain("16 kWh");
    expect(card("Inverter")).toContain("3.2 kW");
    expect(card("Inverter")).toContain("1 string(s)");
    expect(card("Roof needed")).toContain("20 m²");
    expect(card("Roof needed")).toContain("no batteries requested");

    expect(row("Mounting rails")[1]).toBe("40 m");
    expect(row("DC string cable")[1]).toBe("40 m");
    expect(row("DC string cable")[3]).toBe("₦60,000");
    expect(row("Installation labour")[3]).toBe("₦100,000");
    expect(screen.getByText("₦1,980,000")).toBeTruthy();
  });

  it("reads a cable run typed in feet as feet: 100 ft is 30.48 m, not 100 m", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    type(/Usable roof area/i, "20");
    // The cable run opens in feet.
    type(/Cable run, array to inverter.*\(ft\)/i, "100");
    estimate();

    await screen.findByText("4 kWp array");
    // DC: 10 panels x 2 m + 2 x 30.48 m = 80.96 m; AC: 30.48 m.
    expect(row("DC string cable")[1]).toBe("80.96 m");
    expect(row("AC cable to distribution")[1]).toBe("30.48 m");
  });

  it("reads a roof typed in square feet: 210 sq ft = 19.51 m² fits 9 panels", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Metres" }));
    type(/Usable roof area/i, "210");
    type(/Cable run, array to inverter/i, "10");
    estimate();

    // floor(210 x 0.0929 / 2) = floor(9.755) = 9 panels, 3.6 kWp.
    expect(await screen.findByText("3.6 kWp array")).toBeTruthy();
    expect(card("Roof needed")).toContain("18 m²");
  });

  it("sizes for 16 kWh/day with 12 kWh of storage: 10 panels and 3 batteries", async () => {
    await renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: /Size for my energy target/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Metres" }));
    type(/Target daily energy/i, "16");
    type(/Cable run, array to inverter/i, "10");
    type(/Battery storage wanted/i, "12");
    estimate();

    // 16 / (5 x 0.8) = 4 kWp -> ceil(4 / 0.4) = 10 panels; ceil(12 / 5) = 3.
    expect(await screen.findByText("4 kWp array")).toBeTruthy();
    expect(card("Roof needed")).toContain("3 battery unit(s)");
    expect(row("Battery units")[1]).toBe("3 unit");
    // No chemistry chosen, so the page warns that depth of discharge was not applied.
    expect(screen.getByText(/Battery chemistry not selected/i)).toBeTruthy();
  });

  it("withholds the full total when a component has no price", async () => {
    unpriced.add("inverter_price_per_kw");
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    fireEvent.click(screen.getByRole("button", { name: "Metres" }));
    type(/Usable roof area/i, "20");
    type(/Cable run, array to inverter/i, "10");
    estimate();

    await screen.findByText("4 kWp array");
    expect(row("Inverter")[2]).toBe("unpriced");
    expect(row("Inverter")[3]).toBe("N/A");
    // 1,980,000 − 480,000 inverter = 1,500,000, labelled as priced lines only.
    expect(screen.getByText("₦1,500,000")).toBeTruthy();
    expect(screen.getByText(/total of priced lines only/i)).toBeTruthy();
  });

  it("keeps the button off until the panel, roof and cable run are entered, and refuses a roof smaller than a panel", async () => {
    await renderPage();
    const button = screen.getByRole("button", {
      name: /Estimate my installation/i,
    });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    type(/Usable roof area/i, "1.5");
    expect((button as HTMLButtonElement).disabled).toBe(true);
    type(/Cable run, array to inverter/i, "10");
    expect((button as HTMLButtonElement).disabled).toBe(false);
    estimate();
    expect(
      await screen.findByText(/smaller than one panel/i),
    ).toBeTruthy();
    expect(takeoff()).toBeNull();
  });
});
