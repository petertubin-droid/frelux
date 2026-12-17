/**
 * End-to-end through the real paint wizard: a compound fence with a gate,
 * pillars and a painted wall top. The gate must ask for its own size and
 * ADD paint (both sides), not subtract a hidden door size; pillars and the
 * top of the wall must be quotable; a gate on separate metal paint must be
 * shown but left out of the buckets; and the result must say what the area
 * is made of.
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

describe("PaintCalculator fence with a gate, pillars and wall top", () => {
  it("a gate asks for its size and blocks Continue until given", async () => {
    const user = userEvent.setup();
    await compoundFence(user);
    expect(screen.queryByTestId("gate-details")).not.toBeInTheDocument();
    await user.clear(gatesInput());
    await user.type(gatesInput(), "1");
    expect(screen.getByTestId("gate-details")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    expect(
      (await screen.findAllByText(/enter the gate width and height/i)).length,
    ).toBeGreaterThan(0);
    // Still on the measurements step.
    expect(screen.getByLabelText("Length per partition")).toBeInTheDocument();
  });

  it("the gate adds both sides of paint live", async () => {
    const user = userEvent.setup();
    await compoundFence(user);
    await user.clear(gatesInput());
    await user.type(gatesInput(), "1");
    await typeInto(user, "Gate width", "3.6");
    await typeInto(user, "Gate height", "2.1");
    const net = screen.getByTestId("run-net-summary").textContent ?? "";
    expect(net).toMatch(/\+ 15\.12 \S+ gate \(both sides\)/);
    expect(net).toMatch(/= 159\.12 /);
  });

  it("an open bar gate only counts its metal share", async () => {
    const user = userEvent.setup();
    await compoundFence(user);
    await user.clear(gatesInput());
    await user.type(gatesInput(), "1");
    await typeInto(user, "Gate width", "3.6");
    await typeInto(user, "Gate height", "2.1");
    await user.selectOptions(screen.getByLabelText("Gate style"), "open");
    await typeInto(user, "Metal share", "40");
    expect(screen.getByTestId("run-net-summary").textContent).toMatch(
      /\+ 6\.05 \S+ gate/,
    );
  });

  it("pillars and the wall top are added; a separate-paint gate is left out", async () => {
    const user = userEvent.setup();
    await compoundFence(user);
    await user.clear(gatesInput());
    await user.type(gatesInput(), "1");
    await typeInto(user, "Gate width", "3.6");
    await typeInto(user, "Gate height", "2.1");
    await typeInto(user, "Pillars", "11");
    await typeInto(user, "Pillar width", "0.45");
    await typeInto(user, "Wall thickness", "0.225");
    await user.click(
      screen.getByRole("checkbox", { name: /Paint the top of the wall/i }),
    );
    let net = screen.getByTestId("run-net-summary").textContent ?? "";
    expect(net).toMatch(/\+ 35\.64 \S+ pillars/);
    expect(net).toMatch(/\+ 8\.98 \S+ top of wall/);
    expect(net).toMatch(/= 203\.74 /);

    await user.selectOptions(screen.getByLabelText("Gate paint"), "separate");
    net = screen.getByTestId("run-net-summary").textContent ?? "";
    expect(net).toMatch(/= 188\.62 /);
    expect(net).not.toMatch(/gate \(both sides\)/);
    expect(screen.getByTestId("run-separate-gate").textContent).toMatch(
      /15\.12 .*left out of these buckets/,
    );
  });

  it("a gate inside a continuous wall takes its gap off", async () => {
    const user = userEvent.setup();
    await compoundFence(user);
    await typeInto(user, "Length per partition", "30");
    await typeInto(user, "Partitions", "1");
    await user.clear(gatesInput());
    await user.type(gatesInput(), "1");
    await typeInto(user, "Gate width", "3.6");
    await typeInto(user, "Gate height", "2.1");
    await user.click(
      screen.getByRole("checkbox", { name: /gate sits inside the length/i }),
    );
    const net = screen.getByTestId("run-net-summary").textContent ?? "";
    expect(net).toMatch(/− 15\.12 \S+ gate gap/);
    expect(net).toMatch(/= 144 /);
  });

  it("the quote buys for the whole area and lists what it is made of", async () => {
    const user = userEvent.setup();
    await compoundFence(user);
    await user.clear(gatesInput());
    await user.type(gatesInput(), "1");
    await typeInto(user, "Gate width", "3.6");
    await typeInto(user, "Gate height", "2.1");
    await typeInto(user, "Pillars", "11");
    await typeInto(user, "Pillar width", "0.45");
    await typeInto(user, "Wall thickness", "0.225");
    await user.click(
      screen.getByRole("checkbox", { name: /Paint the top of the wall/i }),
    );
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await user.click(await screen.findByRole("button", { name: /calculate/i }));
    const breakdown = await screen.findByTestId("fence-breakdown");
    const text = breakdown.textContent ?? "";
    expect(text).toMatch(/Fence panels: 144/);
    expect(text).toMatch(/Pillars: 36/);
    expect(text).toMatch(/Top of wall: 9/);
    expect(text).toMatch(/Gates: 15/);
    // 203.74 m² is what gets bought: shown as the paintable area.
    expect(document.body.textContent ?? "").toMatch(/20[34](\.\d+)?\s*m²/);
    // 203.74 m² × 2 coats ÷ 10 m²/L = 40.75 L, plus the default waste:
    // three 20 L buckets only, never a 4 L can (FRELUX 20 L-only rule).
    await waitFor(
      () => {
        expect(document.body.textContent ?? "").toMatch(
          /Recommended containers\s*3 × 20 L bucket/,
        );
        expect(document.body.textContent ?? "").not.toMatch(/× 4 L can/);
        expect(document.body.textContent ?? "").toMatch(
          /Total (buckets|paint) to purchase\s*3 /,
        );
      },
      { timeout: 4000 },
    );
    if (process.env.FENCE_DUMP) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(process.env.FENCE_DUMP, document.body.textContent ?? "");
    }
  });
});
