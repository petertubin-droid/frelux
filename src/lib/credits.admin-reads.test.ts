/**
 * Admin readers must not turn a refused or failed read into an empty list
 * (which the admin pages would show as "no wallets", "0 credits issued").
 * Token price switch-off must touch only the pack being edited.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  results: [] as Array<{ data: unknown; error: unknown }>,
  calls: [] as Array<[string, ...unknown[]]>,
}));

vi.mock("@/lib/supabase-lazy", () => {
  const next = () =>
    state.results.shift() ?? { data: null, error: null };
  const makeChain = () => {
    const chain: Record<string, unknown> = {};
    for (const k of ["select", "order", "limit", "eq", "update", "upsert"])
      chain[k] = vi.fn((...a: unknown[]) => {
        state.calls.push([k, ...a]);
        return chain;
      });
    chain.maybeSingle = vi.fn(() => Promise.resolve(next()));
    chain.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve(next()).then(res, rej);
    return chain;
  };
  return {
    getSupabase: vi.fn(() =>
      Promise.resolve({
        from: vi.fn((t: string) => {
          state.calls.push(["from", t]);
          return makeChain();
        }),
      }),
    ),
    isSupabaseConfigured: true,
    getFunctionErrorMessage: vi.fn(),
  };
});

import {
  adminGetAllWallets,
  adminGetAllTransactions,
  adminGetAllFeatureCosts,
  adminGetRewardedAdConfig,
  adminGetAllAdCreditEvents,
  adminGetAllAiFeatureUsage,
} from "@/lib/credits";
import {
  adminGetTokenPurchaseConfig,
  adminGetTokenPurchases,
  adminGetTokenPrices,
  adminSaveTokenPrice,
  getTokenPurchasePrices,
} from "@/lib/token-purchase";

beforeEach(() => {
  state.results = [];
  state.calls = [];
});

const denied = { data: null, error: { message: "permission denied" } };

describe("admin readers report failed reads", () => {
  const readers: Array<[string, () => Promise<unknown>, RegExp]> = [
    ["wallets", () => adminGetAllWallets(100), /credit wallets/],
    ["transactions", () => adminGetAllTransactions(100), /credit transactions/],
    ["feature costs", () => adminGetAllFeatureCosts(), /AI feature costs/],
    ["ad config", () => adminGetRewardedAdConfig(), /rewarded ad config/],
    ["ad events", () => adminGetAllAdCreditEvents(100), /rewarded ad events/],
    ["feature usage", () => adminGetAllAiFeatureUsage(100), /AI feature usage/],
    ["token config", () => adminGetTokenPurchaseConfig(), /token pack config/],
    ["token purchases", () => adminGetTokenPurchases(100), /token purchases/],
    ["token prices", () => adminGetTokenPrices(), /token prices/],
  ];

  it.each(readers)("%s: a database error throws, naming what failed", async (_n, read, what) => {
    state.results = [denied];
    await expect(read()).rejects.toThrow(what);
    state.results = [denied];
    await expect(read()).rejects.toThrow(/permission denied/);
  });

  it("rows still come back on success", async () => {
    state.results = [{ data: [{ user_id: "u1", balance: 5 }], error: null }];
    expect(await adminGetAllWallets(100)).toEqual([{ user_id: "u1", balance: 5 }]);
    state.results = [{ data: [{ id: "e1" }], error: null }];
    expect(await adminGetAllAdCreditEvents(100)).toEqual([{ id: "e1" }]);
  });

  it("a missing singleton row is null, not an error", async () => {
    state.results = [{ data: null, error: null }];
    expect(await adminGetRewardedAdConfig()).toBeNull();
    state.results = [{ data: null, error: null }];
    expect(await adminGetTokenPurchaseConfig()).toBeNull();
  });

  it("the customer-facing price reader still falls back quietly", async () => {
    state.results = [denied];
    expect(await getTokenPurchasePrices()).toEqual([]);
  });
});

describe("adminSaveTokenPrice switch-off", () => {
  const eqs = () =>
    state.calls.filter((c) => c[0] === "eq").map((c) => [c[1], c[2]]);

  it("deactivates only the edited pack's row for that currency", async () => {
    state.results = [{ data: null, error: null }];
    expect(await adminSaveTokenPrice("USD", 0, 2)).toBe(true);
    expect(eqs()).toEqual([
      ["pack_id", 2],
      ["currency_code", "USD"],
    ]);
    expect(state.calls.filter((c) => c[0] === "update")).toHaveLength(1);
  });

  it("falls back to the per-currency row on databases without pack_id", async () => {
    state.results = [
      { data: null, error: { code: "42703", message: 'column "pack_id" does not exist' } },
      { data: null, error: null },
    ];
    expect(await adminSaveTokenPrice("GBP", 0)).toBe(true);
    expect(eqs()).toEqual([
      ["pack_id", 1],
      ["currency_code", "GBP"],
      ["currency_code", "GBP"],
    ]);
  });

  it("any other error is a failure, with no all-packs fallback", async () => {
    state.results = [{ data: null, error: { code: "08006", message: "connection lost" } }];
    expect(await adminSaveTokenPrice("EUR", 0, 1)).toBe(false);
    expect(state.calls.filter((c) => c[0] === "update")).toHaveLength(1);
  });
});
