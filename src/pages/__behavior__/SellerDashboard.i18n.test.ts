import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SELLER_TYPE_LABELS, SELLER_VERIFICATION_LABELS } from "@/types/marketplace-expansion";
import { PRODUCT_STATUS_LABELS } from "@/types/marketplace-products";

/**
 * Site-wide batch S16b: every string the seller dashboard passes to t() has a
 * translation in each of the 12 interface languages, so no label falls back
 * to English for a French, Arabic or Japanese seller.
 */
const LOCALES = ["es", "fr", "de", "pt", "ar", "hi", "zh", "ja", "ru", "id", "sw", "nl"];

const source = readFileSync(
  resolve(__dirname, "../marketplace/SellerDashboard.tsx"),
  "utf8",
);
const literalKeys = [...source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)+)"/g)].map((m) => m[1]);
const labelKeys = [
  ...Object.values(SELLER_TYPE_LABELS),
  ...Object.values(SELLER_VERIFICATION_LABELS),
  ...Object.values(PRODUCT_STATUS_LABELS),
  "Pending",
  "Responded",
  "Closed",
];
const keys = [...new Set([...literalKeys, ...labelKeys])];

describe("seller dashboard translations", () => {
  it("finds the page's strings", () => {
    expect(literalKeys.length).toBeGreaterThan(30);
  });

  for (const locale of LOCALES) {
    it(`translates every page string in ${locale}`, async () => {
      const generated = (await import(`@/lib/i18n/locales/${locale}.json`)).default as Record<string, string>;
      const curated = (await import(`@/lib/i18n/curated/${locale}.json`)).default as Record<string, string>;
      const missing = keys.filter((k) => !(curated[k] ?? generated[k]));
      expect(missing).toEqual([]);
    });
  }

  it("keeps the {count} and {example} placeholders in every language", async () => {
    for (const locale of LOCALES) {
      const d = (await import(`@/lib/i18n/locales/${locale}.json`)).default as Record<string, string>;
      expect(d["{count} enquiries"]).toContain("{count}");
      expect(
        d["We could not read that phone number. Check it, or enter it with its country code, for example {example}."],
      ).toContain("{example}");
    }
  });
});
