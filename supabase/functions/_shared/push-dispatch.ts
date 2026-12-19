// =========================================================
// FRELUX EDGE SHARED: Web Push dispatch helper
//
// Centralizes VAPID key resolution, preference enforcement,
// RFC 8291/8292 delivery, dead-subscription pruning (404/410),
// and persistent in-app notification recording so every push
// producer (Pro Connect messages, price updates, feature
// releases, admin broadcasts, and self-test pushes) behaves
// consistently.
//
// Pure WebCrypto + injectable fetch/env so unit tests can run
// cleanly in Node/Vitest without Deno globals.
// =========================================================

import {
  base64UrlDecode,
  deadEndpoint,
  encryptPayload,
  vapidHeader,
} from "./web-push.ts";

export type PushCategory =
  | "message"
  | "price_update"
  | "feature_release"
  | "workflow"
  | "system";

export type NotificationDbCategory =
  | "estimate"
  | "message"
  | "marketplace"
  | "account"
  | "system";

export interface VapidKeys {
  public: string;
  private: string;
}

export interface PushAction {
  action: string;
  title: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
  category: PushCategory;
  icon?: string;
  badge?: string;
  requireInteraction?: boolean;
  actions?: PushAction[];
}

export interface PushSubscriptionRow {
  endpoint: string;
  p256dh_key: string | null;
  auth_key: string | null;
}

export interface NotificationPreferenceRow {
  push_enabled?: boolean | null;
  new_message_notify?: boolean | null;
  price_update_notify?: boolean | null;
  feature_release_notify?: boolean | null;
  workflow_notify?: boolean | null;
}

export interface PushSendResult {
  sent: number;
  failed: number;
  pruned: number;
  total: number;
  skippedReason?: "not_configured" | "opted_out" | "no_subscriptions";
}

export const DEFAULT_VAPID_SUBJECT = "mailto:freluxtools@gmail.com";
export const DEFAULT_PUSH_ICON = "/icon-192.png";
export const DEFAULT_PUSH_BADGE = "/icon-192.png";

/** Validates a base64url VAPID pair: 65-byte uncompressed P-256 public key + 32-byte scalar private key. */
export function validVapidPair(pub: string, priv: string): boolean {
  try {
    const cleanPub = pub.trim();
    const cleanPriv = priv.trim();
    if (!cleanPub || !cleanPriv || !cleanPub.startsWith("B")) return false;
    const pubBytes = base64UrlDecode(cleanPub);
    const privBytes = base64UrlDecode(cleanPriv);
    return pubBytes.length === 65 && pubBytes[0] === 0x04 && privBytes.length === 32;
  } catch {
    return false;
  }
}

function hasControlChar(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Normalizes a notification URL to a safe internal path (or same-origin Frelux URL).
 * Blocks javascript:, data:, protocol-relative //, and arbitrary third-party hosts.
 */
export function safePushUrl(url: unknown, fallback = "/"): string {
  if (typeof url !== "string") return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    if (hasControlChar(trimmed)) return fallback;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "freluxtools.com" || parsed.hostname.endsWith(".freluxtools.com"))
    ) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}` || fallback;
    }
  } catch {
    /* invalid URL */
  }
  return fallback;
}

/** Maps a push category to the NotificationCentre category shown in the header bell. */
export function toCentreCategory(category: PushCategory): NotificationDbCategory {
  switch (category) {
    case "message":
      return "message";
    case "price_update":
      return "marketplace";
    case "workflow":
      return "estimate";
    case "feature_release":
    case "system":
    default:
      return "system";
  }
}

/**
 * Checks whether a user allows push delivery for a category.
 * Missing preference rows or missing columns default to allowed so existing
 * users who explicitly enabled browser push keep receiving alerts.
 */
export function isCategoryAllowed(
  prefs: NotificationPreferenceRow | null | undefined,
  category: PushCategory,
): boolean {
  if (!prefs) return true;
  if (prefs.push_enabled === false) return false;
  switch (category) {
    case "message":
      return prefs.new_message_notify !== false;
    case "price_update":
      return prefs.price_update_notify !== false;
    case "feature_release":
      return prefs.feature_release_notify !== false;
    case "workflow":
      return prefs.workflow_notify !== false;
    case "system":
    default:
      return true;
  }
}

/** Clips push preview text onto a single readable line. */
export function clipText(text: unknown, limit = 160): string {
  if (typeof text !== "string") return "";
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= limit) return flat;
  return `${flat.slice(0, limit - 1)}…`;
}

async function fetchIntegrationSecret(
  supabaseUrl: string,
  serviceRoleKey: string,
  providerId: string,
  fetchImpl: typeof fetch,
): Promise<string | null> {
  try {
    const res = await fetchImpl(
      `${supabaseUrl}/rest/v1/integration_secrets?select=key_value&provider_id=eq.${encodeURIComponent(providerId)}&status=eq.active`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    const val = Array.isArray(rows) ? rows[0]?.key_value : null;
    return typeof val === "string" && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Resolves VAPID keys using the same priority as workflow-push:
 *   1. Active DB rows in integration_secrets (Admin → Integration Center)
 *   2. Validated environment variables (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)
 */
export async function resolveVapidKeys(opts: {
  supabaseUrl?: string;
  serviceRoleKey?: string;
  envPublic?: string;
  envPrivate?: string;
  fetchImpl?: typeof fetch;
}): Promise<VapidKeys | null> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  if (opts.supabaseUrl && opts.serviceRoleKey) {
    const [pub, priv] = await Promise.all([
      fetchIntegrationSecret(opts.supabaseUrl, opts.serviceRoleKey, "web-push-public", fetchImpl),
      fetchIntegrationSecret(opts.supabaseUrl, opts.serviceRoleKey, "web-push-private", fetchImpl),
    ]);
    if (pub && priv && validVapidPair(pub, priv)) {
      return { public: pub, private: priv };
    }
  }
  const envPublic = opts.envPublic?.trim() ?? "";
  const envPrivate = opts.envPrivate?.trim() ?? "";
  if (envPublic && envPrivate && validVapidPair(envPublic, envPrivate)) {
    return { public: envPublic, private: envPrivate };
  }
  return null;
}

/** Sends one encrypted RFC 8291 / RFC 8292 Web Push request. */
export async function sendWebPushToSubscription(
  sub: PushSubscriptionRow,
  payload: PushPayload,
  keys: VapidKeys,
  opts?: {
    subject?: string;
    ttlSeconds?: number;
    urgency?: "very-low" | "low" | "normal" | "high";
    fetchImpl?: typeof fetch;
  },
): Promise<{ ok: boolean; status: number; dead: boolean }> {
  if (!sub.endpoint || !sub.p256dh_key || !sub.auth_key) {
    return { ok: false, status: 0, dead: false };
  }
  const fetchImpl = opts?.fetchImpl ?? fetch;
  const serialized = JSON.stringify({
    title: clipText(payload.title, 120) || "Frelux update",
    body: clipText(payload.body, 220),
    url: safePushUrl(payload.url, "/"),
    tag: payload.tag || `frelux-${payload.category}`,
    category: payload.category,
    icon: payload.icon || DEFAULT_PUSH_ICON,
    badge: payload.badge || DEFAULT_PUSH_BADGE,
    requireInteraction: Boolean(payload.requireInteraction),
    actions: payload.actions ?? [
      { action: "view", title: "Open" },
      { action: "dismiss", title: "Dismiss" },
    ],
  });

  const encrypted = await encryptPayload(serialized, sub.p256dh_key, sub.auth_key);
  const authorization = await vapidHeader(
    sub.endpoint,
    keys.public,
    keys.private,
    opts?.subject ?? DEFAULT_VAPID_SUBJECT,
  );

  const response = await fetchImpl(sub.endpoint, {
    method: "POST",
    headers: {
      TTL: String(opts?.ttlSeconds ?? 86400),
      Urgency: opts?.urgency ?? (payload.category === "message" ? "high" : "normal"),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      Authorization: authorization,
    },
    body: encrypted as unknown as BodyInit,
  });

  return {
    ok: response.ok,
    status: response.status,
    dead: deadEndpoint(response.status),
  };
}

// Minimal Supabase client surface needed by the helpers below (easy to mock in tests).
export interface DbResult<T = unknown> {
  data?: T | null;
  error?: { message?: string } | null;
}

export interface MinimalSupabase {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: unknown) => {
        maybeSingle: () => PromiseLike<DbResult>;
        eq: (column: string, value: unknown) => PromiseLike<DbResult<unknown[]>>;
      };
    };
    upsert: (
      values: Record<string, unknown>,
      options?: { onConflict?: string; ignoreDuplicates?: boolean },
    ) => PromiseLike<DbResult>;
    insert: (values: Record<string, unknown>) => PromiseLike<DbResult>;
    update: (values: Record<string, unknown>) => {
      eq: (column: string, value: unknown) => PromiseLike<DbResult>;
    };
  };
}

/** Reads notification_preferences safely (tolerates missing table/columns before migration). */
export async function getUserNotificationPrefs(
  db: MinimalSupabase,
  userId: string,
): Promise<NotificationPreferenceRow | null> {
  try {
    const full = await db
      .from("notification_preferences")
      .select(
        "push_enabled, new_message_notify, price_update_notify, feature_release_notify, workflow_notify",
      )
      .eq("user_id", userId)
      .maybeSingle();
    if (!full.error) return (full.data as NotificationPreferenceRow | null) ?? null;

    // Older schema before migration added price/release/workflow columns.
    const legacy = await db
      .from("notification_preferences")
      .select("push_enabled, new_message_notify")
      .eq("user_id", userId)
      .maybeSingle();
    if (!legacy.error) return (legacy.data as NotificationPreferenceRow | null) ?? null;
  } catch {
    /* non-fatal: fall through to default-allow */
  }
  return null;
}

/** Persists an unread notification for offline-to-online bell sync (idempotent on dedupe_key). */
export async function recordUserNotification(
  db: MinimalSupabase,
  params: {
    userId: string;
    category: NotificationDbCategory;
    title: string;
    body?: string;
    href?: string;
    dedupeKey?: string;
  },
): Promise<boolean> {
  try {
    const row = {
      user_id: params.userId,
      category: params.category,
      title: clipText(params.title, 140),
      body: clipText(params.body ?? "", 280) || null,
      href: safePushUrl(params.href, "/"),
      dedupe_key: params.dedupeKey ?? null,
    };
    if (params.dedupeKey) {
      const { error } = await db
        .from("user_notifications")
        .upsert(row, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true });
      return !error;
    }
    const { error } = await db.from("user_notifications").insert(row);
    return !error;
  } catch {
    // Non-fatal if the migration has not been applied yet.
    return false;
  }
}

/**
 * Full dispatch to one user:
 *  - Optionally records the notification in `user_notifications` (even if the user
 *    has no push subscription yet, so they still see it in the bell on return).
 *  - Checks `notification_preferences` (bypassed only for explicit self-tests).
 *  - Sends encrypted Web Push to every active subscription for that user.
 *  - Prunes dead subscriptions (404/410) by setting `is_active = false`.
 */
export async function dispatchPushToUser(
  db: MinimalSupabase,
  params: {
    userId: string;
    payload: PushPayload;
    keys: VapidKeys | null;
    dedupeKey?: string;
    bypassPreferences?: boolean;
    skipRecord?: boolean;
    ttlSeconds?: number;
    fetchImpl?: typeof fetch;
  },
): Promise<PushSendResult> {
  if (!params.skipRecord) {
    await recordUserNotification(db, {
      userId: params.userId,
      category: toCentreCategory(params.payload.category),
      title: params.payload.title,
      body: params.payload.body,
      href: params.payload.url,
      dedupeKey: params.dedupeKey,
    });
  }

  if (!params.bypassPreferences) {
    const prefs = await getUserNotificationPrefs(db, params.userId);
    if (!isCategoryAllowed(prefs, params.payload.category)) {
      return { sent: 0, failed: 0, pruned: 0, total: 0, skippedReason: "opted_out" };
    }
  }

  if (!params.keys) {
    return { sent: 0, failed: 0, pruned: 0, total: 0, skippedReason: "not_configured" };
  }

  const { data: subscriptions, error } = await db
    .from("push_subscriptions")
    .select("endpoint, p256dh_key, auth_key")
    .eq("user_id", params.userId)
    .eq("is_active", true);

  if (error || !Array.isArray(subscriptions) || subscriptions.length === 0) {
    return { sent: 0, failed: 0, pruned: 0, total: 0, skippedReason: "no_subscriptions" };
  }

  // Deduplicate by endpoint so a single browser never receives duplicates.
  const unique = new Map<string, PushSubscriptionRow>();
  for (const sub of subscriptions as PushSubscriptionRow[]) {
    if (sub.endpoint && sub.p256dh_key && sub.auth_key) {
      unique.set(sub.endpoint, sub);
    }
  }

  let sent = 0;
  let failed = 0;
  let pruned = 0;

  for (const sub of unique.values()) {
    try {
      const result = await sendWebPushToSubscription(sub, params.payload, params.keys, {
        ttlSeconds: params.ttlSeconds,
        fetchImpl: params.fetchImpl,
      });
      if (result.ok) {
        sent += 1;
      } else if (result.dead) {
        await db
          .from("push_subscriptions")
          .update({ is_active: false })
          .eq("endpoint", sub.endpoint);
        pruned += 1;
      } else {
        failed += 1;
      }
    } catch {
      failed += 1;
    }
  }

  return { sent, failed, pruned, total: unique.size };
}
