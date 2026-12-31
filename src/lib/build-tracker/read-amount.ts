/**
 * Reading an amount of money as a homeowner types it, anywhere in the world.
 *
 * Frelux shows amounts in the visitor's own format ("₦1.250.000" in German,
 * "₦1 250 000" in French), so the same format has to read back as the same
 * number. A German owner typing 1.250.000 has paid one and a quarter
 * million, not 1.25.
 *
 * Accepted: Western, Arabic (١٢٣) or Persian (۱۲۳) digits; a currency sign or code before or after (₦, R, ₹, KSh, AED,
 * zł, "naira"); grouping with spaces, apostrophes (Swiss 1'250), dots or
 * commas, Indian lakh grouping (1,25,000); a decimal comma or point; a k or
 * m shorthand (85k, 1.2m). A lone separator followed by exactly three
 * digits ("1.250", "1,250") is read the way the visitor's locale writes it.
 *
 * Refused (null): no digits, a minus sign, letters inside the number, or
 * more than one decimal mark.
 */
import { activeNumberLocale } from "@/lib/international/currency-format";

const decimalMark = (locale: string): "." | "," => {
  try {
    const part = new Intl.NumberFormat(locale)
      .formatToParts(1.5)
      .find((p) => p.type === "decimal");
    return part?.value === "," ? "," : ".";
  } catch {
    return ".";
  }
};

export function readAmount(
  text: string | number | null | undefined,
  locale: string = activeNumberLocale(),
): number | null {
  if (text === null || text === undefined) return null;
  if (typeof text === "number") return Number.isFinite(text) ? text : null;
  let s = text
    .normalize("NFKC")
    // Arabic and Persian keyboards type their own digits and marks.
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066b/g, ".")
    .replace(/\u066c/g, ",")
    .trim();
  if (!s || /[-−]/.test(s)) return null;
  // Currency sign or code in front: ₦, R, KSh, AED, US$, Rs.
  s = s.replace(/^[\p{L}\p{Sc}.\s]+/u, "");
  const match = s.match(
    /^(\d[\d.,'’\s]*?)\s*(?:([kKmM])(?![\p{L}]))?\s*[\p{L}\p{Sc}.\s]*$/u,
  );
  if (!match) return null;
  let digits = match[1].replace(/[\s'’]/g, "");
  const multiplier = match[2] ? (/[kK]/.test(match[2]) ? 1e3 : 1e6) : 1;
  // A trailing mark ("12." while typing) means nothing yet.
  digits = digits.replace(/[.,]$/, "");
  const dots = (digits.match(/\./g) ?? []).length;
  const commas = (digits.match(/,/g) ?? []).length;
  let decimal: "." | "," | null = null;
  if (dots && commas) {
    decimal = digits.lastIndexOf(".") > digits.lastIndexOf(",") ? "." : ",";
    const group = decimal === "." ? "," : ".";
    if ((decimal === "." ? dots : commas) > 1) return null;
    digits = digits.split(group).join("");
  } else if (dots + commas === 1) {
    const mark = dots ? "." : ",";
    const [whole, fraction] = digits.split(mark);
    decimal =
      fraction.length !== 3 || whole === "0" || multiplier > 1
        ? mark
        : decimalMark(locale) === mark
          ? mark
          : null;
    if (!decimal) digits = whole + fraction;
  } else if (dots + commas > 1) {
    // The same mark more than once is grouping: 1.250.000, 1,25,000.
    digits = digits.replace(/[.,]/g, "");
  }
  if (decimal) digits = digits.replace(decimal, ".");
  if (!/^\d+(\.\d+)?$/.test(digits)) return null;
  const value = Number(digits) * multiplier;
  return Number.isFinite(value) ? Math.round(value * 1e6) / 1e6 : null;
}
