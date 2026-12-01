import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * Bing Webmaster Tools reported five images on the homepage with no alt
 * attribute. The source had alt on every tag, but several were the empty
 * string, which is what the renderer sends and what a crawler reads as
 * missing. Every image now carries text a person would want read out, so the
 * rule is simply that the empty literal cannot come back.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return full.endsWith(".tsx") ? [full] : [];
  });
}

describe("image alt text", () => {
  it("never ships an empty alt attribute", () => {
    const root = resolve(process.cwd(), "src");
    const offenders = walk(root)
      .filter((file) => !file.includes(".test."))
      .filter((file) => /alt=["']{2}/.test(readFileSync(file, "utf8")))
      .map((file) => relative(process.cwd(), file));
    expect(offenders).toEqual([]);
  });
});
