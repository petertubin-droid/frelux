/**
 * WhatsApp Quote & Screenshot Text Parser for FRELUX Quote Check.
 *
 * Extracts contractor bill-of-quantities line items, quantities, units, and rates
 * from unstructured WhatsApp messages, contractor chats, and pasted quote slips.
 * Automatically maps extracted items to canonical FRELUX Material Roles.
 */

import type { MaterialRole } from "@/lib/estimation/market-materials";

export interface ParsedQuoteItem {
  id: string;
  rawLine: string;
  description: string;
  quantity: number;
  unit: string;
  quotedRate: number;
  lineTotal: number;
  suggestedRole: MaterialRole | null;
  confidence: number;
  notes?: string;
}

export interface ParseQuoteResult {
  items: ParsedQuoteItem[];
  detectedCurrency: string;
  currencyExplicit: boolean;
  rawText: string;
  totalQuotedAmount: number;
  unparsedLines: string[];
}

/**
 * Standard material role keyword heuristic rules.
 */
const ROLE_MATCHERS: Array<{ role: MaterialRole; regex: RegExp }> = [
  {
    role: "concrete-mix",
    regex: /\b(ready[- ]?mix|concrete\s+mix|concrete\s+delivery)\b/i,
  },
  { role: "icf-rebar", regex: /\b(icf\s+rebar|rebar\s+for\s+icf)\b/i },
  {
    role: "sand",
    regex: /\b(sharp\s*sand|plaster\s*sand|filling\s*sand|soft\s*sand|sand)\b/i,
  },
  {
    role: "interior-paint",
    regex: /\b(interior|emulsion|screeding|putty|dulux|berger|meyer|paint)\b/i,
  },
  { role: "exterior-paint", regex: /\b(exterior|texcote|weathershield)\b/i },
];

export function inferMaterialRole(text: string): {
  role: MaterialRole | null;
  confidence: number;
} {
  for (const matcher of ROLE_MATCHERS) {
    if (matcher.regex.test(text)) {
      return { role: matcher.role, confidence: 0.9 };
    }
  }
  return { role: null, confidence: 0.3 };
}

/**
 * Normalizes numbers with 'k', 'm', commas, and currency symbols.
 * Examples: "₦4,750,000" -> 4750000; "85k" -> 85000; "1.4m" -> 1400000.
 */
export function parseQuotedNumber(val: string): number | null {
  if (!val) return null;
  let clean = val
    .trim()
    .replace(
      /^(?:NGN|USD|GBP|EUR|CAD|AUD|ZAR|KES|GHS|INR|JPY|CNY|AED|SAR|XOF|[₦$£€N])\s*/i,
      "",
    )
    .replace(/[,\s]/g, "");

  // Match suffixes like 85k or 1.2m
  const kMatch = clean.match(/^([\d.]+)[kK]$/);
  if (kMatch) {
    const num = parseFloat(kMatch[1]);
    return Number.isFinite(num) ? num * 1000 : null;
  }

  const mMatch = clean.match(/^([\d.]+)[mM]$/);
  if (mMatch) {
    const num = parseFloat(mMatch[1]);
    return Number.isFinite(num) ? num * 1000000 : null;
  }

  const num = parseFloat(clean);
  return Number.isFinite(num) ? num : null;
}

/**
 * Cleans WhatsApp headers and timestamps from pasted text.
 * e.g. "[14:22, 10/12/2026] Engr Musa: 500 bags cement @ 9500"
 */
function cleanWhatsAppPrefix(line: string): string {
  // Strip timestamp like [14:22, 10/12/2026] Sender:
  let cleaned = line.replace(/^\[[\d/,\s:]+(?:am|pm)?\]\s*[^:]+:\s*/i, "");
  // Strip 10/12/2026, 2:15 PM - Sender:
  cleaned = cleaned.replace(/^[\d/,\s:]+(?:am|pm)?\s*-\s*[^:]+:\s*/i, "");
  // Strip leading list numbers like "1.", "1)", "- "
  cleaned = cleaned.replace(/^(\d+[\.\)]|\-|\*)\s*/, "");
  return cleaned.trim();
}

/**
 * Parses full raw WhatsApp or invoice text into structured quote items.
 */
export function parseWhatsAppQuoteText(
  rawText: string,
  fallbackCurrency = "NGN",
): ParseQuoteResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: ParsedQuoteItem[] = [];
  const unparsedLines: string[] = [];
  let detectedCurrency = fallbackCurrency;
  let currencyExplicit = false;

  const explicitCode = rawText
    .match(
      /\b(NGN|USD|GBP|EUR|CAD|AUD|ZAR|KES|GHS|INR|JPY|CNY|AED|SAR|XOF)\b/i,
    )?.[1]
    ?.toUpperCase();
  if (explicitCode) {
    detectedCurrency = explicitCode;
    currencyExplicit = true;
  } else if (/₦|\bN\s?\d/i.test(rawText)) {
    detectedCurrency = "NGN";
    currencyExplicit = true;
  } else if (/\$/.test(rawText)) {
    detectedCurrency = "USD";
    currencyExplicit = true;
  } else if (/£/.test(rawText)) {
    detectedCurrency = "GBP";
    currencyExplicit = true;
  } else if (/€/.test(rawText)) {
    detectedCurrency = "EUR";
    currencyExplicit = true;
  }

  for (let i = 0; i < lines.length; i++) {
    const originalLine = lines[i];
    const cleaned = cleanWhatsAppPrefix(originalLine);
    if (!cleaned || cleaned.length < 3) continue;

    // Pattern 1: Explicit "@" or "at" pricing
    // e.g. "Dangote 3x cement 500 bags @ 9,500 = 4,750,000"
    // e.g. "Sharp sand 3 tippers at 85k = 255k"
    const atMatch = cleaned.match(
      /^(.*?)\s+([\d,]+(?:\.\d+)?)\s*([a-zA-Z]+)?\s*(?:@|at)\s*([₦$£€]?[0-9.,]+[kKmM]?)(?:\s*(?:=|total|is)\s*([₦$£€]?[0-9.,]+[kKmM]?))?/i,
    );

    if (atMatch) {
      const desc = atMatch[1].trim();
      const qty = parseFloat(atMatch[2].replace(/,/g, ""));
      const unit = (atMatch[3] || "pcs").trim();
      const rate = parseQuotedNumber(atMatch[4]);
      const totalFromLine = atMatch[5] ? parseQuotedNumber(atMatch[5]) : null;

      if (Number.isFinite(qty) && qty > 0 && rate !== null && rate > 0) {
        const lineTotal = totalFromLine ?? Math.round(qty * rate);
        const { role, confidence } = inferMaterialRole(desc);
        items.push({
          id: `witem-${items.length + 1}`,
          rawLine: originalLine,
          description: desc,
          quantity: qty,
          unit,
          quotedRate: rate,
          lineTotal,
          suggestedRole: role,
          confidence,
        });
        continue;
      }
    }

    // Pattern 2: Multi-column delimiter (tab, colon, or dashes)
    // e.g. "Cement 500 bags - 4,750,000" or "Iron rod 16mm (2 tons): 3,500,000"
    const colonDashMatch = cleaned.match(
      /^(.*?)\s*[:\-\—]\s*([₦$£€]?[0-9.,]+[kKmM]?)\s*$/i,
    );
    if (colonDashMatch) {
      const descPart = colonDashMatch[1].trim();
      const totalAmount = parseQuotedNumber(colonDashMatch[2]);

      if (totalAmount !== null && totalAmount > 0) {
        // Try to extract quantity from descPart, e.g. "500 bags cement"
        const qtyMatch = descPart.match(/([\d,]+(?:\.\d+)?)\s*([a-zA-Z]+)?/);
        let qty = 1;
        let unit = "lump sum";
        let cleanDesc = descPart;

        if (qtyMatch) {
          qty = parseFloat(qtyMatch[1].replace(/,/g, ""));
          unit = qtyMatch[2] || "pcs";
          cleanDesc = descPart.replace(qtyMatch[0], "").trim() || descPart;
        }

        const rate = qty > 0 ? Math.round(totalAmount / qty) : totalAmount;
        const { role, confidence } = inferMaterialRole(descPart);

        items.push({
          id: `witem-${items.length + 1}`,
          rawLine: originalLine,
          description: cleanDesc || descPart,
          quantity: qty,
          unit,
          quotedRate: rate,
          lineTotal: totalAmount,
          suggestedRole: role,
          confidence: confidence * 0.8,
        });
        continue;
      }
    }

    unparsedLines.push(originalLine);
  }

  const totalQuotedAmount = items.reduce(
    (sum, item) => sum + item.lineTotal,
    0,
  );

  return {
    items,
    detectedCurrency,
    currencyExplicit,
    rawText,
    totalQuotedAmount,
    unparsedLines,
  };
}

/**
 * Sends a quote photo to the shared vision function, which runs its
 * quote transcription task rather than its counting task. The image is not stored;
 * users must review the transcription before importing parsed lines.
 */
export async function transcribeQuoteImage(
  imageDataUrl: string,
): Promise<string> {
  const { supabase } = await import("@/lib/supabase");
  const { data, error } = await supabase.functions.invoke<{
    transcription?: string;
    review_required?: boolean;
    error?: string;
  }>("count-vision", {
    body: { imageDataUrl, task: "quote_transcription" },
  });
  if (error || !data || typeof data.transcription !== "string") {
    throw new Error(
      data?.error ||
        "Could not read this image. Try a clearer crop or paste the quote text instead.",
    );
  }
  return data.transcription;
}
