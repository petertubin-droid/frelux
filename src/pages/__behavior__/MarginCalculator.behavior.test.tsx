import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { setDisplayCurrencyState } from "@/lib/international/fx-display";

/**
 * A visitor builds a project cost, picks a margin preset and presses
 * Calculate Quote. Figures are worked by hand:
 *   markup on cost:   profit = cost × m;          subtotal = cost + profit
 *   margin on price:  subtotal = cost ÷ (1 − m);  profit = subtotal − cost
 *   VAT = subtotal × 7.5 %; quote = subtotal + VAT.
 */

const q = vi.hoisted(() => ({ presetsError: null as unknown }));

vi.mock("@/lib/estimation/queries", () => ({
  fetchMarginPresets: vi.fn(() =>
    Promise.resolve(
      q.presetsError
        ? { data: [], error: q.presetsError }
        : {
            data: [
              {
                id: "p-markup",
                name: "Standard",
                margin_percent: 25,
                basis: "markup_on_cost",
                is_default: true,
                is_active: true,
              },
              {
                id: "p-margin",
                name: "Premium",
                margin_percent: 30,
                basis: "margin_on_price",
                is_default: false,
                is_active: true,
              },
            ],
            error: null,
          },
    ),
  ),
  fetchCalcRules: vi.fn(() =>
    Promise.resolve({
      data: [
        {
          id: "r1",
          rule_key: "rounding_decimals",
          calculator_type: "margin",
          rule_value: { value: 2 },
          is_active: true,
        },
        {
          id: "r2",
          rule_key: "vat_rate",
          calculator_type: "margin",
          rule_value: { value: 7.5 },
          is_active: true,
        },
      ],
      error: null,
    }),
  ),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/calculators/QuoteShareButton", () => ({
  QuoteShareButton: () => null,
}));

import MarginCalculator from "@/pages/MarginCalculator";

afterEach(() => {
  q.presetsError = null;
  setDisplayCurrencyState("NGN", { enabled: false, rates: {} });
});

async function renderPage() {
  render(
    <MemoryRouter>
      <MarginCalculator />
    </MemoryRouter>,
  );
  await screen.findByRole("option", { name: /Standard: 25% markup on cost/ });
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillComponents() {
  type("Materials and subcontracted direct costs", "500000");
  type("Other direct costs", "100000");
  type("Labor hours", "200");
  type("Labor rate per hour", "1500");
  type("Weekly overhead", "50000");
  type("Project duration (weeks)", "4");
}

const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: "Calculate Quote" }));

describe("Margin calculator — a visitor prices a job", () => {
  it("builds the cost from components and applies a 25% markup", async () => {
    await renderPage();
    fillComponents();
    calculate();
    // Cost = 500,000 + 100,000 + 200 h × 1,500 + 50,000 × 4 wk = 1,100,000.
    // Profit 25% = 275,000; subtotal 1,375,000; VAT 103,125; quote 1,478,125.
    expect(screen.getAllByText("₦1,478,125").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("₦300,000")).toBeInTheDocument(); // labour line
    expect(screen.getAllByText("₦200,000").length).toBeGreaterThanOrEqual(1); // overhead
    expect(screen.getByText("₦1,100,000")).toBeInTheDocument();
    expect(screen.getByText("₦275,000")).toBeInTheDocument();
    expect(screen.getByText("₦103,125")).toBeInTheDocument();
    // 275,000 ÷ 1,375,000 = 20% as margin on price.
    expect(
      screen.getByText(/equivalent to 20% the other way/),
    ).toBeInTheDocument();
    expect(screen.getByText("25.00%")).toBeInTheDocument();
    expect(screen.getByText("20.00%")).toBeInTheDocument();
  });

  it("a 30% margin on price is not the same as a 30% markup", async () => {
    await renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: "Enter one base cost" }),
    );
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "p-margin" },
    });
    fireEvent.change(screen.getByPlaceholderText("e.g. 1000000"), {
      target: { value: "700000" },
    });
    calculate();
    // 700,000 ÷ 0.7 = 1,000,000; profit 300,000; VAT 75,000 → 1,075,000.
    // (A 30% markup would have quoted 910,000 + VAT.)
    expect(screen.getAllByText("₦1,075,000").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("₦300,000")).toBeInTheDocument();
    // 300,000 ÷ 700,000 = 42.86% markup.
    expect(
      screen.getByText(/equivalent to 42.86% the other way/),
    ).toBeInTheDocument();
  });

  it("quotes a US visitor in the dollars they typed, not converted naira", async () => {
    // A configured USD rate used to convert the visitor's own dollars as if
    // they were naira: $10,000 cost came back as about $9.
    setDisplayCurrencyState("USD", { enabled: true, rates: { USD: 0.00065 } });
    await renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: "Enter one base cost" }),
    );
    expect(screen.getByText(/Base cost \(\$\)/)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("e.g. 1000000"), {
      target: { value: "10000" },
    });
    calculate();
    // 10,000 × 1.25 = 12,500; VAT 937.50 → 13,437.50.
    expect(screen.getAllByText("$13,437.5").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("$2,500")).toBeInTheDocument();
    expect(screen.queryByText(/₦/)).toBeNull();
  });

  it("will not quote until every component is entered", async () => {
    await renderPage();
    fillComponents();
    type("Weekly overhead", "");
    expect(
      screen.getByRole("button", { name: "Calculate Quote" }),
    ).toBeDisabled();
    type("Weekly overhead", "0");
    expect(
      screen.getByRole("button", { name: "Calculate Quote" }),
    ).toBeEnabled();
    calculate();
    // 900,000 × 1.25 = 1,125,000 + 7.5% = 1,209,375.
    expect(screen.getAllByText("₦1,209,375").length).toBeGreaterThanOrEqual(1);
  });

  it("a negative cost component is refused", async () => {
    await renderPage();
    fillComponents();
    type("Other direct costs", "-100");
    expect(
      screen.getByRole("button", { name: "Calculate Quote" }),
    ).toBeDisabled();
  });

  it("a failed preset load says so instead of 'none configured'", async () => {
    q.presetsError = new Error("network");
    render(
      <MemoryRouter>
        <MarginCalculator />
      </MemoryRouter>,
    );
    expect(
      await screen.findByText(/Margin presets could not be loaded/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No margin presets configured yet/)).toBeNull();
  });
});
