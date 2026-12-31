import { describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";
import {
  readQuoteFile,
  rowsFromPositioned,
  type PositionedText,
  type QuoteFileDeps,
} from "../quote-document";

/** Lays words out like a printed table: one row per line, columns at fixed x. */
const table = (
  rows: string[][],
  columns = [20, 260, 330, 390, 470],
): PositionedText[] =>
  rows.flatMap((row, r) =>
    row.flatMap((cell, c) => {
      let x = columns[c];
      return cell
        .split(" ")
        .filter(Boolean)
        .map((word) => {
          const item = {
            text: word,
            x,
            y: 100 + r * 18,
            w: word.length * 6,
            h: 10,
          };
          x += word.length * 6 + 3;
          return item;
        });
    }),
  );

const BOQ = [
  ["Description", "Qty", "Unit", "Rate", "Amount"],
  ["Excavation of foundation trench", "45", "m3", "6,000", "270,000"],
  ["Sandcrete blocks 9 inch", "2000", "pcs", "650", "1,300,000"],
  ["Grand Total", "", "", "", "1,570,000"],
];

const file = (name: string, type: string, body: BlobPart = "x") =>
  new File([body], name, { type });

const deps = (over: Partial<QuoteFileDeps> = {}): QuoteFileDeps => ({
  recognizer: async () => ({
    recognise: async () => ({
      words: table(BOQ).map((w) => ({
        text: w.text,
        confidence: 90,
        bbox: { x: w.x, y: w.y, w: w.w, h: w.h },
      })),
      widthPx: 800,
      heightPx: 600,
      confidence: 88,
    }),
  }),
  openPdf: async () => ({
    pages: 1,
    text: async () => table(BOQ),
    render: async () => new Blob(["png"]),
  }),
  ...over,
});

describe("laying out positioned words as table rows", () => {
  it("splits a printed table back into its columns", () => {
    expect(rowsFromPositioned(table(BOQ))).toEqual(
      BOQ.map((row) => row.filter(Boolean)),
    );
  });

  it("keeps a row together when words sit a little above or below each other", () => {
    const rows = rowsFromPositioned([
      { text: "Cement", x: 10, y: 100, w: 36, h: 10 },
      { text: "500", x: 200, y: 102, w: 18, h: 10 },
      { text: "Sand", x: 10, y: 120, w: 24, h: 10 },
    ]);
    expect(rows).toEqual([["Cement", "500"], ["Sand"]]);
  });

  it("returns nothing for an empty page", () => {
    expect(rowsFromPositioned([])).toEqual([]);
  });
});

describe("reading a quote file", () => {
  it("reads a typed PDF from its own text, without the text reader", async () => {
    const recognizer = vi.fn();
    const read = await readQuoteFile(
      file("quote.pdf", "application/pdf"),
      deps({ recognizer }),
    );
    expect(read.source).toBe("pdf");
    expect(read.lines.map((l) => l.description)).toEqual([
      "Excavation of foundation trench",
      "Sandcrete blocks 9 inch",
    ]);
    expect(read.statedTotals[0].amount).toBe(1_570_000);
    expect(recognizer).not.toHaveBeenCalled();
  });

  it("reads a scanned PDF page by page with the text reader and says so", async () => {
    const render = vi.fn(async () => new Blob(["png"]));
    const progress: string[] = [];
    const read = await readQuoteFile(
      file("scan.pdf", "application/pdf"),
      deps({
        openPdf: async () => ({ pages: 2, text: async () => [], render }),
        onProgress: (m) => progress.push(m),
      }),
    );
    expect(read.source).toBe("scanned-pdf");
    expect(render).toHaveBeenCalledTimes(2);
    expect(read.confidence).toBe(88);
    expect(progress).toContain("Reading page 2 of 2");
    expect(read.lines.length).toBe(4);
  });

  it("reads only the first six pages of a long scan and names the pages left out", async () => {
    const read = await readQuoteFile(
      file("long.pdf", "application/pdf"),
      deps({
        openPdf: async () => ({
          pages: 9,
          text: async () => [],
          render: async () => new Blob(["x"]),
        }),
      }),
    );
    expect(read.unread[read.unread.length - 1]).toMatch(
      /Pages 7 to 9 were not read/,
    );
  });

  it("reads a photo of a quote", async () => {
    const read = await readQuoteFile(file("quote.jpg", "image/jpeg"), deps());
    expect(read.source).toBe("photo");
    expect(read.lines[1]).toMatchObject({
      quantity: 2000,
      unit: "pcs",
      rate: 650,
      amount: 1_300_000,
    });
  });

  it("reads a CSV export", async () => {
    const read = await readQuoteFile(
      file(
        "q.csv",
        "text/csv",
        BOQ.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n"),
      ),
      deps(),
    );
    expect(read.source).toBe("spreadsheet");
    expect(read.lines).toHaveLength(2);
  });

  it("reads an Excel workbook", async () => {
    const cell = (ref: string, value: string) =>
      /^[\d.]+$/.test(value)
        ? `<c r="${ref}"><v>${value}</v></c>`
        : `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;
    const sheet = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${[
      ["Description", "Qty", "Unit", "Rate", "Amount"],
      ["Iron rod 12mm", "120", "lengths", "7800", "936000"],
    ]
      .map(
        (row, r) =>
          `<row r="${r + 1}">${row.map((v, c) => cell(`${"ABCDE"[c]}${r + 1}`, v)).join("")}</row>`,
      )
      .join("")}</sheetData></worksheet>`;
    const xlsx = zipSync({
      "xl/worksheets/sheet1.xml": new TextEncoder().encode(sheet),
    });
    const read = await readQuoteFile(
      file(
        "q.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        xlsx,
      ),
      deps(),
    );
    expect(read.lines[0]).toMatchObject({
      description: "Iron rod 12mm",
      quantity: 120,
      rate: 7800,
      amount: 936_000,
    });
  });

  it("reads a pasted-text file", async () => {
    const read = await readQuoteFile(
      file("q.txt", "text/plain", "500 bags cement @ 9,500\nTotal: 4,750,000"),
      deps(),
    );
    expect(read.lines[0].quantity).toBe(500);
    expect(read.statedTotals[0].amount).toBe(4_750_000);
  });

  it.each([
    [file("q.xls", "application/vnd.ms-excel"), /Save As/],
    [
      file(
        "q.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
      /can't be read/,
    ],
    [file("q.pdf", "application/pdf", ""), /empty/],
  ])(
    "explains what to do with a file it cannot read (%s)",
    async (f, message) => {
      await expect(readQuoteFile(f, deps())).rejects.toThrow(message);
    },
  );

  it("refuses a file over 20 MB", async () => {
    const big = file("big.pdf", "application/pdf");
    Object.defineProperty(big, "size", { value: 21 * 1024 * 1024 });
    await expect(readQuoteFile(big, deps())).rejects.toThrow(/20 MB/);
  });

  it("explains a password-protected PDF", async () => {
    await expect(
      readQuoteFile(
        file("q.pdf", "application/pdf"),
        deps({
          openPdf: async () => {
            throw new Error("No password given");
          },
        }),
      ),
    ).rejects.toThrow(/password protected/);
  });
});
