import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  describeSupplierWriteError,
  SUPPLIER_USER_MARKET_KEY,
} from "./write-errors";

const MIGRATIONS = join(process.cwd(), "supabase/migrations");
const FILE = "20261223070000_supplier_profiles_one_per_account_market.sql";

describe("one supplier profile per account per market", () => {
  const sql = readFileSync(join(MIGRATIONS, FILE), "utf8");
  const code = sql.replace(/--.*$/gm, "");

  it("keys the rule on account and upper-cased market, not account alone", () => {
    expect(code).toMatch(
      new RegExp(
        `CREATE UNIQUE INDEX IF NOT EXISTS ${SUPPLIER_USER_MARKET_KEY}\\s+ON public\\.supplier_profiles \\(user_id, upper\\(market_code\\)\\)\\s+WHERE user_id IS NOT NULL`,
      ),
    );
    // A per-account index would lock out Supplier Portal multi-market suppliers.
    expect(code).not.toMatch(
      /ON public\.supplier_profiles\s*\(\s*user_id\s*\)/,
    );
  });

  it("never deletes or merges existing profiles, and skips the index when duplicates exist", () => {
    expect(code).not.toMatch(/\b(DELETE|TRUNCATE|DROP TABLE|UPDATE)\b/i);
    expect(code).toMatch(/HAVING count\(\*\) > 1/);
    expect(code.indexOf("IF dup_groups > 0")).toBeLessThan(
      code.indexOf("CREATE UNIQUE INDEX"),
    );
  });

  it("ships a rollback that only drops the index", () => {
    const rollback = readFileSync(
      join(MIGRATIONS, "rollback", FILE.replace(".sql", "_rollback.sql")),
      "utf8",
    ).replace(/--.*$/gm, "");
    expect(rollback.trim()).toBe(
      `DROP INDEX IF EXISTS public.${SUPPLIER_USER_MARKET_KEY};`,
    );
  });

  it("is the newest supplier_profiles uniqueness rule in the chain", () => {
    const later = readdirSync(MIGRATIONS)
      .filter((f) => f.endsWith(".sql") && f > FILE)
      .filter((f) =>
        readFileSync(join(MIGRATIONS, f), "utf8").includes(
          SUPPLIER_USER_MARKET_KEY,
        ),
      );
    expect(later).toEqual([]);
  });
});

describe("describeSupplierWriteError", () => {
  it("turns the account/market duplicate into plain words", () => {
    expect(
      describeSupplierWriteError({
        code: "23505",
        message: `duplicate key value violates unique constraint "${SUPPLIER_USER_MARKET_KEY}"`,
      }),
    ).toMatch(/already has a supplier profile in this market/);
  });

  it("tells a slug clash apart from an account duplicate", () => {
    expect(
      describeSupplierWriteError({
        code: "23505",
        message:
          'duplicate key value violates unique constraint "supplier_profiles_public_slug_key"',
      }),
    ).toMatch(/business name and city/);
  });

  it("passes other errors through unchanged", () => {
    expect(describeSupplierWriteError({ message: "network down" })).toBe(
      "network down",
    );
  });
});
