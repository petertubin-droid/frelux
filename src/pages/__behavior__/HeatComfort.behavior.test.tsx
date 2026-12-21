/**
 * Behavioural tests for the heat-comfort (finish albedo) comparison.
 *
 * Factors: roof dark membrane albedo 0.20, cool roof coating 0.65.
 * Rules: irradiance 5.5 kWh/m²/day, threshold 15%, 2 dp.
 *   100 m²: 100 × 5.5 × (0.65 − 0.20) = 247.5 kWh/day; absorbed 0.80 → 0.35,
 *   (0.80 − 0.35) / 0.80 = 56.25% reduction, above 15%: meaningful.
 *   1,000 sq ft = 92.90304 m²: 92.90304 × 5.5 × 0.45 = 229.935 → 229.94.
 *   Reversed: −247.5 kWh/day; absorbed 0.35 → 0.80 is 0.45 / 0.35 = 128.57% more,
 *   no cooling benefit.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HeatComfort from "@/pages/HeatComfort";

const mockFactors = vi.hoisted(() => [
  {
    id: "f-1",
    surface_type: "roof",
    category: "dark_membrane",
    category_label: "Dark membrane",
    solar_reflectance: 0.2,
    description: null,
    source_reference: "Manufacturer data sheet XYZ",
    effective_date: "2026-01-01",
    is_active: true,
    sort_order: 0,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
  {
    id: "f-2",
    surface_type: "roof",
    category: "cool_coating",
    category_label: "Cool roof coating",
    solar_reflectance: 0.65,
    description: null,
    source_reference: "CRRC rating #123",
    effective_date: "2026-01-01",
    is_active: true,
    sort_order: 1,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
]);

vi.mock("@/lib/estimation/queries", () => ({
  fetchThermalFinishFactors: vi
    .fn()
    .mockResolvedValue({ data: mockFactors, error: null }),
  fetchCalcRules: vi.fn().mockResolvedValue({
    data: [
      {
        id: "r1",
        rule_key: "solar_irradiance_kwh_per_sqm_day",
        calculator_type: "heat_comfort",
        rule_value: { value: 5.5 },
        rule_status: "verified_frelux",
        description: null,
        is_active: true,
        sort_order: 0,
        created_at: "2026-01-01",
        updated_at: "2026-01-01",
      },
      {
        id: "r2",
        rule_key: "meaningful_reduction_threshold",
        calculator_type: "heat_comfort",
        rule_value: { value: 0.15 },
        rule_status: "verified_frelux",
        description: null,
        is_active: true,
        sort_order: 1,
        created_at: "2026-01-01",
        updated_at: "2026-01-01",
      },
      {
        id: "r3",
        rule_key: "rounding_decimals",
        calculator_type: "heat_comfort",
        rule_value: { value: 2 },
        rule_status: "verified_frelux",
        description: null,
        is_active: true,
        sort_order: 2,
        created_at: "2026-01-01",
        updated_at: "2026-01-01",
      },
    ],
    error: null,
  }),
}));

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/lib/safeError", () => ({
  getSafeError: vi.fn((_e: unknown, fallback: string) => fallback),
}));

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

async function renderPage() {
  render(
    <MemoryRouter>
      <HeatComfort />
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(
      screen.getAllByRole("option", { name: "Dark membrane" }),
    ).toHaveLength(2),
  );
}

const pick = (label: string, value: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: label }), {
    target: { value },
  });
const area = () => document.getElementById("heat-area") as HTMLInputElement;
const setArea = (v: string) =>
  fireEvent.change(area(), { target: { value: v } });
const compare = () =>
  fireEvent.click(screen.getByRole("button", { name: /compare finishes/i }));

describe("HeatComfort behaviour", () => {
  it("100 m², dark membrane to cool coating: hand-worked delta, reduction and verdict", async () => {
    await renderPage();
    pick("Current finish", "dark_membrane");
    pick("Proposed finish", "cool_coating");
    compare();
    expect(await screen.findByText("+247.5 kWh/day")).toBeInTheDocument();
    expect(
      screen.getByText(/absorbs 0\.8 of solar energy/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/absorbs 0\.35 of solar energy/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("56.25% absorbed-energy reduction"),
    ).toBeInTheDocument();
    expect(screen.getByText("Cooler")).toBeInTheDocument();
    expect(
      screen.getByText(
        /above the configured threshold: a meaningful cooling benefit/i,
      ),
    ).toBeInTheDocument();
  });

  it("1,000 sq ft is converted before the energy is worked out", async () => {
    await renderPage();
    fireEvent.change(screen.getByRole("combobox", { name: "Area unit" }), {
      target: { value: "sqft" },
    });
    setArea("1000");
    pick("Current finish", "dark_membrane");
    pick("Proposed finish", "cool_coating");
    compare();
    expect(await screen.findByText("+229.94 kWh/day")).toBeInTheDocument();
    expect(screen.getByText(/92\.9 m² \(1000 sq ft\)/)).toBeInTheDocument();
  });

  it("a darker proposed finish reads as more heat, never as a small gain", async () => {
    await renderPage();
    pick("Current finish", "cool_coating");
    pick("Proposed finish", "dark_membrane");
    compare();
    expect(await screen.findByText("-247.5 kWh/day")).toBeInTheDocument();
    expect(screen.getByText("extra solar energy absorbed")).toBeInTheDocument();
    expect(screen.getByText("128.57% more energy absorbed")).toBeInTheDocument();
    expect(screen.queryByText(/-128\.57%/)).toBeNull();
    expect(screen.getByText(/absorbed energy rises 128\.57%/i)).toBeInTheDocument();
    expect(screen.getByText("Warmer")).toBeInTheDocument();
    expect(
      screen.getByText(
        /no cooling benefit: the proposed finish absorbs more heat/i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/threshold for a meaningful cooling benefit/i)).toBeNull();
  });

  it("editing the area or switching its unit clears the old comparison", async () => {
    await renderPage();
    pick("Current finish", "dark_membrane");
    pick("Proposed finish", "cool_coating");
    compare();
    expect(await screen.findByText("+247.5 kWh/day")).toBeInTheDocument();

    setArea("200");
    expect(screen.queryByText(/kWh\/day$/)).toBeNull();
    compare();
    // 200 × 5.5 × 0.45 = 495
    expect(await screen.findByText("+495 kWh/day")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Area unit" }), {
      target: { value: "sqft" },
    });
    expect(screen.queryByText("+495 kWh/day")).toBeNull();
  });

  it("a blank or zero area is named and focused, not silently scored", async () => {
    await renderPage();
    pick("Current finish", "dark_membrane");
    pick("Proposed finish", "cool_coating");
    setArea("");
    compare();
    const notice = await screen.findByTestId("missing-fields-notice");
    expect(notice.textContent).toMatch(/surface area/i);
    expect(document.activeElement?.id).toBe("heat-area");
    expect(screen.queryByText(/Current albedo/i)).toBeNull();

    setArea("0");
    compare();
    expect(
      (await screen.findByTestId("missing-fields-notice")).textContent,
    ).toMatch(/surface area/i);
  });
});
