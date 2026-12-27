// =========================================================
// verify-rewarded-ad
//
// AdMob (the store app's rewarded videos):
//   GET  ?…&signature=…&key_id=…   AdMob's server-side verification
//        callback. Set this function's URL as the SSV callback on each
//        rewarded ad unit in the AdMob console. A verified callback records
//        the reward once (admob_reward_events.transaction_id is unique) and
//        unlocks the tool for the rest of the day (rewarded_unlock_log).
//   POST { adProvider: "admob", adEventId: <nonce>, clientHash }
//        The app asks whether its reward has arrived.
//
// Every other provider: client SDK callbacks are not proof of a view, so
// nothing is granted (503 SERVER_VERIFICATION_NOT_CONFIGURED). This also
// answers the old grant-rewarded-unlock calls, which were folded in here to
// free a function slot for store-purchase-verify.
// =========================================================
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { serveWithCors } from "../_shared/serve.ts";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "../_shared/rate-limit.ts";
import { rateLimitedResponse } from "../_shared/cors.ts";
import {
  ADMOB_KEYS_URL,
  endOfUtcDay,
  parseRewardCustomData,
  verifyAdMobCallback,
  type AdMobVerifierKey,
} from "../_shared/admob-ssv.ts";

const corsHeaders = {
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey, X-Client-Hash, x-client-hash",
};
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

let keyCache: { at: number; keys: AdMobVerifierKey[] } | null = null;
async function loadAdMobKeys(): Promise<AdMobVerifierKey[]> {
  if (keyCache && Date.now() - keyCache.at < 6 * 3600_000) return keyCache.keys;
  const res = await fetch(ADMOB_KEYS_URL);
  const body = (await res.json()) as { keys?: AdMobVerifierKey[] };
  keyCache = { at: Date.now(), keys: body.keys ?? [] };
  return keyCache.keys;
}

const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleAdMobCallback(req: Request): Promise<Response> {
  const rawQuery = new URL(req.url).search;
  const verified = await verifyAdMobCallback(rawQuery, loadAdMobKeys);
  if (!verified.ok) {
    console.warn("AdMob SSV rejected:", verified.error);
    return jsonResponse({ error: "Rejected" }, 403);
  }
  const { claim } = verified;
  // Optional allow-list: comma-separated ad unit IDs (numbers after the "/").
  const allowed = (Deno.env.get("ADMOB_REWARDED_AD_UNITS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const data = parseRewardCustomData(claim.customData);
  let refusal: string | null = null;
  if (allowed.length && !allowed.some((u) => claim.adUnit === u || claim.adUnit.endsWith(`/${u}`))) {
    refusal = "ad_unit_not_allowed";
  } else if (!data) refusal = "bad_custom_data";

  const db = admin();
  let enabled = true;
  if (!refusal && data) {
    const { data: cfg } = await db.from("rewarded_tool_config").select("is_enabled").eq("tool_key", data.toolKey).maybeSingle();
    enabled = cfg?.is_enabled !== false;
    if (!cfg) refusal = "unknown_tool";
    else if (!enabled) refusal = "tool_disabled";
  }

  const userId = claim.userId && UUID.test(claim.userId) ? claim.userId : null;
  const expiresAt = endOfUtcDay();
  const { error: insertError } = await db.from("admob_reward_events").insert({
    transaction_id: claim.transactionId,
    nonce: data?.nonce ?? `invalid:${claim.transactionId}`,
    tool_key: data?.toolKey ?? "",
    client_hash: data?.clientHash ?? "",
    user_id: userId,
    ad_unit: claim.adUnit,
    reward_amount: claim.rewardAmount,
    granted: !refusal,
    refusal,
    expires_at: refusal ? null : expiresAt,
  });
  // 23505: this transaction (or nonce) was already processed; AdMob retries.
  if (insertError) {
    if (insertError.code === "23505") return jsonResponse({ success: true, message: "Already processed" });
    console.error("AdMob SSV insert failed", insertError.message);
    return jsonResponse({ error: "Could not record reward" }, 500);
  }
  if (refusal || !data) return jsonResponse({ success: false, error: refusal });

  const { error: unlockError } = await db.from("rewarded_unlock_log").insert({
    tool_key: data.toolKey,
    client_hash: data.clientHash,
    user_id: userId,
    expires_at: expiresAt,
    ad_provider: "admob",
  });
  if (unlockError) {
    console.error("AdMob unlock insert failed", unlockError.message);
    return jsonResponse({ error: "Could not unlock" }, 500);
  }
  return jsonResponse({ success: true });
}

async function handleAdMobStatus(payload: Record<string, unknown>): Promise<Response> {
  const nonce = typeof payload.adEventId === "string" ? payload.adEventId : "";
  const clientHash = typeof payload.clientHash === "string" ? payload.clientHash : "";
  if (!nonce || !clientHash) return jsonResponse({ error: "adEventId and clientHash are required", code: "BAD_REQUEST" }, 400);
  const { data } = await admin()
    .from("admob_reward_events")
    .select("granted, refusal, expires_at, client_hash")
    .eq("nonce", nonce)
    .maybeSingle();
  if (!data || data.client_hash !== clientHash) return jsonResponse({ success: false, code: "PENDING" }, 202);
  if (!data.granted) {
    return jsonResponse(
      { success: false, code: "REFUSED", error: data.refusal === "tool_disabled" ? "This feature is temporarily disabled." : "The reward couldn't be confirmed." },
      409,
    );
  }
  return jsonResponse({ success: true, expiresAt: data.expires_at });
}

serveWithCors(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  // AdMob's callback is server-to-server and retried; it is not rate limited.
  if (req.method === "GET") return handleAdMobCallback(req);

  const rl = checkRateLimit(await getRateLimitKey(req), RATE_LIMITS.AD);
  if (!rl.allowed) return rateLimitedResponse(rl.resetAt);
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON", code: "BAD_REQUEST" }, 400);
  }
  if (payload.adProvider === "admob") return handleAdMobStatus(payload);

  if (typeof payload.adProvider !== "string" || !payload.adProvider.trim()) {
    return jsonResponse({ error: "adProvider is required", code: "BAD_REQUEST" }, 400);
  }
  const mode = payload.mode ?? "earn_credits";
  if (!["earn_credits", "unlock_feature", "unlock_guest"].includes(String(mode))) {
    return jsonResponse({ error: "Invalid mode", code: "BAD_REQUEST" }, 400);
  }
  return jsonResponse(
    {
      success: false,
      error: "Reward verification is not configured for this ad provider. No credits or unlocks were granted.",
      code: "SERVER_VERIFICATION_NOT_CONFIGURED",
      provider: payload.adProvider.trim(),
    },
    503,
  );
});
