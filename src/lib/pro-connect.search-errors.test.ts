import { describe, it, expect, vi, beforeEach } from "vitest";

// A read failure inside searchProfessionals used to come back as an empty
// list, so pages said "no professionals listed" during an outage. With
// throwOnError the caller is told; without it the old quiet answer stays.
const state = vi.hoisted(() => ({ failTable: "" as string }));

vi.mock("@/lib/supabase", () => {
  const builder = (table: string) => {
    const result = () =>
      state.failTable === table || state.failTable === "*"
        ? { data: null, error: { message: `${table} down` }, count: null }
        : {
            data: table === "pro_profiles" ? [] : [{ id: "x1", profile_id: "p1" }],
            error: null,
            count: 0,
          };
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "neq", "or", "in", "gte", "ilike", "order", "range"])
      q[m] = () => q;
    q.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      Promise.resolve(result()).then(res, rej);
    return q;
  };
  return {
    isSupabaseConfigured: true,
    supabase: { from: (t: string) => builder(t) },
  };
});

import { searchProfessionals } from "./pro-connect";

beforeEach(() => {
  state.failTable = "";
});

describe("searchProfessionals read failures", () => {
  it.each([
    "pro_profile_services",
    "pro_locations",
    "pro_profile_locations",
    "pro_profiles",
  ])(
    "throws when %s fails and throwOnError is set",
    async (table) => {
      state.failTable = table;
      await expect(
        searchProfessionals({
          serviceId: "s1",
          state: "Lagos",
          throwOnError: true,
        }),
      ).rejects.toBeTruthy();
    },
  );

  it("keeps the quiet empty answer for callers that did not opt in", async () => {
    state.failTable = "*";
    await expect(searchProfessionals({ state: "Lagos" })).resolves.toEqual({
      profiles: [],
      total: 0,
      hasMore: false,
    });
  });
});
