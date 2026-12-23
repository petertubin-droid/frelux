import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Every string the My Listings page shows, including the two it passes to t()
// through variables, exists in every language file with the same placeholders.
const page = readFileSync(
  join(__dirname, "../pages/marketplace/MyListings.tsx"),
  "utf8",
);
const literal = [...page.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map(
  (m) => m[1],
);
const viaVariable = [
  "This job is no longer open, so it cannot be cancelled.",
  "We could not load your listings just now.",
];
const keys = [...new Set([...literal, ...viaVariable])];
const dir = join(__dirname, "i18n/locales");
const slots = (s: string) =>
  [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe("My Listings translations", () => {
  it("the variable strings are the ones the page and library use", () => {
    const lib = readFileSync(join(__dirname, "marketplace.ts"), "utf8");
    expect(lib).toContain(`"${viaVariable[0]}"`);
    expect(page).toContain(`"${viaVariable[1]}"`);
  });
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    it(`${file} has every string with matching placeholders`, () => {
      const dict = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<
        string,
        string
      >;
      expect(keys.filter((k) => !dict[k])).toEqual([]);
      for (const k of keys) expect(slots(dict[k])).toEqual(slots(k));
    });
  }
});
