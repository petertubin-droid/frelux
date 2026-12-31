import { describe, expect, it } from "vitest";
import {
  auditQuote,
  contractorMessage,
  matchEstimateMaterial,
  sameUnit,
  upfrontShare,
  type AuditLineInput,
} from "../quote-audit";
import type { EstimateBaseline } from "../estimate-baseline";
import { readQuoteText } from "../quote-reader";
import { costKindOfText, stageOfText } from "../build-stages";

let n = 0;
const line = (
  description: string,
  quantity: number | null,
  unit: string,
  rate: number | null,
  amount: number | null,
  extra: Partial<AuditLineInput> = {},
): AuditLineInput => ({
  key: `k${++n}`,
  description,
  quantity,
  unit,
  rate,
  amount,
  raw: description,
  ...extra,
});

const baseline: EstimateBaseline = {
  version: 1,
  source: "build-to-roof",
  projectName: "Lekki bungalow",
  marketCode: "NG",
  currencyCode: "NGN",
  createdAt: "2026-03-01T00:00:00.000Z",
  floorAreaM2: 120,
  floors: 1,
  stages: [
    {
      stage: "foundation",
      label: "Foundation",
      materials: 3_000_000,
      labour: 1_000_000,
      total: 4_000_000,
    },
    {
      stage: "walls",
      label: "Walls",
      materials: 2_200_000,
      labour: 800_000,
      total: 3_000_000,
    },
    {
      stage: "roofing",
      label: "Roofing",
      materials: 2_400_000,
      labour: 600_000,
      total: 3_000_000,
    },
  ],
  materials: [
    {
      label: "Cement (50 kg bag)",
      unit: "bag",
      unitPrice: 9000,
      quantity: 600,
    },
    { label: "Iron rod 12mm", unit: "length", unitPrice: 7500, quantity: 200 },
    { label: "Iron rod 16mm", unit: "length", unitPrice: 12500, quantity: 80 },
  ],
  labourTotal: 2_400_000,
  materialsTotal: 7_600_000,
  contingency: 1_000_000,
  grandTotal: 11_000_000,
};

describe("does the quote add up?", () => {
  it("catches a line that charges more than its own quantity × rate, and the money involved", () => {
    const audit = auditQuote({
      lines: [line("Cement", 500, "bags", 9500, 5_250_000)],
    });
    const flag = audit.flags.find((f) => f.id.startsWith("maths-"))!;
    expect(flag.severity).toBe("high");
    expect(flag.amount).toBe(500_000);
    expect(audit.arithmeticExcess).toBe(500_000);
    expect(flag.question).toContain("4750000");
  });

  it("ignores rounding of less than half a percent", () => {
    const audit = auditQuote({
      lines: [line("Cement", 3, "bags", 9333.33, 28_000)],
    });
    expect(audit.flags.some((f) => f.id.startsWith("maths-"))).toBe(false);
  });

  it("catches a total that is more than the lines add up to", () => {
    const audit = auditQuote({
      lines: [
        line("Sand", 3, "trips", 85_000, null),
        line("Blocks", 2000, "pcs", 650, null),
      ],
      statedTotals: [{ label: "Total", amount: 2_000_000, kind: "total" }],
    });
    const flag = audit.flags.find((f) => f.id === "total")!;
    expect(audit.totals.charged).toBe(1_555_000);
    expect(flag.amount).toBe(445_000);
    expect(flag.severity).toBe("high");
    expect(audit.arithmeticExcess).toBe(445_000);
  });

  it("does not treat a sub-total as the quote's total", () => {
    const audit = auditQuote({
      lines: [line("Sand", 3, "trips", 85_000, null)],
      statedTotals: [{ label: "Sub-total", amount: 999, kind: "subtotal" }],
    });
    expect(audit.flags.some((f) => f.id === "total")).toBe(false);
  });

  it("finds an item charged twice", () => {
    const audit = auditQuote({
      lines: [
        line("Iron rods 12mm", 120, "lengths", 7800, null),
        line("12mm iron rods", 120, "lengths", 7800, null),
      ],
    });
    const flag = audit.flags.find((f) => f.id.startsWith("duplicate-"))!;
    expect(flag.amount).toBe(936_000);
    expect(flag.lineKeys).toHaveLength(2);
  });
});

describe("what the quote hides", () => {
  it("flags lump sums that make up much of the quote, asking for a breakdown", () => {
    const audit = auditQuote({
      lines: [
        line("Roofing complete", null, "lump sum", null, 3_000_000),
        line("Cement", 100, "bags", 9000, null),
      ],
    });
    const flag = audit.flags.find((f) => f.id === "lump-sums")!;
    expect(flag.severity).toBe("high");
    expect(flag.question).toMatch(/break down "Roofing complete"/);
  });

  it("flags lines that do not say what they are for", () => {
    const audit = auditQuote({
      lines: [
        line("Materials", null, "lump sum", null, 400_000),
        line("Cement", 400, "bags", 9000, null),
      ],
    });
    expect(audit.flags.some((f) => f.id === "vague")).toBe(true);
  });

  it("flags contingency and miscellaneous over 10% of the quote", () => {
    const audit = auditQuote({
      lines: [
        line("Miscellaneous", null, "lump sum", null, 300_000),
        line("Cement", 200, "bags", 9000, null),
      ],
    });
    expect(audit.flags.find((f) => f.id === "contingency")?.amount).toBe(
      300_000,
    );
  });

  it("asks for units on quantities that have none", () => {
    const audit = auditQuote({
      lines: [line("Granite", 2, "", 450_000, null)],
    });
    expect(audit.flags.find((f) => f.id === "units")?.severity).toBe("low");
  });
});

describe("payment terms", () => {
  it.each([
    [["50% deposit before we start"], 50],
    [["Mobilisation 30%, then 35% at lintel, 35% at roof"], 30],
    [["Full payment before work starts"], 100],
    [["Balance of 70% on completion"], null],
  ])("reads %j as %s%% upfront", (terms, percent) => {
    expect(upfrontShare(terms)?.percent ?? null).toBe(percent);
  });

  it("calls 50% upfront high risk and puts the money at stake on it", () => {
    const audit = auditQuote({
      lines: [line("Cement", 100, "bags", 9000, null)],
      paymentTerms: ["50% deposit before we start"],
    });
    const flag = audit.flags.find((f) => f.id === "upfront")!;
    expect(flag.severity).toBe("high");
    expect(flag.amount).toBe(450_000);
  });

  it("suggests stage payments when the quote says nothing about payment", () => {
    const audit = auditQuote({
      lines: [line("Cement", 100, "bags", 9000, null)],
    });
    expect(audit.flags.find((f) => f.id === "no-terms")?.severity).toBe("low");
  });
});

describe("is it fair against the estimate?", () => {
  it("matches a quote line to the estimate's own material by words and unit, respecting bar sizes", () => {
    expect(
      matchEstimateMaterial(
        { description: "Dangote cement 42.5R", unit: "bags" },
        baseline.materials,
      )?.label,
    ).toBe("Cement (50 kg bag)");
    expect(
      matchEstimateMaterial(
        { description: "16mm iron rods", unit: "lengths" },
        baseline.materials,
      )?.label,
    ).toBe("Iron rod 16mm");
    expect(
      matchEstimateMaterial(
        { description: "Cement", unit: "tonne" },
        baseline.materials,
      ),
    ).toBeNull();
  });

  it("treats bags/bag and pcs/nos as the same unit but never bags as tonnes", () => {
    expect(sameUnit("bags", "bag")).toBe(true);
    expect(sameUnit("pcs", "nos")).toBe(true);
    expect(sameUnit("bags", "tonne")).toBe(false);
    expect(sameUnit("", "")).toBe(false);
  });

  it("flags a rate well above the estimate with the overcharge in money", () => {
    const audit = auditQuote({
      lines: [line("Cement", 500, "bags", 12_600, null)],
      baseline,
    });
    const flag = audit.flags.find((f) => f.id.startsWith("rate-"))!;
    expect(flag.severity).toBe("high");
    expect(flag.amount).toBe(1_800_000);
    expect(audit.lines[0].reference?.source).toBe("estimate");
  });

  it("prefers the market price book over the estimate when the visitor matched one", () => {
    const audit = auditQuote({
      lines: [
        line("Cement", 500, "bags", 9500, null, {
          priceBook: { rate: 9400, unit: "bag", name: "Cement 50kg" },
        }),
      ],
      baseline,
    });
    expect(audit.lines[0].reference).toMatchObject({
      source: "price-book",
      rate: 9400,
    });
    expect(audit.lines[0].rateStatus).toBe("fair");
  });

  it("compares stage by stage and calls a stage 40% over 'very high'", () => {
    const audit = auditQuote({
      lines: [
        line(
          "Foundation excavation and concrete",
          null,
          "lump sum",
          null,
          5_600_000,
        ),
        line("Blockwork walls", null, "lump sum", null, 3_000_000),
        line("Roofing complete", null, "lump sum", null, 3_000_000),
      ],
      baseline,
    });
    const foundation = audit.stages.find((s) => s.stage === "foundation")!;
    expect(foundation.status).toBe("very_high");
    expect(audit.flags.find((f) => f.id === "stage-foundation")?.amount).toBe(
      1_600_000,
    );
  });

  it("compares only the stages the quote prices, so leaving out the roof is not called cheap", () => {
    const audit = auditQuote({
      lines: [
        line("Foundation works", null, "lump sum", null, 4_400_000),
        line("Blockwork", null, "lump sum", null, 3_300_000),
      ],
      baseline,
    });
    // 7m of the 10m in stages, with their share of the 11m total.
    expect(audit.overall?.estimated).toBe(7_700_000);
    expect(audit.overall?.status).toBe("fair");
    const missing = audit.flags.find((f) => f.id === "missing-roofing")!;
    expect(missing.question).toMatch(/roofing/i);
  });

  it("keeps finishes and plumbing out of the comparison and says how much was left out", () => {
    const audit = auditQuote({
      lines: [
        line("Foundation works", null, "lump sum", null, 4_000_000),
        line("Blockwork", null, "lump sum", null, 3_000_000),
        line(
          "Roof trusses and long span sheets",
          null,
          "lump sum",
          null,
          3_000_000,
        ),
        line("Floor tiles", 120, "m2", 8000, null),
        line("Plumbing works", null, "lump sum", null, 1_000_000),
      ],
      baseline,
    });
    expect(audit.overall?.outsideEstimate).toBe(1_960_000);
    expect(audit.stages.find((s) => s.stage === "finishes")?.status).toBe(
      "not_estimated",
    );
  });

  it("warns that a quote far below the estimate is a risk, not a bargain", () => {
    const audit = auditQuote({
      lines: [
        line("Complete building to roof", null, "lump sum", null, 6_000_000),
      ],
      baseline,
    });
    expect(audit.verdict.level).toBe("too_low");
    expect(audit.flags.find((f) => f.id === "too-low")?.severity).toBe("high");
  });

  it("calls a quote 30% over the estimate overpriced", () => {
    const audit = auditQuote({
      lines: [
        line("Foundation works", null, "lump sum", null, 5_200_000),
        line("Blockwork", null, "lump sum", null, 3_900_000),
        line("Roofing", null, "lump sum", null, 3_900_000),
      ],
      baseline,
      paymentTerms: ["20% deposit, balance by stage"],
    });
    expect(audit.verdict.level).toBe("overpriced");
    expect(audit.verdict.headline).toMatch(/18% above/);
  });

  it("flags labour well above the estimate's share", () => {
    const audit = auditQuote({
      lines: [
        line("Foundation labour", null, "lump sum", null, 3_000_000),
        line("Blockwork labour", null, "lump sum", null, 3_000_000),
        line("Roofing materials", null, "lump sum", null, 5_000_000),
      ],
      baseline,
    });
    expect(audit.flags.some((f) => f.id === "labour-share")).toBe(true);
  });
});

describe("the verdict and the message to the contractor", () => {
  it("says there is nothing to check for an empty quote", () => {
    expect(auditQuote({ lines: [] }).verdict.level).toBe("unclear");
  });

  it("does not call a quote fair when there is nothing to compare it with", () => {
    const audit = auditQuote({
      lines: [line("Cement", 10, "bags", 9000, 90_000)],
      paymentTerms: ["Pay by stage"],
    });
    expect(audit.verdict.level).toBe("unclear");
  });

  it("calls a quote fair when it is within 15% over the same work and adds up", () => {
    const audit = auditQuote({
      lines: [
        line("Foundation concrete", 40, "m3", 105_000, 4_200_000),
        line("Blockwork walls", 4000, "pcs", 775, 3_100_000),
        line("Roofing sheets", 400, "m2", 8000, 3_200_000),
        line("Cement", 100, "bags", 9200, 920_000),
      ],
      baseline,
      paymentTerms: ["20% deposit, then by stage"],
    });
    expect(audit.verdict.level).toBe("fair");
  });

  it("orders findings high first and writes a numbered, polite message with every question", () => {
    const audit = auditQuote({
      lines: [
        line("Cement", 500, "bags", 9500, 5_250_000),
        line("Materials", null, "lump sum", null, 800_000),
      ],
      paymentTerms: ["60% upfront"],
    });
    expect(audit.flags[0].severity).toBe("high");
    const message = contractorMessage(audit, {
      contractorName: "Emeka",
      projectName: "my bungalow",
    });
    expect(message.startsWith("Hello Emeka,")).toBe(true);
    expect(message).toContain("for my bungalow");
    audit.questions.forEach((question, i) =>
      expect(message).toContain(`${i + 1}. ${question}`),
    );
  });

  it("audits the WhatsApp quote end to end", () => {
    const read = readQuoteText(`500 bags cement @ 9,500 = 4,750,000
Sharp sand 3 tippers at 85k
Miscellaneous: 900,000
Total: 6,500,000
70% deposit before we start`);
    const audit = auditQuote({
      lines: read.lines,
      statedTotals: read.statedTotals,
      paymentTerms: read.paymentTerms,
      baseline,
    });
    const ids = audit.flags.map((f) => f.id);
    expect(ids).toEqual(
      expect.arrayContaining(["total", "upfront", "contingency"]),
    );
    expect(audit.flags.find((f) => f.id === "total")?.amount).toBe(595_000);
  });
});

describe("reading stage and kind from the words", () => {
  it.each([
    ["Excavation of foundation trench", "foundation"],
    ["9 inch sandcrete blocks", "walls"],
    ["Ring beam concrete", "structural_frame"],
    ["Roof beam and wall plate", "roofing"],
    ["Long span aluminium sheets", "roofing"],
    ["Decking formwork", "suspended_floors"],
    ["Hardcore filling and DPM", "ground_floor"],
    ["Site clearing and setting out", "site_preparation"],
    ["Floor tiles", "finishes"],
    ["Electrical wiring", "services"],
    ["Fence blocks", "external_works"],
    ["Supervision fee", "fees_and_overheads"],
    ["Cement", null],
    ["Complete building to roof level", null],
    ["Iron rods 12mm", null],
  ])("puts %s in %s", (text, stage) => {
    expect(stageOfText(text)).toBe(stage);
  });

  it.each([
    ["Bricklayer workmanship", "labour"],
    ["Concrete mixer hire", "plant"],
    ["Transport of sand", "fees"],
    ["Cement 50kg", "material"],
  ])("calls %s %s", (text, kind) => {
    expect(costKindOfText(text)).toBe(kind);
  });
});
