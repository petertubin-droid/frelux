import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Every string the Promote Product page can show, including the refusals it
// passes through t() and the checkout's "already promoted" answer, exists in
// every language file with the same {placeholders}.
const page = readFileSync(
  join(__dirname, "../pages/marketplace/PromoteProduct.tsx"),
  "utf8",
);
const literal = [...page.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
const shown: string[] = [
  "Back to my products",
  "Calculator result pages",
  "Could not load promotion options",
  "Could not start the payment",
  "Marketplace grid",
  "Marketplace sidebar",
  "No promotion packages are on sale right now.",
  "Only products that buyers can see can be promoted.",
  "Opening payment…",
  "Paid placement is labelled Sponsored on the site, and stops on its own when the period ends.",
  "Pay and promote",
  "Payments are not available right now. Please try again later.",
  "Promote",
  "Promote a product, FRELUX Marketplace",
  "Promote this product",
  "Put your product in front of buyers across the FRELUX marketplace and its calculators.",
  "This product is already promoted until {date}. A new promotion would run at the same time, not after it, so you can buy the next one once this one ends.",
  "This product is marked sold. Buyers cannot order it, so it cannot be promoted.",
  "This product is paused. Activate it in My Products before promoting it.",
  "This product was removed, so it cannot be promoted.",
  "This product was taken down by FRELUX moderators, so it cannot be promoted.",
  "We could not find that product.",
  "You can only promote your own products.",
  "day",
  "paid placement on FRELUX",
  "{days} of sponsored placement.",
  "This product is already promoted. Buy the next one once it ends."
];
const keys = [...new Set([...literal, ...shown])];
const dir = join(__dirname, "i18n/locales");
const slots = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe("Promote Product translations", () => {
  it("every shown refusal is a string the page really uses", () => {
    for (const k of shown.slice(0, -1)) expect(page).toContain(`"${k}"`);
  });
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    it(`${file} has every string with matching placeholders`, () => {
      const dict = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<string, string>;
      expect(keys.filter((k) => !dict[k])).toEqual([]);
      for (const k of keys) expect(slots(dict[k])).toEqual(slots(k));
    });
  }
});
