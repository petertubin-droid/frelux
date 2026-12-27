import { describe, expect, it, vi } from "vitest";
import { verifyStorePurchase, type StorePurchaseDeps } from "./store-purchase.ts";
import { decodeJwsPayload, evaluateAppleTransaction, evaluateGoogleSubscription } from "./store-purchase-rules.ts";

const NOW = Date.parse("2026-12-27T00:00:00Z");
const future = "2027-01-26T00:00:00Z";
const activeSub = {
  subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
  latestOrderId: "GPA.1234-5678-9012-34567",
  acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING",
  lineItems: [{ productId: "frelux_pro_monthly", expiryTime: future }],
  externalAccountIdentifiers: { obfuscatedExternalAccountId: "user-1" },
};
const appleTx = {
  transactionId: "2000001",
  originalTransactionId: "2000000",
  productId: "frelux_premium_yearly",
  bundleId: "com.freluxtools.app",
  expiresDate: Date.parse("2027-12-27T00:00:00Z"),
  appAccountToken: "USER-1",
};

describe("Google Play subscription rules", () => {
  const want = { productId: "frelux_pro_monthly", accountId: "user-1", now: NOW };

  it("grants an active subscription for its order, flagged for acknowledgement", () => {
    expect(evaluateGoogleSubscription(activeSub, want)).toEqual({
      ok: true, plan: "pro", billingCycle: "monthly", days: 30,
      reference: "GPA.1234-5678-9012-34567", expiresAt: "2027-01-26T00:00:00.000Z", needsAcknowledge: true,
    });
  });

  it.each([
    ["another account", { ...activeSub, externalAccountIdentifiers: { obfuscatedExternalAccountId: "user-2" } }, "ACCOUNT_MISMATCH"],
    ["a different plan", { ...activeSub, lineItems: [{ productId: "frelux_basic_monthly", expiryTime: future }] }, "PRODUCT_MISMATCH"],
    ["a cancelled-and-ended subscription", { ...activeSub, subscriptionState: "SUBSCRIPTION_STATE_EXPIRED" }, "NOT_ACTIVE"],
    ["a lapsed expiry", { ...activeSub, lineItems: [{ productId: "frelux_pro_monthly", expiryTime: "2026-12-01T00:00:00Z" }] }, "EXPIRED"],
  ])("refuses %s", (_label, sub, code) => {
    expect(evaluateGoogleSubscription(sub, want)).toMatchObject({ ok: false, code });
  });

  it("keeps a grace-period subscription active", () => {
    expect(evaluateGoogleSubscription({ ...activeSub, subscriptionState: "SUBSCRIPTION_STATE_IN_GRACE_PERIOD" }, want).ok).toBe(true);
  });

  it("refuses products that aren't FRELUX plans", () => {
    expect(evaluateGoogleSubscription(activeSub, { ...want, productId: "coins_100" })).toMatchObject({ code: "UNKNOWN_PRODUCT" });
  });
});

describe("App Store transaction rules", () => {
  const want = { productId: "frelux_premium_yearly", accountId: "user-1", bundleId: "com.freluxtools.app", now: NOW };

  it("grants a live subscription (account token compared case-insensitively)", () => {
    expect(evaluateAppleTransaction(appleTx, want)).toMatchObject({ ok: true, plan: "premium", days: 365, reference: "2000001" });
  });

  it.each([
    ["another app", { ...appleTx, bundleId: "com.other.app" }, "WRONG_APP"],
    ["a refunded purchase", { ...appleTx, revocationDate: NOW - 1 }, "REVOKED"],
    ["another account", { ...appleTx, appAccountToken: "user-2" }, "ACCOUNT_MISMATCH"],
    ["an expired period", { ...appleTx, expiresDate: NOW - 1 }, "EXPIRED"],
  ])("refuses %s", (_l, tx, code) => {
    expect(evaluateAppleTransaction(tx, want)).toMatchObject({ ok: false, code });
  });

  it("reads Apple's signed transaction payload", () => {
    const b64 = btoa(JSON.stringify({ productId: "p", transactionId: "t" })).replace(/=+$/, "");
    expect(decodeJwsPayload(`h.${b64}.s`)).toEqual({ productId: "p", transactionId: "t" });
    expect(decodeJwsPayload("garbage")).toBeNull();
  });
});

describe("verifying and granting a store purchase", () => {
  function deps(over: Partial<StorePurchaseDeps> = {}): StorePurchaseDeps {
    return {
      fetchGoogle: vi.fn(async () => ({ ...activeSub, lineItems: [{ productId: "frelux_pro_monthly", expiryTime: "2099-01-01T00:00:00Z" }] })),
      acknowledgeGoogle: vi.fn(async () => {}),
      fetchApple: vi.fn(async () => ({ ...appleTx, expiresDate: Date.parse("2099-01-01T00:00:00Z") })),
      appleBundleId: () => "com.freluxtools.app",
      grant: vi.fn(async () => ({ ok: true as const, paidUntil: "2027-01-26T00:00:00Z" })),
      ...over,
    };
  }

  it("grants the Play plan to the signed-in account, then acknowledges it", async () => {
    const d = deps();
    const res = await verifyStorePurchase({ platform: "android", productId: "frelux_pro_monthly", purchaseToken: "tok" }, "user-1", d);
    expect(res).toEqual({ status: 200, body: { ok: true, plan: "pro", paidUntil: "2027-01-26T00:00:00Z" } });
    expect(d.grant).toHaveBeenCalledWith(expect.objectContaining({
      userId: "user-1", provider: "google_play", customerRef: "tok",
      grant: expect.objectContaining({ reference: "GPA.1234-5678-9012-34567" }),
    }));
    expect(d.acknowledgeGoogle).toHaveBeenCalledWith("frelux_pro_monthly", "tok");
  });

  it("does not acknowledge when the grant fails, so Google refunds instead of charging for nothing", async () => {
    const d = deps({ grant: vi.fn(async () => ({ ok: false as const, error: "db down" })) });
    const res = await verifyStorePurchase({ platform: "android", productId: "frelux_pro_monthly", purchaseToken: "tok" }, "user-1", d);
    expect(res.status).toBe(500);
    expect(d.acknowledgeGoogle).not.toHaveBeenCalled();
  });

  it("refuses a Play purchase made from another FRELUX account without granting", async () => {
    const d = deps();
    const res = await verifyStorePurchase({ platform: "android", productId: "frelux_pro_monthly", purchaseToken: "tok" }, "user-9", d);
    expect(res).toMatchObject({ status: 409, body: { code: "ACCOUNT_MISMATCH" } });
    expect(d.grant).not.toHaveBeenCalled();
  });

  it("grants an App Store plan with the original transaction as the customer", async () => {
    const d = deps();
    const res = await verifyStorePurchase({ platform: "ios", productId: "frelux_premium_yearly", transactionId: "2000001" }, "user-1", d);
    expect(res.status).toBe(200);
    expect(d.grant).toHaveBeenCalledWith(expect.objectContaining({ provider: "app_store", customerRef: "2000000" }));
  });

  it("reports purchases the store doesn't know", async () => {
    const res = await verifyStorePurchase(
      { platform: "android", productId: "frelux_pro_monthly", purchaseToken: "tok" }, "user-1",
      deps({ fetchGoogle: vi.fn(async () => null) }),
    );
    expect(res).toMatchObject({ status: 404, body: { code: "NOT_FOUND" } });
  });

  it.each([
    [{ platform: "web", productId: "frelux_pro_monthly" }],
    [{ platform: "android", productId: "frelux_pro_monthly" }],
    [{ platform: "ios", productId: "frelux_pro_monthly" }],
    [{ platform: "android", purchaseToken: "t" }],
  ])("rejects an incomplete request %j", async (body) => {
    expect((await verifyStorePurchase(body, "user-1", deps())).status).toBe(400);
  });
});
