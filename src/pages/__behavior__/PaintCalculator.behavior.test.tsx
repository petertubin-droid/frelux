/**
 * Behavioural: a visitor fills the paint wizard for a room, a house and an
 * outside wall, presses Calculate and gets the figures worked out by hand.
 *
 * Fixture: one Emulsion paint type, 10 m² per litre, quoted in whole 20 L
 * buckets (the 4 L tin is never offered). Default door 0.8 × 2.4 m = 1.92 m²,
 * window 1.2 × 1.2 m = 1.44 m². 2 coats, no waste margin, screeded surface
 * (factor 1). Litres = area × coats ÷ 10; the excess is 20 L × buckets − litres.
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

type User = ReturnType<typeof userEvent.setup>;

function renderWizard() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <PaintCalculator embedded />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

async function typeInto(user: User, el: HTMLElement, value: string) {
  await user.clear(el);
  if (value) await user.type(el, value);
}

const field = (label: RegExp) =>
  screen.getByLabelText(label) as HTMLInputElement;

async function chooseProject(user: User, name: RegExp) {
  renderWizard();
  await user.click(await screen.findByRole("button", { name }));
  await user.click(screen.getByRole("button", { name: /Continue/i }));
}

async function metres(user: User) {
  await user.click(screen.getByRole("button", { name: /^met(er|re)s$/i }));
}

async function room(user: User, l: string, w: string, h: string) {
  await typeInto(user, field(/^Length/), l);
  await typeInto(user, field(/^Width/), w);
  await typeInto(user, field(/^Wall height/), h);
}

async function openings(user: User, doors: string, windows: string) {
  await typeInto(user, field(/^Number of doors/), doors);
  await typeInto(user, field(/^Number of windows/), windows);
}

async function calculate(user: User) {
  await user.click(screen.getByRole("button", { name: /^calculate/i }));
  await waitFor(() => expect(text()).toMatch(/Recommended containers/), {
    timeout: 4000,
  });
}

async function expectQuote(buckets: number, excess: string) {
  await waitFor(
    () => {
      const t = text();
      expect(t).toContain(`Recommended containers${buckets} × 20 L bucket`);
      expect(t).toMatch(
        new RegExp(`Total buckets to purchase\\s*${buckets} buckets?`),
      );
      expect(t).toMatch(new RegExp(`Excess from buckets\\s*${excess} L`));
    },
    { timeout: 4000 },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PaintCalculator room, house and exterior", () => {
  it("quotes a 4 × 3 × 3 m room with a door and a window", async () => {
    const user = userEvent.setup();
    await chooseProject(user, /^Room/i);
    await metres(user);
    await room(user, "4", "3", "3");
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await openings(user, "1", "1");
    await calculate(user);
    // 2 × (4 + 3) × 3 = 42 m² − 1.92 − 1.44 = 38.64 m² × 2 ÷ 10 = 7.728 L
    // → 1 × 20 L, 20 − 7.728 = 12.272 L left.
    await expectQuote(1, "12.3");
    expect(text()).toContain("Wall area: 42 m²");
    expect(text()).toContain("Doors: 2 m²");
  });

  it("adds the ceiling when it is ticked", async () => {
    const user = userEvent.setup();
    await chooseProject(user, /^Room/i);
    await metres(user);
    await room(user, "4", "3", "3");
    await user.click(
      screen.getByRole("switch", { name: /^Include ceiling$/i }),
    );
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await openings(user, "1", "1");
    await calculate(user);
    // 38.64 + 4 × 3 = 50.64 m² → 10.128 L → 1 bucket, 9.872 L left.
    await expectQuote(1, "9.9");
  });

  it("buys for three identical rooms at once", async () => {
    const user = userEvent.setup();
    await chooseProject(user, /^Room/i);
    await metres(user);
    await room(user, "4", "3", "3");
    await typeInto(user, field(/^Number of identical rooms/), "3");
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await openings(user, "1", "1");
    await calculate(user);
    // 3 × 38.64 = 115.92 m² → 23.184 L → 2 × 20 L, 16.816 L left.
    await expectQuote(2, "16.8");
  });

  it("converts the room when the visitor switches metres to feet", async () => {
    const user = userEvent.setup();
    await chooseProject(user, /^Room/i);
    await metres(user);
    await room(user, "4", "3", "3");
    await user.click(screen.getByRole("button", { name: /^feet$/i }));
    // 4 m = 13.123 ft, 3 m = 9.843 ft: converted, not relabelled to 4 ft.
    expect(field(/^Length/).value).toBe("13.123");
    expect(field(/^Width/).value).toBe("9.843");
    expect(field(/^Wall height/).value).toBe("9.843");
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await openings(user, "1", "1");
    await calculate(user);
    // Same room, same paint as the metric quote above.
    await expectQuote(1, "12.3");
  });

  it("uses each house room's own height over the house height", async () => {
    const user = userEvent.setup();
    await chooseProject(user, /^House/i);
    await metres(user);
    await typeInto(user, field(/^Wall height \(all rooms\)/), "3");
    await user.click(screen.getByRole("button", { name: /^Add Room$/i }));
    await user.click(screen.getByRole("button", { name: /^Add Room$/i }));
    const rows = screen
      .getAllByLabelText("Room name")
      .map((n) => n.closest(".rounded-xl") as HTMLElement);
    expect(rows).toHaveLength(2);
    const [a, b] = rows;
    await typeInto(user, within(a).getByLabelText(/^Length/), "4");
    await typeInto(user, within(a).getByLabelText(/^Width/), "3");
    await typeInto(user, within(b).getByLabelText(/^Length/), "5");
    await typeInto(user, within(b).getByLabelText(/^Width/), "4");
    await typeInto(user, within(b).getByLabelText(/^Height/), "3.5");
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await calculate(user);
    // Each added room has 1 door and 1 window (3.36 m²).
    // A: 14 × 3 = 42 − 3.36 = 38.64 m². B: 18 × 3.5 = 63 − 3.36 = 59.64 m².
    // 98.28 m² × 2 ÷ 10 = 19.656 L → 1 × 20 L, 0.344 L left. Reading B at
    // the 3 m house height would quote 89.28 m², 17.856 L, 2.1 L left.
    await expectQuote(1, "0.3");
  });

  it("quotes an outside wall run on one face", async () => {
    const user = userEvent.setup();
    await chooseProject(user, /^Exterior/i);
    await metres(user);
    await typeInto(
      user,
      screen.getByRole("spinbutton", { name: /^Length$/ }),
      "10",
    );
    await typeInto(
      user,
      screen.getByRole("spinbutton", { name: /^Height$/ }),
      "3",
    );
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await calculate(user);
    // 10 × 3 = 30 m² × 2 ÷ 10 = 6 L → 1 × 20 L, 14 L left.
    await expectQuote(1, "14.0");
  });

  it("can quote again after Reset without picking the paint again", async () => {
    const user = userEvent.setup();
    await chooseProject(user, /^Room/i);
    await metres(user);
    await room(user, "4", "3", "3");
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await openings(user, "1", "1");
    await calculate(user);
    await user.click(
      screen.getAllByRole("button", { name: /^Start over$/ })[0],
    );
    // Back on step 1 with nothing carried over.
    await user.click(await screen.findByRole("button", { name: /^Room/i }));
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await metres(user);
    expect(field(/^Length/).value).toBe("");
    await room(user, "4", "3", "3");
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await openings(user, "1", "1");
    await calculate(user);
    await expectQuote(1, "12.3");
  });

  it("Start Over clears the estimate and the rooms", async () => {
    const user = userEvent.setup();
    await chooseProject(user, /^Room/i);
    await metres(user);
    await room(user, "4", "3", "3");
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    await calculate(user);
    await user.click(screen.getByRole("button", { name: /^Start Over$/ }));
    expect(text()).not.toMatch(/Recommended containers/);
    await user.click(await screen.findByRole("button", { name: /^Room/i }));
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    expect(field(/^Length/).value).toBe("");
    // Continue with nothing entered names the gap instead of quoting.
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    expect(screen.getByTestId("paint-step-notice").textContent).toMatch(
      /valid length/i,
    );
  });
});
