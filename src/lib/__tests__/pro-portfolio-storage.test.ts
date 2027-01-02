/**
 * The public pro-portfolio bucket must only take images, of bounded size,
 * into the uploader's own profile folder.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "supabase/migrations");
const sql = readFileSync(join(dir, "20270102190000_pro_portfolio_storage_hardening.sql"), "utf8");

describe("pro-portfolio storage rules", () => {
  it("limits the bucket to images of at most 10 MB", () => {
    expect(sql).toMatch(/file_size_limit\s*=\s*10485760/);
    expect(sql).toMatch(/allowed_mime_types\s*=\s*array\['image\/jpeg'/);
    expect(sql).not.toMatch(/image\/svg/);
  });

  it("only lets owners upload into their own profile folder", () => {
    expect(sql).toMatch(/owns_pro_profile_folder\(\(storage\.foldername\(name\)\)\[1\]\)/);
    expect(sql).toMatch(/user_id = auth\.uid\(\)/);
    expect(sql).toMatch(/revoke all on function public\.owns_pro_profile_folder\(text\) from public, anon/);
  });

  it("no later migration reopens uploads to any folder", () => {
    const later = readdirSync(dir).filter((f) => f.endsWith(".sql") && f > "20270102190000");
    for (const f of later) {
      const body = readFileSync(join(dir, f), "utf8");
      expect(body, f).not.toMatch(/with check\s*\(\s*bucket_id\s*=\s*'pro-portfolio'\s*\)/i);
    }
  });
});
