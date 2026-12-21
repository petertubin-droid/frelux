// =========================================================
// FRELUX API PORTAL CLIENT TESTS (Phase 7)
//
// The §3 key contract at the client:
//   * create/rotate return the raw key EXACTLY ONCE, store
//     only SHA-256 hash + display prefix
//   * key_hash is never in the selected display columns
//   * the client cannot influence plan prices - checkout only
//     starts a payment session with the plan KEY
//   * usage summaries aggregate honestly from raw rows
// =========================================================
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn(),
    functions: { invoke: vi.fn() },
    auth: { getSession: vi.fn() },
  },
}));

import { supabase } from "@/lib/supabase";
import {
  listApiKeys,
  createApiKey,
  revokeApiKey,
  restoreApiKey,
  rotateApiKey,
  updateApiKeyLimits,
  getUsageSummary,
  getPlans,
  initializeApiPlanCheckout,
} from "@/lib/frelix-api/portal-client";

const from = supabase.from as ReturnType<typeof vi.fn>;

function chain(
  result: { data?: unknown; error?: { message: string } | null } = {},
) {
  // Thenable query builder: the client awaits whatever chain-end it
  // reaches, so every method returns the same thenable.
  const captured: Record<string, unknown> = {};
  const outcome = () =>
    Promise.resolve({ data: result.data ?? [], error: result.error ?? null });
  const q: Record<string, unknown> = {
    select: (cols?: string) => {
      captured.select = cols;
      return q;
    },
    order: () => q,
    eq: (_c: string, _v: unknown) => q,
    gte: () => q,
    limit: () => q,
    insert: (row: Record<string, unknown>) => {
      captured.insert = row;
      return {
        select: () => ({
          single: () =>
            Promise.resolve({
              data: result.data ?? null,
              error: result.error ?? null,
            }),
        }),
      };
    },
    update: (row: Record<string, unknown>) => {
      captured.update = row;
      // .eq() terminates some chains (revoke/restore/limits) and
      // continues with .select().single() in rotate - support both.
      const eqResult = {
        select: () => ({
          single: () =>
            Promise.resolve({
              data: result.data ?? null,
              error: result.error ?? null,
            }),
        }),
        then: (
          onFulfilled: (v: {
            data: unknown;
            error: { message: string } | null;
          }) => unknown,
        ) => outcome().then(onFulfilled),
      };
      return { eq: () => eqResult };
    },
    then: (
      onFulfilled: (v: {
        data: unknown;
        error: { message: string } | null;
      }) => unknown,
    ) => outcome().then(onFulfilled),
  };
  return Object.assign(q, { __captured: captured });
}

const invoke = supabase.functions.invoke as ReturnType<typeof vi.fn>;

beforeEach(() => {
  from.mockReset();
  invoke.mockReset();
  vi.mocked(supabase.auth.getSession).mockReset();
});

// supabase-js hands a non-2xx function reply back as an error whose
// `context` is the Response; frelix-api answers { error: { code, message } }.
function httpError(status: number, body: unknown) {
  return Object.assign(
    new Error("Edge Function returned a non-2xx status code"),
    {
      context: new Response(JSON.stringify(body), { status }),
    },
  );
}

const ROW = {
  id: "k1",
  name: "prod",
  key_prefix: "FLX-ABCD",
  status: "active",
  permissions: ["*"],
  plan_key: "free",
  rate_limit_per_minute: 60,
  daily_quota: 1000,
  monthly_quota: 30000,
  expires_at: null,
  last_used_at: null,
  created_at: "2026-09-01T00:00:00Z",
  updated_at: "2026-09-01T00:00:00Z",
};

describe("listApiKeys", () => {
  it("selects display columns ONLY: key_hash never leaves the database", async () => {
    from.mockReturnValue(chain({ data: [ROW] }));
    const keys = await listApiKeys();
    expect(keys[0].id).toBe("k1");
    const q = from.mock.results[0].value as {
      __captured: Record<string, string>;
    };
    expect(q.__captured.select).not.toContain("key_hash");
    expect(q.__captured.select).toContain("key_prefix");
  });

  it("coerces non-array permissions to [] and rethrows DB errors", async () => {
    from.mockReturnValue(chain({ data: [{ ...ROW, permissions: "weird" }] }));
    expect((await listApiKeys())[0].permissions).toEqual([]);
    from.mockReturnValue(chain({ error: { message: "RLS" } }));
    await expect(listApiKeys()).rejects.toThrow("RLS");
  });
});

// Subscribers have no INSERT/UPDATE policy on frelux_api_keys, so the
// client must never write the table directly: every key change goes
// through the frelix-api /v1/keys routes, which set plan and quotas.
describe("createApiKey", () => {
  it("asks /v1/keys to issue the key with the trimmed name only, and returns the raw key once", async () => {
    invoke.mockResolvedValue({
      data: { ...ROW, key: "FLX-" + "a".repeat(28), warning: "Store it" },
      error: null,
    });
    const created = await createApiKey("  Prod key  ", "enterprise", ["*"]);
    expect(from).not.toHaveBeenCalled(); // no direct table write
    expect(invoke).toHaveBeenCalledWith("frelix-api/v1/keys", {
      method: "POST",
      body: { name: "Prod key" }, // plan and scopes are the server's call
    });
    expect(created.rawKey).toBe("FLX-" + "a".repeat(28));
    expect(created.row.id).toBe("k1");
    expect(created.row.plan_key).toBe("free");
  });

  it.each([
    ["", "empty"],
    [" ".repeat(101), "over-long"],
  ])("rejects a %s name before any request", async (name) => {
    await expect(createApiKey(name)).rejects.toThrow("1–100");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("shows the server's own message when issuing fails", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(503, {
        error: {
          code: "key_creation_failed",
          message: "No active plan is configured. Contact the FRELUX owner.",
        },
      }),
    });
    await expect(createApiKey("Prod")).rejects.toThrow(
      "No active plan is configured. Contact the FRELUX owner.",
    );
  });

  it("refuses a reply that carries no key rather than reporting success", async () => {
    invoke.mockResolvedValue({ data: { id: "k1" }, error: null });
    await expect(createApiKey("Prod")).rejects.toThrow("Key creation failed.");
  });
});

describe("revoke / restore / updateLimits", () => {
  it("revoke sends DELETE /v1/keys/:id and writes nothing itself", async () => {
    invoke.mockResolvedValue({
      data: { id: "k1", status: "revoked" },
      error: null,
    });
    await revokeApiKey("k1");
    expect(invoke).toHaveBeenCalledWith("frelix-api/v1/keys/k1", {
      method: "DELETE",
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("restore (admin console) writes status active keyed by id", async () => {
    const q = chain();
    from.mockReturnValue(q);
    await restoreApiKey("k1");
    expect(
      (q as { __captured: { update: Record<string, unknown> } }).__captured
        .update,
    ).toEqual({ status: "active" });
  });

  it("updateApiKeyLimits passes the patch through unchanged", async () => {
    const q = chain();
    from.mockReturnValue(q);
    await updateApiKeyLimits("k1", { daily_quota: 500 });
    expect(
      (q as { __captured: { update: Record<string, unknown> } }).__captured
        .update,
    ).toEqual({ daily_quota: 500 });
  });

  it("revoke failures throw the server's message", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(404, {
        error: { code: "not_found", message: "Key not found (or not yours)." },
      }),
    });
    await expect(revokeApiKey("k1")).rejects.toThrow(
      "Key not found (or not yours).",
    );
  });
});

describe("rotateApiKey", () => {
  it("asks /v1/keys/:id/rotate for a NEW raw key and returns it once", async () => {
    invoke.mockResolvedValue({
      data: {
        id: "k1",
        name: "prod",
        key_prefix: "FLX-BBBB",
        status: "active",
        key: "FLX-" + "b".repeat(28),
      },
      error: null,
    });
    const res = await rotateApiKey("k1");
    expect(invoke).toHaveBeenCalledWith("frelix-api/v1/keys/k1/rotate", {
      method: "POST",
    });
    expect(res.rawKey).toBe("FLX-" + "b".repeat(28));
    expect(from).not.toHaveBeenCalled();
  });

  it("a revoked key's refusal reaches the caller in plain words", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(409, {
        error: {
          code: "key_not_rotatable",
          message:
            "This key is revoked and cannot be rotated. Create a new key.",
        },
      }),
    });
    await expect(rotateApiKey("k1")).rejects.toThrow(
      "This key is revoked and cannot be rotated. Create a new key.",
    );
  });

  it("a transport failure without a body still throws", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: new Error("Failed to fetch"),
    });
    await expect(rotateApiKey("k1")).rejects.toThrow("Failed to fetch");
  });
});

describe("getUsageSummary", () => {
  it("aggregates today / month / per-key / status codes from raw rows", async () => {
    // Anchor rows to the CURRENT UTC day so the test is not
    // time-of-day dependent (previously failed between 00:00-01:00 UTC).
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const todayIso = (min: number) =>
      new Date(dayStart.getTime() + min * 60_000).toISOString();
    const beforeTodayIso = () =>
      new Date(dayStart.getTime() - 3_600_000).toISOString(); // yesterday-ish, this month by mock semantics
    from.mockReturnValue(
      chain({
        data: [
          { api_key_id: "k1", status_code: 200, created_at: todayIso(30) },
          { api_key_id: "k1", status_code: 200, created_at: todayIso(60) },
          { api_key_id: "k2", status_code: 429, created_at: beforeTodayIso() },
        ],
      }),
    );
    const s = await getUsageSummary();
    expect(s.thisMonth).toBe(3);
    expect(s.today).toBe(2);
    expect(s.perKeyThisMonth).toEqual({ k1: 2, k2: 1 });
    expect(s.recentStatusCodes).toEqual({ "200": 2, "429": 1 });
  });
});

describe("getPlans", () => {
  it("returns active plans only", async () => {
    const plans = [
      {
        key: "starter",
        name: "Starter",
        config: null,
        active: true,
        sort_order: 1,
      },
    ];
    from.mockReturnValue(chain({ data: plans }));
    expect(await getPlans()).toEqual(plans);
  });
});

describe("initializeApiPlanCheckout", () => {
  it("requires a signed-in session", async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
    } as never);
    const res = await initializeApiPlanCheckout("starter");
    expect(res).toEqual({ error: "Sign in to purchase an API plan." });
  });

  it("starts a session with the plan KEY only: price is server-side", async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: { id: "u1", email: "x@y.z" } } },
    } as never);
    const invoke = vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: { data: { authorization_url: "https://pay/1" } },
      error: null,
    } as never);
    const res = await initializeApiPlanCheckout("starter");
    expect(res).toEqual({ authorization_url: "https://pay/1" });
    const body = (invoke.mock.calls[0][1] as { body: Record<string, unknown> })
      .body;
    expect(body.plan).toBe("starter");
    expect(body.purpose).toBe("api_plan");
    expect(body).not.toHaveProperty("price"); // the client can never set a price
  });

  it("surfaces both transport and function-level errors", async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: { id: "u1", email: "x@y.z" } } },
    } as never);
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: null,
      error: { message: "gateway down" },
    } as never);
    let res = await initializeApiPlanCheckout("starter");
    expect(res).toEqual({ error: "gateway down" });
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: { error: "plan inactive" },
      error: null,
    } as never);
    res = await initializeApiPlanCheckout("starter");
    expect(res).toEqual({ error: "plan inactive" });
  });
});
