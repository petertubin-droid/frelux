/**
 * Reading a contractor's quote, however it arrived: typed or pasted text, a
 * WhatsApp message, a spreadsheet's rows, or the text of a PDF or a photo.
 *
 * The reader keeps what the quote SAYS, not what it should say: the amount a
 * line states is kept apart from quantity x rate, and a "Total" line is kept
 * as the total the contractor claims rather than read as one more item, so
 * the audit can show where the two disagree.
 *
 * PURE module: no I/O.
 */
import { parseQuotedNumber } from "@/lib/estimation/whatsapp-quote-parser";

export interface ReadQuoteLine {
  /** Stable key for the UI. */
  key: string;
  description: string;
  /** Quantity the quote states, null when it gives none (a lump sum). */
  quantity: number | null;
  unit: string;
  /** Rate per unit the quote states, null when it gives none. */
  rate: number | null;
  /** Amount the quote states for the line, null when it gives none. */
  amount: number | null;
  /** The text the line was read from. */
  raw: string;
}

export interface StatedTotal {
  label: string;
  amount: number;
  /** A sub-total covers part of the quote; a grand total all of it. */
  kind: "subtotal" | "total";
}

export interface ReadQuote {
  lines: ReadQuoteLine[];
  statedTotals: StatedTotal[];
  /** Lines about payment: deposits, advances, stage payments. */
  paymentTerms: string[];
  /** Currency the quote shows, when it shows one. */
  currency: string | null;
  /** Lines that carry text but no price the reader could take. */
  unread: string[];
}

const TOTAL_WORDS =
  /^\s*(grand\s*total|total\s*(cost|amount|sum|price|quote|quotation)?|overall\s*total|net\s*total|sum\s*total|amount\s*due|balance\s*due)\b/i;
const SUBTOTAL_WORDS =
  /^\s*(sub[\s-]*total|section\s*total|page\s*total|carried\s*(forward|to))/i;
const PAYMENT_WORDS =
  /\b(deposit|advance|upfront|up-front|mobili[sz]ation\s*(fee|payment)?|initial payment|first payment|before (work|we) (start|begin)|payment (terms?|schedule|plan)|pay(able)?\s+\d+\s*%|\d+\s*%\s*(deposit|advance|upfront|before|on|at|payment|balance)|balance (on|at|after)|full payment|100\s*%)\b/i;
const HEADER_WORDS =
  /^(s\/?n|item|no\.?|description|details?|qty|quantity|unit|rate|price|amount|total|cost|remarks?)$/i;

const CURRENCY_CODES =
  /\b(NGN|USD|GBP|EUR|CAD|AUD|ZAR|KES|GHS|INR|AED|SAR|XOF|XAF|UGX|TZS|RWF|ZMW|EGP|MAD)\b/;

export function currencyOfText(text: string): string | null {
  const code = text.match(CURRENCY_CODES)?.[1];
  if (code) return code;
  if (/₦|\bN\s?\d{1,3}(,\d{3})+/.test(text)) return "NGN";
  if (/GH₵|₵/.test(text)) return "GHS";
  if (/\bKSh\b/i.test(text)) return "KES";
  if (/£/.test(text)) return "GBP";
  if (/€/.test(text)) return "EUR";
  if (/\$/.test(text)) return "USD";
  return null;
}

/** A money or quantity figure, or null. Accepts 1,250,000 / ₦85k / 1.4m / N 9,500.00. */
export function readNumber(text: string | undefined | null): number | null {
  if (text === undefined || text === null) return null;
  const trimmed = String(text)
    .trim()
    .replace(/^(?:NGN|GHS|KES|ZAR|USD|GBP|EUR|KSh|GH₵|[₦$£€₵N])\s*/i, "")
    .replace(/\s*(?:NGN|naira)$/i, "");
  if (!/^[\d.,]+\s*[kKmM]?$/.test(trimmed.replace(/\s/g, ""))) return null;
  const value = parseQuotedNumber(trimmed.replace(/\s/g, ""));
  return value !== null && Number.isFinite(value) ? value : null;
}

const cleanUnit = (unit: string) =>
  unit
    .trim()
    .replace(/^[([]|[)\]]$/g, "")
    .toLowerCase();

let counter = 0;
const nextKey = () => {
  counter += 1;
  return `ql-${counter}-${Math.random().toString(36).slice(2, 7)}`;
};

type Column = "description" | "quantity" | "unit" | "rate" | "amount" | "item";

function headerColumns(row: string[]): Partial<Record<Column, number>> | null {
  const found: Partial<Record<Column, number>> = {};
  row.forEach((cell, index) => {
    const text = cell.trim().toLowerCase();
    if (!text) return;
    if (
      /^(description|item description|details?|particulars|work|materials?|scope|description of (work|items?))$/.test(
        text,
      )
    )
      found.description = index;
    else if (/^items?$/.test(text)) found.item ??= index;
    else if (/^(qty|qnty|quantity|no\.? of|number)$/.test(text))
      found.quantity ??= index;
    else if (/^(unit|units|uom|unit of measure)$/.test(text))
      found.unit ??= index;
    else if (
      /^(rate|unit (rate|price|cost)|price|cost per unit|price per unit)/.test(
        text,
      )
    )
      found.rate ??= index;
    else if (
      /^(amount|total|line total|total (cost|price|amount)|cost|sum)/.test(text)
    )
      found.amount ??= index;
  });
  // "Item" is the description only when nothing else is.
  if (found.description === undefined && found.item !== undefined)
    found.description = found.item;
  const priced = found.rate !== undefined || found.amount !== undefined;
  return found.description !== undefined && priced ? found : null;
}

function isPaymentLine(text: string) {
  return PAYMENT_WORDS.test(text);
}

function totalOf(
  description: string,
  amount: number | null,
): StatedTotal | null {
  if (amount === null || amount <= 0) return null;
  if (SUBTOTAL_WORDS.test(description))
    return { label: description.trim(), amount, kind: "subtotal" };
  if (TOTAL_WORDS.test(description))
    return { label: description.trim(), amount, kind: "total" };
  return null;
}

/**
 * Rows of a table: a spreadsheet, a CSV, or the cells of a PDF line. A header
 * row names the columns when there is one; otherwise each row is read by the
 * shape of its numbers.
 */
export function readQuoteRows(rows: string[][]): ReadQuote {
  const lines: ReadQuoteLine[] = [];
  const statedTotals: StatedTotal[] = [];
  const paymentTerms: string[] = [];
  const unread: string[] = [];
  let columns: Partial<Record<Column, number>> | null = null;
  let currency: string | null = null;

  for (const rawRow of rows) {
    const row = rawRow.map((cell) => String(cell ?? "").trim());
    const joined = row.filter(Boolean).join(" ");
    if (!joined) continue;
    currency ??= currencyOfText(joined);
    const header = headerColumns(row);
    if (header) {
      columns = header;
      continue;
    }
    if (row.every((cell) => !cell || HEADER_WORDS.test(cell))) continue;

    // A row with fewer cells than the header has lost its blank cells (a PDF
    // or a photo keeps no empty columns), so its cells no longer sit under
    // their headings: read it by the shape of its numbers instead.
    const width = columns
      ? Math.max(...Object.values(columns).map((index) => index ?? 0)) + 1
      : 0;
    if (columns && row.length >= width) {
      const cell = (column: Column) =>
        columns && columns[column] !== undefined
          ? (row[columns[column]!] ?? "")
          : "";
      let description = cell("description");
      if (!description) {
        // Some quotes put the item number in its own column and the words
        // in the next: take the longest non-numeric cell.
        description =
          row
            .filter((value) => value && readNumber(value) === null)
            .sort((a, b) => b.length - a.length)[0] ?? "";
      }
      const quantity = readNumber(cell("quantity"));
      const rate = readNumber(cell("rate"));
      const amount = readNumber(cell("amount"));
      const unit = cleanUnit(cell("unit"));
      const total = totalOf(description || joined, amount ?? rate);
      if (total) {
        statedTotals.push(total);
        continue;
      }
      if (isPaymentLine(joined) && rate === null && quantity === null) {
        paymentTerms.push(joined);
        continue;
      }
      if (!description || (rate === null && amount === null)) {
        if (isPaymentLine(joined)) paymentTerms.push(joined);
        else if (description && !/^[\d\s.]+$/.test(description))
          unread.push(joined);
        continue;
      }
      lines.push({
        key: nextKey(),
        description,
        quantity: quantity !== null && quantity > 0 ? quantity : null,
        unit,
        rate: rate !== null && rate > 0 ? rate : null,
        amount: amount !== null && amount > 0 ? amount : null,
        raw: joined,
      });
      continue;
    }

    const read = readCellsByShape(row);
    if (read === "total") continue;
    if (read) {
      const total = totalOf(read.description, read.amount ?? read.rate);
      if (total) statedTotals.push(total);
      else if (isPaymentLine(read.description) && read.quantity === null)
        paymentTerms.push(joined);
      else lines.push({ ...read, key: nextKey(), raw: joined });
    } else if (isPaymentLine(joined)) paymentTerms.push(joined);
    else unread.push(joined);
  }
  return { lines, statedTotals, paymentTerms, currency, unread };
}

/** One row with no header to go by: words, then numbers, maybe a unit. */
function readCellsByShape(
  row: string[],
): Omit<ReadQuoteLine, "key" | "raw"> | "total" | null {
  const cells = row.filter(Boolean);
  const words: string[] = [];
  const numbers: number[] = [];
  let unit = "";
  cells.forEach((cell, index) => {
    const value = readNumber(cell);
    if (value !== null) {
      // A leading small integer is an item number, not a quantity.
      if (index === 0 && /^\d{1,3}\.?$/.test(cell) && cells.length > 2) return;
      numbers.push(value);
    } else if (
      /^[a-z.²³0-9/ ]{1,12}$/i.test(cell) &&
      words.length > 0 &&
      numbers.length > 0
    )
      unit = cleanUnit(cell);
    else if (
      /^(bags?|tons?|tonnes?|m2|m²|m3|m³|m|lm|nos?|pcs|pieces?|lengths?|trips?|loads?|tippers?|sheets?|bundles?|ls|lump ?sum|sum|lot|item|days?|drums?|litres?|kg|pairs?|sets?|rolls?|units?|pts?|points?|sqm|cum)$/i.test(
        cell,
      )
    )
      unit = cleanUnit(cell);
    else words.push(cell);
  });
  const description = words.join(" ").trim();
  if (!description || numbers.length === 0) return null;
  if (numbers.length === 1)
    return {
      description,
      quantity: null,
      unit: unit || "lump sum",
      rate: null,
      amount: numbers[0],
    };
  if (numbers.length === 2) {
    const [quantity, second] = numbers;
    return { description, quantity, unit, rate: second, amount: null };
  }
  const [quantity, rate, amount] = numbers.slice(-3);
  return { description, quantity, unit, rate, amount };
}

const UNIT_WORD =
  "bags?|tons?|tonnes?|m2|m²|m3|m³|sqm|cum|lm|m|nos?|pcs|pieces?|lengths?|trips?|loads?|tippers?|trailers?|sheets?|bundles?|drums?|litres?|liters?|kg|pairs?|sets?|rolls?|points?|days?|units?|blocks?|bricks?|lorr(?:y|ies)|trucks?|cartons?|packets?|gallons?|tins?|coils?|planks?";

/**
 * "500 bags cement @ 9,500 = 4,750,000", "Sharp sand 3 tippers at 85k",
 * "2x4 timber 100 lengths @ 3500", "Iron rod 12mm x 120 lengths @ 7,800".
 * The quantity is the number before a unit word; failing that, the one
 * number on the left that is not a size (12mm, 2x4, 6 inch).
 */
function readRateLine(line: string): Omit<ReadQuoteLine, "key" | "raw"> | null {
  const split = line.match(
    /^(.*\S)\s*(?:@|\bat\b|\bper\b|×|\bx\b)\s*([₦$£€N]?\s?[\d.,]+\s?[kKmM]?)\s*(?:(?:\/|per|each|a)\s*[a-zA-Z²³]+)?\s*(?:(?:=|total|is|:|-|—|–)\s*([₦$£€N]?\s?[\d.,]+\s?[kKmM]?))?\s*(?:naira)?\.?$/i,
  );
  if (!split) return null;
  const rate = readNumber(split[2]);
  if (rate === null || rate <= 0) return null;
  let left = split[1].replace(/\s*(?:x|×)\s*$/i, "");
  let quantity: number | null = null;
  let unit = "";
  const counted = left.match(
    new RegExp(
      `(^|[\\s(])([\\d,]+(?:\\.\\d+)?)\\s*(${UNIT_WORD})\\b\\.?\\)?`,
      "i",
    ),
  );
  if (counted) {
    quantity = readNumber(counted[2]);
    unit = cleanUnit(counted[3]);
    left = left.replace(counted[0], counted[1] + " ");
  } else {
    // Strip sizes, then take a lone number.
    const sizes =
      /\b\d+(?:\.\d+)?\s*(?:mm|cm|inch(?:es)?|in|"|ft|kg)\b|\b\d+\s*[x×]\s*\d+\b|\b\d+(?:\.\d+)?\s*[a-z]?r\b/gi;
    const stripped = left.replace(sizes, " ");
    const lone = stripped.match(/(^|\s)([\d,]+(?:\.\d+)?)(\s|$)/);
    if (lone) {
      quantity = readNumber(lone[2]);
      left = left.replace(
        new RegExp(`(^|\\s)${lone[2].replace(/[.,]/g, "\\$&")}(\\s|$)`),
        " ",
      );
    }
  }
  if (quantity === null || quantity <= 0) return null;
  const description = left
    .replace(/\s+/g, " ")
    .replace(/^[\s,:\-–—]+|[\s,:\-–—]+$/g, "")
    .trim();
  return {
    description: description || unit,
    quantity,
    unit,
    rate,
    amount: split[3] ? readNumber(split[3]) : null,
  };
}

/** Splits a line of free text into table cells: tabs, pipes, or runs of spaces. */
function cellsOfLine(line: string): string[] {
  if (/\t|\|/.test(line)) return line.split(/\t|\|/).map((cell) => cell.trim());
  if (/ {2,}/.test(line)) return line.split(/ {2,}/).map((cell) => cell.trim());
  return [];
}

const WHATSAPP_PREFIX = [
  /^\[[\d/,.\s:]+(?:am|pm)?\]\s*[^:]+:\s*/i,
  /^[\d/,.\s:]+(?:am|pm)?\s*-\s*[^:]+:\s*/i,
];

/**
 * Free text: a pasted message, a typed list, or the text read from a PDF or
 * a photo. Each line is read as a table row when it has cells, otherwise by
 * its words ("500 bags cement @ 9,500 = 4,750,000", "Roofing labour: 850k").
 */
export function readQuoteText(text: string): ReadQuote {
  const rawLines = text
    .split(/\r?\n/)
    .map((line) => {
      let cleaned = line.trim();
      for (const prefix of WHATSAPP_PREFIX)
        cleaned = cleaned.replace(prefix, "");
      return cleaned;
    })
    .filter(Boolean);
  const tableRows = rawLines.map(cellsOfLine);
  const tabular = tableRows.filter((cells) => cells.length >= 3).length;
  if (tabular >= Math.max(2, rawLines.length * 0.5)) {
    const read = readQuoteRows(
      rawLines.map((line, i) => (tableRows[i].length ? tableRows[i] : [line])),
    );
    return { ...read, currency: read.currency ?? currencyOfText(text) };
  }

  const lines: ReadQuoteLine[] = [];
  const statedTotals: StatedTotal[] = [];
  const paymentTerms: string[] = [];
  const unread: string[] = [];
  for (const original of rawLines) {
    const line = original.replace(/^(\d{1,3}[.)]|-|\*|•)\s+/, "").trim();
    if (line.length < 3) continue;

    // "500 bags cement @ 9,500 = 4,750,000", "Sharp sand 3 tippers at 85k"
    const at = readRateLine(line);
    if (at) {
      lines.push({ ...at, key: nextKey(), raw: original });
      continue;
    }

    // "Roofing labour: 850,000", "Total - ₦12.5m", "Blocks (2,000 nos) — 1,100,000"
    const priced = line.match(
      /^(.*?)\s*[:=\-—–]\s*([₦$£€N]?\s?[\d.,]+\s?[kKmM]?)\s*(?:naira)?\s*$/i,
    );
    if (priced) {
      const description = priced[1].trim();
      const amount = readNumber(priced[2]);
      if (description && amount !== null && amount > 0) {
        const total = totalOf(description, amount);
        if (total) {
          statedTotals.push(total);
          continue;
        }
        if (isPaymentLine(description)) {
          paymentTerms.push(original);
          continue;
        }
        const counted = description.match(
          /\(?\s*([\d,]+(?:\.\d+)?)\s*(bags?|tons?|tonnes?|m2|m²|m3|m³|nos?|pcs|pieces?|lengths?|trips?|loads?|tippers?|sheets?|bundles?|drums?|litres?|kg|pairs?|sets?|rolls?|points?|days?)\b\s*\)?/i,
        );
        const quantity = counted ? readNumber(counted[1]) : null;
        lines.push({
          key: nextKey(),
          description: counted
            ? description
                .replace(counted[0], " ")
                .replace(/\s+/g, " ")
                .trim() || description
            : description,
          quantity: quantity !== null && quantity > 0 ? quantity : null,
          unit: counted ? cleanUnit(counted[2]) : "lump sum",
          rate: null,
          amount,
          raw: original,
        });
        continue;
      }
    }

    if (isPaymentLine(line)) paymentTerms.push(original);
    else if (/\d/.test(line) || line.length > 12) unread.push(original);
  }
  return {
    lines,
    statedTotals,
    paymentTerms,
    currency: currencyOfText(text),
    unread,
  };
}

/** The amount a line charges: what it states, else quantity x rate. */
export function amountOfLine(
  line: Pick<ReadQuoteLine, "quantity" | "rate" | "amount">,
): number {
  if (line.amount !== null && line.amount > 0) return line.amount;
  if (line.quantity !== null && line.rate !== null)
    return line.quantity * line.rate;
  if (line.rate !== null && line.quantity === null) return line.rate;
  return 0;
}
