/**
 * Circular Reuse: a visitor picks a material, types a quantity and presses
 * "Plan recovery". Figures are worked by hand from the configured factor:
 *
 *   timber joists, recovery 0.8, reuse 0.45, recycle 0.35, ₦120,000 per m³,
 *   rounding 2 dp, diversion target 0.6.
 *   13.7 m³ × 0.8          = 10.96 m³ recovered
 *   10.96 × 0.45 = 4.932   → 4.93 m³ reused
 *   10.96 × 0.35 = 3.836   → 3.84 m³ recycled
 *   13.7 − 4.932 − 3.836   = 4.932 → 4.93 m³ to landfill
 *   (4.932 + 3.836) / 13.7 = 64% diverted (meets 60%)
 *   value 4.93 (printed) × 120,000 = ₦591,600
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CircularReuse from "../CircularReuse";

const factors = vi.hoisted(() => [
  {
    id: "f-timber",
    category: "timber_joists",
    category_label: "Timber joists",
    unit: "m3",
    recovery_rate: 0.8,
    reuse_fraction: 0.45,
    recycle_fraction: 0.35,
    unit_value_naira: 120000,
    description: null,
    source_reference: "Demolition audit",
    effective_date: "2026-01-01",
    is_active: true,
    sort_order: 0,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
]);

const rule = vi.hoisted(() => (rule_key: string, value: number) => ({
  id: rule_key,
  rule_key,
  calculator_type: "circular_reuse",
  rule_value: { value },
  rule_status: "verified_frelux",
  description: null,
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
}));

vi.mock("@/lib/estimation/queries", () => ({
  fetchMaterialReuseFactors: vi.fn().mockResolvedValue({ data: factors, error: null }),
  fetchCalcRules: vi.fn().mockResolvedValue({
    data: [rule("rounding_decimals", 2), rule("diversion_target_fraction", 0.6)],
    error: null,
  }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

async function plan(quantity: string) {
  render(
    <MemoryRouter>
      <CircularReuse />
    </MemoryRouter>,
  );
  await screen.findByRole("option", { name: "Timber joists" });
  fireEvent.change(screen.getByLabelText("Material category"), {
    target: { value: "timber_joists" },
  });
  fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: quantity } });
  fireEvent.click(screen.getByRole("button", { name: /Plan recovery/i }));
}

describe("CircularReuse behaviour", () => {
  it("plans a fractional quantity and prices the reused figure it prints", async () => {
    await plan("13.7");
    expect(await screen.findByText("10.96 m3")).toBeInTheDocument();
    expect(screen.getAllByText("4.93 m3")).toHaveLength(2); // reused and landfill
    expect(screen.getByText("3.84 m3")).toBeInTheDocument();
    expect(screen.getByText("64%")).toBeInTheDocument();
    expect(screen.getByText(/meets the configured circular-economy target/i)).toBeInTheDocument();
    // 4.93 × 120,000, not the unrounded 4.932 × 120,000 = 591,840
    expect(screen.getByText("₦591,600")).toBeInTheDocument();
    expect(screen.getByText(/4\.93 × ₦120,000.*= ₦591,600/)).toBeInTheDocument();
    expect(screen.getByLabelText("Quantity")).toBeValid();
  });

  it("drops the plan when the quantity changes after planning", async () => {
    await plan("13.7");
    await screen.findByText("10.96 m3");
    fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "20" } });
    expect(screen.queryByText("10.96 m3")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Plan recovery/i }));
    // 20 × 0.8 = 16; 16 × 0.45 = 7.2 reused, 5.6 recycled, 20 − 12.8 = 7.2 landfill
    expect(await screen.findByText("16 m3")).toBeInTheDocument();
    expect(screen.getAllByText("7.2 m3")).toHaveLength(2);
    expect(screen.getByText("5.6 m3")).toBeInTheDocument();
  });

  it("refuses a zero quantity instead of planning nothing", async () => {
    await plan("0");
    expect(await screen.findByText(/Quantity must be a positive number/i)).toBeInTheDocument();
    expect(screen.queryByText(/ m3$/)).not.toBeInTheDocument();
  });
});
