// Behavioural tests for the wall-finish estimator: the visitor types a room,
// presses Calculate, and the bill must match a hand calculation against the
// configured paint (coverage, pack size, price). With nothing configured it
// must say so rather than quote zero.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

const fetchFinishTypes = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/queries")>();
  return {
    ...actual,
    fetchFinishTypes: (...a: unknown[]) => fetchFinishTypes(...a),
    fetchSiteSettings: vi.fn().mockResolvedValue({ data: null, error: null }),
    logAnalyticsEvent: vi.fn(),
  };
});
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import FinishEstimator from "@/pages/FinishEstimator";

// 10 m² per litre per coat, 4 L tins at 8,000 each.
const paint = {
  id: "m1",
  name: "Emulsion Paint",
  slug: "painting",
  coverage_rate: 10,
  coverage_unit: "m²/L",
  default_coats: 2,
  package_size: 4,
  package_unit: "L",
  unit_price: 8000,
  is_base: true,
  is_finishing: true,
  sort_order: 1,
};

function renderPage() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <FinishEstimator />
      </ToastProvider>
    </MemoryRouter>,
  );
}

async function calculateRoom(length: string, width: string, height: string) {
  render(
    <MemoryRouter>
      <ToastProvider>
        <FinishEstimator />
      </ToastProvider>
    </MemoryRouter>,
  );
  fireEvent.change(await screen.findByLabelText(/room length/i), {
    target: { value: length },
  });
  fireEvent.change(screen.getByLabelText(/room width/i), {
    target: { value: width },
  });
  fireEvent.change(screen.getByLabelText(/wall height/i), {
    target: { value: height },
  });
  fireEvent.click(screen.getByRole("button", { name: /calculate estimate/i }));
}

const text = () => (document.body.textContent || "").replace(/\s+/g, " ");

describe("FinishEstimator behaviour", () => {
  beforeEach(() => {
    window.localStorage.clear();
    fetchFinishTypes.mockReset();
  });

  it("paints a 4 × 3 m room, 2.7 m high, by hand", async () => {
    fetchFinishTypes.mockResolvedValue({ data: [paint], error: null });
    await calculateRoom("4", "3", "2.7");
    // Walls 2 × (4 + 3) × 2.7 = 37.8 m²; × 2 coats ÷ 10 = 7.56 L;
    // + 10% = 8.316 L → 3 tins of 4 L → 24,000.
    expect(await screen.findByText(/Painting Estimate/)).toBeTruthy();
    expect(text()).toContain("37.8");
    expect(text()).toMatch(/3 × 4/);
    expect(text()).toContain("24,000");
  });

  it("buys a whole extra tin once the litres pass a tin multiple", async () => {
    fetchFinishTypes.mockResolvedValue({ data: [paint], error: null });
    await calculateRoom("6", "4", "3");
    // 2 × 10 × 3 = 60 m² × 2 ÷ 10 = 12 L, exactly 3 tins, but + 10% waste
    // = 13.2 L → 4 tins → 32,000.
    expect(await screen.findByText(/Painting Estimate/)).toBeTruthy();
    expect(text()).toContain("60");
    expect(text()).toMatch(/4 × 4/);
    expect(text()).toContain("32,000");
  });

  it("warns instead of quoting when no paint is configured", async () => {
    fetchFinishTypes.mockResolvedValue({ data: [], error: null });
    await calculateRoom("4", "3", "2.7");
    expect(
      await screen.findByText(/no materials are configured/i),
    ).toBeTruthy();
  });

  it("explains calmly, without the raw error, when product data fails to load", async () => {
    fetchFinishTypes.mockResolvedValue({
      data: [],
      error: 'Could not find the table "public.finish_types" in the schema cache',
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    renderPage();
    expect(
      await screen.findByText(/product coverage and prices are not available right now/i),
    ).toBeTruthy();
    expect(text()).not.toMatch(/schema cache|finish_types|couldn't load/i);
    expect(screen.getByRole("link", { name: /wall finish estimator/i }).getAttribute("href")).toBe(
      "/wall-finish-estimator",
    );
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("does not tell visitors to configure anything in FRELUX", async () => {
    fetchFinishTypes.mockResolvedValue({ data: [], error: null });
    await calculateRoom("4", "3", "2.7");
    await screen.findByText(/no materials are configured/i);
    expect(text()).not.toMatch(/administrator|settingsl|configure materials in frelux/i);
  });
});
