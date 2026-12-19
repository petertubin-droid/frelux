// Behavioural tests for the painting cost estimator: the visitor picks a
// paint type, enters an area, takes the suggested litres, prices a bucket and
// presses Calculate. Paint is bought in whole buckets, so the bill must match
// ceil(litres ÷ bucket) × bucket price, and optional materials add only when
// switched on.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CostEstimator from "@/pages/CostEstimator";

vi.mock("@/components/ui/Toast", () => ({
  useToast: vi.fn(() => ({
    toast: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  })),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

const mockPaintTypes = vi.hoisted(() => [
  {
    id: "pt-emulsion",
    name: "Emulsion Premium",
    description: "Interior matte finish",
    coverage_rate: 10,
    coverage_unit: "sqm/L",
    container_sizes: [20, 10, 4],
    is_active: true,
    sort_order: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "pt-gloss",
    name: "High Gloss",
    description: "Trim and wood",
    coverage_rate: 12,
    coverage_unit: "sqm/L",
    container_sizes: [4, 1],
    is_active: true,
    sort_order: 2,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
]);

vi.mock("@/lib/queries", () => ({
  fetchPaintProducts: vi.fn().mockResolvedValue({ data: [], error: null }),
  fetchMaterialPrices: vi.fn().mockResolvedValue({ data: [], error: null }),
  fetchSiteSettings: vi.fn().mockResolvedValue({
    data: {
      default_currency: "USD",
      default_currency_symbol: "$",
      manual_paint_bucket_sizes: [20, 4],
    },
    error: null,
  }),
  fetchActiveProjects: vi.fn().mockResolvedValue({ data: [], error: null }),
  fetchPaintTypes: vi
    .fn()
    .mockResolvedValue({ data: mockPaintTypes, error: null }),
  logAnalyticsEvent: vi.fn().mockResolvedValue(true),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

async function setup(paintType: string, area: string) {
  render(
    <MemoryRouter>
      <CostEstimator />
    </MemoryRouter>,
  );
  const typeSelect = await screen.findByLabelText(/^paint type/i);
  fireEvent.change(typeSelect, {
    target: {
      value: mockPaintTypes.find((p) => p.name === paintType)!.id,
    },
  });
  // The area label also wraps the m² / sq ft buttons; the field is the input.
  const areaInput = screen
    .getAllByLabelText(/^paintable area/i)
    .find((el) => el.tagName === "INPUT")!;
  fireEvent.change(areaInput, {
    target: { value: area },
  });
}

function priceBucket(size: string, price: string) {
  fireEvent.change(screen.getByLabelText(/^paint bucket size/i), {
    target: { value: size },
  });
  fireEvent.change(screen.getByLabelText(/^price per \d+l bucket/i), {
    target: { value: price },
  });
}

/** The value shown beside a results row label. */
function rowValue(label: RegExp): string {
  const el = screen
    .getAllByText(label)
    .find((n) => n.parentElement?.className.includes("justify-between"));
  if (!el?.parentElement) throw new Error(`no row ${label}`);
  return el.parentElement.textContent ?? "";
}

describe("Cost estimator — behaviour", () => {
  it("emulsion on 45 m²: 9 L suggested, three 4 L buckets bought whole", async () => {
    await setup("Emulsion Premium", "45");
    // 45 m² × 2 coats ÷ 10 m²/L = 9 L.
    fireEvent.click(screen.getByText("Use 9 L", { selector: "button" }));
    priceBucket("4", "6000");
    fireEvent.click(
      screen.getByRole("button", { name: /calculate estimate/i }),
    );
    // ceil(9 ÷ 4) = 3 buckets × 6,000 = 18,000.
    expect(rowValue(/^Paint \(3 containers\)$/)).toMatch(/18,000/);
    expect(rowValue(/^Material cost$/)).toMatch(/18,000/);
  });

  it("gloss on 30 m² with filler switched on: paint and filler add up", async () => {
    await setup("High Gloss", "30");
    // 30 × 2 ÷ 12 m²/L = 5 L → ceil(5 ÷ 4) = 2 buckets × 7,000 = 14,000.
    fireEvent.click(screen.getByText("Use 5 L", { selector: "button" }));
    priceBucket("4", "7000");
    fireEvent.click(screen.getByRole("switch", { name: "Include Filler" }));
    fireEvent.change(screen.getByLabelText("Filler cost"), {
      target: { value: "2500" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /calculate estimate/i }),
    );
    expect(rowValue(/^Paint \(2 containers\)$/)).toMatch(/14,000/);
    expect(rowValue(/^Filler$/)).toMatch(/2,500/);
    expect(rowValue(/^Material cost$/)).toMatch(/16,500/);
  });

  it("switching paint type re-derives litres from that type's coverage", async () => {
    await setup("Emulsion Premium", "40");
    // 40 × 2 ÷ 10 = 8 L.
    expect(screen.getByText(/8 L for 2 coats at 10 m²\/L/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^paint type/i), {
      target: { value: "pt-gloss" },
    });
    // 80 ÷ 12 = 6.67 → 7 L.
    expect(screen.getByText(/7 L for 2 coats at 12 m²\/L/)).toBeTruthy();
  });
});
