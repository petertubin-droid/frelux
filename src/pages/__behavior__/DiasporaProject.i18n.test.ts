import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DENIAL_REASONS, ROLE_LABELS } from "@/lib/diaspora/permissions";
import {
  ACTIVITY_LABELS,
  EVIDENCE_KIND_LABELS,
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_STATUS_LABELS,
  MILESTONE_STATUS_LABELS,
  PAYMENT_METHODS,
  REPORT_STATUS_LABELS,
} from "@/lib/diaspora/display";

/**
 * Every string the Diaspora project workspace passes to t(), and every label
 * it shows for a stored value, has a translation in each of the 12 interface
 * languages, with its {placeholders} intact.
 */
const LOCALES = [
  "es",
  "fr",
  "de",
  "pt",
  "ar",
  "hi",
  "zh",
  "ja",
  "ru",
  "id",
  "sw",
  "nl",
];
const source = readFileSync(
  resolve(__dirname, "../DiasporaProject.tsx"),
  "utf8",
);
const literalKeys = [...source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)+)"/g)].map(
  (m) => m[1],
);
const keys = [
  ...new Set([
    ...literalKeys,
    ...Object.values(ROLE_LABELS),
    ...(Object.values(DENIAL_REASONS) as string[]),
    ...Object.values(ACTIVITY_LABELS),
    ...Object.values(EVIDENCE_KIND_LABELS),
    ...Object.values(EXPENSE_CATEGORY_LABELS),
    ...Object.values(EXPENSE_STATUS_LABELS),
    ...Object.values(MILESTONE_STATUS_LABELS),
    ...Object.values(REPORT_STATUS_LABELS),
    ...PAYMENT_METHODS,
    "Overview",
    "Site reports",
    "Expenses",
    "Materials",
    "Milestones",
    "Team",
    "Each file must be 60 MB or smaller.",
    "Receipts must be a PDF, JPEG or PNG file.",
    "That file is empty.",
  ]),
];
const placeholders = (s: string) =>
  [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe("Diaspora project translations", () => {
  it("finds the page's strings", () => {
    expect(literalKeys.length).toBeGreaterThan(80);
  });
  for (const locale of LOCALES) {
    it(`translates every page string in ${locale}, keeping placeholders`, async () => {
      const generated = (await import(`@/lib/i18n/locales/${locale}.json`))
        .default as Record<string, string>;
      const curated = (await import(`@/lib/i18n/curated/${locale}.json`))
        .default as Record<string, string>;
      const missing = keys.filter((k) => !(curated[k] ?? generated[k]));
      expect(missing).toEqual([]);
      const broken = keys.filter(
        (k) =>
          placeholders(curated[k] ?? generated[k]).join() !==
          placeholders(k).join(),
      );
      expect(broken).toEqual([]);
    });
  }
});
