/**
 * Behavioral: the real paint wizard must quote ONLY whole 20 L buckets,
 * even when the paint type is configured with 4 L tins. Leftover litres
 * are shown so the excess is explicit (e.g. 44 L → 3 × 20 L, 16 L excess).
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

async function typeInto(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  value: string,
) {
  const el = screen.getByLabelText(label);
  await user.clear(el);
  await user.type(el, value);
}

async function compoundFence(user: ReturnType<typeof userEvent.setup>) {
  renderWizard();
  await user.click(
    await screen.findByRole("button", { name: /Fence or Gate/i }),
  );
  await user.click(screen.getByRole("button", { name: /Continue/i }));
  await user.click(screen.getByRole("button", { name: /^met(er|re)s$/i }));
  await typeInto(user, "Length per partition", "3");
  await typeInto(user, "Height per partition", "2.4");
  await typeInto(user, "Partitions", "10");
}

function gatesInput() {
  // The Gates count is the first number input labelled by its field.
  return screen.getByRole("spinbutton", { name: /^Gates/ });
}

describe("PaintCalculator 20 L-only quoting", () => {
  it.each([
    // length, height, partitions → both faces m²
    ["1", "2", "1"], // tiny job: still one whole 20 L bucket, never a tin
    ["6", "5", "25"], // large job: many 20 L buckets
    ["5.5", "2", "1"], // 22 m² → ~4.4 L+waste → 1 bucket
  ])("fence %s × %s m × %s quotes 20 L buckets only", async (l, h, n) => {
    const user = userEvent.setup();
    renderWizard();
    await user.click(
      await screen.findByRole("button", { name: /Fence or Gate/i }),
    );
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await user.click(screen.getByRole("button", { name: /^met(er|re)s$/i }));
    await typeInto(user, "Length per partition", l);
    await typeInto(user, "Height per partition", h);
    await typeInto(user, "Partitions", n);
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await user.click(await screen.findByRole("button", { name: /calculate/i }));
    await waitFor(
      () => {
        const text = document.body.textContent ?? "";
        expect(text).toMatch(/Recommended containers\s*\d+ × 20 L bucket/);
        expect(text).not.toMatch(/× (1|4|5|10) L (can|tin|bucket)/);
      },
      { timeout: 4000 },
    );
  });
});
