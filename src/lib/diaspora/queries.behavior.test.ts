/**
 * The diaspora data layer must not turn a failure into a success: a read that
 * fails throws (the page says so), and an approval that row-level security
 * refused (no error, no rows) is reported as not saved.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  result: { data: null as unknown, error: null as unknown },
  calls: [] as string[],
}));
vi.mock("@/lib/supabase", () => {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "is", "update", "insert"])
    chain[m] = (..._a: unknown[]) => {
      state.calls.push(m);
      return chain;
    };
  chain.then = (resolve: (v: unknown) => void) => resolve(state.result);
  return {
    supabase: {
      from: () => chain,
      auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    },
  };
});

import { decideExpense, decideMilestone, fetchExpenses } from "./queries";

beforeEach(() => {
  state.calls = [];
  state.result = { data: null, error: null };
});

describe("diaspora queries", () => {
  it("throws when the expense read fails instead of returning no expenses", async () => {
    state.result = { data: null, error: { message: "timeout" } };
    await expect(fetchExpenses("p1")).rejects.toThrow("timeout");
  });

  it("reports an approval that matched no rows as not saved", async () => {
    state.result = { data: [], error: null };
    const r = await decideExpense({
      id: "e1",
      projectId: "p1",
      decision: "approved",
    });
    expect(r.error).toMatch(/This was not saved/);
    expect(state.calls).toContain("select");
    const m = await decideMilestone({
      id: "s1",
      projectId: "p1",
      decision: "approved",
    });
    expect(m.error).toMatch(/This was not saved/);
  });

  it("accepts an approval that returned its row", async () => {
    state.result = { data: [{ id: "e1" }], error: null };
    const r = await decideExpense({
      id: "e1",
      projectId: "p1",
      decision: "approved",
    });
    expect(r).toEqual({});
  });
});
