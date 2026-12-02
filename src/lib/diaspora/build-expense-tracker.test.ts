import { describe, expect, it } from "vitest";
import {
  calculateBuildExpenseSummary,
  exportExpensesToCsv,
  INITIAL_DEMO_EXPENSES,
  DEFAULT_DIASPORA_BUDGET,
  type ExpenseDisbursement,
} from "./build-expense-tracker";

describe("calculateBuildExpenseSummary", () => {
  it("correctly aggregates disbursements, receipts, and variance", () => {
    const summary = calculateBuildExpenseSummary(
      INITIAL_DEMO_EXPENSES,
      DEFAULT_DIASPORA_BUDGET,
    );

    expect(summary.totalDisbursedSponsor).toBe(1600 + 5800 + 2100);
    expect(summary.totalDisbursedLocal).toBe(2400000 + 8700000 + 3150000);
    expect(summary.effectiveAverageFxRate).toBe(1500);

    // Initial expenses has 2 items with receipts (exp-001, exp-002) and 1 pending (exp-003)
    expect(summary.totalVerifiedWithReceiptsLocal).toBe(2400000 + 8700000);
    expect(summary.totalPendingReceiptsLocal).toBe(3150000);
    expect(summary.unreceiptedCount).toBe(1);

    // Substructure spent is 8,700,000 + 3,150,000 = 11,850,000 out of 12,000,000 budget
    const substructure = summary.categoryBreakdown.find(
      (c) => c.category === "Substructure & Foundation",
    );
    expect(substructure).toBeDefined();
    expect(substructure?.spentLocal).toBe(11850000);
    expect(substructure?.balanceLocal).toBe(150000);
    expect(substructure?.status).toBe("warning"); // > 85% used
  });

  it("identifies budget exceeded when spending crosses 100%", () => {
    const overExpenses: ExpenseDisbursement[] = [
      {
        id: "exp-over",
        date: "2026-10-01",
        title: "Excess Foundation Piling",
        sponsorCurrency: "USD",
        sponsorAmount: 10000,
        localCurrency: "NGN",
        localAmount: 15000000, // Budget is 12M
        fxRate: 1500,
        boqCategory: "Substructure & Foundation",
        vendorName: "Piling Experts Ltd",
        paymentRail: "Wire Transfer",
        receiptPhotos: [],
        status: "pending_receipt",
      },
    ];

    const summary = calculateBuildExpenseSummary(
      overExpenses,
      DEFAULT_DIASPORA_BUDGET,
    );
    const sub = summary.categoryBreakdown.find(
      (c) => c.category === "Substructure & Foundation",
    );
    expect(sub?.status).toBe("exceeded");
    expect(sub?.percentUsed).toBe(125);
    expect(sub?.balanceLocal).toBe(-3000000);
  });
});

describe("exportExpensesToCsv", () => {
  it("formats CSV correctly with headers and reconciliation summary", () => {
    const summary = calculateBuildExpenseSummary(
      INITIAL_DEMO_EXPENSES,
      DEFAULT_DIASPORA_BUDGET,
    );
    const csv = exportExpensesToCsv(INITIAL_DEMO_EXPENSES, summary);

    expect(csv).toContain("Date,Expense / Item,BOQ Category");
    expect(csv).toContain("SUMMARY RECONCILIATION");
    expect(csv).toContain("Total Budget (Local)");
    expect(csv).toContain("Lekki Central Building Materials Depot");
  });
});
