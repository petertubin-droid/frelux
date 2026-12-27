/**
 * In the store app (Capacitor build on Google Play / the App Store) no web
 * digital-goods checkout may start: plans go through store billing instead.
 * On the web, including a home-screen install, every checkout is untouched. Each checkout is called the
 * way the app calls it, with a backend that fails the test if it is reached.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_MODE_SESSION_KEY, resetAppModeForTests } from "@/lib/app-mode";

const reached = vi.hoisted(() => vi.fn());
const client = vi.hoisted(() => {
  const fail = () => {
    reached();
    throw new Error("backend reached");
  };
  return {
    functions: { invoke: vi.fn(async () => fail()) },
    auth: {
      getUser: vi.fn(async () => fail()),
      getSession: vi.fn(async () => fail()),
    },
    from: vi.fn(() => fail()),
  };
});
vi.mock("@/lib/supabase", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  supabase: client,
  isSupabaseConfigured: true,
}));
vi.mock("@/lib/supabase-lazy", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getSupabase: vi.fn(async () => client),
  isSupabaseConfigured: true,
}));

import {
  APP_PURCHASE_UNAVAILABLE,
  digitalCheckoutAllowed,
} from "@/lib/payments/app-store-policy";
import { startSubscriptionCheckout } from "@/lib/payments/gateway";
import { initializeSubscriptionCheckout } from "@/lib/paystack";
import { startPrintCheckout } from "@/lib/documents/document-access";
import { startProjectPassCheckout } from "@/lib/documents/project-pass";
import { initializeApiPlanCheckout } from "@/lib/frelix-api/portal-client";
import { initializeBtcPayCheckout } from "@/lib/payments/btcpay";
import { initializeNowPaymentsCheckout } from "@/lib/payments/nowpayments";

function inApp(on: boolean) {
  sessionStorage.clear();
  if (on) {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android" };
  } else {
    delete window.Capacitor;
  }
  resetAppModeForTests();
}

beforeEach(() => reached.mockClear());
afterEach(() => inApp(false));

describe("digital purchases in the store app", () => {
  beforeEach(() => inApp(true));

  it("are reported as unavailable", () => {
    expect(digitalCheckoutAllowed()).toBe(false);
    expect(APP_PURCHASE_UNAVAILABLE).not.toMatch(/https?:|freluxtools\.com/);
  });

  it("plan checkout (any gateway) does not start", async () => {
    await expect(
      startSubscriptionCheckout("pro" as never, "monthly", 500000, "a@b.co", "u1", "paystack", "NG"),
    ).resolves.toEqual({ error: APP_PURCHASE_UNAVAILABLE });
    await expect(
      initializeSubscriptionCheckout("pro" as never, "monthly", 500000, "a@b.co", "u1", "NG"),
    ).resolves.toEqual({ error: APP_PURCHASE_UNAVAILABLE });
    expect(reached).not.toHaveBeenCalled();
  });

  it("print, Project Pass and API plan checkouts do not start", async () => {
    await expect(
      startPrintCheckout({ documentId: "d1", gateway: "paystack" }),
    ).resolves.toEqual({ ok: false, error: APP_PURCHASE_UNAVAILABLE });
    await expect(
      startProjectPassCheckout({ days: 30, gateway: "paystack" as never }),
    ).resolves.toEqual({ ok: false, error: APP_PURCHASE_UNAVAILABLE });
    await expect(initializeApiPlanCheckout("starter")).resolves.toEqual({
      error: APP_PURCHASE_UNAVAILABLE,
    });
    expect(reached).not.toHaveBeenCalled();
  });

  it("crypto checkouts do not start", async () => {
    await expect(
      initializeBtcPayCheckout({ planId: "pro" as never, billingCycle: "monthly" }),
    ).rejects.toThrow(APP_PURCHASE_UNAVAILABLE);
    await expect(
      initializeNowPaymentsCheckout({ planId: "pro" as never, billingCycle: "monthly" }),
    ).rejects.toThrow(APP_PURCHASE_UNAVAILABLE);
    expect(reached).not.toHaveBeenCalled();
  });
});

describe("the same purchases on the web site", () => {
  beforeEach(() => inApp(false));

  it("reach the payment backend as before", async () => {
    expect(digitalCheckoutAllowed()).toBe(true);
    await startPrintCheckout({ documentId: "d1", gateway: "paystack" }).catch(() => null);
    await initializeApiPlanCheckout("starter").catch(() => null);
    await initializeBtcPayCheckout({ planId: "pro" as never, billingCycle: "monthly" }).catch(() => null);
    expect(reached).toHaveBeenCalledTimes(3);
  });
});

describe("a home-screen install of the website", () => {
  beforeEach(() => {
    inApp(false);
    sessionStorage.setItem(APP_MODE_SESSION_KEY, "1");
    resetAppModeForTests();
  });

  it("is not a store app, so the web checkout stays available", async () => {
    expect(digitalCheckoutAllowed()).toBe(true);
    await initializeApiPlanCheckout("starter").catch(() => null);
    expect(reached).toHaveBeenCalledTimes(1);
  });
});

describe("store billing note", () => {
  afterEach(() => inApp(false));

  it("names Google Play on Android and the App Store on iOS, and nothing on the web", async () => {
    const { storeBillingNote } = await import("@/lib/payments/app-store-policy");
    expect(storeBillingNote()).toBeNull();
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android" };
    expect(storeBillingNote()).toMatch(/billed through Google Play/);
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios" };
    expect(storeBillingNote()).toMatch(/billed through the App Store/);
  });
});
