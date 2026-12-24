/**
 * Admin saves on credits config tables must not report success when RLS
 * filtered the update to zero rows ("no error, no row").
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  result: { data: [] as unknown, error: null as unknown },
  calls: [] as string[],
}));

vi.mock("@/lib/supabase-lazy", () => {
  const chain: Record<string, unknown> = {};
  for (const k of ["update", "eq"])
    chain[k] = vi.fn((..._a: unknown[]) => {
      state.calls.push(k);
      return chain;
    });
  chain.select = vi.fn(() => {
    state.calls.push("select");
    return Promise.resolve(state.result);
  });
  return {
    getSupabase: vi.fn(() => Promise.resolve({ from: vi.fn(() => chain) })),
    isSupabaseConfigured: true,
  };
});

import { adminUpdateAdConfig, adminUpdateFeatureCost } from "@/lib/credits";

beforeEach(() => {
  state.calls.length = 0;
});

describe.each([
  [
    "adminUpdateFeatureCost",
    () => adminUpdateFeatureCost("feat-1", { credit_cost: 4 }),
  ],
  ["adminUpdateAdConfig", () => adminUpdateAdConfig({ credits_per_ad: 4 })],
])("%s", (_name, save) => {
  it("is true when a row came back", async () => {
    state.result = { data: [{ id: 1 }], error: null };
    expect(await save()).toBe(true);
    expect(state.calls).toEqual(["update", "eq", "select"]);
  });

  it("is false when RLS changed no row", async () => {
    state.result = { data: [], error: null };
    expect(await save()).toBe(false);
  });

  it("is false on a database error", async () => {
    state.result = { data: null, error: { message: "denied" } };
    expect(await save()).toBe(false);
  });
});
