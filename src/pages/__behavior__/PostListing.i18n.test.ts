import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PROJECT_TYPE_LABELS } from "@/types/marketplace";
import { checkBudgetRange } from "@/lib/marketplace/listing-rules";
import { PAUSED_ACCOUNT_MESSAGE } from "@/lib/trust-safety/trust-safety-client";

/**
 * Batch S23c: every string the Post a Job form shows, including the budget
 * messages from `listing-rules` and the trade names, has a translation in each
 * of the 12 interface languages.
 */
const LOCALES = ["es", "fr", "de", "pt", "ar", "hi", "zh", "ja", "ru", "id", "sw", "nl"];

const page = readFileSync(
  resolve(__dirname, "../marketplace/PostListing.tsx"),
  "utf8",
);
const literalKeys = [...page.matchAll(/\btr\(\s*"((?:[^"\\]|\\.)+)"/g)].map((m) => m[1]);
// The messages the real budget check gives, for each way an amount can fail.
const bad = ["abc", "-5", "0", "9".repeat(20)];
const budgetMessages = [
  ...bad.map((v) => checkBudgetRange(v, "").error),
  ...bad.map((v) => checkBudgetRange("", v).error),
  checkBudgetRange("500", "100").error,
].filter((m): m is string => Boolean(m));
const keys = [
  ...new Set([
    ...literalKeys,
    ...budgetMessages,
    ...Object.values(PROJECT_TYPE_LABELS),
    PAUSED_ACCOUNT_MESSAGE,
  ]),
];

async function dictionary(locale: string) {
  const generated = (await import(`@/lib/i18n/locales/${locale}.json`)).default as Record<string, string>;
  const curated = (await import(`@/lib/i18n/curated/${locale}.json`)).default as Record<string, string>;
  const overrides = (await import("@/lib/i18n/overrides.json")).default as unknown as Record<string, Record<string, string>>;
  return { ...generated, ...curated, ...(overrides[locale] ?? {}) };
}

describe("post a job translations", () => {
  it("finds the page's strings and the budget messages", () => {
    expect(literalKeys.length).toBeGreaterThan(25);
    expect(new Set(budgetMessages).size).toBe(7);
  });

  for (const locale of LOCALES) {
    it(`translates every form string in ${locale}`, async () => {
      const d = await dictionary(locale);
      expect(keys.filter((k) => !d[k])).toEqual([]);
    });
  }

  it("keeps the {currency} and {country} placeholders in every language", async () => {
    const key =
      "The budget is now in {currency}, the currency of {country}. Check the amounts.";
    for (const locale of LOCALES) {
      const d = await dictionary(locale);
      expect(d[key]).toContain("{currency}");
      expect(d[key]).toContain("{country}");
    }
  });

  it("reads 'Post a Job' as hiring work, not publishing a job vacancy", async () => {
    const d = await dictionary("fr");
    expect(d["Post a Job"]).toBe("Publier un chantier");
    expect((await dictionary("de"))["Multi-Trade"]).toBe("Mehrere Gewerke");
  });
});
