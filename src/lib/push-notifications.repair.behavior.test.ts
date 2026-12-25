/**
 * The Test button must get a notification through when this device was
 * subscribed with a Web Push key the server does not sign with (the live
 * cause of "Could not deliver test notification").
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const SERVER_KEY =
  "BKn_85zQ-xkD_wk8fGYpL1QMVc0t4Pv0_9BvHFoqWZPzQhSauJScUhCt8AHQKcflf5d-iL2lOeriPfZ2iG6ZTLM";
const BUILD_KEY =
  "BM2xaVPDkm5xeX3H_3fcokefus2VFZj-WE1_RbkoLQx9OitmN6adTiHXSAFJNwchZu2tIyVPLSBovK1DuPrwNBI";

function b64urlToBytes(s: string): Uint8Array {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const m = vi.hoisted(() => ({
  invoke: vi.fn(),
  stored: undefined as string | undefined,
  upserts: [] as Array<Record<string, unknown>>,
  deactivated: [] as string[],
}));

vi.mock("@/lib/integrations/provider-keys", () => ({
  resolveClientProviderKey: vi.fn(async () => m.stored),
}));

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: { id: "user-1" } } })),
    },
    functions: { invoke: m.invoke },
    from: () => ({
      upsert: (row: Record<string, unknown>) => {
        m.upserts.push(row);
        return Promise.resolve({ error: null });
      },
      update: () => {
        const chain = {
          eq: (col: string, val: string) => {
            if (col === "endpoint") m.deactivated.push(val);
            return chain;
          },
          then: (r: (v: unknown) => void) => r({ error: null }),
        };
        return chain;
      },
    }),
  },
}));

// ── A browser with one push subscription bound to some key ────────────────
let current: { endpoint: string; key: string } | null;
let counter = 0;
function makeSub(endpoint: string, key: string) {
  return {
    endpoint,
    options: { applicationServerKey: b64urlToBytes(key).buffer },
    unsubscribe: vi.fn(async () => {
      current = null;
      return true;
    }),
    toJSON: () => ({ endpoint, keys: { p256dh: "p", auth: "a" } }),
  };
}
const pushManager = {
  getSubscription: vi.fn(async () =>
    current ? makeSub(current.endpoint, current.key) : null,
  ),
  subscribe: vi.fn(async (opts: { applicationServerKey: Uint8Array }) => {
    const key = btoa(String.fromCharCode(...opts.applicationServerKey))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    counter += 1;
    current = { endpoint: `https://push.example/${counter}`, key };
    return makeSub(current.endpoint, key);
  }),
};
const reg = { active: { state: "activated" }, pushManager };

beforeEach(() => {
  vi.resetModules();
  m.invoke.mockReset();
  m.upserts.length = 0;
  m.deactivated.length = 0;
  m.stored = SERVER_KEY;
  counter = 0;
  pushManager.subscribe.mockClear();
  pushManager.getSubscription.mockClear();
  current = { endpoint: "https://push.example/old", key: BUILD_KEY };
  vi.stubEnv("VITE_VAPID_PUBLIC_KEY", BUILD_KEY);
  vi.stubGlobal("Notification", { permission: "granted" });
  vi.stubGlobal("PushManager", function PushManager() {});
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      getRegistration: vi.fn(async () => reg),
      register: vi.fn(async () => reg),
    },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function load() {
  return import("./push-notifications");
}

describe("test notification repair", () => {
  it("prefers the Integration Center key the server signs with over the build key", async () => {
    const { getPushPublicKeyCandidates, getPushPublicKey } = await load();
    await expect(getPushPublicKeyCandidates()).resolves.toEqual([
      SERVER_KEY,
      BUILD_KEY,
    ]);
    await expect(getPushPublicKey()).resolves.toBe(SERVER_KEY);
  });

  it("reports a push-service refusal as 'rejected', not a vague failure", async () => {
    m.invoke.mockResolvedValueOnce({
      data: { sent: 0, failed: 1, pruned: 0, total: 1 },
      error: null,
    });
    const { sendTestPush } = await load();
    await expect(sendTestPush()).resolves.toMatchObject({
      ok: false,
      reason: "rejected",
    });
  });

  it("re-subscribes this device with the server's key and the retry is delivered", async () => {
    m.invoke
      .mockResolvedValueOnce({
        data: { sent: 0, failed: 1, total: 1 },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { sent: 1, failed: 0, total: 1 },
        error: null,
      });
    const { sendTestPushWithRepair } = await load();
    const res = await sendTestPushWithRepair();
    expect(res).toMatchObject({ ok: true, sent: 1, repaired: true });
    expect(current?.key).toBe(SERVER_KEY);
    expect(m.upserts[m.upserts.length - 1]).toMatchObject({
      user_id: "user-1",
      endpoint: current?.endpoint,
      is_active: true,
    });
    // The refused endpoint is retired so the server stops trying it.
    expect(m.deactivated).toContain("https://push.example/old");
    expect(m.invoke).toHaveBeenCalledTimes(2);
  });

  it("falls back to the build key when the server signs with that one", async () => {
    current = { endpoint: "https://push.example/old", key: SERVER_KEY };
    m.invoke
      .mockResolvedValueOnce({ data: { sent: 0, failed: 1 }, error: null })
      .mockResolvedValueOnce({ data: { sent: 1 }, error: null });
    const { sendTestPushWithRepair } = await load();
    const res = await sendTestPushWithRepair();
    expect(res).toMatchObject({ ok: true, repaired: true });
    expect(current?.key).toBe(BUILD_KEY);
  });

  it("does not touch the subscription when the server has no keys", async () => {
    m.invoke.mockResolvedValueOnce({
      data: { sent: 0, reason: "not_configured" },
      error: null,
    });
    const { sendTestPushWithRepair } = await load();
    await expect(sendTestPushWithRepair()).resolves.toMatchObject({
      ok: false,
      reason: "not_configured",
    });
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(current?.endpoint).toBe("https://push.example/old");
  });

  it("is honest when every repair attempt is still refused", async () => {
    m.invoke.mockResolvedValue({ data: { sent: 0, failed: 1 }, error: null });
    const { sendTestPushWithRepair } = await load();
    const res = await sendTestPushWithRepair();
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("rejected");
  });

  it("moves an outdated subscription onto the server's key on load, silently", async () => {
    const { ensurePushKeyCurrent } = await load();
    await expect(ensurePushKeyCurrent()).resolves.toBe(true);
    expect(current?.key).toBe(SERVER_KEY);
    // Already current: nothing more to do.
    await expect(ensurePushKeyCurrent()).resolves.toBe(false);
  });

  it("never prompts or subscribes when permission was not granted", async () => {
    vi.stubGlobal("Notification", { permission: "default" });
    const { ensurePushKeyCurrent } = await load();
    await expect(ensurePushKeyCurrent()).resolves.toBe(false);
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });
});
