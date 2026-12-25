/**
 * Behaviour: Predictive analytics (contractor workspace).
 *
 * The page and the real predictive chain run: `outcomes` (validation and
 * derived labels), `data-quality`, `backtest` and `safety`. Only the
 * Supabase client stands in, as in-memory `project_outcomes` and
 * `predictive_model_validations` tables that apply order, limit and insert,
 * and the visitor's market is set per test.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  failRead: new Set<string>(),
  inserts: [] as Row[],
  seq: 0,
}));

vi.mock("@/lib/supabase", () => {
  const from = (table: string) => {
    let orderBy: { col: string; asc: boolean } | null = null;
    let limit: number | null = null;
    let pending: Row | null = null;
    const run = async () => {
      if (db.failRead.has(table))
        return { data: null, error: { message: "service unavailable" } };
      let rows = [...(db.tables[table] ?? [])];
      if (orderBy) {
        const { col, asc } = orderBy;
        rows.sort((a, b) =>
          String(a[col]) < String(b[col]) ? (asc ? -1 : 1) : String(a[col]) > String(b[col]) ? (asc ? 1 : -1) : 0,
        );
      }
      if (limit !== null) rows = rows.slice(0, limit);
      return { data: rows, error: null };
    };
    const q = {
      select: () => q,
      eq: () => q,
      order: (col: string, o?: { ascending?: boolean }) => {
        orderBy = { col, asc: o?.ascending !== false };
        return q;
      },
      limit: (n: number) => {
        limit = n;
        return q;
      },
      insert: (row: Row) => {
        pending = row;
        return q;
      },
      single: async () => {
        const stored = { ...pending, id: `o-${++db.seq}`, user_id: "u1" };
        (db.tables[table] ??= []).push(stored);
        db.inserts.push(stored);
        return { data: stored, error: null };
      },
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
        run().then(ok, bad),
    };
    return q;
  };
  return { supabase: { from } };
});

const marketState = { code: "NG" };
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({ ...actual.useMarket(), marketCode: marketState.code }),
  };
});

import PredictiveAnalytics from "@/pages/contractor/PredictiveAnalytics";

let n = 0;
const outcome = (market: string, date: string, delay: number | null): Row => ({
  id: `r${++n}`,
  user_id: "u1",
  project_id: null,
  market_code: market,
  project_type: n % 2 ? "detached duplex" : "bungalow",
  finish_quality: null,
  size_m2: 100 + n,
  stories: 2,
  planned_start_date: null,
  planned_end_date: null,
  actual_end_date: date,
  budgeted_amount: null,
  budgeted_currency: "NGN",
  final_amount: null,
  delay_days: delay,
  cost_overrun_pct: null,
  safety_incident_count: 0,
  rfi_count: null,
  weather_delay_days: null,
  notes: null,
  created_at: `${date}T00:00:00Z`,
});

const month = (y: number, m: number) =>
  `${y}-${String(m).padStart(2, "0")}-15`;

beforeEach(() => {
  db.tables = { project_outcomes: [], predictive_model_validations: [] };
  db.failRead.clear();
  db.inserts = [];
  db.seq = 0;
  n = 0;
  marketState.code = "NG";
});

const backtestCard = (label: RegExp) => {
  const section = screen
    .getByRole("heading", { name: /Walk-forward back-test/ })
    .closest("div.rounded-lg") as HTMLElement;
  return within(section)
    .getByText(label, { selector: "span" })
    .closest("div.rounded-md") as HTMLElement;
};

describe("Predictive analytics — behaviour", () => {
  it("a UK contractor records a Kenyan job: market and currency follow, amounts with commas save, overrun is derived", async () => {
    const user = userEvent.setup();
    marketState.code = "GB";
    render(<PredictiveAnalytics />);
    await screen.findByText("0 outcome records");
    await user.click(screen.getByRole("button", { name: /Add completed project/ }));

    const market = screen.getByLabelText("Market") as HTMLSelectElement;
    const currency = screen.getByLabelText("Budget currency (ISO)");
    expect(market.value).toBe("GB");
    expect(currency).toHaveValue("GBP");

    await user.selectOptions(market, "KE");
    expect(currency).toHaveValue("KES");

    await user.type(screen.getByLabelText(/Project type/), "townhouse");
    await user.type(screen.getByLabelText(/Actual end date/), "2026-11-30");
    await user.type(screen.getByLabelText("Budgeted amount"), "25,000,000");
    await user.type(screen.getByLabelText("Final amount"), "27,500,000");
    await user.click(screen.getByRole("button", { name: "Save outcome" }));

    expect(await screen.findByText(/Outcome saved for Kenya \(KE\)/)).toBeInTheDocument();
    expect(db.inserts).toHaveLength(1);
    expect(db.inserts[0]).toMatchObject({
      market_code: "KE",
      budgeted_currency: "KES",
      budgeted_amount: 25_000_000,
      final_amount: 27_500_000,
      project_type: "townhouse",
    });
    expect(db.inserts[0].cost_overrun_pct as number).toBeCloseTo(10, 6);
    expect(await screen.findByText("1 outcome record")).toBeInTheDocument();
    expect(screen.getByText("1 market with history")).toBeInTheDocument();
  });

  it("a currency the contractor typed survives a market change; bad amounts and part-incidents are refused unsaved", async () => {
    const user = userEvent.setup();
    render(<PredictiveAnalytics />);
    await screen.findByText("0 outcome records");
    await user.click(screen.getByRole("button", { name: /Add completed project/ }));
    const currency = screen.getByLabelText("Budget currency (ISO)");
    expect(currency).toHaveValue("NGN");
    await user.clear(currency);
    await user.type(currency, "usd");
    await user.selectOptions(screen.getByLabelText("Market"), "GH");
    expect(currency).toHaveValue("USD");

    await user.type(screen.getByLabelText(/Project type/), "warehouse");
    await user.type(screen.getByLabelText(/Actual end date/), "2026-10-01");
    await user.type(screen.getByLabelText("Budgeted amount"), "12k");
    await user.click(screen.getByRole("button", { name: "Save outcome" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/plain numbers/);

    await user.clear(screen.getByLabelText("Budgeted amount"));
    await user.clear(screen.getByLabelText("Safety incidents"));
    await user.type(screen.getByLabelText("Safety incidents"), "1.5");
    await user.click(screen.getByRole("button", { name: "Save outcome" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/whole number/);
    expect(db.inserts).toEqual([]);
  });

  it("an outage shows no figures and Try again loads the history", async () => {
    const user = userEvent.setup();
    db.tables.project_outcomes = [outcome("NG", "2026-01-15", 12)];
    db.failRead.add("project_outcomes");
    render(<PredictiveAnalytics />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/could not be loaded/);
    expect(screen.queryByRole("heading", { name: /Walk-forward back-test/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Safety risk/)).not.toBeInTheDocument();

    db.failRead.delete("project_outcomes");
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("1 outcome record")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Walk-forward back-test/ })).toBeInTheDocument();
  });

  it("the market-mean baseline predicts each job from its own market, not a pooled mean", async () => {
    // 12 Nigerian jobs in 2025, all 30 days late; then 12 UK jobs in 2026, all on time.
    db.tables.project_outcomes = [
      ...Array.from({ length: 12 }, (_, i) => outcome("NG", month(2025, i + 1), 30)),
      ...Array.from({ length: 12 }, (_, i) => outcome("GB", month(2026, i + 1), 0)),
    ];
    render(<PredictiveAnalytics />);
    await screen.findByText("24 outcome records");
    const card = backtestCard(/^delay days$/);
    // Two NG and two GB targets have 10 same-market predecessors; each is
    // predicted exactly (30 and 0), so the honest error is zero.
    const dl = within(card);
    expect(dl.getByText("Scored").nextElementSibling).toHaveTextContent("4");
    expect(dl.getByText("MAE").nextElementSibling).toHaveTextContent("0.00");
    expect(dl.getByText("Bias").nextElementSibling).toHaveTextContent("0.00");
  });

  it("with a long history the most recent completions are the ones analysed", async () => {
    db.tables.project_outcomes = [
      ...Array.from({ length: 500 }, (_, i) =>
        outcome("NG", `2018-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`, 5),
      ),
      ...Array.from({ length: 5 }, (_, i) => outcome("ZA", month(2026, i + 1), 3)),
    ];
    render(<PredictiveAnalytics />);
    expect(await screen.findByText("500 outcome records")).toBeInTheDocument();
    expect(screen.getByText("2 markets with history")).toBeInTheDocument();
    const quality = screen
      .getByText("Regional data quality")
      .closest("div.rounded-lg") as HTMLElement;
    expect(within(quality).getByText("South Africa (ZA)")).toBeInTheDocument();
    expect(within(quality).getByText("5 records")).toBeInTheDocument();
  });

  it("safety is assessed for the visitor's market, and the contractor can switch market", async () => {
    const user = userEvent.setup();
    marketState.code = "GB";
    db.tables.project_outcomes = [
      ...Array.from({ length: 6 }, (_, i) => outcome("NG", month(2025, i + 1), 10)),
      ...Array.from({ length: 3 }, (_, i) => outcome("GB", month(2026, i + 1), 2)),
    ];
    render(<PredictiveAnalytics />);
    await screen.findByText("9 outcome records");
    const heading = screen.getByText(/Safety risk — decision support only/);
    const panel = heading.closest("div.rounded-lg") as HTMLElement;
    expect(panel).toHaveTextContent(/No safety-risk assessment for GB/);

    await user.selectOptions(within(panel).getByLabelText("Market"), "NG");
    expect(panel).toHaveTextContent(/No safety-risk assessment for NG/);
  });
});
