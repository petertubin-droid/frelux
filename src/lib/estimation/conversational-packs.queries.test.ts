import { describe, it, expect, vi, beforeEach } from "vitest";

// Row-level security refuses a write with no error and no rows. The query
// layer must say so, or the admin is told "saved" when nothing was.
const result = vi.hoisted(() => ({ value: { data: [] as unknown[], error: null as unknown } }));

vi.mock("@/lib/supabase", () => {
  const chain: Record<string, unknown> = {};
  for (const m of ["insert", "update", "delete", "eq", "select"]) chain[m] = vi.fn(() => chain);
  chain.then = (res: (v: unknown) => unknown) => Promise.resolve(result.value).then(res);
  return { supabase: { from: vi.fn(() => chain) }, isSupabaseConfigured: true };
});

import {
  createConversationalPack,
  updateConversationalPack,
  deleteConversationalPack,
} from "@/lib/estimation/queries";

beforeEach(() => {
  result.value = { data: [], error: null };
});

describe("conversational pack writes", () => {
  it("report not saved / not deleted when no row comes back", async () => {
    expect(await createConversationalPack({ category: "greeting" })).toMatchObject({ saved: false });
    expect(await updateConversationalPack("p1", { weight: 2 })).toMatchObject({ saved: false });
    expect(await deleteConversationalPack("p1")).toMatchObject({ deleted: false });
  });

  it("report saved / deleted when the row comes back", async () => {
    result.value = { data: [{ id: "p1" }], error: null };
    expect(await createConversationalPack({ category: "greeting" })).toMatchObject({ saved: true });
    expect(await updateConversationalPack("p1", { weight: 2 })).toMatchObject({ saved: true });
    expect(await deleteConversationalPack("p1")).toMatchObject({ deleted: true });
  });

  it("pass a database error through and never report it saved", async () => {
    result.value = { data: null as unknown as unknown[], error: { message: "violates check" } };
    const r = await updateConversationalPack("p1", { weight: -1 });
    expect(r.error).toEqual({ message: "violates check" });
    expect(r.saved).toBe(false);
  });
});
