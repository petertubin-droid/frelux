import { describe, it, expect, vi, beforeEach } from "vitest";

// getMyConversations and getUnreadCount used to answer "no conversations" and
// "0 unread" during an outage. With throwOnError the caller is told; without
// it the old quiet answer stays.
const state = vi.hoisted(() => ({
  rpcFails: false,
  failTables: new Set<string>(),
}));

vi.mock("@/lib/supabase", () => {
  const builder = (table: string) => {
    const result = () =>
      state.failTables.has(table)
        ? { data: null, error: { message: `${table} down` }, count: null }
        : table === "pro_profiles"
          ? { data: { id: "p1" }, error: null }
          : table === "pro_messages"
            ? { data: null, error: null, count: 3 }
            : { data: [{ id: "c1" }], error: null };
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "neq", "in", "order"]) q[m] = () => q;
    q.maybeSingle = () => Promise.resolve(result());
    q.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      Promise.resolve(result()).then(res, rej);
    return q;
  };
  return {
    isSupabaseConfigured: true,
    supabase: {
      from: (t: string) => builder(t),
      rpc: async () =>
        state.rpcFails
          ? { data: null, error: { message: "rpc down" } }
          : {
              data: [
                {
                  conversation: { id: "c1" },
                  other_party: null,
                  last_message_body: "Hi",
                  unread_count: "2",
                },
              ],
              error: null,
            },
      auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    },
  };
});

import { getMyConversations, getUnreadCount } from "./pro-connect";

beforeEach(() => {
  state.rpcFails = false;
  state.failTables = new Set();
});

describe("getMyConversations read failures", () => {
  it("uses the table fallback when only the RPC fails", async () => {
    state.rpcFails = true;
    await expect(
      getMyConversations({ throwOnError: true }),
    ).resolves.toHaveLength(1);
  });

  it("throws when the RPC and the fallback both fail and throwOnError is set", async () => {
    state.rpcFails = true;
    state.failTables.add("pro_conversations");
    await expect(getMyConversations({ throwOnError: true })).rejects.toBeTruthy();
  });

  it("keeps the quiet empty answer for callers that did not opt in", async () => {
    state.rpcFails = true;
    state.failTables.add("pro_conversations");
    await expect(getMyConversations()).resolves.toEqual([]);
  });
});

describe("getUnreadCount read failures", () => {
  it("counts unread messages when every read works", async () => {
    await expect(getUnreadCount({ throwOnError: true })).resolves.toBe(3);
  });

  it.each(["pro_conversations", "pro_profiles", "pro_messages"])(
    "throws when %s fails and throwOnError is set",
    async (table) => {
      state.failTables.add(table);
      await expect(getUnreadCount({ throwOnError: true })).rejects.toBeTruthy();
    },
  );

  it("keeps the quiet 0 for callers that did not opt in", async () => {
    state.failTables.add("pro_messages");
    await expect(getUnreadCount()).resolves.toBe(0);
  });
});
