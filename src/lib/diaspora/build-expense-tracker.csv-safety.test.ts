import { describe, expect, it } from "vitest";
import {
  calculateBuildExpenseSummary,
  exportExpensesToCsv,
  type ExpenseDisbursement,
} from "@/lib/diaspora/build-expense-tracker";

const base: ExpenseDisbursement = {
  id: "exp-1",
  date: "2026-12-01",
  title: "Blocks",
  sponsorCurrency: "NGN",
  sponsorAmount: 1_000_000,
  localCurrency: "GHS",
  localAmount: 9_500,
  fxRate: 0.0095,
  boqCategory: "Masonry & Blockwork",
  vendorName: "Kumasi Blocks",
  paymentRail: "Direct Bank Transfer",
  receiptPhotos: [],
  status: "pending_receipt",
  notes: "",
};

describe("build expense ledger: small exchange rates", () => {
  it("keeps GHS/NGN 0.0095 instead of rounding it to 0.01", () => {
    const summary = calculateBuildExpenseSummary([base]);
    expect(summary.effectiveAverageFxRate).toBe(0.0095);
    const csv = exportExpensesToCsv([base], summary);
    expect(csv).toContain(",0.0095,");
    expect(csv).not.toContain(",0.01,");
  });

  it("still shows a naira rate to two decimals: 2,300,500 / 1,500 = 1533.67", () => {
    const summary = calculateBuildExpenseSummary([
      { ...base, sponsorAmount: 1000, localAmount: 1_500_000, fxRate: 1500 },
      {
        ...base,
        id: "exp-2",
        sponsorAmount: 500,
        localAmount: 800_500,
        fxRate: 1601,
      },
    ]);
    expect(summary.effectiveAverageFxRate).toBe(1533.67);
  });
});

describe("build expense ledger: audit CSV opened in a spreadsheet", () => {
  it("neutralises cells that a spreadsheet would run as formulas", () => {
    const csv = exportExpensesToCsv(
      [
        {
          ...base,
          title: '=HYPERLINK("http://x","pay")',
          vendorName: "+2348000000000",
          notes: "@SUM(A1)",
        },
      ],
      calculateBuildExpenseSummary([base]),
    );
    expect(csv).toContain(`"'=HYPERLINK(""http://x"",""pay"")"`);
    expect(csv).toContain(`"'+2348000000000"`);
    expect(csv).toContain(`"'@SUM(A1)"`);
    expect(csv).not.toMatch(/,"=/);
  });

  it("leaves ordinary text and quotes as they were", () => {
    const csv = exportExpensesToCsv(
      [{ ...base, title: 'Lintel "A" beams', vendorName: "Ama & Sons" }],
      calculateBuildExpenseSummary([base]),
    );
    expect(csv).toContain(`"Lintel ""A"" beams"`);
    expect(csv).toContain(`"Ama & Sons"`);
  });
});
