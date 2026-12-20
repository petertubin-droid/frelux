/**
 * updateMaterialPrice under row-level security: a visitor who may not change
 * the catalogue gets no error from the update, only no row back. That must
 * be reported, and no history entry written for a change that did not happen.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const calls = vi.hoisted(() => ({ inserts: [] as unknown[], updatedRows: [] as unknown[] }));
vi.mock("@/lib/supabase", () => {
  const from = (table: string) => {
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = () => chain;
    chain.single = async () => ({
      data: { current_price: 8000, name: "Cement", category: "cement", package_unit: "bag" },
      error: null,
    });
    chain.update = () => ({
      eq: () => ({ select: async () => ({ data: calls.updatedRows, error: null }) }),
    });
    chain.insert = async (row: unknown) => {
      calls.inserts.push({ table, row });
      return { error: null };
    };
    return chain;
  };
  return { supabase: { from } };
});

import { updateMaterialPrice } from "../project-intelligence";

beforeEach(() => {
  calls.inserts.length = 0;
});

describe("updateMaterialPrice", () => {
  it("throws, and writes no history, when the update changed no row", async () => {
    calls.updatedRows = [];
    await expect(updateMaterialPrice("c", 9000)).rejects.toThrow(
      /only an administrator can update catalogue prices/,
    );
    expect(calls.inserts).toHaveLength(0);
  });

  it("writes the history entry from the old price once the row is changed", async () => {
    calls.updatedRows = [{ id: "c" }];
    await updateMaterialPrice("c", 9000, "Depot");
    expect(calls.inserts).toEqual([
      {
        table: "material_price_history",
        row: expect.objectContaining({ old_price: 8000, new_price: 9000, price_source: "Depot", unit: "bag" }),
      },
    ]);
  });
});
