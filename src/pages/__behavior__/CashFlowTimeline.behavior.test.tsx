/**
 * Behavioural tests for the cash-flow timeline.
 *
 * Template 40 / 35 / 25 at months 0 / 2 / 4, rounding 2 dp:
 *   2,500,000 from 2026-01-31: 1,000,000 on 2026-01-31; 875,000 on
 *   2026-03-31 (cumulative 1,875,000); 625,000 on 2026-05-31 (month ends
 *   clamp, so +4 months from 31 Jan is 31 May). Scheduled 2,500,000.
 *   1,000,001: 400,000.40 + 350,000.35 + 250,000.25 = 1,000,001 exactly.
 * Template 50 / 40 sums to 90% and must be refused, never stretched to 100.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { setDisplayCurrencyState } from "@/lib/international/fx-display";
import CashFlowTimeline from "@/pages/CashFlowTimeline";

const template = (
  id: string,
  name: string,
  milestones: { label: string; percent: number; offset_months: number }[],
  is_default = false,
) => ({
  id,
  name,
  description: null,
  milestones,
  is_default,
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
});

vi.mock("@/lib/estimation/queries", () => ({
  fetchCashFlowTemplates: vi.fn(() =>
    Promise.resolve({
      data: [
        template(
          "t-1",
          "Standard 40/35/25",
          [
            { label: "Mobilization", percent: 40, offset_months: 0 },
            { label: "Mid-project", percent: 35, offset_months: 2 },
            { label: "Completion", percent: 25, offset_months: 4 },
          ],
          true,
        ),
        template("t-2", "Broken 50/40", [
          { label: "Start", percent: 50, offset_months: 0 },
          { label: "End", percent: 40, offset_months: 3 },
        ]),
      ],
      error: null,
    }),
  ),
  fetchCalcRules: vi.fn(() =>
    Promise.resolve({
      data: [
        {
          id: "r1",
          rule_key: "rounding_decimals",
          calculator_type: "cash_flow",
          rule_value: { value: 2 },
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
vi.mock("@/components/ShareEstimateButton", () => ({
  ShareEstimateButton: () => null,
}));

afterEach(() => {
  setDisplayCurrencyState("NGN", { enabled: false, rates: {} });
});

async function renderPage() {
  render(
    <MemoryRouter>
      <CashFlowTimeline />
    </MemoryRouter>,
  );
  await screen.findByRole("option", { name: "Standard 40/35/25" });
}

function set(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label, { selector: "input, select" }), {
    target: { value },
  });
}

const generate = () =>
  fireEvent.click(screen.getByRole("button", { name: /generate schedule/i }));

describe("CashFlowTimeline behaviour", () => {
  it("2,500,000 from 31 January: hand-worked amounts, cumulative and month-end dates", async () => {
    await renderPage();
    set(/estimate total/i, "2500000");
    set(/start date/i, "2026-01-31");
    generate();
    expect(screen.getByText("₦2,500,000 scheduled")).toBeInTheDocument();
    expect(screen.getByText("Mobilization · 40% · 2026-01-31")).toBeInTheDocument();
    expect(screen.getByText("Mid-project · 35% · 2026-03-31")).toBeInTheDocument();
    expect(screen.getByText("Completion · 25% · 2026-05-31")).toBeInTheDocument();
    expect(screen.getByText("(cumulative ₦1,875,000)")).toBeInTheDocument();
    expect(screen.getByText(/^₦875,000/)).toBeInTheDocument();
  });

  it("an odd total is split to the kobo and still adds up exactly", async () => {
    await renderPage();
    set(/estimate total/i, "1000001");
    set(/start date/i, "2026-01-15");
    generate();
    expect(screen.getByText("₦1,000,001 scheduled")).toBeInTheDocument();
    expect(
      screen.getByText(/40% × ₦1,000,001 = ₦400,000\.4/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/25% × ₦1,000,001 = ₦250,000\.25/),
    ).toBeInTheDocument();
  });

  it("a US visitor's dollars are printed as typed, schedule and breakdown alike", async () => {
    setDisplayCurrencyState("USD", { enabled: true, rates: { USD: 0.00065 } });
    await renderPage();
    expect(screen.getByText(/your market currency\) \(\$\)/i)).toBeInTheDocument();
    set(/estimate total/i, "1000000");
    set(/start date/i, "2026-01-15");
    generate();
    expect(screen.getByText("$1,000,000 scheduled")).toBeInTheDocument();
    expect(screen.getByText("(cumulative $750,000)")).toBeInTheDocument();
    expect(screen.getByText(/40% × \$1,000,000 = \$400,000/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("₦");
  });

  it("editing the total or the start date clears the old schedule", async () => {
    await renderPage();
    set(/estimate total/i, "2500000");
    set(/start date/i, "2026-01-31");
    generate();
    expect(screen.getByText("₦2,500,000 scheduled")).toBeInTheDocument();

    set(/estimate total/i, "3000000");
    expect(screen.queryByText(/scheduled$/)).toBeNull();
    generate();
    expect(screen.getByText("₦3,000,000 scheduled")).toBeInTheDocument();

    set(/start date/i, "2026-02-01");
    expect(screen.queryByText(/scheduled$/)).toBeNull();
  });

  it("a template that sums to 90% is refused, not stretched", async () => {
    await renderPage();
    set(/^template$/i, "t-2");
    set(/estimate total/i, "1000000");
    generate();
    expect(
      screen.getByText(/sum to 90% but must sum to exactly 100%/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/scheduled$/)).toBeNull();
  });

  it("a zero total is refused by the engine's own words", async () => {
    await renderPage();
    set(/estimate total/i, "0");
    generate();
    expect(
      screen.getByText(/project total must be a positive number/i),
    ).toBeInTheDocument();
  });
});

describe("CashFlowTimeline: Track My Build link", () => {
  it("sends a visitor with a payment schedule on to recording what they actually pay", async () => {
    await renderPage();
    const box = await screen.findByTestId("track-my-build-link");
    const link = within(box).getByRole("link", { name: "Track My Build" });
    expect(link.getAttribute("href")).toBe("/track-my-build");
    expect(box.textContent).toMatch(/Record what you actually pay against them, stage by stage/);
  });
});
