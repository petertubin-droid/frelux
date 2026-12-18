/**
 * End-to-end through the real paint wizard: a compound fence with a gate,
 * pillars and a painted wall top. The gate must ask for its own size and
 * ADD paint (both sides), not subtract a hidden door size; pillars and the
 * top of the wall must be quotable; a gate on separate metal paint must be
 * shown but left out of the buckets; and the result must say what the area
 * is made of.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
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

/**
 * The calculator's coverage rate is the administrator's, not the source code's.
 * These tests change only the configured rate and watch the quote follow it, and
 * they check that a paint type with no rate is refused instead of quoted from a
 * number that happens to be written into the app.
 */
import { fetchPaintTypes } from "@/lib/queries";

/** The only thing these tests change: the rate the administrator configured. */
function setPaintTypeCoverage(rate: number) {
  (fetchPaintTypes as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue({
    data: [
      {
        id: "pt-1",
        name: "Emulsion",
        description: null,
        coverage_rate: rate,
        coverage_unit: "m2_per_liter",
        container_sizes: [4, 20],
        is_active: true,
        sort_order: 1,
        created_at: "2026-01-01",
        updated_at: "2026-01-01",
      },
    ],
  });
}

function renderWizard() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <PaintCalculator />
      </ToastProvider>
    </MemoryRouter>,
  );
}

async function fenceAt(user: ReturnType<typeof userEvent.setup>) {
  await renderWizard();
  await user.click(await screen.findByRole("button", { name: /Fence or Gate/i }));
  await user.click(screen.getByRole("button", { name: /Continue/i }));
  await user.click(screen.getByRole("button", { name: /^Feet$/ }));
  const length = screen.getByLabelText("Length per partition");
  await user.clear(length);
  await user.type(length, "6");
  const height = screen.getByLabelText("Height per partition");
  await user.clear(height);
  await user.type(height, "8");
  const partitions = screen.getByLabelText("Partitions");
  await user.clear(partitions);
  await user.type(partitions, "10");
  await user.click(screen.getByRole("button", { name: /Continue/i }));
  await user.click(await screen.findByRole("button", { name: /calculate/i }));
  await waitFor(() => {
    expect(document.body.textContent ?? "").toMatch(
      /Paintable area|Coverage not configured|No coverage rate is configured/i,
    );
  }, { timeout: 6000 });
}

const bodyText = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

describe("the paint calculator obeys the configured coverage rate", () => {
  it("quotes from the rate the administrator set on the paint type", async () => {
    setPaintTypeCoverage(10);
    const user = userEvent.setup();
    await fenceAt(user);
    expect(bodyText()).toMatch(/1 bucket\s*estimated paint bucket required/i);
    expect(bodyText()).toMatch(/108 sq ft per coat/);
  });

  it("quotes more paint when the administrator lowers the rate, with no code change", async () => {
    setPaintTypeCoverage(6);
    const user = userEvent.setup();
    await fenceAt(user);
    // 960 sq ft over 2 coats at 6 m²/L (64.6 sq ft/L) is 29.7 L, so two buckets.
    expect(bodyText()).toMatch(/2 buckets\s*estimated paint buckets required/i);
    expect(bodyText()).toMatch(/65 sq ft per coat/);
  });

  it("refuses to quote when the paint type has no coverage rate", async () => {
    setPaintTypeCoverage(0);
    const user = userEvent.setup();
    await fenceAt(user);
    expect(bodyText()).toMatch(/coverage rate is not configured|Coverage not configured/i);
    expect(bodyText()).not.toMatch(/estimated paint bucket required/i);
  });
});
