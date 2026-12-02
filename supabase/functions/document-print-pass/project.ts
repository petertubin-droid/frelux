// =========================================================
// Project Pass issuing, hosted inside document-print-pass.
//
// It lives here rather than in its own edge function because the project is at
// its function-count limit; the entry point branches on body.kind, so both pass
// types share one verified write path.
// =========================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/serve.ts";
import { verifyCharge, type ChargeGateway } from "../_shared/charge-verify.ts";

/** The only pass lengths sold, and what each costs in USD cents. */
export const PASS_PRICE_USD_CENTS: Record<number, number> = {
  7: 499,
  30: 1500,
};

const AMOUNT_TOLERANCE = 0.97;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function handleProjectPass(
  user: { id: string },
  body: Record<string, unknown>,
): Promise<Response> {
  const service = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const days = Number(body?.days);
  const reference = String(body?.reference ?? "").trim();
  const gateway = String(body?.gateway ?? "") as ChargeGateway;

  const usdCents = PASS_PRICE_USD_CENTS[days];
  if (!usdCents) return json({ error: "Unsupported pass length" }, 400);
  if (!reference) return json({ error: "Missing reference" }, 400);
  if (!["paystack", "flutterwave", "nowpayments", "btcpay"].includes(gateway)) {
    return json({ error: "Unsupported gateway" }, 400);
  }

  let charge;
  try {
    charge = await verifyCharge(gateway, reference);
  } catch (err) {
    const reason = err instanceof Error ? err.message : "verification_failed";
    const status = reason === "payment_not_successful" ? 402 : 503;
    return json({ error: reason }, status);
  }

  // Prove the payment was made for this pass, by this user.
  const meta = charge.metadata ?? {};
  const metaPurpose = String(meta.purpose ?? "");
  const metaUser = String(meta.user_id ?? meta.userId ?? "");
  const metaDays = Number(meta.days ?? 0);
  const userShort = user.id.slice(0, 8);
  const matches =
    gateway === "nowpayments"
      ? charge.orderId === `FRX-PASS-${days}-${userShort}`
      : metaPurpose === "project_pass" &&
        metaUser === user.id &&
        metaDays === days;
  if (!matches) return json({ error: "Payment does not match this pass" }, 403);

  const currency = charge.currency;
  if (!/^[A-Z]{3}$/.test(currency))
    return json({ error: "Unknown charge currency" }, 400);

  let expectedMinor = usdCents;
  if (currency !== "USD") {
    const { data: fx } = await service
      .from("fx_rates")
      .select("rate")
      .eq("base_currency", "USD")
      .eq("quote_currency", currency)
      .eq("is_active", true)
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const rate = Number(fx?.rate);
    if (!Number.isFinite(rate) || rate <= 0) {
      // Refuse rather than guess: charging a currency we cannot price turns the
      // fee into a fraction of itself.
      return json({ error: `No active FX rate for ${currency}` }, 409);
    }
    expectedMinor = Math.round(usdCents * rate);
  }

  if (!(charge.amountMinor >= expectedMinor * AMOUNT_TOLERANCE)) {
    return json(
      { error: "Amount paid is below the pass price", expectedMinor, currency },
      402,
    );
  }

  // Renewal extends the current window instead of discarding paid time.
  const { data: current } = await service
    .from("project_passes")
    .select("expires_at")
    .eq("user_id", user.id)
    .gt("expires_at", new Date().toISOString())
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const base = current?.expires_at ? new Date(current.expires_at) : new Date();
  const startsAt = base.getTime() > Date.now() ? base : new Date();
  const expiresAt = new Date(
    startsAt.getTime() + days * 24 * 3600_000,
  ).toISOString();

  const { data: pass, error: passError } = await service
    .from("project_passes")
    .insert({
      user_id: user.id,
      days,
      amount_minor: charge.amountMinor,
      currency,
      usd_amount: usdCents / 100,
      gateway,
      provider_reference: reference,
      expires_at: expiresAt,
    })
    .select("days, expires_at, currency, amount_minor")
    .single();

  if (passError) {
    const duplicate = passError.code === "23505";
    return json(
      {
        error: duplicate
          ? "This payment has already granted a pass"
          : "Could not record the pass",
      },
      duplicate ? 409 : 500,
    );
  }

  return json({ pass });
}
