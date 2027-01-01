/**
 * Audit item 32: logged-out visitors' pages asked for tables only signed-in
 * users may read, and each answer was a refused request (401) in the console.
 * The fake client below answers like the live database: a table in
 * SIGNED_IN_ONLY refuses a request without a session.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const SIGNED_IN_ONLY = new Set([
  "escrow_contracts",
  "boq_templates",
  "project_sites",
  "code_registry_status",
  "market_index_series",
  "ai_usage_daily",
]);

const state = vi.hoisted(() => ({
  session: null as null | { user: { id: string } },
  requests: [] as { table: string; status: number }[],
}));

const ROWS: Record<string, unknown[]> = {
  escrow_contracts: [{ id: "e1", title: "Roof job" }],
  boq_templates: [{ id: "t1", name: "Bungalow" }],
  project_sites: [{ id: "s1", label: "Lekki plot" }],
  code_registry_status: [
    { entry_key: "k1", family_id: "f", domain: "d", document: "doc", status: "current", note: null, reviewer: "r", updated_at: "2026-12-01" },
  ],
  market_index_series: [{ market: "US", index_code: "PPI", index_value: "101.5" }],
  ai_usage_daily: [{ uses_consumed: 2 }],
};

function builder(table: string) {
  const answer = () => {
    const refused = SIGNED_IN_ONLY.has(table) && !state.session;
    const result = refused
      ? { data: null, error: { message: "permission denied", code: "42501" }, status: 401 }
      : { data: ROWS[table] ?? [], error: null, status: 200 };
    state.requests.push({ table, status: result.status });
    return result;
  };
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit", "in", "gte", "lte"]) chain[m] = () => chain;
  chain.maybeSingle = () => {
    const r = answer();
    return Promise.resolve({ ...r, data: Array.isArray(r.data) ? (r.data[0] ?? null) : r.data });
  };
  chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
    Promise.resolve(answer()).then(ok, bad);
  return chain;
}

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (table: string) => builder(table),
    auth: { getSession: async () => ({ data: { session: state.session } }) },
    functions: { invoke: async () => ({ data: null, error: null }) },
  },
}));

import { fetchMyEscrowContracts } from "@/lib/payments/escrow-client";
import { fetchTemplates } from "@/lib/boq/queries";
import { fetchSites } from "@/lib/site-intelligence/queries";
import { fetchStatusOverlay } from "@/lib/codes/status-store";
import { listIndexSeries } from "@/lib/market-intelligence/data";
import { getAiUsageStatus, type AiAccessConfig } from "@/lib/ai-access";

const config: AiAccessConfig = {
  aiEnabled: true,
  accessMode: "free",
  dailyFreeUses: 3,
  rewardedEnabled: false,
  paidEnabled: false,
  paidPrice: 0,
  paidCurrency: "USD",
  resetPeriod: "daily",
  adminOverride: true,
};

async function visitAll(userId: string | null) {
  return {
    escrow: await fetchMyEscrowContracts(),
    templates: await fetchTemplates(),
    sites: await fetchSites(),
    codes: await fetchStatusOverlay(),
    index: await listIndexSeries(),
    usage: await getAiUsageStatus(config, userId),
  };
}

describe("logged-out visitor", () => {
  beforeEach(() => {
    state.session = null;
    state.requests.length = 0;
  });

  it("makes no request the database refuses on Escrow, BOQ Studio, Site Intelligence, Code Reference, AI Colour Assistant and Market Intelligence", async () => {
    await visitAll(null);
    expect(state.requests.filter((r) => r.status === 401)).toEqual([]);
  });

  it("gets each page's empty state, not an error message", async () => {
    const r = await visitAll(null);
    expect(r.escrow).toEqual([]);
    expect(r.templates).toEqual({ templates: [], error: null });
    expect(r.sites).toEqual([]);
    expect(r.codes).toEqual({ overlay: {}, rows: [], error: null });
    expect(r.index).toEqual({ ok: true, data: [] });
    expect(r.usage).toMatchObject({ usedToday: 0, remaining: 3, isAuthenticated: false });
  });
});

describe("signed-in user", () => {
  beforeEach(() => {
    state.session = { user: { id: "u1" } };
    state.requests.length = 0;
  });

  it("still reads every table and sees their data", async () => {
    const r = await visitAll("u1");
    expect(new Set(state.requests.map((q) => q.table))).toEqual(SIGNED_IN_ONLY);
    expect(r.escrow).toHaveLength(1);
    expect(r.templates.templates).toHaveLength(1);
    expect(r.sites).toHaveLength(1);
    expect(r.codes.rows).toHaveLength(1);
    expect(r.index.ok && r.index.data[0].index_value).toBe(101.5);
    expect(r.usage).toMatchObject({ usedToday: 2, remaining: 1, isAuthenticated: true });
  });
});

describe("edge gateway call for a visitor", () => {
  let seen: Headers | undefined;
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("VITE_R2_WORKER_URL", "https://files.example");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_u: RequestInfo, init?: RequestInit) => {
        seen = new Headers(init?.headers);
        return new Response(JSON.stringify({ configured: false }), { status: 200 });
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("carries the anon Authorization header Supabase's function gateway requires", async () => {
    const { invokeAtEdge } = await import("@/lib/edge/gateway");
    const res = await invokeAtEdge("market-stocks", { action: "status" });
    expect(res?.ok).toBe(true);
    expect(seen?.get("authorization")).toBe("Bearer anon-key");
  });

  it("keeps a signed-in user's token, and leaves cacheable reads unauthenticated so the edge can cache them", async () => {
    const { invokeAtEdge } = await import("@/lib/edge/gateway");
    await invokeAtEdge("market-stocks", {}, { accessToken: "user-token" });
    expect(seen?.get("authorization")).toBe("Bearer user-token");
    await invokeAtEdge("market-stocks", {}, { cacheable: true });
    expect(seen?.get("authorization")).toBeNull();
  });
});
