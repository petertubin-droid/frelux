import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Audit item 16: small FAQ number markers at text-primary/70 read at 3.2:1.
// They are real text, so they use the full (AA-adjusted) primary colour.
describe("shared text utilities stay at AA contrast", () => {
  const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");

  it(".faq-marker paints in full primary, not a faded tint", () => {
    const rule = /\.faq-marker\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/text-primary\b/);
    expect(rule).not.toMatch(/text-primary\/\d+/);
  });
});
