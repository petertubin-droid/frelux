/**
 * Store purchases in the FRELUX app: a plan is granted only after our server
 * confirms the purchase with Google / Apple, and only then is the store
 * transaction finished. Uses a fake store; the real plugin is covered by the
 * adapter tests at the bottom with a fake CdvPurchase global.
 */
import { describe, expect, it, vi } from "vitest";
import {
  StoreBilling,
  createCdvPurchaseAdapter,
  type StoreAdapter,
  type StorePurchaseProof,
} from "@/lib/payments/store-billing";
import { STORE_PRODUCT_IDS, parseStoreProductId, storeProductId } from "@/lib/payments/store-catalog";

function fakeStore(platform: "android" | "ios" = "android") {
  let approved: (p: StorePurchaseProof, finish: () => Promise<void>) => void = () => {};
  const finish = vi.fn(async () => {});
  const adapter: StoreAdapter & { approve(id: string): void } = {
    platform,
    init: vi.fn(async (_ids, _acct, cb) => {
      approved = cb;
    }),
    products: () => [],
    order: vi.fn(async (productId: string) => {
      queueMicrotask(() => adapter.approve(productId));
      return { cancelled: false };
    }),
    restore: vi.fn(async () => {}),
    approve(productId) {
      approved({ platform, productId, purchaseToken: "tok-1" }, finish);
    },
  };
  return { adapter, finish };
}

describe("store catalog", () => {
  it("has a monthly and yearly product for each paid plan, round-tripping its ID", () => {
    expect(STORE_PRODUCT_IDS).toEqual([
      "frelux_basic_monthly", "frelux_basic_yearly",
      "frelux_pro_monthly", "frelux_pro_yearly",
      "frelux_premium_monthly", "frelux_premium_yearly",
    ]);
    expect(parseStoreProductId(storeProductId("pro", "yearly"))).toEqual({ plan: "pro", cycle: "yearly" });
    expect(parseStoreProductId("frelux_enterprise_monthly")).toBeNull();
  });
});

describe("buying a plan in the app", () => {
  it("is granted once the server confirms it, and the store transaction is then finished", async () => {
    const { adapter, finish } = fakeStore();
    const verify = vi.fn(async () => ({ ok: true, plan: "pro", paidUntil: "2027-01-27T00:00:00Z" }));
    const billing = new StoreBilling(adapter, verify);
    await expect(billing.purchase("pro", "monthly", "user-1")).resolves.toEqual({
      ok: true, plan: "pro", paidUntil: "2027-01-27T00:00:00Z",
    });
    expect(adapter.init).toHaveBeenCalledWith(STORE_PRODUCT_IDS, "user-1", expect.any(Function));
    expect(verify).toHaveBeenCalledWith({ platform: "android", productId: "frelux_pro_monthly", purchaseToken: "tok-1" });
    expect(finish).toHaveBeenCalledTimes(1);
  });

  it("is left unfinished when the server refuses it, so the store retries and never charges for nothing", async () => {
    const { adapter, finish } = fakeStore();
    const billing = new StoreBilling(adapter, async () => ({ ok: false, error: "This purchase belongs to another FRELUX account." }));
    await expect(billing.purchase("pro", "yearly", "user-1")).resolves.toEqual({
      ok: false, error: "This purchase belongs to another FRELUX account.",
    });
    expect(finish).not.toHaveBeenCalled();
  });

  it("reports a closed store sheet as cancelled and asks the server nothing", async () => {
    const { adapter } = fakeStore();
    adapter.order = vi.fn(async () => ({ cancelled: true }));
    const verify = vi.fn();
    const result = await new StoreBilling(adapter, verify).purchase("basic", "monthly", "u");
    expect(result).toMatchObject({ ok: false, cancelled: true });
    expect(verify).not.toHaveBeenCalled();
  });

  it("refuses plans the stores don't sell, without opening the store", async () => {
    const { adapter } = fakeStore();
    const result = await new StoreBilling(adapter, vi.fn()).purchase("enterprise", "monthly", "u");
    expect(result).toEqual({ ok: false, error: "This plan can't be bought in the app." });
    expect(adapter.order).not.toHaveBeenCalled();
  });

  it("does not open a second store sheet while one purchase is in progress", async () => {
    const { adapter } = fakeStore();
    let release: () => void = () => {};
    const verify = vi.fn(() => new Promise<{ ok: boolean }>((r) => (release = () => r({ ok: true }))));
    const billing = new StoreBilling(adapter, verify);
    const first = billing.purchase("pro", "monthly", "u");
    await expect(billing.purchase("premium", "monthly", "u")).resolves.toEqual({
      ok: false, error: "A purchase is already in progress.",
    });
    await vi.waitFor(() => expect(verify).toHaveBeenCalled());
    release();
    await expect(first).resolves.toMatchObject({ ok: true });
    expect(adapter.order).toHaveBeenCalledTimes(1);
  });

  it("reports a store that fails to start and lets the next attempt set it up again", async () => {
    const { adapter } = fakeStore();
    adapter.init = vi.fn().mockRejectedValueOnce(new Error("Billing unavailable")).mockResolvedValue(undefined);
    const billing = new StoreBilling(adapter, vi.fn(async () => ({ ok: true })));
    await expect(billing.purchase("pro", "monthly", "u")).resolves.toEqual({ ok: false, error: "Billing unavailable" });
    adapter.order = vi.fn(async () => ({ cancelled: true }));
    await billing.purchase("pro", "monthly", "u");
    expect(adapter.init).toHaveBeenCalledTimes(2);
  });

  it("restores purchases through the store", async () => {
    const { adapter } = fakeStore("ios");
    await new StoreBilling(adapter, vi.fn()).restore("u");
    expect(adapter.restore).toHaveBeenCalled();
  });
});

describe("the cordova-plugin-purchase adapter", () => {
  function fakeCdv(orderResult?: { code?: number; message?: string }) {
    let approvedCb: (t: unknown) => void = () => {};
    const offer = { order: vi.fn(async () => orderResult) };
    const store = {
      obfuscator: "legacy",
      applicationUsername: undefined as string | undefined,
      register: vi.fn(),
      when: () => ({ approved: (cb: (t: unknown) => void) => (approvedCb = cb) }),
      initialize: vi.fn(async () => []),
      get: vi.fn(() => ({ id: "x", pricing: { price: "₦4,500.00" }, getOffer: () => offer })),
      restorePurchases: vi.fn(async () => {}),
    };
    return {
      cdv: {
        store,
        ProductType: { PAID_SUBSCRIPTION: "paid subscription" },
        Platform: { GOOGLE_PLAY: "android-playstore", APPLE_APPSTORE: "ios-appstore" },
        ErrorCode: { PAYMENT_CANCELLED: 6777006 },
      },
      store,
      offer,
      approve: (t: unknown) => approvedCb(t),
    };
  }

  it("ties purchases to the FRELUX account and sends the Play purchase token", async () => {
    const f = fakeCdv();
    const adapter = createCdvPurchaseAdapter("android", f.cdv as never)!;
    const onApproved = vi.fn();
    await adapter.init(["frelux_pro_monthly"], "0b1c-uuid", onApproved);
    expect(f.store.obfuscator).toBe("disabled");
    expect(f.store.applicationUsername).toBe("0b1c-uuid");
    expect(f.store.register).toHaveBeenCalledWith([
      { id: "frelux_pro_monthly", type: "paid subscription", platform: "android-playstore" },
    ]);
    expect(f.store.initialize).toHaveBeenCalledWith(["android-playstore"]);
    f.approve({ transactionId: "GPA.1", purchaseId: "play-token", products: [{ id: "frelux_pro_monthly" }], finish: vi.fn() });
    expect(onApproved).toHaveBeenCalledWith(
      { platform: "android", productId: "frelux_pro_monthly", purchaseToken: "play-token" },
      expect.any(Function),
    );
    expect(adapter.products()).toEqual([{ id: "frelux_pro_monthly", price: "₦4,500.00" }]);
  });

  it("sends the App Store transaction ID on iOS", async () => {
    const f = fakeCdv();
    const adapter = createCdvPurchaseAdapter("ios", f.cdv as never)!;
    const onApproved = vi.fn();
    await adapter.init(["frelux_pro_monthly"], "u", onApproved);
    f.approve({ transactionId: "2000001", products: [{ id: "frelux_pro_monthly" }], finish: vi.fn() });
    expect(onApproved.mock.calls[0][0]).toEqual({ platform: "ios", productId: "frelux_pro_monthly", transactionId: "2000001" });
  });

  it("tells a cancelled sheet apart from a store error", async () => {
    expect(await createCdvPurchaseAdapter("android", fakeCdv({ code: 6777006 }).cdv as never)!.order("p")).toEqual({ cancelled: true });
    expect(await createCdvPurchaseAdapter("android", fakeCdv({ code: 1, message: "Item unavailable" }).cdv as never)!.order("p")).toEqual({
      cancelled: false, error: "Item unavailable",
    });
  });

  it("is absent when the native plugin isn't installed", () => {
    expect(createCdvPurchaseAdapter("android", undefined)).toBeNull();
  });
});
