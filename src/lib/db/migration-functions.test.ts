/**
 * The migration chain has to replay on a database nobody has touched.
 *
 * Production can carry a function that no migration defines, because somebody
 * created it once. A fresh preview database cannot, and a chain that stops at
 * the first such reference never reaches the migrations after it. That is how a
 * function ends up reported missing while its own migration is in the repo.
 *
 * The audit is proved here against a deliberately broken chain first, so a clean
 * result on the real chain means something.
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";

interface Report {
  migrations: number;
  functionsCreated: number;
  undefined: string[];
  forward: string[];
  guarded: string[];
}

const audit = (dir: string): Report =>
  JSON.parse(
    execFileSync(
      process.execPath,
      ["scripts/audit-migration-functions.mjs", "--json", `--dir=${dir}`],
      { encoding: "utf8" },
    ),
  ) as Report;

describe("migration function dependencies", () => {
  it("catches a chain that calls a helper nothing creates", () => {
    const report = audit("src/lib/db/__fixtures__/migrations-broken");
    expect(report.migrations).toBe(1);
    expect(report.undefined.join(" ")).toContain("missing_helper");
    expect(report.undefined.join(" ")).toContain("never_created");
  });

  it("finds nothing undefined in the real chain", () => {
    const report = audit("supabase/migrations");
    expect(report.migrations).toBeGreaterThan(800);
    // The chain creates hundreds of functions; every reference it makes is to
    // one of them, or is guarded by to_regprocedure.
    expect(report.functionsCreated).toBeGreaterThan(200);
    expect(report.undefined).toEqual([]);
    expect(report.forward).toEqual([]);
  });

  it("creates the price consensus function before it is pinned", () => {
    // The specific report that started this: the pin migration is guarded, and
    // the function itself is created by an earlier migration.
    const report = audit("supabase/migrations");
    expect(report.guarded.join(" ")).not.toContain("price_submissions_consensus");
    expect(report.undefined.join(" ")).not.toContain("price_submissions_consensus");
  });
});
