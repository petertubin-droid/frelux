/**
 * Audit item 32: Screeding, POP Ceiling and Tile pages got 400s on
 * em_waste_configs and em_engine_settings because the hook asked for columns
 * the tables do not have. This fake answers like PostgREST does: an unknown
 * column is a 400 with no data, so the test fails the way the live site did.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const COLUMNS: Record<string, string[]> = {
  // supabase/migrations/20260825000000_phase42_engine_integration.sql
  em_waste_configs: [
    "id", "scope_level", "country_code", "market_code", "material_category",
    "rule_id", "waste_percent", "is_override", "source", "description",
    "is_active", "created_at", "updated_at",
  ],
  em_engine_settings: [
    "id", "setting_key", "setting_value", "setting_type", "category",
    "description", "is_editable", "created_at", "updated_at",
  ],
};

const ROWS: Record<string, Record<string, unknown>[]> = {
  em_waste_configs: [
    { id: "g", scope_level: "global", country_code: null, market_code: null, material_category: null, waste_percent: 8, is_active: true },
    { id: "c", scope_level: "category", country_code: null, market_code: null, material_category: "screeding", waste_percent: 12, is_active: true },
  ],
  em_engine_settings: [
    { id: "s1", setting_key: "primer_coverage_m2_per_l", setting_value: 11, category: "material", description: null },
  ],
};

const requests: { table: string; status: number }[] = [];

function query(table: string, cols: string) {
  const unknown = cols.split(",").map((c) => c.trim()).filter((c) => !COLUMNS[table].includes(c));
  const result = unknown.length
    ? { data: null, error: { code: "42703", message: `column ${table}.${unknown[0]} does not exist` }, status: 400 }
    : { data: ROWS[table], error: null, status: 200 };
  requests.push({ table, status: result.status });
  const chain = {
    eq: () => chain,
    order: () => chain,
    then: (cb: (r: typeof result) => unknown) => Promise.resolve(cb(result)),
  };
  return chain;
}

vi.mock("@/lib/supabase", () => ({
  supabase: { from: (table: string) => ({ select: (cols: string) => query(table, cols) }) },
}));

import { useEngineFeatures } from "./use-engine-features";

describe("useEngineFeatures reads the engine tables by their real columns", () => {
  beforeEach(() => {
    requests.length = 0;
  });

  it("sends no request the database rejects (no 400 on either table)", async () => {
    const { result } = renderHook(() => useEngineFeatures({ calculatorType: "screeding" }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(requests.map((r) => r.table).sort()).toEqual(["em_engine_settings", "em_waste_configs"]);
    expect(requests.every((r) => r.status === 200)).toBe(true);
  });

  it("applies the admin's per-calculator waste stored in material_category", async () => {
    const { result } = renderHook(() =>
      useEngineFeatures({ calculatorType: "screeding", fallbackWastePercent: 10 }),
    );
    await waitFor(() => expect(result.current.wasteResolution.source).toBe("category"));
    expect(result.current.wasteResolution.wastePercent).toBe(12);
  });

  it("falls to the global row for a calculator with no category row", async () => {
    const { result } = renderHook(() =>
      useEngineFeatures({ calculatorType: "tiling", fallbackWastePercent: 10 }),
    );
    await waitFor(() => expect(result.current.wasteResolution.source).toBe("global"));
    expect(result.current.wasteResolution.wastePercent).toBe(8);
  });

  it("returns admin settings by setting_key", async () => {
    const { result } = renderHook(() => useEngineFeatures({ calculatorType: "screeding" }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.getSettingValue("primer_coverage_m2_per_l", 0)).toBe(11);
    expect(result.current.getSettingValue("missing", 5)).toBe(5);
  });
});
