import { describe, expect, it } from "vitest";
import { auditQuote } from "../quote-audit";
import {
  auditReportText,
  quoteBudgetFromAudit,
  whatsappLink,
} from "../audit-report";

const money = (n: number) => `₦${Math.round(n).toLocaleString("en-US")}`;
const line = (
  key: string,
  description: string,
  amount: number,
  extra = {},
) => ({
  key,
  description,
  quantity: null,
  unit: "",
  rate: null,
  amount,
  raw: description,
  ...extra,
});

describe("the quote check report", () => {
  const audit = auditQuote({
    lines: [
      line("a", "Foundation complete", 1_200_000),
      line("b", "Cement", 450_000, {
        quantity: 50,
        unit: "bags",
        rate: 9000,
        amount: 450_000,
      }),
    ],
    statedTotals: [{ label: "Total", amount: 1_800_000, kind: "total" }],
    paymentTerms: ["70% upfront"],
    money,
  });

  it("carries the verdict, totals, findings, questions and every line", () => {
    const text = auditReportText(audit, {
      money,
      projectName: "Ajah duplex",
      contractorName: "Emeka",
      sourceLabel: "quote.pdf (PDF)",
      date: new Date("2026-12-31T00:00:00Z"),
    });
    expect(text).toContain("Date: 2026-12-31");
    expect(text).toContain("Project: Ajah duplex");
    expect(text).toContain("Contractor: Emeka");
    expect(text).toContain("Quote: quote.pdf (PDF)");
    expect(text).toContain("Compared with: the market price book only");
    expect(text).toContain("Items add up to: ₦1,650,000");
    expect(text).toContain("Quote's own total: ₦1,800,000");
    expect(text).toMatch(/FINDINGS\n1\. \[/);
    expect(text).toContain("QUESTIONS FOR THE CONTRACTOR");
    expect(text).toContain("- Foundation complete: lump sum = ₦1,200,000");
    expect(text).toContain("- Cement: 50 bags @ ₦9,000 = ₦450,000");
  });

  it("budgets the quote by stage, keeping unstaged items and any padding in the total", () => {
    expect(quoteBudgetFromAudit(audit)).toEqual({
      budgets: { foundation: 1_200_000 },
      unassigned: 600_000,
    });
  });

  it("builds a WhatsApp link the owner sends to whoever they choose", () => {
    expect(whatsappLink("Hello & thanks?")).toBe(
      "https://wa.me/?text=Hello%20%26%20thanks%3F",
    );
  });
});
