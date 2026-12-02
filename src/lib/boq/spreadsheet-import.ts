/**
 * Spreadsheet (Excel .xlsx and CSV) to BOQ Studio importer.
 *
 * Parses external Bills of Quantities and material schedules without external heavy dependencies.
 * Uses lightweight `fflate` unzipSync for XLSX and robust CSV/TSV parser.
 */

import { unzipSync } from "fflate";
import type { ImportedLine } from "./imports";
import { inferSectionFromDescription } from "./imports";

export interface ParsedSpreadsheetRow {
  rawRowNumber: number;
  description: string;
  quantity: number;
  unit: string;
  materialRate: number | null;
  sectionCode?: string;
  sectionTitle?: string;
}

export interface SpreadsheetImportResult {
  fileName: string;
  format: "csv" | "xlsx";
  totalRowsFound: number;
  validLines: ImportedLine[];
  warnings: string[];
}

const VALID_UNITS: Set<string> = new Set([
  "m",
  "m2",
  "m3",
  "kg",
  "t",
  "nr",
  "item",
  "sum",
  "hr",
  "day",
  "wk",
  "bags",
  "trips",
  "lengths",
  "rolls",
  "sheets",
  "litres",
  "yards",
  "sqft",
  "sqm",
]);

/**
 * Normalizes colloquial or trade unit strings to valid BoqStudioUnit.
 */
export function normalizeUnit(raw: string | undefined | null): string {
  if (!raw) return "item";
  const clean = raw.trim().toLowerCase().replace(/[.\s]/g, "");

  if (
    clean === "m2" ||
    clean === "sqm" ||
    clean === "sqmeter" ||
    clean === "sqmeters" ||
    clean === "m²"
  )
    return "m2";
  if (
    clean === "m3" ||
    clean === "cum" ||
    clean === "cumeter" ||
    clean === "cumeters" ||
    clean === "m³"
  )
    return "m3";
  if (
    clean === "m" ||
    clean === "meter" ||
    clean === "meters" ||
    clean === "linear" ||
    clean === "lm" ||
    clean === "rm"
  )
    return "m";
  if (clean === "kg" || clean === "kilogram" || clean === "kgs") return "kg";
  if (
    clean === "t" ||
    clean === "ton" ||
    clean === "tons" ||
    clean === "tonne" ||
    clean === "tonnes"
  )
    return "t";
  if (
    clean === "nr" ||
    clean === "no" ||
    clean === "nos" ||
    clean === "num" ||
    clean === "number" ||
    clean === "pcs" ||
    clean === "pieces" ||
    clean === "ea" ||
    clean === "each"
  )
    return "nr";
  if (clean === "bag" || clean === "bags") return "bags";
  if (
    clean === "trip" ||
    clean === "trips" ||
    clean === "load" ||
    clean === "loads"
  )
    return "trips";
  if (
    clean === "length" ||
    clean === "lengths" ||
    clean === "rod" ||
    clean === "rods"
  )
    return "lengths";
  if (clean === "roll" || clean === "rolls") return "rolls";
  if (clean === "sheet" || clean === "sheets") return "sheets";
  if (
    clean === "ltr" ||
    clean === "litre" ||
    clean === "litres" ||
    clean === "liter" ||
    clean === "liters" ||
    clean === "gal"
  )
    return "litres";
  if (clean === "sum" || clean === "lumpsum" || clean === "ls") return "sum";
  if (clean === "hr" || clean === "hour" || clean === "hours") return "hr";
  if (clean === "day" || clean === "days") return "day";
  if (clean === "wk" || clean === "week" || clean === "weeks") return "wk";

  if (VALID_UNITS.has(clean)) return clean;
  return "item";
}

/**
 * Parses raw CSV or TSV text into an array of string arrays.
 */
export function parseCsvText(text: string): string[][] {
  const rows: string[][] = [];
  const lines = text.split(/\r\n|\n|\r/);

  // Detect delimiter based on first non-empty line
  let delimiter = ",";
  for (const line of lines) {
    if (line.trim().length > 0) {
      const commas = (line.match(/,/g) || []).length;
      const tabs = (line.match(/\t/g) || []).length;
      const semis = (line.match(/;/g) || []).length;
      if (tabs > commas && tabs > semis) delimiter = "\t";
      else if (semis > commas && semis > tabs) delimiter = ";";
      break;
    }
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const row: string[] = [];
    let current = "";
    let insideQuotes = false;

    for (let i = 0; i < rawLine.length; i++) {
      const char = rawLine[i];
      if (char === '"') {
        if (insideQuotes && rawLine[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          insideQuotes = !insideQuotes;
        }
      } else if (char === delimiter && !insideQuotes) {
        row.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    row.push(current.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

/**
 * Extracts spreadsheet grid data from a binary XLSX buffer using fflate.
 */
export function parseXlsxBuffer(buffer: Uint8Array): string[][] {
  const unzipped = unzipSync(buffer);

  // 1. Parse shared strings if present
  const sharedStrings: string[] = [];
  const sstFile = unzipped["xl/sharedStrings.xml"];
  if (sstFile) {
    const sstXml = new TextDecoder().decode(sstFile);
    const siMatches = sstXml.match(/<si>[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const textMatches = si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
      const val = textMatches
        .map((t) =>
          t
            .replace(/<[^>]+>/g, "")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">"),
        )
        .join("");
      sharedStrings.push(val);
    }
  }

  // 2. Locate first worksheet (usually xl/worksheets/sheet1.xml)
  const sheetKey =
    Object.keys(unzipped).find(
      (k) => k.startsWith("xl/worksheets/sheet") && k.endsWith(".xml"),
    ) ?? "xl/worksheets/sheet1.xml";

  const sheetFile = unzipped[sheetKey];
  if (!sheetFile) {
    throw new Error("No worksheet XML found in uploaded Excel workbook.");
  }

  const sheetXml = new TextDecoder().decode(sheetFile);
  const rows: string[][] = [];

  // Match rows: <row r="1">...</row>
  const rowMatches = sheetXml.match(/<row\b[^>]*>[\s\S]*?<\/row>/g) || [];

  for (const rowXml of rowMatches) {
    const rowCells: { colIdx: number; value: string }[] = [];
    const cellMatches =
      rowXml.match(/<c\b[^>]*>[\s\S]*?<\/c>/g) ||
      rowXml.match(/<c\b[^>]*\/>/g) ||
      [];

    for (const cXml of cellMatches) {
      const refMatch = cXml.match(/\br="([A-Z]+)(\d+)"/);
      if (!refMatch) continue;
      const colLetters = refMatch[1];

      // Convert Excel column letters (A, B, AA...) to zero-based index
      let colIdx = 0;
      for (let i = 0; i < colLetters.length; i++) {
        colIdx = colIdx * 26 + (colLetters.charCodeAt(i) - 64);
      }
      colIdx -= 1;

      const isSharedString = cXml.includes('t="s"');
      const isInlineString = cXml.includes('t="inlineStr"');

      let val = "";
      if (isSharedString) {
        const vMatch = cXml.match(/<v>(\d+)<\/v>/);
        if (vMatch) {
          const sstIdx = parseInt(vMatch[1], 10);
          val = sharedStrings[sstIdx] ?? "";
        }
      } else if (isInlineString) {
        const tMatch = cXml.match(/<t[^>]*>([\s\S]*?)<\/t>/);
        if (tMatch) {
          val = tMatch[1]
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">");
        }
      } else {
        const vMatch = cXml.match(/<v>([\s\S]*?)<\/v>/);
        if (vMatch) {
          val = vMatch[1].trim();
        }
      }

      rowCells.push({ colIdx, value: val.trim() });
    }

    if (rowCells.length === 0) continue;

    const maxCol = Math.max(...rowCells.map((c) => c.colIdx));
    const fullRow = new Array<string>(maxCol + 1).fill("");
    for (const c of rowCells) {
      fullRow[c.colIdx] = c.value;
    }

    if (fullRow.some((cell) => cell.length > 0)) {
      rows.push(fullRow);
    }
  }

  return rows;
}

interface ColumnMapping {
  descIdx: number;
  qtyIdx: number;
  unitIdx: number;
  rateIdx: number;
  sectionIdx: number;
}

/**
 * Inspects header row and subsequent rows to identify column meanings.
 */
function detectColumns(rows: string[][]): {
  mapping: ColumnMapping;
  headerRowIdx: number;
} {
  const qtyRegex = /qty|quantit|vol|volume|area|count|amount\b/i;
  const unitRegex = /unit|uom|measure/i;
  const rateRegex = /rate|price|cost|unit\s*price|material\s*rate/i;
  const sectionRegex = /section|trade|division|category|element/i;

  // Check first 5 rows for header row
  for (let r = 0; r < Math.min(5, rows.length); r++) {
    const row = rows[r];
    let descIdx = -1;
    let qtyIdx = -1;
    let unitIdx = -1;
    let rateIdx = -1;
    let sectionIdx = -1;

    for (let c = 0; c < row.length; c++) {
      const h = row[c].trim().toLowerCase();
      if (!h) continue;

      // Description precedence: explicit 'desc' or 'particular' beats generic 'item' (which is often item number)
      if (/desc|particular|specification|scope/i.test(h)) {
        descIdx = c;
      } else if (descIdx === -1 && /item\s*desc|work/i.test(h)) {
        descIdx = c;
      } else if (descIdx === -1 && /item/i.test(h) && !/no|#|num/i.test(h)) {
        descIdx = c;
      } else if (qtyRegex.test(h) && qtyIdx === -1 && !rateRegex.test(h)) {
        qtyIdx = c;
      } else if (unitRegex.test(h) && unitIdx === -1) {
        unitIdx = c;
      } else if (rateRegex.test(h) && rateIdx === -1) {
        rateIdx = c;
      } else if (sectionRegex.test(h) && sectionIdx === -1) {
        sectionIdx = c;
      }
    }

    // A valid header must at least identify description and quantity
    if (descIdx !== -1 && qtyIdx !== -1) {
      return {
        mapping: { descIdx, qtyIdx, unitIdx, rateIdx, sectionIdx },
        headerRowIdx: r,
      };
    }
  }

  // Fallback positional guess if no explicit header row:
  let descIdx = 0;
  let qtyIdx = 1;
  let unitIdx = 2;
  let rateIdx = -1;
  const sectionIdx = -1;

  if (rows.length > 0 && rows[0].length >= 3) {
    const firstCell = rows[0][0].trim();
    if (/^[0-9]+(\.[0-9]+)*$/.test(firstCell) || /^[A-Z]$/i.test(firstCell)) {
      descIdx = 1;
      qtyIdx = 2;
      unitIdx = rows[0].length > 3 ? 3 : -1;
      rateIdx = rows[0].length > 4 ? 4 : -1;
    }
  }

  return {
    mapping: { descIdx, qtyIdx, unitIdx, rateIdx, sectionIdx },
    headerRowIdx: -1,
  };
}

/**
 * Parses spreadsheet rows into standard BOQ ImportedLine items.
 */
export function parseSpreadsheetBoq(
  input: string | Uint8Array,
  fileName: string,
): SpreadsheetImportResult {
  const isXlsx =
    fileName.toLowerCase().endsWith(".xlsx") || input instanceof Uint8Array;
  const rows = isXlsx
    ? parseXlsxBuffer(
        input instanceof Uint8Array ? input : new TextEncoder().encode(input),
      )
    : parseCsvText(
        typeof input === "string" ? input : new TextDecoder().decode(input),
      );

  if (rows.length === 0) {
    return {
      fileName,
      format: isXlsx ? "xlsx" : "csv",
      totalRowsFound: 0,
      validLines: [],
      warnings: ["Spreadsheet contains no readable rows."],
    };
  }

  const { mapping, headerRowIdx } = detectColumns(rows);
  const startIdx = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
  const validLines: ImportedLine[] = [];
  const warnings: string[] = [];

  let currentSection = { code: "01", title: "General Preliminaries" };
  const now = new Date().toISOString();

  for (let r = startIdx; r < rows.length; r++) {
    const row = rows[r];
    const descCell = (row[mapping.descIdx] ?? "").trim();
    const qtyCell = (row[mapping.qtyIdx] ?? "").trim().replace(/[,\s]/g, "");
    const unitCell =
      mapping.unitIdx >= 0 ? (row[mapping.unitIdx] ?? "").trim() : "";
    const rateCell =
      mapping.rateIdx >= 0
        ? (row[mapping.rateIdx] ?? "").trim().replace(/[,\s]/g, "")
        : "";
    const secCell =
      mapping.sectionIdx >= 0 ? (row[mapping.sectionIdx] ?? "").trim() : "";

    // Skip empty lines or pure headers
    if (!descCell && !qtyCell) continue;

    // Check if row is a section heading row
    const parsedQty = parseFloat(qtyCell);
    if (
      (!qtyCell || isNaN(parsedQty) || parsedQty <= 0) &&
      descCell.length > 0
    ) {
      if (
        /section|trade|works|substructure|superstructure|finishes/i.test(
          descCell,
        ) ||
        descCell.length < 50
      ) {
        const inferred = inferSectionFromDescription(descCell);
        currentSection = inferred;
      }
      continue;
    }

    if (isNaN(parsedQty) || parsedQty <= 0) {
      warnings.push(
        `Row ${r + 1}: Skipped "${descCell.slice(0, 30)}" due to invalid quantity "${qtyCell}".`,
      );
      continue;
    }

    let lineSection = currentSection;
    if (secCell) {
      lineSection = inferSectionFromDescription(secCell);
    } else {
      const specificSection = inferSectionFromDescription(descCell);
      if (specificSection.code !== "01") {
        lineSection = specificSection;
      }
    }

    const unit = normalizeUnit(unitCell);
    const parsedRate = rateCell ? parseFloat(rateCell) : null;
    const materialRate =
      parsedRate !== null && !isNaN(parsedRate) && parsedRate >= 0
        ? parsedRate
        : null;

    validLines.push({
      description: descCell,
      unit,
      quantity: parsedQty,
      section: lineSection,
      material_rate: materialRate,
      source: {
        calculator: "spreadsheet-import",
        ref: `${fileName}:r${r + 1}`,
        label: `${fileName} (Row ${r + 1})`,
        imported_at: now,
      },
    });
  }

  return {
    fileName,
    format: isXlsx ? "xlsx" : "csv",
    totalRowsFound: rows.length,
    validLines,
    warnings,
  };
}
