import { describe, expect, it } from "vitest";
import {
  parseTracker,
  summarizeTracker,
  trackerCsv,
  trackerFromBaseline,
  trackerFromBudgets,
  type BuildTracker,
  type TrackerExpense,
} from "../build-tracker";
import type { EstimateBaseline } from "@/lib/quote-audit/estimate-baseline";

const baseline: EstimateBaseline = {
  version: 1,
  source: "build-to-roof",
  projectName: "Ikorodu duplex",
  marketCode: "NG",
  currencyCode: "NGN",
  createdAt: "2026-02-01T00:00:00.000Z",
  floorAreaM2: 200,
  floors: 2,
  stages: [
    {
      stage: "foundation",
      label: "Foundation",
      materials: 3e6,
      labour: 1e6,
      total: 4e6,
    },
    { stage: "walls", label: "Walls", materials: 2e6, labour: 1e6, total: 3e6 },
    {
      stage: "roofing",
      label: "Roofing",
      materials: 2.5e6,
      labour: 0.5e6,
      total: 3e6,
    },
  ],
  materials: [],
  labourTotal: 2.5e6,
  materialsTotal: 7.5e6,
  contingency: 1e6,
  grandTotal: 11e6,
};

let n = 0;
const expense = (
  stage: TrackerExpense["stage"],
  amount: number,
  date = "2026-03-10",
  extra: Partial<TrackerExpense> = {},
): TrackerExpense => ({
  id: `e${++n}`,
  date,
  stage,
  description: "x",
  amount,
  kind: "material",
  paidTo: "",
  method: "transfer",
  receipt: {
    name: "r.jpg",
    type: "image/jpeg",
    dataUrl: "data:image/jpeg;base64,AA",
  },
  ...extra,
});
const withStages = (
  tracker: BuildTracker,
  progress: Record<string, number>,
  expenses: TrackerExpense[],
  funds = 0,
): BuildTracker => ({
  ...tracker,
  stages: tracker.stages.map((s) => ({
    ...s,
    progress: progress[s.stage] ?? 0,
  })),
  expenses,
  funding: funds
    ? [{ id: "f1", date: "2026-02-01", amount: funds, source: "Savings" }]
    : [],
});

const start = trackerFromBaseline(baseline, {
  now: new Date("2026-03-01T00:00:00Z"),
});
const TODAY = "2026-03-31";

describe("starting a tracker from the estimate", () => {
  it("budgets every stage of the estimate and keeps the contingency", () => {
    expect(start.stages.map((s) => [s.stage, s.budget, s.progress])).toEqual([
      ["foundation", 4e6, 0],
      ["walls", 3e6, 0],
      ["roofing", 3e6, 0],
    ]);
    expect(start.contingency).toBe(1e6);
    expect(start.budgetSource.kind).toBe("estimate");
    expect(start.name).toBe("Ikorodu duplex");
    expect(summarizeTracker(start, TODAY).budget).toBe(11e6);
  });

  it("can start from typed budgets, dropping stages left at zero", () => {
    const tracker = trackerFromBudgets(
      { foundation: 2e6, walls: 0, roofing: 1e6 },
      {
        name: "  ",
        currencyCode: "ghs",
        marketCode: "gh",
        source: "quote",
        sourceLabel: "Kofi's quote",
      },
    );
    expect(tracker.stages.map((s) => s.stage)).toEqual([
      "foundation",
      "roofing",
    ]);
    expect(tracker.name).toBe("My build");
    expect(tracker.currencyCode).toBe("GHS");
  });
});

describe("spend against work done", () => {
  it("is on track when spend follows the work", () => {
    const s = summarizeTracker(
      withStages(start, { foundation: 50 }, [expense("foundation", 2e6)]),
      TODAY,
    );
    const foundation = s.stages[0];
    expect(foundation).toMatchObject({
      spent: 2e6,
      earned: 2e6,
      aheadOfWork: 0,
      forecast: 4e6,
      health: "on_track",
    });
    expect(s.alerts).toEqual([]);
  });

  it("catches a contractor paid ahead of the work, with the money ahead", () => {
    const s = summarizeTracker(
      withStages(start, { foundation: 20 }, [expense("foundation", 3e6)]),
      TODAY,
    );
    expect(s.stages[0].health).toBe("paid_ahead");
    expect(s.stages[0].aheadOfWork).toBe(2.2e6);
    expect(s.alerts.find((a) => a.id === "ahead-foundation")?.detail).toMatch(
      /Hold the next payment/,
    );
  });

  it("forecasts a stage over budget from its own pace once a quarter is done", () => {
    const s = summarizeTracker(
      withStages(start, { walls: 50 }, [expense("walls", 1.8e6)]),
      TODAY,
    );
    expect(s.stages[1].forecast).toBe(3.6e6);
    expect(s.stages[1].health).toBe("over_budget");
    expect(s.alerts.find((a) => a.id === "pace-walls")).toBeTruthy();
  });

  it("calls a stage that has spent past its budget over budget, high severity", () => {
    const s = summarizeTracker(
      withStages(start, { roofing: 80 }, [expense("roofing", 3.4e6)]),
      TODAY,
    );
    const alert = s.alerts.find((a) => a.id === "over-roofing")!;
    expect(alert.severity).toBe("high");
    expect(alert.detail).toMatch(/20% of the work still to do/);
  });

  it("uses the actual cost of a finished stage", () => {
    const s = summarizeTracker(
      withStages(start, { foundation: 100 }, [expense("foundation", 3.7e6)]),
      TODAY,
    );
    expect(s.stages[0]).toMatchObject({ forecast: 3.7e6, health: "done" });
    expect(s.forecast).toBe(3.7e6 + 3e6 + 3e6 + 1e6);
  });

  it("weights overall progress by stage budget", () => {
    const s = summarizeTracker(
      withStages(start, { foundation: 100, walls: 50 }, []),
      TODAY,
    );
    expect(s.progress).toBe(55);
  });
});

describe("will the money last?", () => {
  it("shows the funding gap and how long the money lasts at the current pace", () => {
    const s = summarizeTracker(
      withStages(
        start,
        { foundation: 50 },
        [
          expense("foundation", 1e6, "2026-03-02"),
          expense("foundation", 1e6, "2026-03-30"),
        ],
        8e6,
      ),
      TODAY,
    );
    expect(s.funds).toBe(8e6);
    expect(s.fundsLeft).toBe(6e6);
    expect(s.fundingGap).toBe(3e6);
    expect(s.monthlyBurn).toBe(2e6);
    expect(s.runwayMonths).toBe(3);
    const alert = s.alerts.find((a) => a.id === "funding-gap")!;
    expect(alert.severity).toBe("high");
    expect(alert.detail).toMatch(/lasts about 3 months/);
  });

  it("raises no funding gap until the owner records the money they have", () => {
    const s = summarizeTracker(
      withStages(start, {}, [expense("foundation", 1e6)]),
      TODAY,
    );
    expect(s.fundingGap).toBe(0);
    expect(s.runwayMonths).toBeNull();
  });

  it("warns when spending passes the money recorded", () => {
    const s = summarizeTracker(
      withStages(start, { foundation: 90 }, [expense("foundation", 3e6)], 2e6),
      TODAY,
    );
    expect(s.alerts.some((a) => a.id === "overspent-funds")).toBe(true);
  });

  it("warns of the whole build heading over budget", () => {
    const s = summarizeTracker(
      withStages(start, { foundation: 50, walls: 50 }, [
        expense("foundation", 3e6),
        expense("walls", 2.25e6),
      ]),
      TODAY,
    );
    const alert = s.alerts.find((a) => a.id === "overrun")!;
    expect(s.overrun).toBe(3.5e6);
    expect(alert.severity).toBe("high");
  });
});

describe("records and proof", () => {
  it("takes unstaged spending from the contingency first", () => {
    const s = summarizeTracker(
      withStages(start, {}, [expense(null, 400_000)]),
      TODAY,
    );
    expect(s.unassignedSpent).toBe(400_000);
    expect(s.contingencyLeft).toBe(600_000);
    expect(s.forecast).toBe(11e6);
    expect(s.alerts.some((a) => a.id === "unassigned")).toBe(false);
  });

  it("asks for receipts when over a fifth of the money has none", () => {
    const s = summarizeTracker(
      withStages(start, { foundation: 30 }, [
        expense("foundation", 1e6, "2026-03-10", { receipt: null }),
        expense("foundation", 200_000),
      ]),
      TODAY,
    );
    expect(Math.round(s.unreceiptedShare * 100)).toBe(83);
    expect(s.alerts.some((a) => a.id === "receipts")).toBe(true);
  });

  it("flags expenses dated in the future", () => {
    const s = summarizeTracker(
      withStages(start, {}, [expense("foundation", 100, "2026-05-01")]),
      TODAY,
    );
    expect(s.alerts.find((a) => a.id === "future")?.title).toMatch(
      /1 expense is/,
    );
  });

  it("splits spending by kind", () => {
    const s = summarizeTracker(
      withStages(start, {}, [
        expense("walls", 500, TODAY, { kind: "labour" }),
        expense("walls", 700),
      ]),
      TODAY,
    );
    expect(s.byKind).toMatchObject({ labour: 500, material: 700 });
  });

  it("exports a spreadsheet in date order that a formula cannot hijack", () => {
    const tracker = withStages(start, {}, [
      expense("walls", 700, "2026-03-12", {
        description: '=HYPERLINK("x")',
        paidTo: "Musa, blocks",
      }),
      expense(null, 300, "2026-03-02", { receipt: null }),
    ]);
    const lines = trackerCsv(tracker).split("\n");
    expect(lines[0]).toBe(
      "Date,Stage,Description,Kind,Paid to,Method,Amount (NGN),Receipt",
    );
    expect(lines[1].startsWith("2026-03-02,No stage")).toBe(true);
    expect(lines[2]).toContain(`"'=HYPERLINK(""x"")"`);
    expect(lines[2]).toContain('"Musa, blocks"');
  });

  it("reads a stored tracker back, dropping broken rows and unsafe receipts", () => {
    const stored = JSON.parse(
      JSON.stringify(
        withStages(start, { foundation: 140 }, [expense("foundation", 100)]),
      ),
    );
    stored.expenses.push({ id: "bad", date: "yesterday", amount: 5 });
    stored.expenses.push({
      ...stored.expenses[0],
      id: "js",
      receipt: { name: "x", type: "", dataUrl: "javascript:alert(1)" },
    });
    const parsed = parseTracker(stored)!;
    expect(parsed.stages[0].progress).toBe(100);
    expect(parsed.expenses.map((e) => e.id)).toEqual([
      stored.expenses[0].id,
      "js",
    ]);
    expect(parsed.expenses[1].receipt).toEqual({ name: "x", type: "" });
    expect(parseTracker({ version: 2 })).toBeNull();
    expect(parseTracker(null)).toBeNull();
  });
});
