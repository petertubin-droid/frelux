/**
 * Behavioural tests for the plumbing estimator: a visitor enters the fixtures
 * and the pipe runs they measured, presses Calculate estimate and reads the
 * material take-off.
 *
 * Hand-worked with the defaults this page opens with (no waste allowance
 * configured, so every pipe is the run as measured):
 *   cold run 20 m x 1.00 = 20 m; hot 10 m; waste 10 m; drainage 15 m
 *   taps 2 pieces; one WC, one shower and one sink connection kit
 * With a 10% pipe waste rule configured, the same 20 m run buys 22 m.
 * No price is configured in these tests, so the page must show the quantities,
 * say the price is not configured, and withhold a total rather than invent one.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

/** Rules the page reads; a test can set them before rendering. */
const ruleRows: unknown[] = [];

vi.mock("@/lib/estimation/queries", () => ({
  fetchCalcRules: vi.fn(async () => ({ data: ruleRows, error: null })),
  fetchEstimationMaterials: vi.fn(async () => ({ data: [], error: null })),
  fetchMarketPriceBook: vi.fn(async () => ({ byRef: new Map(), error: null })),
  createEstimate: vi.fn(),
  createEstimateItem: vi.fn(),
}));
vi.mock("@/lib/pricing/price-book-context", () => ({
  usePriceBook: () => ({
    book: { version: 1, entries: [] },
    resolve: () => ({ rates: {}, skipped: [] }),
    saveEntry: () => ({ ok: false, reason: "not here" }),
    removeEntry: () => {},
  }),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ads/CampaignSlot", () => ({
  CalculatorAdBanner: () => null,
}));
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
  useFaqJsonLd: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn(async () => null),
  getActivityStreak: vi.fn(async () => null),
  recordActivity: vi.fn(async () => true),
  REWARD_EVENTS: {},
}));

async function renderPage() {
  const { default: PlumbingEstimator } = await import(
    "@/pages/PlumbingEstimator"
  );
  render(
    <MemoryRouter>
      <ToastProvider>
        <PlumbingEstimator />
      </ToastProvider>
    </MemoryRouter>,
  );
}

/** A titled block of the form, so "Showers" is the fixture and not the table. */
function block(title: RegExp) {
  const heading = screen.getByRole("heading", { name: title });
  const box = heading.closest("section, div");
  if (!box) throw new Error("no block");
  return within(box as HTMLElement);
}

function type(sc: ReturnType<typeof within>, label: RegExp, value: string) {
  fireEvent.change(sc.getByLabelText(label), { target: { value } });
}

function calculate() {
  fireEvent.click(screen.getByRole("button", { name: /calculate estimate/i }));
}

/** The take-off table, keyed by material name. */
function bill() {
  const table = screen
    .getAllByRole("table")
    .find((candidate) =>
      (candidate.textContent ?? "").includes("How it was sized"),
    );
  if (!table) throw new Error("no bill table");
  const rows = Array.from(table.querySelectorAll("tbody tr")).map((row) =>
    (row.textContent ?? "").replace(/\s+/g, " ").trim(),
  );
  return {
    row: (material: string) =>
      rows.find((text) => text.startsWith(material)) ?? "",
    rows,
  };
}

function fillFourFixtures() {
  const fixtures = block(/fixtures and equipment/i);
  type(fixtures, /^taps$/i, "2");
  type(fixtures, /^wcs$/i, "1");
  type(fixtures, /^showers$/i, "1");
  type(fixtures, /^sinks$/i, "1");
}

function fillFourRuns() {
  const runs = block(/pipe runs/i);
  type(runs, /cold water pipe/i, "20");
  type(runs, /hot water pipe/i, "10");
  type(runs, /^waste pipe/i, "10");
  type(runs, /^drainage pipe/i, "15");
}

beforeEach(() => {
  ruleRows.length = 0;
});

describe("PlumbingEstimator behaviour", () => {
  it("takes off the pipes as measured and the fixtures as counted", async () => {
    await renderPage();
    fillFourFixtures();
    fillFourRuns();
    calculate();

    // Each run is bought as measured, with the waste shown separately.
    expect(bill().row("Cold water pipe")).toMatch(/^Cold water pipe ?20 ?m/);
    expect(bill().row("Cold water pipe")).toMatch(/20 m × 1\.00 = 20 m/);
    expect(bill().row("Hot water pipe")).toMatch(/^Hot water pipe ?10 ?m/);
    expect(bill().row("Waste pipe")).toMatch(/^Waste pipe ?10 ?m/);
    expect(bill().row("Drainage pipe")).toMatch(/^Drainage pipe ?15 ?m/);
    // Fixtures are pieces, counted as entered.
    expect(bill().row("Taps")).toMatch(/^Taps ?2 ?pieces/);
    expect(bill().row("WC connection kits")).toMatch(/^WC connection kits ?1 ?pieces/);
    expect(bill().row("Shower connection kits")).toMatch(
      /^Shower connection kits ?1 ?pieces/,
    );
    expect(bill().row("Sink connection kits")).toMatch(
      /^Sink connection kits ?1 ?pieces/,
    );
  });

  it("shows the quantity and withholds the price when none is configured", async () => {
    await renderPage();
    fillFourFixtures();
    fillFourRuns();
    calculate();

    // The quantity is still there, and the price is not invented.
    expect(bill().row("Cold water pipe")).toMatch(/PRICE NOT CONFIGURED/);
    expect(document.body.textContent).toMatch(/no price was invented/i);
    expect(document.body.textContent).toMatch(/INCOMPLETE/i);
  });

  it("buys the waste allowance on top of the run when a rule sets it", async () => {
    ruleRows.push({
      rule_key: "pipe_waste_pct",
      rule_value: { value: 10 },
      is_active: true,
    });
    await renderPage();
    // The rules arrive from the price book on a promise, so let them land
    // before the visitor presses calculate.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    fillFourRuns();
    calculate();

    // 20 m + 10% = 22 m bought, and the 2 m of waste is stated.
    expect(bill().row("Cold water pipe")).toMatch(/^Cold water pipe ?22 ?m/);
  });

  it("drops a fixture line when the visitor counts it to zero", async () => {
    await renderPage();
    fillFourFixtures();
    fillFourRuns();
    calculate();
    expect(bill().row("Taps")).toMatch(/^Taps ?2 ?pieces/);

    type(block(/fixtures and equipment/i), /^taps$/i, "0");
    calculate();

    // Nothing counted means nothing to buy, and the line is gone rather than
    // shown as a zero-piece row.
    expect(bill().row("Taps")).toBe("");
  });

});
