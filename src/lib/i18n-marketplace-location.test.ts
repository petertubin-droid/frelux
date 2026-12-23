import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Every string the category + location page sends through t() must exist in
// every language file, with the same {placeholders}, so no visitor sees
// English mid-page or a broken "{category}" in a heading or search title.
const page = readFileSync(
  join(__dirname, "../pages/marketplace/MarketplaceCategoryLocationPage.tsx"),
  "utf8",
);
const keys = [...page.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) =>
  JSON.parse(`"${m[1]}"`),
);
const dir = join(__dirname, "i18n/locales");
const placeholders = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe("marketplace category + location translations", () => {
  it("finds the page's strings", () => {
    expect(keys.length).toBeGreaterThan(20);
  });
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    it(`${file} has every string with matching placeholders`, () => {
      const dict = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<string, string>;
      const missing = keys.filter((k) => !dict[k]);
      expect(missing).toEqual([]);
      for (const k of keys) expect(placeholders(dict[k])).toEqual(placeholders(k));
    });
  }
});
