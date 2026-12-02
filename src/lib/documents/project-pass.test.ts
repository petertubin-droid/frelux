import { describe, it, expect, vi, beforeEach } from "vitest";

const rows: Array<{ expires_at: string }> = [];
const invoke = vi.fn();

vi.mock("@/lib/supabase-lazy", () => ({
  isSupabaseConfigured: true,
  getFunctionErrorMessage: async (e: unknown) =>
    e instanceof Error ? e.message : "Request failed",
  getSupabase: async () => ({
    from: () => ({
      select: () => ({
        gt: () => ({
          order: () => ({
            limit: async () => ({ data: rows, error: null }),
          }),
        }),
      }),
    }),
    functions: { invoke },
    auth: {
      getUser: async () => ({
        data: { user: { id: "user-1", email: "buyer@example.com" } },
        error: null,
      }),
    },
  }),
}));

const {
  hydrateProjectPass,
  isProjectPassActive,
  purchaseProjectPass,
  readProjectPassReturn,
  startProjectPassCheckout,
  PROJECT_PASS_OPTIONS,
} = await import("./project-pass");

const future = new Date(Date.now() + 5 * 86400_000).toISOString();
const past = new Date(Date.now() - 86400_000).toISOString();

beforeEach(async () => {
  rows.length = 0;
  invoke.mockReset();
  sessionStorage.clear();
  // The cache is module state, so clear it between tests.
  await hydrateProjectPass();
});

describe("project pass pricing", () => {
  it("sells exactly two lengths, matching the server price list", () => {
    expect(PROJECT_PASS_OPTIONS).toEqual([
      { days: 7, usd: 4.99 },
      { days: 30, usd: 15 },
    ]);
  });
});

describe("entitlement comes from the database", () => {
  it("activates while a server row is unexpired", async () => {
    rows.push({ expires_at: future });
    await hydrateProjectPass();
    expect(isProjectPassActive()).toBe(true);
  });

  it("stays inactive when the only row has expired", async () => {
    rows.push({ expires_at: past });
    await hydrateProjectPass();
    expect(isProjectPassActive()).toBe(false);
  });
});

describe("purchase is server verified", () => {
  it("claims a pass and hydrates it", async () => {
    invoke.mockResolvedValue({
      data: { pass: { expires_at: future } },
      error: null,
    });
    rows.push({ expires_at: future });
    const result = await purchaseProjectPass({
      days: 30,
      gateway: "paystack",
      reference: "ref-1",
    });
    expect(invoke).toHaveBeenCalledWith("document-print-pass", {
      body: {
        kind: "project",
        days: 30,
        gateway: "paystack",
        reference: "ref-1",
      },
    });
    expect(result.ok).toBe(true);
    expect(isProjectPassActive()).toBe(true);
  });

  it("reports a rejected payment and grants nothing", async () => {
    invoke.mockResolvedValue({
      data: { error: "Payment does not match this pass" },
      error: null,
    });
    const result = await purchaseProjectPass({
      days: 7,
      gateway: "btcpay",
      reference: "inv-1",
    });
    expect(result).toEqual({
      ok: false,
      error: "Payment does not match this pass",
    });
    expect(isProjectPassActive()).toBe(false);
  });
});

describe("checkout", () => {
  it("routes each rail to its own function", async () => {
    invoke.mockResolvedValue({
      data: { authorization_url: "https://pay.example/1" },
      error: null,
    });
    const result = await startProjectPassCheckout({
      days: 30,
      gateway: "flutterwave",
    });
    expect(invoke).toHaveBeenCalledWith(
      "flutterwave-checkout",
      expect.objectContaining({
        body: expect.objectContaining({ purpose: "project_pass", days: 30 }),
      }),
    );
    expect(result).toEqual({ ok: true, redirectUrl: "https://pay.example/1" });
  });

  it("reads the return parameters and ignores unrelated queries", () => {
    expect(readProjectPassReturn("?foo=bar")).toBeNull();
    expect(
      readProjectPassReturn("?pass=verify&gw=paystack&days=30&reference=abc"),
    ).toEqual({ days: 30, gateway: "paystack", reference: "abc" });
  });
});
