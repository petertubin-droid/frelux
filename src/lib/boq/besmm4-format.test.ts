import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  assembleStandardBoq,
  exportBoqToCsv,
  exportBoqToPrintHtml,
} from "@/lib/finance/boq-standard";
import {
  BESMM4_SECTION_ORDER,
  BESMM4_STORAGE_KEY,
  formatAsBesmm4Qs,
  readBesmm4Preference,
  writeBesmm4Preference,
} from "./besmm4-format";

function sampleDoc(currency = "NGN") {
  return assembleStandardBoq({
    metadata: {
      title: "3BR Duplex",
      projectRef: "FLX-TEST-01",
      clientName: "Test Client",
      contractorName: "Test Contractor",
      location: "Lagos",
      marketCode: currency === "GBP" ? "GB" : currency === "USD" ? "US" : "NG",
      currency,
      preparedBy: "QS",
      date: "2026-12-01",
      revision: "Rev 1",
      standard: "NRM2",
    },
    commercials: {
      preliminariesPercent: 0,
      overheadProfitPercent: 0,
      contingencyPercent: 5,
      retentionPercent: 0,
      taxResult: {
        amount: 1000,
        ratePercent: 7.5,
        category: "VAT",
      } as never,
    },
    sections: [
      {
        code: "1",
        title: "Masonry",
        subSections: [
          {
            code: "01",
            title: "Walls",
            items: [
              {
                itemNumber: "1.1",
                description: "225 mm sandcrete hollow blockwork",
                quantity: 100,
                unit: "m2",
                materialRate: 8500,
                laborRate: 1500,
                plantRate: 0,
                standardCode: "NRM2-14",
              },
            ],
          },
        ],
      },
      {
        code: "2",
        title: "Substructure",
        subSections: [
          {
            code: "01",
            title: "Concrete",
            items: [
              {
                itemNumber: "2.1",
                description: "In situ concrete grade C25 strip footing",
                quantity: 10,
                unit: "m3",
                materialRate: 90000,
                laborRate: 10000,
                plantRate: 2000,
                standardCode: "NRM2-11",
              },
              {
                itemNumber: "2.2",
                description: "Excavate foundation trench",
                quantity: 25,
                unit: "m3",
                materialRate: 0,
                laborRate: 3000,
                plantRate: 1000,
                standardCode: "NRM2-5",
              },
            ],
          },
        ],
      },
    ],
  } as never);
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("besmm4-format", () => {
  it("re-groups items into canonical BESMM4 A-V order with sequential codes without mutating input", () => {
    const original = sampleDoc("NGN");
    const snapshot = JSON.stringify(original);

    const formatted = formatAsBesmm4Qs(original);

    expect(formatted.metadata.standard).toBe("BESMM4");
    expect(JSON.stringify(original)).toBe(snapshot);

    const ranks = formatted.sections.map((s) =>
      BESMM4_SECTION_ORDER.indexOf(s.code),
    );
    for (let i = 1; i < ranks.length; i += 1) {
      expect(ranks[i]).toBeGreaterThanOrEqual(ranks[i - 1]);
    }

    for (const section of formatted.sections) {
      section.subSections[0].items.forEach((item, idx) => {
        expect(item.itemNumber).toBe(`${section.code}.${101 + idx}`);
        expect(item.standardCode).toBe(`BESMM4-${section.code}.${101 + idx}`);
      });
    }
  });

  it("preserves exact quantities, rates, and summary totals across currencies and exporters", () => {
    for (const currency of ["NGN", "GBP", "USD", "EUR", "CAD"]) {
      const original = sampleDoc(currency);
      const formatted = formatAsBesmm4Qs(original);

      expect(formatted.metadata.currency).toBe(currency);
      expect(formatted.summary).toEqual(original.summary);

      const originalTotal = original.sections
        .flatMap((s) => s.subSections)
        .flatMap((ss) => ss.items)
        .reduce((sum, item) => sum + item.totalCost, 0);
      const formattedTotal = formatted.sections
        .flatMap((s) => s.subSections)
        .flatMap((ss) => ss.items)
        .reduce((sum, item) => sum + item.totalCost, 0);
      expect(formattedTotal).toBe(originalTotal);

      const csv = exportBoqToCsv(formatted);
      expect(csv).toContain("Standard,BESMM4");
      expect(csv).toContain("E.101");
      expect(csv).toContain("F.101");
      expect(csv).toContain("J.101");
      const html = exportBoqToPrintHtml(formatted);
      expect(html).toContain("BESMM4");
    }
  });

  it("persists BESMM4 preference safely and handles denied storage", () => {
    expect(readBesmm4Preference()).toBe(false);
    writeBesmm4Preference(true);
    expect(localStorage.getItem(BESMM4_STORAGE_KEY)).toBe("1");
    expect(readBesmm4Preference()).toBe(true);
    writeBesmm4Preference(false);
    expect(readBesmm4Preference()).toBe(false);

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(readBesmm4Preference()).toBe(false);
    expect(() => writeBesmm4Preference(true)).not.toThrow();
  });
});
