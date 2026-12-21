vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StuccoCalculator from "@/pages/StuccoCalculator";

const mockStuccoProducts = [
  {
    id: "stc-1",
    name: "Test Stucco Product",
    slug: "test-stucco-product",
    brand: null,
    product_notes: null,
    technical_spec: "Datasheet S-2026",
    standard_pack_size: 20,
    pack_unit_symbol: "kg",
    price_per_pack: 9000,
    price_currency: "NGN",
    profiles: [
      {
        id: "stc-prof-1",
        product_id: "stc-1",
        name: "Base coat",
        slug: "base-coat",
        description: null,
        calculation_model: "mass_per_area",
        coverage: null,
        coverage_min: null,
        coverage_max: null,
        coverage_unit: null,
        consumption_min: 1.2,
        consumption_max: 1.8,
        consumption_unit: "kg_per_m2",
        default_coats: 1,
        waste_percentage: 5,
        is_active: true,
        sort_order: 0,
      },
    ],
  },
];

vi.mock("@/lib/supabase", () => {
  const chainable: Record<string, ReturnType<typeof vi.fn>> = {};
  chainable.select = vi.fn(() => chainable);
  chainable.eq = vi.fn(() => chainable);
  chainable.order = vi.fn(() => chainable);
  chainable.limit = vi.fn(() => Promise.resolve({ data: [], error: null }));
  return { supabase: { from: vi.fn(() => chainable) } };
});

vi.mock("@/lib/estimation/queries", async () => {
  const actual = await vi.importActual("@/lib/estimation/queries");
  return {
    ...actual,
    fetchConfigurableFinishProducts: vi.fn(),
    createEstimate: vi.fn(),
    createEstimateItem: vi.fn(),
  };
});

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/achievements", () => ({ trackCalculation: vi.fn() }));
vi.mock("@/lib/smart-defaults", () => ({ trackRecentTool: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));

import {
  createEstimate,
  createEstimateItem,
  fetchConfigurableFinishProducts,
} from "@/lib/estimation/queries";
import { trackRecentTool } from "@/lib/smart-defaults";
const mockedFetch = vi.mocked(fetchConfigurableFinishProducts);

function renderPage() {
  return render(
    <MemoryRouter>
      <StuccoCalculator />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedFetch.mockResolvedValue({ data: mockStuccoProducts, error: null });
});

/**
 * Stucco, as a visitor uses it, worked by hand. Base coat 1.2–1.8 kg/m², one
 * coat, 5% waste, 20 kg packs at ₦9,000:
 *   50 m² → 60–90 kg, × 1.05 = 63–94.5 kg → ⌈63/20⌉ = 4 to ⌈94.5/20⌉ = 5 packs
 *   cost 4 × 9,000 = ₦36,000 to 5 × 9,000 = ₦45,000
 *   538.2 ft² ÷ 10.7639 = 50 m² → the same 4–5 packs
 */
async function calculate(area: string) {
  renderPage();
  await screen.findByLabelText(/^Product$/);
  fireEvent.change(screen.getByLabelText(/Surface area/i), {
    target: { value: area },
  });
  fireEvent.click(screen.getByRole("button", { name: /Calculate/i }));
  await screen.findByText(/Material requirement \(with waste\)/i);
}

describe("Stucco Calculator, worked by hand", () => {
  it("quotes 63–94.5 kg, 4–5 packs and ₦36,000–₦45,000 for 50 m²", async () => {
    await calculate("50");
    expect(screen.getByText("63–94.5 kg")).toBeInTheDocument();
    expect(screen.getByText(/^4–5 20 kg packages$/)).toBeInTheDocument();
    const page = document.body.textContent!;
    expect(page).toMatch(/36,000/);
    expect(page).toMatch(/45,000/);
  });

  it("lists the visit as the Stucco calculator, not Mineral Stone", async () => {
    await calculate("50");
    expect(trackRecentTool).toHaveBeenCalledWith(
      "/finishing-calculator?mode=stucco",
      "Stucco Calculator",
      "Calculator",
    );
  });

  it("saves a stucco estimate described as stucco", async () => {
    vi.mocked(createEstimate).mockResolvedValue({
      data: { id: "est-1" },
      error: null,
    } as never);
    vi.mocked(createEstimateItem).mockResolvedValue({ error: null } as never);
    await calculate("50");
    fireEvent.click(screen.getByRole("button", { name: /Save estimate/ }));
    await waitFor(() => expect(createEstimate).toHaveBeenCalledTimes(1));
    const sent = vi.mocked(createEstimate).mock.calls[0][0] as Record<string, unknown>;
    expect(sent.calculator_type).toBe("stucco");
    expect(sent.estimate_ref).toMatch(/^STC-/);
    expect(sent.project_description).toBe(
      "Stucco: Test Stucco Product / Base coat",
    );
    await waitFor(() => expect(createEstimateItem).toHaveBeenCalledTimes(1));
    const item = vi.mocked(createEstimateItem).mock.calls[0][0] as Record<string, any>;
    expect(item.practical_purchase_qty).toBe(4);
    expect(item.total_price).toBe(36000);
    expect(item.price_snapshot.currency).toBe("NGN");
    expect(await screen.findByText(/Saved as estimate STC-/)).toBeInTheDocument();
  });

  it("snapshots the product's own currency, not naira, for a priced-in-cedi product", async () => {
    mockedFetch.mockResolvedValue({
      data: [{ ...mockStuccoProducts[0], price_currency: "GHS" }],
      error: null,
    });
    vi.mocked(createEstimate).mockResolvedValue({
      data: { id: "est-2" },
      error: null,
    } as never);
    vi.mocked(createEstimateItem).mockResolvedValue({ error: null } as never);
    await calculate("50");
    fireEvent.click(screen.getByRole("button", { name: /Save estimate/ }));
    await waitFor(() => expect(createEstimateItem).toHaveBeenCalledTimes(1));
    const item = vi.mocked(createEstimateItem).mock.calls[0][0] as Record<string, any>;
    expect(item.price_snapshot.currency).toBe("GHS");
  });

  it("shows the save failure instead of claiming it saved", async () => {
    vi.mocked(createEstimate).mockResolvedValue({
      data: null,
      error: { message: "Database is read-only" },
    } as never);
    await calculate("50");
    fireEvent.click(screen.getByRole("button", { name: /Save estimate/ }));
    expect(await screen.findByText(/Database is read-only/)).toBeInTheDocument();
    expect(createEstimateItem).not.toHaveBeenCalled();
  });
});
