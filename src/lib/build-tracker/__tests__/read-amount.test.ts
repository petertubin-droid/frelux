import { describe, expect, it } from "vitest";
import { readAmount } from "../read-amount";

describe("reading an amount typed anywhere in the world", () => {
  it.each([
    ["1,250,000", "en-NG", 1_250_000],
    ["₦1,250,000", "en-NG", 1_250_000],
    ["$1,234.56", "en-US", 1234.56],
    ["1.250.000", "de-DE", 1_250_000],
    ["1.250.000", "en-US", 1_250_000],
    ["12.500,50", "de-DE", 12_500.5],
    ["12.500,50", "en-US", 12_500.5],
    ["€ 1.250", "de-DE", 1250],
    ["1 250 000", "fr-FR", 1_250_000],
    ["1\u202f250\u00a0000", "fr-FR", 1_250_000],
    ["R 5 000", "en-ZA", 5000],
    ["₹1,25,000", "en-IN", 125_000],
    ["AED 5,000", "en-AE", 5000],
    ["1'250.50", "de-CH", 1250.5],
    ["KSh 50,000", "en-KE", 50_000],
    ["GH₵ 2,400.75", "en-GH", 2400.75],
    ["5000 MZN", "pt-MZ", 5000],
    ["2 500 zł", "pl-PL", 2500],
    ["850000 naira", "en-NG", 850_000],
    ["85k", "en-NG", 85_000],
    ["1.2m", "en-NG", 1_200_000],
    ["1,2m", "de-DE", 1_200_000],
    ["12,5", "fr-FR", 12.5],
    ["12.5", "en-GB", 12.5],
    ["0,250", "en-US", 0.25],
    ["١٢٥٠٠٠", "ar", 125_000],
    ["١٢٬٥٠٠٫٥٠ د.إ", "ar-AE", 12_500.5],
    ["۲۵۰۰۰۰ ریال", "fa-IR", 250_000],
  ])("%s in %s is %d", (text, locale, value) => {
    expect(readAmount(text, locale)).toBe(value);
  });

  it("reads a lone separator before three digits the way the locale writes it", () => {
    expect(readAmount("1.250", "de-DE")).toBe(1250);
    expect(readAmount("1.250", "en-US")).toBe(1.25);
    expect(readAmount("1,250", "en-US")).toBe(1250);
    expect(readAmount("1,250", "fr-FR")).toBe(1.25);
  });

  it("reads a half-typed amount as what is there so far", () => {
    expect(readAmount("12.", "en-US")).toBe(12);
    expect(readAmount("12,", "de-DE")).toBe(12);
  });

  it.each(["", "   ", "abc", "-500", "−500", "12a5", "1.2.3,4,5", "₦"])(
    "refuses %j",
    (text) => {
      expect(readAmount(text, "en-US")).toBeNull();
    },
  );
});
