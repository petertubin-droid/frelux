import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

/**
 * A visitor picks a task, types the quantity and crew, presses Estimate and
 * reads the schedule. Expected figures are worked by hand from the engine's
 * method: effective = base × (1 − loss%), worker-days = qty ÷ effective
 * (2 dp), calendar days = ceil(worker-days ÷ crew).
 */

const q = vi.hoisted(() => ({
  rates: [
    {
      id: "r-1",
      task_key: "blockwork",
      task_label: "Blockwork laying",
      unit: "m²",
      output_per_worker_day: 10,
      description: null,
      source_reference: "Contractor survey 2025",
      is_active: true,
      sort_order: 0,
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    },
  ],
  loss: 20 as number,
  ratesError: null as unknown,
}));

vi.mock("@/lib/estimation/queries", () => ({
  fetchLabourRates: vi.fn(() =>
    Promise.resolve(
      q.ratesError
        ? { data: [], error: q.ratesError }
        : { data: q.rates, error: null },
    ),
  ),
  fetchCalcRules: vi.fn(() =>
    Promise.resolve({
      data: [
        {
          id: "r1",
          rule_key: "efficiency_loss_percent",
          calculator_type: "labour",
          rule_value: { value: q.loss },
          rule_status: "verified_frelux",
          description: null,
          is_active: true,
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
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

import LabourEstimator from "@/pages/LabourEstimator";

beforeEach(() => {
  q.loss = 20;
  q.ratesError = null;
});

async function estimate(quantity: string, crew: string) {
  render(
    <MemoryRouter>
      <LabourEstimator />
    </MemoryRouter>,
  );
  fireEvent.change(await screen.findByRole("combobox"), {
    target: { value: "blockwork" },
  });
  fireEvent.change(screen.getByPlaceholderText("e.g. 240"), {
    target: { value: quantity },
  });
  fireEvent.change(screen.getByRole("spinbutton", { name: /Crew size/ }), {
    target: { value: crew },
  });
  fireEvent.click(screen.getByRole("button", { name: /Estimate Labour/i }));
}

describe("Labour estimator — a visitor schedules blockwork", () => {
  it("100 m² with a crew of 3 takes 5 days", async () => {
    await estimate("100", "3");
    // 10 × (1 − 20%) = 8 m²/wd; 100 ÷ 8 = 12.5 worker-days; ÷ 3 = 4.17 → 5 days.
    expect(await screen.findByText("5 days")).toBeInTheDocument();
    expect(
      screen.getByText("12.5 worker-days at 8 m²/worker-day"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Blockwork laying · 100 m² · crew/),
    ).toHaveTextContent("crew of 3");
    expect(
      screen.getByText(
        /Rate: 10 m²\/wd \(source: Contractor survey 2025\), less 20% site efficiency/,
      ),
    ).toBeInTheDocument();
  });

  it("a job that fits in one day says '1 day', not '1 days'", async () => {
    await estimate("6", "1");
    // 6 ÷ 8 = 0.75 worker-days → 1 day.
    expect(await screen.findByText("1 day")).toBeInTheDocument();
    expect(
      screen.getByText("0.75 worker-days at 8 m²/worker-day"),
    ).toBeInTheDocument();
  });

  it("an exact fit is not rounded up a day", async () => {
    await estimate("64", "2");
    // 64 ÷ 8 = 8 worker-days ÷ 2 = exactly 4 days.
    expect(await screen.findByText("4 days")).toBeInTheDocument();
  });

  it("a fractional crew is refused instead of scheduled", async () => {
    await estimate("100", "2.5");
    expect(
      await screen.findByText(
        "Crew size must be a whole number of at least 1 worker.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/worker-days at/)).toBeNull();
  });

  it("a zero quantity is refused", async () => {
    await estimate("0", "2");
    expect(
      await screen.findByText("Quantity of work must be a positive number."),
    ).toBeInTheDocument();
  });

  it("an out-of-range efficiency rule falls back to 15% and says so", async () => {
    q.loss = 120;
    await estimate("100", "1");
    // 10 × 0.85 = 8.5; 100 ÷ 8.5 = 11.76 worker-days → 12 days.
    expect(await screen.findByText("12 days")).toBeInTheDocument();
    expect(
      screen.getByText(/configured efficiency loss was outside 0–99/),
    ).toBeInTheDocument();
  });

  it("a failed rate load shows an error, not an empty calculator", async () => {
    q.ratesError = new Error("network");
    render(
      <MemoryRouter>
        <LabourEstimator />
      </MemoryRouter>,
    );
    expect(
      await screen.findByText(
        "Network error. Check your connection and try again.",
      ),
    ).toBeInTheDocument();
    // Before the fix the page also claimed FRELUX had configured no rates.
    expect(screen.queryByText(/No labour rates configured yet/)).toBeNull();
    expect(
      screen.getByText(/Labour rates could not be loaded/),
    ).toBeInTheDocument();
  });
});
