/**
 * Behavioural tests for the POP Ceiling Cost Estimator, driven through the
 * real page and the real ceiling engine (`calculatePopCeiling`). Only the
 * network edges (materials, settings, analytics) and auth are mocked.
 *
 * Hand-worked reference job (Nigeria workflow, 10% waste):
 *   room 4 m × 5 m = 20 m², with waste 22 m²
 *   POP cement: 22 m² ÷ 2 m²/bag = 11 bags × ₦5,000 = ₦55,000
 *   MDF platform: 1 worker × 0.5 board = half a board at the ₦13,000 cut price
 *   grand total = ₦68,000 (labour not included)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/seo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/seo")>()),
  useSeo: vi.fn(),
}));
const market = { code: "NG" };
vi.mock("@/lib/international/market-context", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/international/market-context")
  >()),
  useSeoOfferCurrency: () => "NGN",
  useMarket: () => ({ marketCode: market.code }),
}));
const fetchPopMaterialsMock = vi.fn();
vi.mock("@/lib/queries", () => ({
  logAnalyticsEvent: vi.fn().mockResolvedValue(null),
  fetchPopMaterials: (...args: unknown[]) => fetchPopMaterialsMock(...args),
  fetchSiteSettings: vi.fn().mockResolvedValue({ data: null, error: null }),
  saveUserProject: vi.fn().mockResolvedValue({ data: null, error: null }),
}));

import PopCeilingCostEstimator from "@/pages/PopCeilingCostEstimator";

const base = {
  market: "NG",
  workflow: "nigeria",
  description: null,
  coverage_unit: "m²",
  labour_rate_per_sqm: 0,
  is_optional: false,
  currency: "NGN",
  is_active: true,
};
const POP_CEMENT = {
  ...base,
  id: "pop-cement",
  category: "base",
  name: "POP cement",
  unit: "bag",
  coverage_rate: 2,
  package_size: 1,
  package_unit: "bag",
  unit_price: 5000,
  sort_order: 1,
};
const MDF = {
  ...base,
  id: "mdf",
  category: "equipment",
  name: "MDF plywood platform",
  unit: "board",
  coverage_rate: 0,
  package_size: 1,
  package_unit: "board",
  quantity_basis: "per_worker",
  per_worker_rate: 0.5,
  unit_price: 25000,
  split_unit_price: 13000,
  sort_order: 2,
};

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <PopCeilingCostEstimator />
      </ToastProvider>
    </MemoryRouter>,
  );
}

async function enterRoom(length: string, width: string) {
  await screen.findByLabelText("Workers on site");
  const len = document.querySelector(
    '[data-field-label="Room length"]',
  ) as HTMLInputElement;
  fireEvent.change(len, { target: { value: length } });
  const wid = document.querySelector(
    '[data-field-label="Room width"]',
  ) as HTMLInputElement;
  fireEvent.change(wid, { target: { value: width } });
}

const generate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Generate Estimate/ }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  market.code = "NG";
  fetchPopMaterialsMock.mockResolvedValue({
    data: [POP_CEMENT, MDF],
    error: null,
    fellBackToNg: false,
  });
});

describe("POP Ceiling Cost Estimator — behaviour", () => {
  it("prices a 4 × 5 m room to the hand-worked ₦68,000", async () => {
    renderPage();
    await enterRoom("4", "5");
    generate();
    expect(await screen.findAllByText(/68,000/)).not.toHaveLength(0);
    // Cement ₦55,000 + half board ₦13,000; the area reads back unrounded.
    expect(screen.getAllByText("20 m²").length).toBeGreaterThan(0);
  });

  it("adds boards for a bigger crew: 3 workers is one board and a half", async () => {
    renderPage();
    await enterRoom("4", "5");
    fireEvent.change(screen.getByLabelText("Workers on site"), {
      target: { value: "3" },
    });
    generate();
    // ₦55,000 cement + ₦25,000 board + ₦13,000 half board = ₦93,000
    expect(await screen.findAllByText(/93,000/)).not.toHaveLength(0);
  });

  it("names a material with no price instead of costing it at zero quietly", async () => {
    fetchPopMaterialsMock.mockResolvedValue({
      data: [{ ...POP_CEMENT, unit_price: 0 }, MDF],
      error: null,
      fellBackToNg: false,
    });
    renderPage();
    await enterRoom("4", "5");
    generate();
    expect(
      await screen.findByText(/Unit price is not configured for 'POP cement'/),
    ).toBeInTheDocument();
  });

  it("Start over clears the estimate and the room", async () => {
    renderPage();
    await enterRoom("4", "5");
    generate();
    await screen.findAllByText(/68,000/);
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    await waitFor(() => expect(screen.queryByText(/68,000/)).toBeNull());
    expect(
      document.querySelector('[data-field-label="Room length"]'),
    ).toHaveValue(null);
  });

  it("keeps the Nigerian-reference warning after Start over while those materials are still in use", async () => {
    market.code = "US";
    fetchPopMaterialsMock.mockResolvedValue({
      data: [{ ...POP_CEMENT, workflow: "international" }],
      error: null,
      fellBackToNg: true,
    });
    renderPage();
    expect(
      await screen.findByTestId("ng-reference-notice"),
    ).toBeInTheDocument();
    await enterRoom("4", "5");
    generate();
    fireEvent.click(await screen.findByRole("button", { name: "Start over" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Start over" })).toBeNull(),
    );
    expect(screen.getByTestId("ng-reference-notice")).toBeInTheDocument();
  });

  it("keeps the warning after Start over when the visitor opted into the reference workflow", async () => {
    market.code = "GH";
    fetchPopMaterialsMock.mockImplementation(async (_w, code) =>
      code === "NG"
        ? { data: [POP_CEMENT, MDF], error: null, fellBackToNg: false }
        : { data: [], error: null, fellBackToNg: false },
    );
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Use Nigerian reference workflow/,
      }),
    );
    expect(
      await screen.findByTestId("ng-reference-notice"),
    ).toBeInTheDocument();
    await enterRoom("4", "5");
    fireEvent.change(screen.getByDisplayValue(/International/), {
      target: { value: "nigeria" },
    });
    generate();
    fireEvent.click(await screen.findByRole("button", { name: "Start over" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Start over" })).toBeNull(),
    );
    expect(screen.getByTestId("ng-reference-notice")).toBeInTheDocument();
  });
});
