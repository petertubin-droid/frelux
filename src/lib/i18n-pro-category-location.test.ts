import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Every string the /pro/:category/:location page sends through t(), and the
// trade names it shows, must exist in every language file with the same
// {placeholders}, so no visitor sees English mid-page or a raw "{place}".
const page = readFileSync(
  join(__dirname, "../pages/pro-connect/ProCategoryLocationPage.tsx"),
  "utf8",
);
const literal = (s: string) => JSON.parse(`"${s}"`) as string;
const direct = [...page.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) =>
  literal(m[1]),
);
// Singular/plural pairs chosen inside t(cond ? "a" : "b").
const plural = [
  ...page.matchAll(/\bt\(\s*[^"()]+\?\s*"([^"]+)"\s*:\s*"([^"]+)"/g),
].flatMap((m) => [m[1], m[2]]);
const trades = [
  ...(page.match(/PROFESSION_BY_SLUG[^{]*\{([\s\S]*?)\};/)?.[1] ?? "").matchAll(
    /:\s*"([^"]+)"/g,
  ),
].map((m) => m[1]);
const keys = [...new Set([...direct, ...plural, ...trades])];
const dir = join(__dirname, "i18n/locales");
const placeholders = (s: string) =>
  [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe("pro category + location translations", () => {
  it("finds the page's strings, plurals and trade names", () => {
    expect(keys.length).toBeGreaterThan(25);
    expect(plural).toContain("{count} professionals found");
    expect(trades).toContain("POP Ceiling Installers");
  });
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    it(`${file} has every string with matching placeholders`, () => {
      const dict = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<
        string,
        string
      >;
      expect(keys.filter((k) => !dict[k])).toEqual([]);
      for (const k of keys)
        expect(placeholders(dict[k])).toEqual(placeholders(k));
    });
  }
});
