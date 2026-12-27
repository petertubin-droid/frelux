// =========================================================
// store-purchase-verify: the FRELUX store app sends a Google Play purchase
// token or an App Store transaction ID here after the store sheet closes.
// The purchase is checked with Google / Apple, tied to the signed-in
// account, and the plan is granted once per paid period through the
// subscription_purchases ledger (same RPC as Paystack and Flutterwave).
//
// Took the slot of the retired grant-rewarded-unlock stub (folded into
// verify-rewarded-ad), so the project stays at 100 functions.
// =========================================================
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { serveWithCors } from "../_shared/serve.ts";
import { checkRateLimit, getRateLimitKey, RATE_LIMITS } from "../_shared/rate-limit.ts";
import { rateLimitedResponse } from "../_shared/cors.ts";
import { applySubscriptionPurchase } from "../_shared/subscription-activation.ts";
import { verifyStorePurchase } from "../_shared/store-purchase.ts";
import {
  acknowledgeGoogleSubscription,
  appleBundleId,
  fetchAppleTransaction,
  fetchGoogleSubscription,
  StoreConfigError,
} from "../_shared/store-apis.ts";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serveWithCors(async (req: Request) => {
  const rl = checkRateLimit(await getRateLimitKey(req), RATE_LIMITS.PAYMENT);
  if (!rl.allowed) return rateLimitedResponse(rl.resetAt);
  if (req.method === "OPTIONS") return json({}, 204);
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
  const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: auth } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
  if (!auth.user) return json({ ok: false, error: "Sign in to buy a plan." }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body" }, 400);
  }

  try {
    const result = await verifyStorePurchase(body, auth.user.id, {
      fetchGoogle: fetchGoogleSubscription,
      acknowledgeGoogle: acknowledgeGoogleSubscription,
      fetchApple: fetchAppleTransaction,
      appleBundleId,
      async grant({ userId, provider, grant, customerRef }) {
        // Record the plan's listed price (the store settles the real charge
        // and its currency; FRELUX never sees it). The ledger needs a value > 0.
        const { data: price } = await admin
          .from("subscription_plan_prices")
          .select("price_minor, currency")
          .eq("plan", grant.plan)
          .eq("billing_cycle", grant.billingCycle)
          .maybeSingle();
        const r = await applySubscriptionPurchase(admin, {
          userId,
          provider,
          reference: grant.reference,
          plan: grant.plan,
          billingCycle: grant.billingCycle,
          amountKobo: Math.max(1, Number(price?.price_minor) || 0),
          currency: (price?.currency as string) || "USD",
          days: grant.days,
          providerCustomerId: customerRef,
        });
        return r.ok ? { ok: true, paidUntil: r.result.paidUntil } : { ok: false, error: r.error };
      },
    });
    return json(result.body, result.status);
  } catch (e) {
    if (e instanceof StoreConfigError) {
      console.error("store-purchase-verify not configured:", e.message);
      return json({ ok: false, code: "NOT_CONFIGURED", error: "In-app purchases aren't set up yet." }, 503);
    }
    console.error("store-purchase-verify failed", e);
    return json({ ok: false, error: "Couldn't reach the store to confirm the purchase. It will retry." }, 502);
  }
});
