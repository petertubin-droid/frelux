import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { resolveClientProviderKey } from "@/lib/integrations/provider-keys";

const VAPID_PUBLIC_KEY_ENV = import.meta.env.VITE_VAPID_PUBLIC_KEY as
  string | undefined;

/**
 * Public VAPID keys this browser may subscribe with, best first.
 *
 * The Integration Center key comes first because the send-push-notification
 * edge function signs with the Integration Center pair first. The key baked
 * into the build is kept as a fallback for deployments where the server only
 * has the env pair. A subscription made with the wrong one is rejected by the
 * push service on every send, so the test button can retry with the other.
 */
export async function getPushPublicKeyCandidates(): Promise<string[]> {
  const preferred = (await resolveClientProviderKey("web-push-public"))?.trim();
  const fromBuild = VAPID_PUBLIC_KEY_ENV?.trim();
  return Array.from(
    new Set([preferred, fromBuild].filter((k): k is string => Boolean(k))),
  );
}

export async function getPushPublicKey(): Promise<string | undefined> {
  return (await getPushPublicKeyCandidates())[0];
}

/**
 * The worker that receives pushes. Every worker the site hosts sits at scope
 * "/", and a scope holds one worker, so registering /sw-push.js in production
 * replaced the offline worker (/app-sw.js) until the next page load. The
 * offline worker shows notifications too, so production uses it; development
 * builds have no /app-sw.js and keep the standalone notification worker.
 */
export const PUSH_WORKER_URL = import.meta.env.PROD ? "/app-sw.js" : "/sw-push.js";
const PUSH_SCOPE = "/";

async function waitForActiveWorker(
  reg: ServiceWorkerRegistration,
): Promise<ServiceWorkerRegistration> {
  if (reg.active) return reg;
  const pending = reg.installing ?? reg.waiting;
  if (!pending) return reg;
  await new Promise<void>((resolve) => {
    const done = () => {
      pending.removeEventListener("statechange", onState);
      resolve();
    };
    const onState = () => {
      if (pending.state === "activated" || pending.state === "redundant") {
        done();
      }
    };
    pending.addEventListener("statechange", onState);
    if (pending.state === "activated" || pending.state === "redundant") {
      done();
    }
    setTimeout(done, 5000);
  });
  return reg;
}

async function pushRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
  const script =
    existing?.active?.scriptURL ?? existing?.waiting?.scriptURL ?? existing?.installing?.scriptURL ?? "";
  if (existing && script.endsWith(PUSH_WORKER_URL)) return waitForActiveWorker(existing);
  // Re-registering the same scope keeps its push subscription.
  const created = await navigator.serviceWorker.register(PUSH_WORKER_URL);
  return waitForActiveWorker(created);
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export function getNotificationPermission(): NotificationPermission {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "denied";
  }
  return Notification.permission;
}

export type PushSubscribeResult =
  | { ok: true; endpoint: string }
  | {
      ok: false;
      reason:
        | "unsupported"
        | "unauthenticated"
        | "missing_vapid_key"
        | "permission_denied"
        | "storage_failed"
        | "error";
      message: string;
    };

export interface NotificationPreferenceSettings {
  push_enabled: boolean;
  new_message_notify: boolean;
  price_update_notify: boolean;
  feature_release_notify: boolean;
  workflow_notify: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferenceSettings = {
  push_enabled: true,
  new_message_notify: true,
  price_update_notify: true,
  feature_release_notify: true,
  workflow_notify: true,
};

function keysMatch(
  existing: PushSubscription,
  vapidKeyBytes: Uint8Array,
): boolean {
  const current = existing.options?.applicationServerKey;
  if (!current) return true;
  const a = new Uint8Array(current);
  if (a.length !== vapidKeyBytes.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== vapidKeyBytes[i]) return false;
  }
  return true;
}

async function persistSubscription(
  userId: string,
  subJSON: PushSubscriptionJSON,
): Promise<boolean> {
  if (!subJSON.endpoint || !subJSON.keys?.p256dh || !subJSON.keys?.auth) {
    return false;
  }
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: subJSON.endpoint,
      p256dh_key: subJSON.keys.p256dh,
      auth_key: subJSON.keys.auth,
      is_active: true,
    },
    { onConflict: "endpoint" },
  );
  if (error) {
    if (import.meta.env.DEV) {
      console.error("[push] Failed to store subscription:", error.message);
    }
    return false;
  }
  return true;
}

async function deactivateEndpoint(
  userId: string,
  endpoint: string,
): Promise<void> {
  await supabase
    .from("push_subscriptions")
    .update({ is_active: false })
    .eq("user_id", userId)
    .eq("endpoint", endpoint);
}

/**
 * Replaces this browser's push subscription with one bound to `publicKey`
 * and stores it, retiring the old endpoint so the server stops sending to a
 * subscription the push service will reject. Needs notification permission
 * to already be granted; never prompts.
 */
export async function resubscribeWithKey(publicKey: string): Promise<boolean> {
  if (!isPushSupported() || !isSupabaseConfigured) return false;
  if (getNotificationPermission() !== "granted") return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  try {
    const reg = await pushRegistration();
    const existing = await reg.pushManager.getSubscription();
    const oldEndpoint = existing?.endpoint ?? null;
    if (existing) await existing.unsubscribe().catch(() => false);
    const fresh = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
    const json = fresh.toJSON();
    const stored = await persistSubscription(user.id, json);
    if (oldEndpoint && oldEndpoint !== json.endpoint) {
      await deactivateEndpoint(user.id, oldEndpoint);
    }
    return stored;
  } catch (err) {
    if (import.meta.env.DEV) console.error("[push] Resubscribe error:", err);
    return false;
  }
}

/**
 * Moves an existing subscription onto the preferred key when it was made with
 * another one (for example an older build-time key). Silent: only runs when
 * permission is already granted and this browser already has a subscription.
 * Returns true when it re-subscribed.
 */
export async function ensurePushKeyCurrent(): Promise<boolean> {
  if (!isPushSupported() || !isSupabaseConfigured) return false;
  if (getNotificationPermission() !== "granted") return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
    const existing = await reg?.pushManager.getSubscription();
    if (!existing) return false;
    const preferred = await getPushPublicKey();
    if (!preferred) return false;
    if (keysMatch(existing, urlBase64ToUint8Array(preferred))) return false;
    return resubscribeWithKey(preferred);
  } catch {
    return false;
  }
}

async function currentSubscriptionMatches(publicKey: string): Promise<boolean> {
  try {
    const reg = await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
    const existing = await reg?.pushManager.getSubscription();
    if (!existing) return false;
    const current = existing.options?.applicationServerKey;
    if (!current) return false;
    return keysMatch(existing, urlBase64ToUint8Array(publicKey));
  } catch {
    return false;
  }
}

export async function subscribeToPushDetailed(): Promise<PushSubscribeResult> {
  if (!isPushSupported() || !isSupabaseConfigured) {
    return {
      ok: false,
      reason: "unsupported",
      message: "Push notifications are not supported in this browser.",
    };
  }

  const vapidPublicKey = await getPushPublicKey();
  if (!vapidPublicKey) {
    return {
      ok: false,
      reason: "missing_vapid_key",
      message:
        "Push notifications are not configured on the server yet. Ask an admin to add Web Push keys in Integration Center.",
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      reason: "unauthenticated",
      message: "Sign in to enable push notifications.",
    };
  }

  try {
    const permission =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
    if (permission !== "granted") {
      return {
        ok: false,
        reason: "permission_denied",
        message:
          "Notifications are blocked in your browser settings. Allow notifications for this site to enable alerts.",
      };
    }

    const reg = await pushRegistration();
    const appServerKey = urlBase64ToUint8Array(vapidPublicKey);

    let subscription = await reg.pushManager.getSubscription();
    let retiredEndpoint: string | null = null;
    if (subscription && !keysMatch(subscription, appServerKey)) {
      retiredEndpoint = subscription.endpoint;
      await subscription.unsubscribe().catch(() => {});
      subscription = null;
    }

    if (!subscription) {
      try {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey as BufferSource,
        });
      } catch (subErr) {
        if (
          subErr instanceof DOMException &&
          subErr.name === "InvalidStateError"
        ) {
          const stale = await reg.pushManager.getSubscription();
          if (stale) await stale.unsubscribe().catch(() => {});
          subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appServerKey as BufferSource,
          });
        } else {
          throw subErr;
        }
      }
    }

    const subJSON = subscription.toJSON();
    const stored = await persistSubscription(user.id, subJSON);
    if (retiredEndpoint && retiredEndpoint !== subJSON.endpoint) {
      await deactivateEndpoint(user.id, retiredEndpoint);
    }
    if (!stored || !subJSON.endpoint) {
      return {
        ok: false,
        reason: "storage_failed",
        message: "Could not save this device subscription. Please try again.",
      };
    }

    return { ok: true, endpoint: subJSON.endpoint };
  } catch (err) {
    if (import.meta.env.DEV) {
      console.error("[push] Subscription error:", err);
    }
    return {
      ok: false,
      reason: "error",
      message:
        "Failed to enable notifications. Check your browser settings and try again.",
    };
  }
}

export async function subscribeToPush(): Promise<boolean> {
  const result = await subscribeToPushDetailed();
  return result.ok;
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (!isPushSupported() || !isSupabaseConfigured) return false;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  try {
    const reg = await pushRegistration();
    const subscription = await reg.pushManager.getSubscription();
    const endpoint = subscription?.endpoint ?? null;

    if (subscription) {
      await subscription.unsubscribe();
    }

    if (endpoint) {
      await supabase
        .from("push_subscriptions")
        .update({ is_active: false })
        .eq("user_id", user.id)
        .eq("endpoint", endpoint);
    }

    return true;
  } catch (err) {
    if (import.meta.env.DEV) console.error("[push] Unsubscribe error:", err);
    return false;
  }
}

export async function syncSubscriptionChange(payload: {
  oldEndpoint?: string | null;
  subscription?: PushSubscriptionJSON | null;
}): Promise<boolean> {
  if (!isSupabaseConfigured || !payload.subscription) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  if (payload.oldEndpoint) {
    await supabase
      .from("push_subscriptions")
      .update({ is_active: false })
      .eq("user_id", user.id)
      .eq("endpoint", payload.oldEndpoint);
  }
  return persistSubscription(user.id, payload.subscription);
}

export async function hasPushSubscription(): Promise<boolean> {
  if (!isPushSupported() || !isSupabaseConfigured) return false;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  try {
    const existing = await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
    if (!existing) return false;
    const subscription = await existing.pushManager.getSubscription();
    return !!subscription;
  } catch {
    return false;
  }
}

export async function loadNotificationPreferences(): Promise<NotificationPreferenceSettings> {
  if (!isSupabaseConfigured) return { ...DEFAULT_NOTIFICATION_PREFS };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ...DEFAULT_NOTIFICATION_PREFS };

  const full = await supabase
    .from("notification_preferences")
    .select(
      "push_enabled, new_message_notify, price_update_notify, feature_release_notify, workflow_notify",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (!full.error && full.data) {
    return {
      push_enabled: full.data.push_enabled !== false,
      new_message_notify: full.data.new_message_notify !== false,
      price_update_notify: full.data.price_update_notify !== false,
      feature_release_notify: full.data.feature_release_notify !== false,
      workflow_notify: full.data.workflow_notify !== false,
    };
  }

  const legacy = await supabase
    .from("notification_preferences")
    .select("push_enabled, new_message_notify")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!legacy.error && legacy.data) {
    return {
      ...DEFAULT_NOTIFICATION_PREFS,
      push_enabled: legacy.data.push_enabled !== false,
      new_message_notify: legacy.data.new_message_notify !== false,
    };
  }
  return { ...DEFAULT_NOTIFICATION_PREFS };
}

export async function saveNotificationPreferences(
  prefs: NotificationPreferenceSettings,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase.from("notification_preferences").upsert(
    {
      user_id: user.id,
      push_enabled: prefs.push_enabled,
      new_message_notify: prefs.new_message_notify,
      price_update_notify: prefs.price_update_notify,
      feature_release_notify: prefs.feature_release_notify,
      workflow_notify: prefs.workflow_notify,
    },
    { onConflict: "user_id" },
  );
  if (!error) return true;

  const legacy = await supabase.from("notification_preferences").upsert(
    {
      user_id: user.id,
      push_enabled: prefs.push_enabled,
      new_message_notify: prefs.new_message_notify,
    },
    { onConflict: "user_id" },
  );
  return !legacy.error;
}

export async function sendProMessagePush(
  conversationId: string,
  messageId: string,
): Promise<boolean> {
  if (!isSupabaseConfigured || !conversationId || !messageId) return false;
  const { error } = await supabase.functions.invoke("send-push-notification", {
    body: { type: "pro_message", conversationId, messageId },
  });
  if (error) {
    if (import.meta.env.DEV) {
      console.error("[push] Failed to send pro message push:", error.message);
    }
    return false;
  }
  return true;
}

export interface TestPushResult {
  ok: boolean;
  sent: number;
  /**
   * not_configured | no_subscriptions | opted_out from the server;
   * "rejected" when the push service refused every device;
   * otherwise the transport error message.
   */
  reason?: string;
  /** True when the device had to be re-subscribed before the test got through. */
  repaired?: boolean;
}

export async function sendTestPush(): Promise<TestPushResult> {
  if (!isSupabaseConfigured) {
    return { ok: false, sent: 0, reason: "not_configured" };
  }
  const { data, error } = await supabase.functions.invoke(
    "send-push-notification",
    { body: { type: "test" } },
  );
  if (error) {
    if (import.meta.env.DEV) {
      console.error("[push] Failed to send test push:", error.message);
    }
    return { ok: false, sent: 0, reason: error.message };
  }
  const payload = (data ?? {}) as {
    sent?: number;
    failed?: number;
    pruned?: number;
    reason?: string;
  };
  const sent = Number(payload.sent ?? 0);
  let reason = payload.reason;
  if (
    !reason &&
    sent === 0 &&
    Number(payload.failed ?? 0) + Number(payload.pruned ?? 0) > 0
  ) {
    reason = "rejected";
  }
  return { ok: sent > 0, sent, reason };
}

const UNREPAIRABLE = new Set(["not_configured", "opted_out"]);

/**
 * Sends a test push and, when the push service rejected this device, repairs
 * the subscription and tries again: first with each other known public key
 * (a subscription made with a key the server does not sign with is refused
 * every time), then with a fresh subscription on the preferred key (an
 * expired endpoint). Stops at the first delivery.
 */
export async function sendTestPushWithRepair(): Promise<TestPushResult> {
  const first = await sendTestPush();
  if (first.ok || (first.reason && UNREPAIRABLE.has(first.reason))) {
    return first;
  }
  if (!isPushSupported() || getNotificationPermission() !== "granted") {
    return first;
  }

  const candidates = await getPushPublicKeyCandidates();
  const attempts: string[] = [];
  for (const key of candidates) {
    if (!(await currentSubscriptionMatches(key))) attempts.push(key);
  }
  if (candidates[0] && !attempts.includes(candidates[0])) {
    attempts.push(candidates[0]);
  }

  let last = first;
  for (const key of attempts) {
    if (!(await resubscribeWithKey(key))) continue;
    last = await sendTestPush();
    if (last.ok) return { ...last, repaired: true };
    if (last.reason && UNREPAIRABLE.has(last.reason)) return last;
  }
  return last;
}

export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  url?: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;

  const { error } = await supabase.functions.invoke("send-push-notification", {
    body: { userId, title, body, url: url ?? "/messages" },
  });

  if (error) {
    if (import.meta.env.DEV) {
      console.error("[push] Failed to send push:", error.message);
    }
    return false;
  }

  return true;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
