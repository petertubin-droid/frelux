/**
 * End-to-end through the real paint wizard for the fence job that was
 * nearly under-quoted: 25 partitions, each 6 long × 5 high. The page must
 * ask for the size of ONE partition, default to both faces, show the
 * painted area live, and quote that area when Calculate is pressed.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  SITE_URL: "https://freluxtools.netlify.app",
  useBreadcrumbJsonLd: vi.fn(() => null),
  useFaqJsonLd: vi.fn(() => null),
}));
vi.mock("@/lib/achievements", () => ({ trackCalculation: vi.fn() }));
vi.mock("@/lib/rewards-integration", () => ({
  trackCalculationWithRewards: vi.fn(),
}));
vi.mock("@/lib/smart-defaults", () => ({ trackRecentTool: vi.fn() }));
vi.mock("@/lib/calculator-monitor", () => ({
  monitoredCalc: vi.fn((_n: string, fn: () => unknown) => fn()),
}));
vi.mock("@/lib/queries", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  fetchRewardedToolConfig: vi.fn().mockResolvedValue({ data: null }),
  saveUserProject: vi.fn(),
  logAnalyticsEvent: vi.fn(),
  // The wizard does not render at all without one active paint type.
  fetchPaintTypes: vi.fn().mockResolvedValue({
    data: [
      {
        id: "pt-1",
        name: "Emulsion",
        description: null,
        coverage_rate: 10,
        coverage_unit: "m2_per_liter",
        container_sizes: [4, 20],
        is_active: true,
        sort_order: 1,
        created_at: "2026-01-01",
        updated_at: "2026-01-01",
      },
    ],
  }),
}));
vi.mock("@/lib/supabase", () => {
  const makeChain = () => {
    const chain: Record<string, unknown> = {};
    const proxy = new Proxy(chain, {
      get: (_t, prop) => {
        if (prop === "then" || prop === "catch") return undefined;
        return vi.fn(() => proxy);
      },
    });
    return proxy;
  };
  return { supabase: { from: vi.fn(() => makeChain()) } };
});
vi.mock("@/lib/estimation/queries", () => ({
  fetchEstimationProducts: vi.fn().mockResolvedValue({ data: [] }),
  fetchProductQualityLevels: vi.fn().mockResolvedValue({ data: [] }),
  fetchActivePriceForMarket: vi.fn().mockResolvedValue({ data: null }),
  fetchCalcRules: vi.fn().mockResolvedValue({ data: [] }),
  fetchColourConditions: vi.fn().mockResolvedValue({ data: [] }),
  fetchSurfaceConditions: vi.fn().mockResolvedValue({ data: [] }),
  createEstimate: vi.fn(),
  createEstimateItem: vi.fn(),
  createAdjustment: vi.fn(),
  createAuditLog: vi.fn(),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/calculators", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  SaveToProjectButton: () => null,
  EstimateDisclaimer: () => null,
  ReportCalculationIssue: () => null,
}));
vi.mock("@/components/seo/SeoSections", () => ({
  FaqSection: () => null,
  RelatedTools: () => null,
  CALC_LINKS: [],
}));

import PaintCalculator from "@/pages/PaintCalculator";

function renderWizard() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <PaintCalculator embedded />
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

async function openFenceStep2(user: ReturnType<typeof userEvent.setup>) {
  renderWizard();
  await user.click(
    await screen.findByRole("button", { name: /Fence or Gate/i }),
  );
  await user.click(screen.getByRole("button", { name: /Continue/i }));
  await user.clear(screen.getByLabelText("Length per partition"));
  await user.type(screen.getByLabelText("Length per partition"), "6");
  await user.clear(screen.getByLabelText("Height per partition"));
  await user.type(screen.getByLabelText("Height per partition"), "5");
  const partitions = screen.getByLabelText("Partitions");
  await user.clear(partitions);
  await user.type(partitions, "25");
}

describe("PaintCalculator fence: 25 partitions × 6 × 5", () => {
  it("asks for one partition's size and shows both faces live", async () => {
    const user = userEvent.setup();
    await openFenceStep2(user);
    expect(
      (screen.getByLabelText("Faces painted") as HTMLSelectElement).value,
    ).toBe("2");
    const summary = screen.getByTestId("run-area-summary").textContent ?? "";
    expect(summary).toMatch(/25 partitions × 6 \S+ × 5 \S+ × 2 faces/);
    expect(summary).toMatch(/= 1,500 /);
    expect(summary).toMatch(/150 \S+ of fence line/);
  });

  it("one side only halves the area and warns", async () => {
    const user = userEvent.setup();
    await openFenceStep2(user);
    await user.selectOptions(screen.getByLabelText("Faces painted"), "1");
    expect(screen.getByTestId("run-area-summary").textContent).toMatch(
      /= 750 /,
    );
    expect(
      screen.getByText(/Only one side of this fence is quoted/i),
    ).toBeInTheDocument();
  });

  it("the calculated quote uses the full both-faces area", async () => {
    const user = userEvent.setup();
    await openFenceStep2(user);
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await user.click(await screen.findByRole("button", { name: /calculate/i }));
    // 25 × 6 × 5 × 2 faces = 1,500 (m² or ft² depending on the market unit).
    await waitFor(() => {
      expect(document.body.textContent ?? "").toMatch(
        /1,?500(\.0+)?\s*(m²|ft²|sq)/,
      );
    });
    // 1,500 sq ft × 2 coats at 108 sq ft/L ≈ 27.8 L → 2 × 20 L buckets
    // (the old one-face quote bought 1). The figure counts up, so wait.
    await waitFor(
      () => {
        expect(document.body.textContent ?? "").toMatch(
          /Total (buckets|paint) to purchase\s*2 /,
        );
      },
      { timeout: 4000 },
    );
    // The Step 2 live summary is gone: the figure above is the quote itself.
    expect(screen.queryByTestId("run-area-summary")).not.toBeInTheDocument();
    if (process.env.FENCE_DUMP) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(process.env.FENCE_DUMP, document.body.textContent ?? "");
    }
  });
});
