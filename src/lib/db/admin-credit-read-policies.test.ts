import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const sql = readFileSync(
  join(root, "supabase/migrations/20261224130000_admin_read_all_credit_data.sql"),
  "utf8",
);
const rollback = readFileSync(
  join(root, "supabase/migrations/rollback/20261224130000_admin_read_all_credit_data_rollback.sql"),
  "utf8",
);
// Strip comments so prose can't satisfy or break the checks.
const code = sql.replace(/--.*$/gm, "").toLowerCase();

const TABLES = [
  "credit_wallets",
  "credit_transactions",
  "rewarded_ad_credit_events",
  "ai_feature_usage",
];

describe("admin read access to every user's credit data", () => {
  it.each(TABLES)("%s gets an admin-only SELECT policy", (table) => {
    const re = new RegExp(
      `create policy "${table}_admin_read" on public\\.${table}\\s+for select to authenticated using \\(public\\.is_admin\\(\\)\\);`,
    );
    expect(code).toMatch(re);
    expect(code).toContain(`drop policy if exists "${table}_admin_read" on public.${table};`);
    expect(code).toContain(`grant select on public.${table}`);
  });

  it("only widens reads: no write policy, no write grant, nothing for anon", () => {
    expect(code).not.toMatch(/for (insert|update|delete|all)\b/);
    expect(code).not.toMatch(/grant\s+(insert|update|delete|all)/);
    expect(code).not.toMatch(/\banon\b/);
    expect(code).not.toMatch(/using \(true\)/);
  });

  it("keeps the read-own policies (users still see only their own rows)", () => {
    expect(code).not.toMatch(/drop policy[^;]*read_own/);
  });

  it("rollback drops exactly the four admin policies", () => {
    const rb = rollback.replace(/--.*$/gm, "").toLowerCase();
    for (const t of TABLES) {
      expect(rb).toContain(`drop policy if exists "${t}_admin_read" on public.${t};`);
    }
    expect(rb.match(/drop policy/g)).toHaveLength(4);
  });
});
