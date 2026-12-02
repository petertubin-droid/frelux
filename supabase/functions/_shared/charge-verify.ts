// =========================================================
// Gateway verification shared by every one-off purchase.
//
// Each verifier answers one question: did this reference settle, for how much,
// and what did the payment say about itself. Price and entitlement decisions
// stay with the caller, so a new product cannot accidentally skip the checks.
// =========================================================

export type ChargeGateway =
  "paystack" | "flutterwave" | "nowpayments" | "btcpay";

export interface VerifiedCharge {
  amountMinor: number;
  currency: string;
  metadata: Record<string, unknown>;
  /** Crypto invoices carry their order id; card rails may not. */
  orderId?: string;
}

export async function verifyPaystack(
  reference: string,
): Promise<VerifiedCharge> {
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) throw new Error("paystack_not_configured");
  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${secret}` } },
  );
  const payload = await res.json();
  if (!res.ok || !payload?.status || payload?.data?.status !== "success") {
    throw new Error("payment_not_successful");
  }
  const tx = payload.data;
  return {
    amountMinor: Number(tx.amount),
    currency: String(tx.currency || "").toUpperCase(),
    metadata: (tx.metadata ?? {}) as Record<string, unknown>,
  };
}

export async function verifyFlutterwave(
  reference: string,
): Promise<VerifiedCharge> {
  const secret = Deno.env.get("FLUTTERWAVE_SECRET_KEY");
  if (!secret) throw new Error("flutterwave_not_configured");
  const res = await fetch(
    `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${secret}` } },
  );
  const payload = await res.json();
  if (
    !res.ok ||
    payload?.status !== "success" ||
    payload?.data?.status !== "successful"
  ) {
    throw new Error("payment_not_successful");
  }
  const tx = payload.data;
  return {
    amountMinor: Math.round(Number(tx.amount) * 100),
    currency: String(tx.currency || "").toUpperCase(),
    metadata: (tx.meta ?? {}) as Record<string, unknown>,
  };
}

export async function verifyNowPayments(
  invoiceId: string,
): Promise<VerifiedCharge> {
  const key = Deno.env.get("NOWPAYMENTS_API_KEY");
  if (!key) throw new Error("nowpayments_not_configured");
  const res = await fetch(
    `https://api.nowpayments.io/v1/invoice/${encodeURIComponent(invoiceId)}`,
    { headers: { "x-api-key": key } },
  );
  const invoice = await res.json();
  if (!res.ok) throw new Error("payment_not_successful");
  const status = String(invoice?.payment_status ?? "").toLowerCase();
  // Only money that arrived counts; waiting or confirming does not.
  if (status !== "finished" && status !== "confirmed") {
    throw new Error("payment_not_successful");
  }
  return {
    amountMinor: Math.round(Number(invoice?.price_amount) * 100),
    currency: String(invoice?.price_currency ?? "usd").toUpperCase(),
    metadata: {},
    orderId: String(invoice?.order_id ?? ""),
  };
}

export async function verifyBtcPay(invoiceId: string): Promise<VerifiedCharge> {
  const base = Deno.env.get("BTCPAY_URL") ?? Deno.env.get("BTCPAY_SERVER_URL");
  const storeId = Deno.env.get("BTCPAY_STORE_ID");
  const apiKey = Deno.env.get("BTCPAY_API_KEY");
  if (!base || !storeId || !apiKey) throw new Error("btcpay_not_configured");
  const res = await fetch(
    `${base.replace(/\/$/, "")}/api/v1/stores/${storeId}/invoices/${encodeURIComponent(invoiceId)}`,
    { headers: { Authorization: `token ${apiKey}` } },
  );
  const invoice = await res.json();
  if (!res.ok) throw new Error("payment_not_successful");
  // Settled is the only state that means the bitcoin arrived.
  if (String(invoice?.status ?? "") !== "Settled") {
    throw new Error("payment_not_successful");
  }
  return {
    amountMinor: Math.round(Number(invoice?.amount) * 100),
    currency: String(invoice?.currency ?? "USD").toUpperCase(),
    metadata: (invoice?.metadata ?? {}) as Record<string, unknown>,
    orderId: String(invoice?.orderId ?? ""),
  };
}

/** Dispatch by gateway, so callers never hand-roll the mapping. */
export function verifyCharge(
  gateway: ChargeGateway,
  reference: string,
): Promise<VerifiedCharge> {
  switch (gateway) {
    case "paystack":
      return verifyPaystack(reference);
    case "flutterwave":
      return verifyFlutterwave(reference);
    case "nowpayments":
      return verifyNowPayments(reference);
    case "btcpay":
      return verifyBtcPay(reference);
  }
}
