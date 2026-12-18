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
 * The fence the owner measured: 6 ft between pillars, 8 ft high, 10 partitions,
 * wall primer included. Two faces per partition, so 10 × 6 × 8 × 2 = 960 sq ft
 * of paint, which is 89.19 m².
 *
 * Paint: 89.19 m² × 2 coats ÷ 10 m²/L, × 1.12 for screeded plaster = 19.9 L,
 * so 1 × 20 L bucket with 0.1 L spare.
 * Primer: 89.19 m² × 1 coat ÷ (10 × 1.3) m²/L = 6.86 L, so 1 × 20 L bucket with
 * 13.1 L spare.
 * A primed fence therefore needs TWO buckets, and the page said one.
 */

function renderWizard() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <PaintCalculator embedded />
      </ToastProvider>
    </MemoryRouter>,
  );
}

async function typeInto(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  value: string,
) {
  const el = screen.getByLabelText(label);
  await user.clear(el);
  await user.type(el, value);
}

/** The primer switch sits beside its own wording, so find it there. */
function primerSwitch() {
  const wording = screen.getByText(/Include primer \/ sealer/i);
  const row = wording.closest("div")?.parentElement as HTMLElement;
  return within(row).getByRole("switch");
}

async function ownerFence(
  user: ReturnType<typeof userEvent.setup>,
  unit: "Feet" | "Metres",
  length: string,
  height: string,
  primer: boolean,
) {
  renderWizard();
  await user.click(
    await screen.findByRole("button", { name: /Fence or Gate/i }),
  );
  await user.click(screen.getByRole("button", { name: /Continue/i }));
  await user.click(screen.getByRole("button", { name: unit }));
  await typeInto(user, "Length per partition", length);
  await typeInto(user, "Height per partition", height);
  await typeInto(user, "Partitions", "10");
  await user.click(screen.getByRole("button", { name: /Continue/i }));
  if (primer) await user.click(primerSwitch());
  await user.click(await screen.findByRole("button", { name: /calculate/i }));
  await screen.findByText(/Recommended containers/i);
}

function body() {
  return (document.body.textContent ?? "").replace(/\s+/g, " ");
}

describe("PaintCalculator fence with wall primer", () => {
  it("counts the primer bucket in what the visitor has to buy", async () => {
    const user = userEvent.setup();
    await ownerFence(user, "Feet", "6", "8", true);

    // 960 sq ft of fence, one bucket of paint and one of primer.
    expect(body()).toMatch(/960 sq ft/);
    expect(body()).toMatch(/2 buckets\s*estimated paint and primer buckets/i);
    // The container list names both products, so the second bucket is not a
    // mystery bucket.
    expect(body()).toMatch(/1 × 20 L bucket\s*1 × 20 L primer bucket/i);
  });

  it("says what is left over from each product, not one merged figure", async () => {
    const user = userEvent.setup();
    await ownerFence(user, "Feet", "6", "8", true);

    // Primer: 89.19 ÷ 13 = 6.86 L in a 20 L bucket leaves 13.1 L.
    await waitFor(
      () => {
        expect(body()).toMatch(/Excess primer\s*13\.1 L/);
        expect(body()).toMatch(/Excess paint\s*2\.2 L/);
      },
      { timeout: 4000 },
    );
  });

  it("still buys one bucket when the fence is not primed", async () => {
    const user = userEvent.setup();
    await ownerFence(user, "Feet", "6", "8", false);

    expect(body()).toMatch(/1 bucket\s*estimated paint bucket required/i);
    expect(body()).not.toMatch(/primer bucket/i);
    await waitFor(
      () => {
        expect(body()).toMatch(/Excess from buckets\s*2\.2 L/);
      },
      { timeout: 4000 },
    );
  });

  it("gives the same answer whether the fence was measured in feet or metres", async () => {
    const user = userEvent.setup();
    // 6 ft × 8 ft is 1.8288 m × 2.4384 m; the area, and so the buckets, match.
    await ownerFence(user, "Metres", "1.8288", "2.4384", true);
    expect(body()).toMatch(/2 buckets\s*estimated paint and primer buckets/i);
  });
});
