/**
 * `adminGetCreditOverviewTotals` reads exact overview totals from the
 * `admin_credit_overview_totals()` database function. It returns null only
 * when that function is not deployed; every other failure must throw, so a
 * refused read is never shown as "0 credits issued".
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const state = vi.hoisted(() => ({
  result: { data: null as unknown, error: null as unknown },
  rpcCalls: [] as unknown[][],
}));

vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: vi.fn(() =>
    Promise.resolve({
      rpc: vi.fn((...args: unknown[]) => {
        state.rpcCalls.push(args);
        return Promise.resolve(state.result);
      }),
      from: vi.fn(),
    }),
  ),
  isSupabaseConfigured: true,
  getFunctionErrorMessage: vi.fn(),
}));

import { adminGetCreditOverviewTotals } from "@/lib/credits";

beforeEach(() => {
  state.result = { data: null, error: null };
  state.rpcCalls = [];
});

const ROW = {
  wallet_count: 2431,
  total_issued: 1_250_400,
  total_consumed: 987_650,
  ads_completed: 18_204,
  credits_from_ads: 54_612,
};

describe("adminGetCreditOverviewTotals", () => {
  it("calls the database function and maps every total", async () => {
    state.result = { data: [ROW], error: null };
    expect(await adminGetCreditOverviewTotals()).toEqual({
      walletCount: 2431,
      totalIssued: 1_250_400,
      totalConsumed: 987_650,
      adsCompleted: 18_204,
      creditsFromAds: 54_612,
    });
    expect(state.rpcCalls).toEqual([["admin_credit_overview_totals"]]);
  });

  it("accepts bigint sums sent as strings and a single-object response", async () => {
    state.result = {
      data: { ...ROW, total_issued: "3000000000", wallet_count: "12" },
      error: null,
    };
    const t = await adminGetCreditOverviewTotals();
    expect(t?.totalIssued).toBe(3_000_000_000);
    expect(t?.walletCount).toBe(12);
  });

  it("keeps real zeros (an empty platform) as zeros", async () => {
    state.result = {
      data: [
        { wallet_count: 0, total_issued: 0, total_consumed: 0, ads_completed: 0, credits_from_ads: 0 },
      ],
      error: null,
    };
    expect(await adminGetCreditOverviewTotals()).toEqual({
      walletCount: 0,
      totalIssued: 0,
      totalConsumed: 0,
      adsCompleted: 0,
      creditsFromAds: 0,
    });
  });

  it.each(["PGRST202", "42883"])(
    "returns null when the function is not deployed (%s)",
    async (code) => {
      state.result = { data: null, error: { code, message: "function not found" } };
      expect(await adminGetCreditOverviewTotals()).toBeNull();
    },
  );

  it("a non-admin refusal throws instead of showing zeros", async () => {
    state.result = { data: null, error: { code: "42501", message: "admin only" } };
    await expect(adminGetCreditOverviewTotals()).rejects.toThrow(
      "Could not read credit totals: admin access required",
    );
  });

  it("any other error throws, naming the totals", async () => {
    state.result = { data: null, error: { code: "08006", message: "connection lost" } };
    await expect(adminGetCreditOverviewTotals()).rejects.toThrow(
      "Could not read credit totals: connection lost",
    );
  });

  it("no row back, or a value that is not a number, throws", async () => {
    state.result = { data: [], error: null };
    await expect(adminGetCreditOverviewTotals()).rejects.toThrow(/no totals returned/);
    state.result = { data: [{ ...ROW, total_spent: undefined, total_consumed: "abc" }], error: null };
    await expect(adminGetCreditOverviewTotals()).rejects.toThrow(/total_consumed is not a number/);
  });
});
