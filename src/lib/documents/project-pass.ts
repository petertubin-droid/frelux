/**
 * Project Pass: a one-time, time-boxed entitlement.
 *
 * The pass is a row in project_passes that only the service role can write, so
 * nothing here can grant access. This module reads the signed-in user's latest
 * unexpired pass into a cache (so the gate can answer synchronously) and starts
 * or claims a purchase.
 *
 * The invoice id for a crypto purchase is kept in sessionStorage purely as a
 * pointer for the return trip: it is not an entitlement and the server verifies
 * it before issuing anything.
 */
import { digitalCheckoutBlock } from "@/lib/payments/app-store-policy";
import {
  getFunctionErrorMessage,
  getSupabase,
  isSupabaseConfigured,
} from "@/lib/supabase-lazy";

export type PassGateway = "paystack" | "flutterwave" | "nowpayments" | "btcpay";

/** The only lengths sold, matching _shared/pass-pricing.ts on the server. */
export const PROJECT_PASS_OPTIONS = [
  { days: 7, usd: 4.99 },
  { days: 30, usd: 15 },
] as const;

const INVOICE_POINTER = "frelux_pass_invoice";

let passExpiresAt: string | null = null;

export function getProjectPassExpiry(): string | null {
  return passExpiresAt;
}

/** True when the cached pass has not expired. */
export function isProjectPassActive(): boolean {
  return Boolean(passExpiresAt && Date.parse(passExpiresAt) > Date.now());
}

/** Load the latest unexpired pass. RLS scopes the read to the caller. */
export async function hydrateProjectPass(): Promise<string | null> {
  if (!isSupabaseConfigured) return passExpiresAt;
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from("project_passes")
      .select("expires_at")
      .gt("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: false })
      .limit(1);
    if (error) return passExpiresAt;
    passExpiresAt =
      (data as Array<{ expires_at?: string }> | null)?.[0]?.expires_at ?? null;
    return passExpiresAt;
  } catch {
    return passExpiresAt;
  }
}

const CHECKOUT_FN: Record<PassGateway, string> = {
  paystack: "paystack-checkout",
  flutterwave: "flutterwave-checkout",
  nowpayments: "nowpayments-checkout",
  btcpay: "btcpay-checkout",
};

/** Start a pass purchase and return the gateway page to send the buyer to. */
export async function startProjectPassCheckout(params: {
  days: number;
  gateway: PassGateway;
  email?: string | null;
  marketCode?: string | null;
}): Promise<{ ok: true; redirectUrl: string } | { ok: false; error: string }> {
  const appBlock = digitalCheckoutBlock();
  if (appBlock) return { ok: false, error: appBlock };
  if (!isSupabaseConfigured) {
    return { ok: false, error: "Payments are not configured." };
  }
  const supabase = await getSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth?.user;
  if (!user) return { ok: false, error: "Sign in to buy a Project Pass." };

  const { data, error } = await supabase.functions.invoke(
    CHECKOUT_FN[params.gateway],
    {
      body: {
        purpose: "project_pass",
        days: params.days,
        email: params.email ?? user.email ?? null,
        user_id: user.id,
        market_code: params.marketCode ?? null,
      },
    },
  );
  if (error) return { ok: false, error: await getFunctionErrorMessage(error) };

  const payload = (data ?? {}) as {
    error?: string;
    authorization_url?: string;
    checkout_url?: string;
    invoice_id?: string;
  };
  if (payload.error) {
    return { ok: false, error: payload.error.replace(/_/g, " ").toLowerCase() };
  }
  const redirectUrl = payload.authorization_url ?? payload.checkout_url;
  if (!redirectUrl) {
    return { ok: false, error: "The gateway did not return a checkout link." };
  }
  if (payload.invoice_id && typeof window !== "undefined") {
    try {
      sessionStorage.setItem(
        INVOICE_POINTER,
        JSON.stringify({
          invoiceId: payload.invoice_id,
          days: params.days,
          gateway: params.gateway,
        }),
      );
    } catch {
      /* a blocked sessionStorage just means the buyer re-enters the flow */
    }
  }
  return { ok: true, redirectUrl };
}

/** Read the parameters a pass checkout returns with. */
export function readProjectPassReturn(search: string): {
  days: number;
  gateway: PassGateway;
  reference: string;
} | null {
  const params = new URLSearchParams(search);
  if (params.get("pass") !== "verify") return null;
  const rawGateway = params.get("gw") ?? "";
  const gateway: PassGateway =
    rawGateway === "flutterwave" ||
    rawGateway === "nowpayments" ||
    rawGateway === "btcpay"
      ? rawGateway
      : "paystack";
  let days = Number(params.get("days") ?? 0);
  let reference = (
    params.get("reference") ??
    params.get("trxref") ??
    params.get("tx_ref") ??
    params.get("invoice_id") ??
    ""
  ).trim();

  // Crypto returns to the provider's own success page, so the invoice id comes
  // from the pointer stored when the checkout was started.
  if (!reference && typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(INVOICE_POINTER);
      if (raw) {
        const pointer = JSON.parse(raw) as {
          invoiceId?: string;
          days?: number;
          gateway?: PassGateway;
        };
        if (pointer.invoiceId) {
          reference = pointer.invoiceId;
          days = days || Number(pointer.days ?? 0);
        }
      }
    } catch {
      /* ignore a malformed pointer */
    }
  }
  if (!reference || !days) return null;
  return { days, gateway, reference };
}

/** Claim a pass for a completed payment. The server decides; this never grants. */
export async function purchaseProjectPass(params: {
  days: number;
  gateway: PassGateway;
  reference: string;
}): Promise<{ ok: true; expiresAt: string } | { ok: false; error: string }> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: "Payments are not configured." };
  }
  const supabase = await getSupabase();
  const { data, error } = await supabase.functions.invoke(
    "document-print-pass",
    {
      body: {
        kind: "project",
        days: params.days,
        gateway: params.gateway,
        reference: params.reference,
      },
    },
  );
  if (error) return { ok: false, error: await getFunctionErrorMessage(error) };
  const payload = (data ?? {}) as {
    error?: string;
    pass?: { expires_at?: string };
  };
  if (payload.error) return { ok: false, error: payload.error };
  await hydrateProjectPass();
  const expiresAt = payload.pass?.expires_at ?? passExpiresAt;
  if (!expiresAt) {
    return {
      ok: false,
      error: "The payment was verified but no pass was issued.",
    };
  }
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem(INVOICE_POINTER);
    } catch {
      /* nothing to clean */
    }
  }
  return { ok: true, expiresAt };
}
