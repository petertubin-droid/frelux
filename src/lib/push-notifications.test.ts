import { describe, it, expect, vi, afterEach } from "vitest";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn().mockResolvedValue({ data: { sent: 1 }, error: null }),
  getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }),
  eqCalls: [] as Array<[string, unknown]>,
  update: vi.fn(),
}));

vi.mock("@/lib/integrations/provider-keys", () => ({
  resolveClientProviderKey: vi.fn(),
}));

vi.mock("@/lib/supabase", () => {
  const buildUpdateChain = () => {
    const chain = {
      eq(col: string, val: unknown) {
        mocks.eqCalls.push([col, val]);
        return chain;
      },
      then(resolve: (v: unknown) => void) {
        resolve({ error: null });
      },
    };
    return chain;
  };
  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: { getUser: mocks.getUser },
      functions: { invoke: mocks.invoke },
      from: () => ({
        update: (...args: unknown[]) => {
          mocks.update(...args);
          return buildUpdateChain();
        },
      }),
    },
  };
});

import {
  isPushSupported,
  getNotificationPermission,
  getPushPublicKey,
  sendProMessagePush,
  sendTestPush,
  unsubscribeFromPush,
} from "./push-notifications";
import { resolveClientProviderKey } from "@/lib/integrations/provider-keys";

describe("push-notifications", () => {
  afterEach(() => {
    vi.clearAllMocks();
    mocks.eqCalls.length = 0;
  });

  it("isPushSupported returns boolean", () => {
    expect(typeof isPushSupported()).toBe("boolean");
  });

  it("getNotificationPermission returns a permission string", () => {
    const perm = getNotificationPermission();
    expect(["default", "granted", "denied"]).toContain(perm);
  });

  it("reads the key the administrator stored when the build has none", async () => {
    vi.mocked(resolveClientProviderKey).mockResolvedValue(
      "BKn_85zQ-xkD_wk8fGYpL1QMVc0t4Pv0_9BvHFoqWZPzQhSauJScUhCt8AHQKcflf5d-iL2lOeriPfZ2iG6ZTLM",
    );
    await expect(getPushPublicKey()).resolves.toMatch(/^BKn_85zQ/);
    expect(resolveClientProviderKey).toHaveBeenCalledWith("web-push-public");
  });

  it("is honest when no key is configured anywhere", async () => {
    vi.mocked(resolveClientProviderKey).mockResolvedValue(undefined);
    await expect(getPushPublicKey()).resolves.toBeUndefined();
  });

  it("ignores a blank stored key instead of subscribing with nothing", async () => {
    vi.mocked(resolveClientProviderKey).mockResolvedValue("   ");
    await expect(getPushPublicKey()).resolves.toBeUndefined();
  });

  it("sends verified Pro Connect push requests with conversationId and messageId", async () => {
    const ok = await sendProMessagePush("convo-1", "msg-1");
    expect(ok).toBe(true);
    expect(mocks.invoke).toHaveBeenCalledWith("send-push-notification", {
      body: { type: "pro_message", conversationId: "convo-1", messageId: "msg-1" },
    });
  });

  it("sends self-test push requests and returns sent count", async () => {
    mocks.invoke.mockResolvedValueOnce({ data: { sent: 2 }, error: null });
    await expect(sendTestPush()).resolves.toEqual({
      ok: true,
      sent: 2,
      reason: undefined,
    });
    expect(mocks.invoke).toHaveBeenCalledWith("send-push-notification", {
      body: { type: "test" },
    });
  });

  it("unsubscribes only the current device endpoint instead of all user devices", async () => {
    const unsubscribe = vi.fn().mockResolvedValue(true);
    const getSubscription = vi.fn().mockResolvedValue({
      endpoint: "https://push.example/laptop-only",
      unsubscribe,
    });
    const fakeReg = {
      active: { state: "activated" },
      pushManager: { getSubscription },
    };

    const origNotification = globalThis.Notification;
    const origPushManager = (globalThis as { PushManager?: unknown }).PushManager;
    const origSW = navigator.serviceWorker;

    Object.defineProperty(globalThis, "Notification", {
      configurable: true,
      value: { permission: "granted" },
    });
    Object.defineProperty(globalThis, "PushManager", {
      configurable: true,
      value: function PushManager() {},
    });
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        getRegistration: vi.fn().mockResolvedValue(fakeReg),
        register: vi.fn().mockResolvedValue(fakeReg),
      },
    });

    try {
      await expect(unsubscribeFromPush()).resolves.toBe(true);
      expect(unsubscribe).toHaveBeenCalledTimes(1);
      expect(mocks.update).toHaveBeenCalledWith({ is_active: false });
      expect(mocks.eqCalls).toEqual([
        ["user_id", "user-1"],
        ["endpoint", "https://push.example/laptop-only"],
      ]);
    } finally {
      Object.defineProperty(globalThis, "Notification", {
        configurable: true,
        value: origNotification,
      });
      Object.defineProperty(globalThis, "PushManager", {
        configurable: true,
        value: origPushManager,
      });
      Object.defineProperty(navigator, "serviceWorker", {
        configurable: true,
        value: origSW,
      });
    }
  });
});
