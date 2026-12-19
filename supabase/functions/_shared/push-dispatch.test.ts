import { describe, it, expect, vi } from "vitest";
import { base64UrlEncode } from "./web-push.ts";
import {
  dispatchPushToUser,
  isCategoryAllowed,
  resolveVapidKeys,
  safePushUrl,
  toCentreCategory,
  validVapidPair,
  type MinimalSupabase,
} from "./push-dispatch.ts";

async function makeVapidPair() {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const pubRaw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return { public: base64UrlEncode(pubRaw), private: jwk.d as string };
}

async function makeSubscriberKeys() {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const pubRaw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return {
    p256dh_key: base64UrlEncode(pubRaw),
    auth_key: base64UrlEncode(auth),
  };
}

function createFakeDb(opts: {
  prefs?: Record<string, unknown> | null;
  subs?: Array<{ endpoint: string; p256dh_key: string | null; auth_key: string | null }>;
}) {
  const recorded: Array<Record<string, unknown>> = [];
  const prunedEndpoints: string[] = [];

  const db: MinimalSupabase = {
    from(table: string) {
      if (table === "notification_preferences") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: opts.prefs ?? null, error: null }),
              eq: async () => ({ data: [], error: null }),
            }),
          }),
          upsert: async () => ({ error: null }),
          insert: async () => ({ error: null }),
          update: () => ({ eq: async () => ({ error: null }) }),
        };
      }
      if (table === "user_notifications") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
              eq: async () => ({ data: [], error: null }),
            }),
          }),
          upsert: async (row: Record<string, unknown>) => {
            recorded.push(row);
            return { error: null };
          },
          insert: async (row: Record<string, unknown>) => {
            recorded.push(row);
            return { error: null };
          },
          update: () => ({ eq: async () => ({ error: null }) }),
        };
      }
      if (table === "push_subscriptions") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
              eq: async () => ({ data: opts.subs ?? [], error: null }),
            }),
          }),
          upsert: async () => ({ error: null }),
          insert: async () => ({ error: null }),
          update: (values: Record<string, unknown>) => ({
            eq: (_col: string, endpoint: unknown) => {
              if (values.is_active === false) prunedEndpoints.push(String(endpoint));
              return Promise.resolve({ error: null });
            },
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  };

  return { db, recorded, prunedEndpoints };
}

describe("push-dispatch helpers", () => {
  it("validates P-256 VAPID key pairs strictly", async () => {
    const pair = await makeVapidPair();
    expect(validVapidPair(pair.public, pair.private)).toBe(true);
    expect(validVapidPair("bad", pair.private)).toBe(false);
    expect(validVapidPair(pair.public, "short")).toBe(false);
    expect(validVapidPair("", "")).toBe(false);
  });

  it("sanitizes notification URLs to safe internal paths", () => {
    expect(safePushUrl("/messages/abc-123")).toBe("/messages/abc-123");
    expect(safePushUrl("https://freluxtools.com/intelligence?tab=alerts")).toBe(
      "/intelligence?tab=alerts",
    );
    expect(safePushUrl("javascript:alert(1)", "/fallback")).toBe("/fallback");
    expect(safePushUrl("https://evil.example/phish", "/fallback")).toBe("/fallback");
    expect(safePushUrl("//evil.example/path", "/fallback")).toBe("/fallback");
  });

  it("maps push categories to NotificationCentre categories", () => {
    expect(toCentreCategory("message")).toBe("message");
    expect(toCentreCategory("price_update")).toBe("marketplace");
    expect(toCentreCategory("feature_release")).toBe("system");
    expect(toCentreCategory("workflow")).toBe("estimate");
  });

  it("enforces push_enabled and per-category preferences with default-allow", () => {
    expect(isCategoryAllowed(null, "message")).toBe(true);
    expect(isCategoryAllowed({ push_enabled: false }, "message")).toBe(false);
    expect(isCategoryAllowed({ push_enabled: true, price_update_notify: false }, "price_update")).toBe(false);
    expect(isCategoryAllowed({ push_enabled: true, feature_release_notify: false }, "feature_release")).toBe(false);
    expect(isCategoryAllowed({ push_enabled: true, new_message_notify: false }, "message")).toBe(false);
    expect(isCategoryAllowed({ push_enabled: true, new_message_notify: false }, "price_update")).toBe(true);
  });

  it("prefers valid DB integration_secrets VAPID keys over env vars", async () => {
    const dbPair = await makeVapidPair();
    const envPair = await makeVapidPair();
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("web-push-public")) {
        return new Response(JSON.stringify([{ key_value: dbPair.public }]), { status: 200 });
      }
      return new Response(JSON.stringify([{ key_value: dbPair.private }]), { status: 200 });
    });

    const resolved = await resolveVapidKeys({
      supabaseUrl: "https://example.supabase.co",
      serviceRoleKey: "svc",
      envPublic: envPair.public,
      envPrivate: envPair.private,
      fetchImpl: fetchMock as typeof fetch,
    });
    expect(resolved).toEqual(dbPair);
  });

  it("falls back to validated env VAPID keys when DB has none", async () => {
    const envPair = await makeVapidPair();
    const fetchMock = vi.fn(async () => new Response("[]", { status: 200 }));
    const resolved = await resolveVapidKeys({
      supabaseUrl: "https://example.supabase.co",
      serviceRoleKey: "svc",
      envPublic: envPair.public,
      envPrivate: envPair.private,
      fetchImpl: fetchMock as typeof fetch,
    });
    expect(resolved).toEqual(envPair);
  });
});

describe("dispatchPushToUser", () => {
  it("records user_notifications and delivers encrypted Web Push while pruning 410 dead endpoints", async () => {
    const keys = await makeVapidPair();
    const subA = await makeSubscriberKeys();
    const subB = await makeSubscriberKeys();
    const subC = await makeSubscriberKeys();

    const { db, recorded, prunedEndpoints } = createFakeDb({
      prefs: { push_enabled: true, new_message_notify: true },
      subs: [
        { endpoint: "https://push.example/ok", ...subA },
        { endpoint: "https://push.example/ok", ...subA },
        { endpoint: "https://push.example/dead", ...subB },
        { endpoint: "https://push.example/temp-fail", ...subC },
      ],
    });

    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const headers = init?.headers as Record<string, string>;
      expect(headers["Content-Encoding"]).toBe("aes128gcm");
      expect(headers["Authorization"]).toMatch(/^vapid t=.+\..+\..+, k=/);
      if (url.endsWith("/ok")) return new Response("", { status: 201 });
      if (url.endsWith("/dead")) return new Response("", { status: 410 });
      return new Response("", { status: 503 });
    });

    const result = await dispatchPushToUser(db, {
      userId: "user-1",
      keys,
      dedupeKey: "pro-msg:m1",
      payload: {
        title: "New message from Ada",
        body: "Tiles arrive Thursday",
        url: "/messages/c1",
        tag: "pro-msg-c1",
        category: "message",
      },
      fetchImpl: fetchMock as typeof fetch,
    });

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({
      user_id: "user-1",
      category: "message",
      dedupe_key: "pro-msg:m1",
      href: "/messages/c1",
    });
    expect(result).toEqual({ sent: 1, failed: 1, pruned: 1, total: 3 });
    expect(prunedEndpoints).toEqual(["https://push.example/dead"]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("still records user_notifications when user opted out of push category, without sending push", async () => {
    const keys = await makeVapidPair();
    const subA = await makeSubscriberKeys();
    const { db, recorded } = createFakeDb({
      prefs: { push_enabled: true, price_update_notify: false },
      subs: [{ endpoint: "https://push.example/ok", ...subA }],
    });
    const fetchMock = vi.fn();

    const result = await dispatchPushToUser(db, {
      userId: "user-2",
      keys,
      dedupeKey: "price-alert:NG:2026-12-19",
      payload: {
        title: "Nigeria price alert",
        body: "Cement moved +6.2%",
        url: "/intelligence",
        tag: "price-alert-NG",
        category: "price_update",
      },
      fetchImpl: fetchMock as typeof fetch,
    });

    expect(recorded).toHaveLength(1);
    expect(result.skippedReason).toBe("opted_out");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
