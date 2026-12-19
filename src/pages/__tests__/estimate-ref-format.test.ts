import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Several pages built their saved-estimate reference as
// `X-${Date.now()}}}}.toString(36).toUpperCase()}`, so the visitor saw
// "Saved (FOUND-1766…}}}.toString(36).toUpperCase()})". Pin the fix.
describe("saved estimate references", () => {
  it("no page builds a reference with stray braces after Date.now()", () => {
    const dir = join(__dirname, "..");
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith(".tsx"))
      .filter((f) =>
        /Date\.now\(\)\}+\.toString/.test(readFileSync(join(dir, f), "utf8")),
      );
    expect(offenders).toEqual([]);
  });
});
