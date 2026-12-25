import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Every string the contractor Operations tab sends through t() exists in every
// language file, with the same {placeholders}.
const page = readFileSync(
  join(__dirname, "../pages/contractor/OperationsTab.tsx"),
  "utf8",
);
const keys = [
  ...new Set(
    [...page.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]),
  ),
];
const dir = join(__dirname, "i18n/locales");
const slots = (s: string) =>
  [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe("Operations tab translations", () => {
  it("finds the tab's strings", () => {
    expect(keys.length).toBeGreaterThan(30);
  });
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    it(`${file} has every string with matching placeholders`, () => {
      const dict = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<
        string,
        string
      >;
      for (const key of keys) {
        expect(dict[key], `${file}: ${key}`).toBeTruthy();
        expect(slots(dict[key]), `${file}: ${key}`).toEqual(slots(key));
      }
    });
  }
});
