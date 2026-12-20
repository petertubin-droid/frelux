/**
 * Embodied carbon: a visitor adds estimate lines and presses "Calculate
 * Carbon". Hand-worked from the configured factors (2 dp):
 *   12.5 m³ concrete × 305.2 kgCO2e/m³ = 3,815 kgCO2e
 *   1,480 kg rebar   × 1.99 kgCO2e/kg  = 2,945.2 kgCO2e
 *   total                              = 6,760.2 kgCO2e
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CarbonFootprint from "../CarbonFootprint";

const factors = vi.hoisted(() =>
  [
    ["concrete_c30", "Concrete C30", "m3", 305.2],
    ["steel_rebar", "Steel rebar", "kg", 1.99],
  ].map(([category, category_label, unit, kg], i) => ({
    id: `f-${i}`,
    category,
    category_label,
    unit,
    kg_co2e_per_unit: kg,
    description: null,
    source_reference: "ICE v3",
    effective_date: "2026-01-01",
    is_active: true,
    sort_order: i,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  })),
);

vi.mock("@/lib/estimation/queries", () => ({
  fetchCarbonFactors: vi.fn().mockResolvedValue({ data: factors, error: null }),
  fetchCalcRules: vi.fn().mockResolvedValue({
    data: [
      {
        id: "r1",
        rule_key: "rounding_decimals",
        calculator_type: "embodied_carbon",
        rule_value: { value: 2 },
        rule_status: "verified_frelux",
        description: null,
        is_active: true,
        sort_order: 0,
        created_at: "2026-01-01",
        updated_at: "2026-01-01",
      },
    ],
    error: null,
  }),
}));
vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: vi.fn().mockResolvedValue({
    functions: { invoke: vi.fn().mockRejectedValue(new Error("no EC3 in tests")) },
  }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

async function twoLines(concrete = "12.5", rebar = "1480") {
  render(
    <MemoryRouter>
      <CarbonFootprint />
    </MemoryRouter>,
  );
  await screen.findByRole("option", { name: /Concrete C30 \(m3\)/ });
  fireEvent.change(screen.getByLabelText("Line 1 material or finish"), {
    target: { value: "concrete_c30" },
  });
  fireEvent.change(screen.getByLabelText("Line 1 quantity"), { target: { value: concrete } });
  fireEvent.click(screen.getByRole("button", { name: "+ Add line" }));
  fireEvent.change(screen.getByLabelText("Line 2 material or finish"), {
    target: { value: "steel_rebar" },
  });
  fireEvent.change(screen.getByLabelText("Line 2 quantity"), { target: { value: rebar } });
}

const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Calculate Carbon/i }));
const total = () => screen.queryByText(/^Total embodied carbon across/);

describe("CarbonFootprint behaviour", () => {
  it("adds concrete and rebar lines to the hand-worked total", async () => {
    await twoLines();
    calculate();
    expect(await screen.findByText(/^Total embodied carbon across 2 covered lines$/)).toBeInTheDocument();
    expect(screen.getAllByText(/6,760\.2 kgCO₂e/).length).toBeGreaterThan(0);
    expect(screen.getByText(/12\.5 m3 × 305\.2 kgCO2e\/m3 = 3815 kgCO2e/)).toBeInTheDocument();
    expect(screen.getByText(/1480 kg × 1\.99 kgCO2e\/kg = 2945\.2 kgCO2e/)).toBeInTheDocument();
  });

  it("drops the total when a line is edited, added or removed", async () => {
    await twoLines();
    calculate();
    await screen.findByText(/^Total embodied carbon across 2 covered lines$/);

    fireEvent.change(screen.getByLabelText("Line 1 quantity"), { target: { value: "10" } });
    expect(total()).not.toBeInTheDocument();
    calculate();
    // 10 × 305.2 = 3,052 + 2,945.2 = 5,997.2
    expect((await screen.findAllByText(/5,997\.2 kgCO₂e/)).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Remove line 2" }));
    expect(total()).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Line 2 quantity")).not.toBeInTheDocument();
    calculate();
    expect(await screen.findByText(/^Total embodied carbon across 1 covered line$/)).toBeInTheDocument();
    expect(screen.getAllByText(/3,052 kgCO₂e/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "+ Add line" }));
    expect(total()).not.toBeInTheDocument();
  });

  it("excludes a negative quantity with a warning instead of subtracting carbon", async () => {
    await twoLines("12.5", "-100");
    calculate();
    expect(await screen.findByText(/^Total embodied carbon across 1 covered line \(1 excluded: see warnings\)$/)).toBeInTheDocument();
    expect(screen.getByText(/'steel_rebar' has an invalid quantity/)).toBeInTheDocument();
    expect(screen.getAllByText(/3,815 kgCO₂e/).length).toBeGreaterThan(0);
  });

  it("names the half-filled line instead of calculating", async () => {
    await twoLines("12.5", "");
    calculate();
    const notice = await screen.findByTestId("missing-fields-notice");
    expect(notice.textContent).toMatch(/Line 2 quantity/);
    expect(total()).not.toBeInTheDocument();
  });
});
