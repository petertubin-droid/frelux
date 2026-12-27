import { describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const results: Record<string, { data: unknown; error: unknown }> = {};
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      select: async () => results[table],
    }),
  },
}));

import {
  classifyGateError,
  fetchFeatureGates,
} from "@/lib/entitlements/feature-gate-api";

const MIGRATIONS = resolve(process.cwd(), "supabase/migrations");
const read = (name: string) =>
  readFileSync(resolve(MIGRATIONS, name), "utf8").toLowerCase();

describe("reading the gates when the database refuses", () => {
  it("tells a permission refusal apart from missing tables", () => {
    expect(
      classifyGateError({
        code: "42501",
        message: "permission denied for table feature_gates",
      }),
    ).toBe("permission");
    expect(
      classifyGateError({
        message: "permission denied for table feature_gates",
      }),
    ).toBe("permission");
    expect(
      classifyGateError({
        code: "42P01",
        message: 'relation "feature_gates" does not exist',
      }),
    ).toBe("missing");
    expect(classifyGateError({ code: "PGRST205", message: "x" })).toBe(
      "missing",
    );
    expect(classifyGateError({ message: "Failed to fetch" })).toBe("other");
    expect(classifyGateError(null)).toBeNull();
  });

  it("stays free and reports the cause when access is denied", async () => {
    const denied = {
      data: null,
      error: {
        code: "42501",
        message: "permission denied for table feature_gates",
      },
    };
    results.feature_gates = denied;
    results.feature_gate_prices = denied;
    const result = await fetchFeatureGates();
    expect(result.unavailable).toBe(true);
    expect(result.reason).toBe("permission");
    expect(result.error).toMatch(/permission denied/);
    for (const gate of Object.values(result.gates)) {
      expect(gate.enabled).toBe(false);
    }
    expect(result.prices).toEqual([]);
  });

  it("reports no cause when both tables read", async () => {
    results.feature_gates = { data: [], error: null };
    results.feature_gate_prices = { data: [], error: null };
    const result = await fetchFeatureGates();
    expect(result.unavailable).toBe(false);
    expect(result.reason).toBeNull();
  });
});

describe("feature gate table grants", () => {
  const sql = read("20261227160000_feature_gates_grants.sql");

  it("lets visitors and signed-in users read both tables", () => {
    for (const table of ["feature_gates", "feature_gate_prices"]) {
      expect(sql).toMatch(
        new RegExp(
          `grant select on table public\\.${table} to anon, authenticated;`,
        ),
      );
    }
  });

  it("lets signed-in users write, leaving the admin-only check to RLS", () => {
    for (const table of ["feature_gates", "feature_gate_prices"]) {
      expect(sql).toMatch(
        new RegExp(
          `grant insert, update, delete on table public\\.${table} to authenticated;`,
        ),
      );
      // anon never gets write rights.
      expect(sql).not.toMatch(
        new RegExp(`grant[^;]*(insert|update|delete)[^;]*${table}[^;]*anon`),
      );
    }
    expect(sql).not.toMatch(/grant[^;]*(truncate|references|trigger)/);
    // The write policy that restricts writes to admins is still in place.
    const original = read("20261208120000_feature_gates.sql");
    expect(original).toContain("using (public.is_admin())");
    expect(original).toContain("with check (public.is_admin())");
  });

  it("comes after the original table migration and has a rollback", () => {
    const files = readdirSync(MIGRATIONS)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    expect(
      files.indexOf("20261227160000_feature_gates_grants.sql"),
    ).toBeGreaterThan(files.indexOf("20261208120000_feature_gates.sql"));
    const rollback = readFileSync(
      resolve(
        MIGRATIONS,
        "rollback/20261227160000_feature_gates_grants_rollback.sql",
      ),
      "utf8",
    ).toLowerCase();
    expect(rollback).toContain("revoke");
  });

  it("every table created since the feature gates ships with its grants", () => {
    // Since the 2026-09-10 privilege cleanup a new table is unreadable by the
    // site until it is granted. This catches the next "permission denied".
    const created = new Map<string, string>();
    const granted = new Set<string>();
    for (const file of readdirSync(MIGRATIONS)
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      const text = read(file);
      if (file >= "20261208120000") {
        for (const m of text.matchAll(
          /create table (?:if not exists )?(?:public\.)?(\w+)\s*\(/g,
        )) {
          if (!created.has(m[1])) created.set(m[1], file);
        }
      }
      for (const m of text.matchAll(
        /grant [^;]*? on (?:table )?([^;]*?) to [^;]*;/g,
      )) {
        for (const t of m[1].split(","))
          granted.add(t.trim().replace(/^public\./, ""));
      }
    }
    const missing = [...created].filter(([t]) => !granted.has(t));
    expect(missing).toEqual([]);
  });
});
