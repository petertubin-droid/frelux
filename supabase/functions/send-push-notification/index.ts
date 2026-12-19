// Supabase Edge Function: send-push-notification
// Sends RFC 8291 / RFC 8292 Web Push notifications and records persistent
// in-app notifications in public.user_notifications so signed-in users receive
// alerts even when they are not currently on the website.
//
// Supported modes (strictly authorized server-side):
//   1. { type: "pro_message", conversationId, messageId }
//      Authenticated sender only. Verifies caller owns pro_messages.sender_id,
//      derives recipientId, display name, preview body, and URL from the DB.
//   2. { type: "test" } or { userId: callerId, title, body, url, tag, category }
//      Authenticated user notifying their own account (self-test).
//   3. { type: "broadcast_release", updateId | releaseId | (title, body, url) }
//      Internal service-role OR verified admin (profiles.role = 'admin').
//   4. Internal service-role direct send:
//      { userId, title, body, url, tag, category, dedupeKey }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serveWithCors } from "../_shared/serve.ts";
import {
  checkRateLimit,
  getRateLimitKey,
  RATE_LIMITS,
} from "../_shared/rate-limit.ts";
import { rateLimitedResponse } from "../_shared/cors.ts";
import { callerKindFor } from "../_shared/internal-caller.ts";
import {
  clipText,
  dispatchPushToUser,
  resolveVapidKeys,
  safePushUrl,
  type PushCategory,
} from "../_shared/push-dispatch.ts";

const JSON_HEADERS = { "Content-Type": "application/json" };

const VALID_CATEGORIES = new Set<PushCategory>([
  "message",
  "price_update",
  "feature_release",
  "workflow",
  "system",
]);

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function bearerToken(req: Request): string {
  const authHeader = req.headers.get("Authorization") ?? "";
  return /^Bearer\s+(.+)$/i.exec(authHeader)?.[1]?.trim() ?? "";
}

interface CallerDb {
  auth: {
    getUser: (
      jwt: string,
    ) => Promise<{ data?: { user?: { id?: string } | null } | null; error?: unknown }>;
  };
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => PromiseLike<{ data?: { role?: string | null } | null }>;
      };
    };
  };
}

async function resolveCallerUser(
  db: CallerDb,
  req: Request,
): Promise<{ id: string; isAdmin: boolean } | null> {
  const token = bearerToken(req);
  if (!token) return null;
  const { data: authUser, error } = await db.auth.getUser(token);
  if (error || !authUser?.user?.id) return null;
  const userId = String(authUser.user.id);
  const { data: profile } = await db
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  return { id: userId, isAdmin: profile?.role === "admin" };
}

function isUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
}

serveWithCors(async (req) => {
  const rl = checkRateLimit(await getRateLimitKey(req), RATE_LIMITS.GENERAL);
  if (!rl.allowed) return rateLimitedResponse(rl.resetAt);

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ sent: 0, reason: "not configured" }, 200);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    body = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const isInternal = callerKindFor(req, { serviceRoleKey }) === "internal";

  const keys = await resolveVapidKeys({
    supabaseUrl,
    serviceRoleKey,
    envPublic: Deno.env.get("VAPID_PUBLIC_KEY"),
    envPrivate: Deno.env.get("VAPID_PRIVATE_KEY"),
  });

  try {
    // ── Mode 1: Verified Pro Connect message push ──────────────────────────
    if (body?.type === "pro_message") {
      const conversationId = body.conversationId;
      const messageId = body.messageId;
      if (!isUuid(conversationId) || !isUuid(messageId)) {
        return json({ error: "Valid conversationId and messageId are required" }, 400);
      }

      const caller = isInternal ? null : await resolveCallerUser(supabase, req);
      if (!isInternal && !caller) {
        return json({ error: "Unauthorized" }, 401);
      }

      const { data: msg, error: msgError } = await supabase
        .from("pro_messages")
        .select("id, conversation_id, sender_id, body")
        .eq("id", messageId)
        .eq("conversation_id", conversationId)
        .maybeSingle();

      if (msgError || !msg) {
        return json({ error: "Message not found" }, 404);
      }
      if (!isInternal && msg.sender_id !== caller?.id) {
        return json({ error: "Forbidden" }, 403);
      }

      const { data: convo, error: convoError } = await supabase
        .from("pro_conversations")
        .select("id, customer_id, professional_id, pro_profiles(user_id, display_name)")
        .eq("id", conversationId)
        .maybeSingle();

      if (convoError || !convo) {
        return json({ error: "Conversation not found" }, 404);
      }

      const profile = Array.isArray(convo.pro_profiles)
        ? convo.pro_profiles[0]
        : convo.pro_profiles;
      const senderIsCustomer = convo.customer_id === msg.sender_id;
      const recipientId = senderIsCustomer
        ? profile?.user_id
        : convo.customer_id;

      if (!recipientId || recipientId === msg.sender_id) {
        return json({ sent: 0, reason: "no recipient" }, 200);
      }

      let senderName = senderIsCustomer
        ? "A customer"
        : String(profile?.display_name || "A professional");
      if (senderIsCustomer) {
        const { data: senderProfile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", msg.sender_id)
          .maybeSingle();
        if (senderProfile?.full_name) {
          senderName = String(senderProfile.full_name).trim() || senderName;
        }
      }

      const result = await dispatchPushToUser(supabase, {
        userId: String(recipientId),
        keys,
        dedupeKey: `pro-msg:${msg.id}`,
        payload: {
          title: `New message from ${senderName}`,
          body: clipText(msg.body, 140) || "Sent an attachment",
          url: `/messages/${conversationId}`,
          tag: `pro-msg-${conversationId}`,
          category: "message",
        },
      });

      return json({
        sent: result.sent,
        failed: result.failed,
        pruned: result.pruned,
        total: result.total,
        ...(result.skippedReason ? { reason: result.skippedReason } : {}),
      });
    }

    // ── Mode 2: Release / feature announcement broadcast (internal or admin) ─
    if (body?.type === "broadcast_release") {
      const caller = isInternal ? null : await resolveCallerUser(supabase, req);
      if (!isInternal && (!caller || !caller.isAdmin)) {
        return json({ error: "Admin authorization required" }, caller ? 403 : 401);
      }

      let title = clipText(body.title, 120);
      let text = clipText(body.body, 200);
      let url = safePushUrl(body.url, "/");
      let releaseKey = typeof body.releaseKey === "string" && body.releaseKey.trim()
        ? body.releaseKey.trim()
        : `release:${Date.now()}`;

      if (isUuid(body.updateId)) {
        const { data: update } = await supabase
          .from("product_updates")
          .select("id, slug, title, summary, link_path")
          .eq("id", body.updateId)
          .maybeSingle();
        if (!update) return json({ error: "Product update not found" }, 404);
        title = clipText(`New on Frelux: ${update.title}`, 120);
        text = clipText(update.summary, 200);
        url = safePushUrl(update.link_path, "/");
        releaseKey = `product-update:${update.id}`;
      } else if (isUuid(body.releaseId)) {
        const { data: notice } = await supabase
          .from("release_notices")
          .select("id, notice_key, title, body")
          .eq("id", body.releaseId)
          .maybeSingle();
        if (!notice) return json({ error: "Release notice not found" }, 404);
        title = clipText(notice.title, 120);
        text = clipText(notice.body, 200);
        url = "/";
        releaseKey = `release-notice:${notice.notice_key || notice.id}`;
      }

      if (!title) {
        return json({ error: "Missing release title" }, 400);
      }

      const { data: subRows, error: subErr } = await supabase
        .from("push_subscriptions")
        .select("user_id")
        .eq("is_active", true)
        .limit(10000);
      if (subErr) return json({ error: subErr.message }, 500);

      const userIds = Array.from(
        new Set((subRows ?? []).map((r: { user_id: string }) => String(r.user_id))),
      );

      let sent = 0;
      let failed = 0;
      let pruned = 0;
      let skipped = 0;

      for (const userId of userIds) {
        const res = await dispatchPushToUser(supabase, {
          userId,
          keys,
          dedupeKey: releaseKey,
          payload: {
            title,
            body: text,
            url,
            tag: releaseKey,
            category: "feature_release",
          },
        });
        sent += res.sent;
        failed += res.failed;
        pruned += res.pruned;
        if (res.skippedReason) skipped += 1;
      }

      return json({
        users: userIds.length,
        sent,
        failed,
        pruned,
        skipped,
        ...(keys ? {} : { reason: "not_configured" }),
      });
    }

    // ── Mode 3: Self-test or internal direct send ──────────────────────────
    const caller = isInternal ? null : await resolveCallerUser(supabase, req);
    if (!isInternal && !caller) {
      return json({ error: "Unauthorized" }, 401);
    }

    const isSelfTest = body?.type === "test";
    const userId = isSelfTest ? caller!.id : body?.userId;
    if (!userId) {
      return json({ error: "Missing required fields" }, 400);
    }
    if (!isInternal && caller!.id !== userId) {
      return json({ error: "Cannot notify another user" }, 403);
    }

    const title = isSelfTest
      ? "Frelux notifications are active"
      : clipText(body.title, 120);
    const text = isSelfTest
      ? "You'll receive alerts for Pro Connect messages, material price moves, and new features even when the site is closed."
      : clipText(body.body ?? "", 220);

    if (!title) {
      return json({ error: "Missing required fields" }, 400);
    }

    const rawCategory = String(body?.category ?? (isSelfTest ? "system" : "message"));
    const category: PushCategory = VALID_CATEGORIES.has(rawCategory as PushCategory)
      ? (rawCategory as PushCategory)
      : "system";

    const url = safePushUrl(body?.url, isSelfTest ? "/messages" : "/");
    const tag = typeof body?.tag === "string" && body.tag.trim()
      ? body.tag.trim().slice(0, 80)
      : isSelfTest
        ? "frelux-test"
        : `frelux-${category}`;

    const result = await dispatchPushToUser(supabase, {
      userId: String(userId),
      keys,
      bypassPreferences: isSelfTest,
      skipRecord: isSelfTest,
      dedupeKey: typeof body?.dedupeKey === "string" ? body.dedupeKey : undefined,
      payload: {
        title,
        body: text,
        url,
        tag,
        category,
      },
    });

    return json({
      sent: result.sent,
      failed: result.failed,
      pruned: result.pruned,
      total: result.total,
      ...(result.skippedReason ? { reason: result.skippedReason } : {}),
    });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
