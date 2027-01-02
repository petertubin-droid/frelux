import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "supabase/migrations");
const PRIVATE = ["contact_phone", "phone_number", "nin_number", "mobile_number"];

// The newest migration that re-grants pro_profiles columns to the browser
// roles decides what the public API can read.
function latestGrantMigration() {
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .filter((f) => {
      const sql = readFileSync(join(dir, f), "utf8");
      return /grant\s+select\s*\(%s\)\s+on\s+public\.pro_profiles/i.test(sql);
    });
  return files[files.length - 1];
}

describe("pro_profiles private columns", () => {
  it("the latest browser grant excludes every private column", () => {
    const f = latestGrantMigration();
    const sql = readFileSync(join(dir, f), "utf8");
    expect(sql).toMatch(/revoke select on public\.pro_profiles from anon, authenticated/i);
    const exclusion = sql.match(/column_name not in \(([^)]*)\)/i)?.[1] ?? "";
    for (const col of PRIVATE) expect(exclusion).toContain(`'${col}'`);
  });

  it("no later migration grants table-wide SELECT on pro_profiles to browser roles", () => {
    const f = latestGrantMigration();
    const later = readdirSync(dir).filter((x) => x.endsWith(".sql") && x > f);
    for (const x of later) {
      const sql = readFileSync(join(dir, x), "utf8");
      expect(sql).not.toMatch(
        /grant\s+(select|all)[^;(]*\s+on\s+(table\s+)?public\.pro_profiles\s+to[^;]*(anon|authenticated)/i,
      );
    }
  });

  it("the published e-mail is refused to signed-out callers", () => {
    const sql = readFileSync(
      join(dir, "20270102180000_pro_profiles_private_columns_lockdown.sql"),
      "utf8",
    );
    expect(sql).toMatch(/if auth\.uid\(\) is null then\s+return null;/i);
    expect(sql).toMatch(/revoke all on function public\.get_pro_public_email\(text\) from public, anon/i);
  });
});
