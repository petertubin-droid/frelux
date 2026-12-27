// =========================================================
// Verify one Google Play / App Store purchase and grant the FRELUX plan.
// Network and database calls are injected so the flow is unit tested
// (store-purchase.test.ts); store-purchase-verify wires the real ones.
// =========================================================
import {
  evaluateAppleTransaction,
  evaluateGoogleSubscription,
  type AppleTransactionPayload,
  type GoogleSubscriptionV2,
  type StoreGrant,
} from "./store-purchase-rules.ts";

export interface StorePurchaseDeps {
  fetchGoogle(purchaseToken: string): Promise<GoogleSubscriptionV2 | null>;
  acknowledgeGoogle(productId: string, purchaseToken: string): Promise<void>;
  fetchApple(transactionId: string): Promise<AppleTransactionPayload | null>;
  appleBundleId(): string;
  grant(args: {
    userId: string;
    provider: "google_play" | "app_store";
    grant: StoreGrant;
    customerRef: string;
  }): Promise<{ ok: true; paidUntil: string | null } | { ok: false; error: string }>;
}

export type StorePurchaseResponse = { status: number; body: Record<string, unknown> };

export async function verifyStorePurchase(
  input: Record<string, unknown>,
  userId: string,
  deps: StorePurchaseDeps,
): Promise<StorePurchaseResponse> {
  const bad = (status: number, code: string, error: string) => ({ status, body: { ok: false, code, error } });
  const platform = input.platform;
  const productId = typeof input.productId === "string" ? input.productId : "";
  if (platform !== "android" && platform !== "ios") return bad(400, "BAD_REQUEST", "platform must be android or ios");
  if (!productId) return bad(400, "BAD_REQUEST", "productId is required");

  let decision;
  let customerRef: string;
  if (platform === "android") {
    const token = typeof input.purchaseToken === "string" ? input.purchaseToken : "";
    if (!token) return bad(400, "BAD_REQUEST", "purchaseToken is required");
    const sub = await deps.fetchGoogle(token);
    if (!sub) return bad(404, "NOT_FOUND", "Google Play doesn't know this purchase.");
    decision = evaluateGoogleSubscription(sub, { productId, accountId: userId });
    customerRef = token;
  } else {
    const txId = typeof input.transactionId === "string" ? input.transactionId : "";
    if (!txId) return bad(400, "BAD_REQUEST", "transactionId is required");
    const tx = await deps.fetchApple(txId);
    if (!tx) return bad(404, "NOT_FOUND", "The App Store doesn't know this purchase.");
    decision = evaluateAppleTransaction(tx, { productId, accountId: userId, bundleId: deps.appleBundleId() });
    customerRef = (tx as { originalTransactionId?: string }).originalTransactionId ?? txId;
  }
  if (!decision.ok) return bad(409, decision.code, decision.error);

  const granted = await deps.grant({
    userId,
    provider: platform === "android" ? "google_play" : "app_store",
    grant: decision,
    customerRef,
  });
  if (!granted.ok) return bad(500, "GRANT_FAILED", granted.error);

  // Acknowledge only after the plan is on the account: an unacknowledged
  // Google purchase is refunded after three days, which is the safe failure.
  if (platform === "android" && decision.needsAcknowledge) {
    await deps.acknowledgeGoogle(productId, String(input.purchaseToken)).catch(() => {});
  }
  return {
    status: 200,
    body: { ok: true, plan: decision.plan, paidUntil: granted.paidUntil ?? decision.expiresAt },
  };
}
