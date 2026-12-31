/**
 * Bringing a contractor's quote in from a file: a PDF (typed or scanned), a
 * photo of a handwritten or printed quote, a spreadsheet, or a text file.
 *
 * Everything is read in the visitor's own browser. A quote carries the
 * contractor's prices and often the owner's name and address; none of it is
 * sent anywhere to be read.
 *
 * The layout step (words with positions into table rows) is pure and tested;
 * pdfjs and the text reader are loaded only when a file of that kind arrives.
 */
import { parseCsvText, parseXlsxBuffer } from "@/lib/boq/spreadsheet-import";
import type { TextRecognizer } from "@/lib/plans/ocr/types";
import { readQuoteRows, readQuoteText, type ReadQuote } from "./quote-reader";

export interface PositionedText {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Words with positions into rows of cells. Words whose middles sit within
 * about half a line of each other are one row; a gap wider than about two
 * characters starts a new cell, which is how a printed table's columns come
 * apart again.
 */
export function rowsFromPositioned(items: PositionedText[]): string[][] {
  const words = items
    .map((item) => ({ ...item, text: item.text.replace(/\s+/g, " ").trim() }))
    .filter((item) => item.text);
  if (words.length === 0) return [];
  const heights = words
    .map((word) => word.h)
    .filter((h) => h > 0)
    .sort((a, b) => a - b);
  const lineHeight = heights.length
    ? heights[Math.floor(heights.length / 2)]
    : 10;
  const sorted = [...words].sort(
    (a, b) => a.y + a.h / 2 - (b.y + b.h / 2) || a.x - b.x,
  );
  const lines: PositionedText[][] = [];
  for (const word of sorted) {
    const middle = word.y + word.h / 2;
    const line = lines[lines.length - 1];
    if (line) {
      const lineMiddle =
        line.reduce((sum, w) => sum + w.y + w.h / 2, 0) / line.length;
      if (Math.abs(middle - lineMiddle) <= lineHeight * 0.55) {
        line.push(word);
        continue;
      }
    }
    lines.push([word]);
  }
  return lines.map((line) => {
    const ordered = [...line].sort((a, b) => a.x - b.x);
    const cells: string[] = [];
    let current = "";
    let end = -Infinity;
    for (const word of ordered) {
      const charWidth =
        word.text.length > 0 ? word.w / word.text.length : lineHeight * 0.5;
      const gap = word.x - end;
      if (current && gap > Math.max(charWidth * 2.2, lineHeight * 0.9)) {
        cells.push(current);
        current = word.text;
      } else current = current ? `${current} ${word.text}` : word.text;
      end = Math.max(end, word.x + word.w);
    }
    if (current) cells.push(current);
    return cells;
  });
}

export type QuoteSource =
  "text" | "spreadsheet" | "pdf" | "scanned-pdf" | "photo";

export interface ReadQuoteFile extends ReadQuote {
  source: QuoteSource;
  fileName: string;
  /** Pages read, for a PDF. */
  pages: number;
  /** Mean text-reader confidence 0-100, for a photo or scanned page. */
  confidence: number | null;
}

export const QUOTE_FILE_ACCEPT =
  ".pdf,.png,.jpg,.jpeg,.webp,.heic,.heif,.csv,.tsv,.txt,.xlsx,application/pdf,image/*,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const QUOTE_FILE_MAX_BYTES = 20 * 1024 * 1024;
/** A scanned PDF is read page by page by the text reader; past this it takes too long on a phone. */
export const SCANNED_PAGE_LIMIT = 6;

export interface QuoteFileDeps {
  /** Reads a photo or a rendered page. */
  recognizer: () => Promise<TextRecognizer>;
  /** Opens a PDF: its pages' positioned text, and a way to render a page to an image. */
  openPdf: (data: Uint8Array) => Promise<{
    pages: number;
    text: (page: number) => Promise<PositionedText[]>;
    render: (page: number) => Promise<Blob>;
  }>;
  onProgress?: (message: string) => void;
}

const kindOf = (
  file: File,
): "pdf" | "image" | "csv" | "xlsx" | "xls" | "text" | null => {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|heic|heif)$/.test(name))
    return "image";
  if (name.endsWith(".xlsx") || type.includes("spreadsheetml")) return "xlsx";
  if (name.endsWith(".xls") || type === "application/vnd.ms-excel")
    return "xls";
  if (
    /\.(csv|tsv)$/.test(name) ||
    type === "text/csv" ||
    type === "text/tab-separated-values"
  )
    return "csv";
  if (name.endsWith(".txt") || type.startsWith("text/")) return "text";
  return null;
};

async function ocrToQuote(
  images: Blob[],
  deps: QuoteFileDeps,
): Promise<{ read: ReadQuote; confidence: number }> {
  const recognizer = await deps.recognizer();
  const rows: string[][] = [];
  let confidence = 0;
  for (let index = 0; index < images.length; index += 1) {
    deps.onProgress?.(
      images.length > 1
        ? `Reading page ${index + 1} of ${images.length}`
        : "Reading the quote",
    );
    const page = await recognizer.recognise(images[index]);
    confidence += page.confidence;
    rows.push(
      ...rowsFromPositioned(
        page.words
          .filter((word) => word.confidence >= 30)
          .map((word) => ({ text: word.text, ...word.bbox })),
      ),
    );
  }
  return {
    read: readRows(rows),
    confidence: images.length ? confidence / images.length : 0,
  };
}

/**
 * Rows from a page are a table when most of them have three or more cells;
 * otherwise they are lines of a letter or a message, read as text.
 */
function readRows(rows: string[][]): ReadQuote {
  const tabular = rows.filter((row) => row.length >= 3).length;
  if (tabular >= Math.max(2, rows.length * 0.4)) {
    const table = readQuoteRows(rows);
    if (table.lines.length > 0) return table;
  }
  return readQuoteText(rows.map((row) => row.join("  ")).join("\n"));
}

/** Reads a quote file into lines, totals and payment terms. Throws a plain-language Error. */
export async function readQuoteFile(
  file: File,
  deps: QuoteFileDeps,
): Promise<ReadQuoteFile> {
  const kind = kindOf(file);
  if (!kind)
    throw new Error(
      "That file type can't be read. Upload a PDF, a photo, an Excel (.xlsx) or CSV file, or paste the quote's text.",
    );
  if (file.size > QUOTE_FILE_MAX_BYTES)
    throw new Error(
      "That file is larger than 20 MB. Upload a smaller copy, or a photo of each page.",
    );
  if (file.size === 0) throw new Error("That file is empty.");
  const base = {
    fileName: file.name,
    pages: 1,
    confidence: null as number | null,
  };

  if (kind === "xls")
    throw new Error(
      "Old Excel (.xls) files can't be read here. In Excel, choose Save As and pick .xlsx or CSV, then upload that.",
    );
  if (kind === "csv") {
    const read = readQuoteRows(parseCsvText(await file.text()));
    return { ...read, ...base, source: "spreadsheet" };
  }
  if (kind === "xlsx") {
    let rows: string[][];
    try {
      rows = parseXlsxBuffer(new Uint8Array(await file.arrayBuffer()));
    } catch {
      throw new Error(
        "That spreadsheet could not be opened. Check it opens in Excel, or save it as CSV and upload that.",
      );
    }
    return { ...readQuoteRows(rows), ...base, source: "spreadsheet" };
  }
  if (kind === "text")
    return { ...readQuoteText(await file.text()), ...base, source: "text" };
  if (kind === "image") {
    const { read, confidence } = await ocrToQuote([file], deps);
    return { ...read, ...base, source: "photo", confidence };
  }

  deps.onProgress?.("Opening the PDF");
  let pdf: Awaited<ReturnType<QuoteFileDeps["openPdf"]>>;
  try {
    pdf = await deps.openPdf(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/password/i.test(message))
      throw new Error(
        "This PDF is password protected, so it can't be read. Ask for an unlocked copy.",
      );
    throw new Error(
      "This PDF could not be opened. Try another copy, or upload a photo of each page.",
    );
  }
  const rows: string[][] = [];
  let characters = 0;
  for (let page = 1; page <= pdf.pages; page += 1) {
    const items = await pdf.text(page);
    characters += items.reduce((sum, item) => sum + item.text.trim().length, 0);
    // Pages are stacked so rows from page 2 never merge with page 1.
    rows.push(...rowsFromPositioned(items));
  }
  if (characters >= 20)
    return { ...readRows(rows), ...base, pages: pdf.pages, source: "pdf" };

  // A scanned PDF: pictures of pages, no text. Read each page's picture.
  const pages = Math.min(pdf.pages, SCANNED_PAGE_LIMIT);
  const images: Blob[] = [];
  for (let page = 1; page <= pages; page += 1) {
    deps.onProgress?.(`Preparing page ${page} of ${pages}`);
    images.push(await pdf.render(page));
  }
  const { read, confidence } = await ocrToQuote(images, deps);
  const skipped = pdf.pages - pages;
  return {
    ...read,
    unread:
      skipped > 0
        ? [
            ...read.unread,
            `Pages ${pages + 1} to ${pdf.pages} were not read: upload them separately.`,
          ]
        : read.unread,
    ...base,
    pages: pdf.pages,
    source: "scanned-pdf",
    confidence,
  };
}

/** The browser's own readers, loaded only when a file needs them. */
export const browserQuoteFileDeps = (
  onProgress?: (message: string) => void,
): QuoteFileDeps => ({
  onProgress,
  recognizer: async () => {
    const { createTesseractRecognizer } =
      await import("@/lib/plans/ocr/recognizer");
    return createTesseractRecognizer({
      onProgress: (progress) =>
        onProgress?.(
          progress < 0.5
            ? "Loading the text reader"
            : `Reading the quote (${Math.round(progress * 100)}%)`,
        ),
    });
  },
  openPdf: async (data) => {
    const pdfjs = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const doc = await pdfjs.getDocument({ data }).promise;
    return {
      pages: doc.numPages,
      text: async (number) => {
        const page = await doc.getPage(number);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        return (
          content.items as unknown as {
            str?: string;
            transform?: number[];
            width?: number;
            height?: number;
          }[]
        )
          .filter((item) => item.str && item.transform)
          .map((item) => {
            const [, , , scaleY, x, y] = item.transform!;
            const h = Math.abs(item.height || scaleY || 10);
            return {
              text: item.str!,
              x,
              y: viewport.height - y - h,
              w: item.width ?? item.str!.length * h * 0.5,
              h,
            };
          });
      },
      render: async (number) => {
        const page = await doc.getPage(number);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context)
          throw new Error("This browser can't draw the PDF page to read it.");
        await page.render({
          canvasContext: context,
          viewport,
          canvas,
        } as unknown as Parameters<typeof page.render>[0]).promise;
        return await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (blob) =>
              blob
                ? resolve(blob)
                : reject(
                    new Error("The page could not be prepared for reading."),
                  ),
            "image/png",
          ),
        );
      },
    };
  },
});
