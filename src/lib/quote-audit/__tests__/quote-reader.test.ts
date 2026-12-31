import { describe, expect, it } from "vitest";
import {
  amountOfLine,
  currencyOfText,
  readNumber,
  readQuoteRows,
  readQuoteText,
} from "../quote-reader";

const WHATSAPP = `[12/03/2026, 10:15] Emeka Builder: Quote for 4 bedroom bungalow
1. 500 bags cement @ 9,500 = 4,750,000
2. Sharp sand 3 tippers at 85k
3. 2x4 timber 100 lengths @ 3500
Blocks (2,000 nos) — 1,100,000
Roofing labour: 850k
Miscellaneous: 500,000
Total: 8,000,000
50% deposit before we start, balance on completion`;

describe("reading a contractor's WhatsApp quote", () => {
  const read = readQuoteText(WHATSAPP);
  const by = (word: string) =>
    read.lines.find((line) => line.description.toLowerCase().includes(word))!;

  it("takes quantity, unit, rate and the stated amount from '500 bags cement @ 9,500 = 4,750,000'", () => {
    expect(by("cement")).toMatchObject({
      description: "cement",
      quantity: 500,
      unit: "bags",
      rate: 9500,
      amount: 4_750_000,
    });
  });

  it("reads 85k as 85,000 and keeps 'tippers' as the unit", () => {
    expect(by("sand")).toMatchObject({
      quantity: 3,
      unit: "tippers",
      rate: 85_000,
      amount: null,
    });
  });

  it("does not mistake a timber size (2x4) for the quantity", () => {
    expect(by("timber")).toMatchObject({
      description: "2x4 timber",
      quantity: 100,
      unit: "lengths",
      rate: 3500,
    });
  });

  it("reads a count in brackets with a line amount", () => {
    expect(by("blocks")).toMatchObject({
      quantity: 2000,
      unit: "nos",
      rate: null,
      amount: 1_100_000,
    });
  });

  it("keeps a priced line with no quantity as a lump sum", () => {
    expect(by("roofing labour")).toMatchObject({
      quantity: null,
      unit: "lump sum",
      amount: 850_000,
    });
  });

  it("keeps the Total as the contractor's claimed total, not as an item", () => {
    expect(read.statedTotals).toEqual([
      { label: "Total", amount: 8_000_000, kind: "total" },
    ]);
    expect(read.lines.some((line) => /total/i.test(line.description))).toBe(
      false,
    );
  });

  it("sets the payment terms apart", () => {
    expect(read.paymentTerms).toEqual([
      "50% deposit before we start, balance on completion",
    ]);
  });

  it("strips the WhatsApp sender prefix and reports the title line as unread", () => {
    expect(read.unread).toEqual(["Quote for 4 bedroom bungalow"]);
  });
});

describe("reading a tabular BOQ", () => {
  it("follows the header row, using the description column rather than the item number", () => {
    const read = readQuoteText(
      [
        "Item\tDescription\tQty\tUnit\tRate\tAmount",
        "1\tExcavation of foundation trench\t45\tm3\t6,000\t270,000",
        "2\tIron rod 12mm\t120\tlengths\t7,800\t936,000",
        "\tSub-total\t\t\t\t1,206,000",
        "\tGrand Total\t\t\t\t1,206,000",
      ].join("\n"),
    );
    expect(
      read.lines.map((l) => [
        l.description,
        l.quantity,
        l.unit,
        l.rate,
        l.amount,
      ]),
    ).toEqual([
      ["Excavation of foundation trench", 45, "m3", 6000, 270_000],
      ["Iron rod 12mm", 120, "lengths", 7800, 936_000],
    ]);
    expect(read.statedTotals.map((t) => t.kind)).toEqual(["subtotal", "total"]);
  });

  it("reads spreadsheet rows with the header in a different order", () => {
    const read = readQuoteRows([
      ["Particulars", "Amount", "Rate", "Unit", "Quantity"],
      ["Sandcrete blocks 9 inch", "1,300,000", "650", "pcs", "2000"],
      ["", "", "", "", ""],
      ["Total", "1,300,000", "", "", ""],
    ]);
    expect(read.lines).toHaveLength(1);
    expect(read.lines[0]).toMatchObject({
      description: "Sandcrete blocks 9 inch",
      quantity: 2000,
      unit: "pcs",
      rate: 650,
      amount: 1_300_000,
    });
    expect(read.statedTotals[0].amount).toBe(1_300_000);
  });

  it("reads rows without a header by the shape of their numbers", () => {
    const read = readQuoteRows([
      ["1", "Granite 3/4", "2", "trips", "450,000", "900,000"],
      ["Plumbing works", "1,200,000"],
    ]);
    expect(read.lines[0]).toMatchObject({
      description: "Granite 3/4",
      quantity: 2,
      unit: "trips",
      rate: 450_000,
      amount: 900_000,
    });
    expect(read.lines[1]).toMatchObject({
      description: "Plumbing works",
      quantity: null,
      amount: 1_200_000,
    });
  });
});

describe("numbers and currency", () => {
  it.each([
    ["1,250,000", 1_250_000],
    ["₦85k", 85_000],
    ["N 9,500.00", 9500],
    ["1.4m", 1_400_000],
    ["NGN 12,000", 12_000],
    ["twelve", null],
    ["12mm", null],
  ])("reads %s as %s", (text, value) => {
    expect(readNumber(text)).toBe(value);
  });

  it("knows the currency a quote is written in", () => {
    expect(currencyOfText("Total ₦4,500,000")).toBe("NGN");
    expect(currencyOfText("GHS 20,000")).toBe("GHS");
    expect(currencyOfText("£12,000")).toBe("GBP");
    expect(currencyOfText("12,000")).toBeNull();
  });

  it("charges the stated amount when there is one, else quantity × rate", () => {
    expect(amountOfLine({ quantity: 10, rate: 100, amount: 1500 })).toBe(1500);
    expect(amountOfLine({ quantity: 10, rate: 100, amount: null })).toBe(1000);
    expect(amountOfLine({ quantity: null, rate: 700, amount: null })).toBe(700);
    expect(amountOfLine({ quantity: null, rate: null, amount: null })).toBe(0);
  });
});
