/**
 * Guard: a count field (partitions, identical rooms, quantity, workers)
 * written as `Number(e.target.value) || 1` cannot be cleared. Deleting the
 * "1" snaps it back to 1, so typing 25 gives 125, and a quote is silently
 * multiplied wrong. Count fields on customer pages use NumericInput, which
 * keeps an empty draft while the visitor types.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx") && !/\.test\.tsx$/.test(p)) out.push(p);
  }
  return out;
}

describe("count inputs can be cleared and retyped", () => {
  it("no customer page snaps an emptied count field back to 1", () => {
    const files = [...walk("src/pages"), ...walk("src/components")].filter(
      (f) => !f.includes(`${join("pages", "admin")}`) && !f.includes(`${join("components", "admin")}`),
    );
    const offenders = files.filter((f) =>
      /(?:Number|parseInt|parseFloat)\(e\.target\.value\)\s*\|\|\s*1\b/.test(
        readFileSync(f, "utf8"),
      ),
    );
    expect(offenders).toEqual([]);
  });
});
