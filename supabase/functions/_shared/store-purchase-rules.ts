// =========================================================
// Store purchase rules: which Google Play / App Store answers grant a
// FRELUX plan. Pure functions (no Deno, no network) so vitest covers them.
// Product IDs mirror src/lib/payments/store-catalog.ts.
// =========================================================

export type StorePlatform = "android" | "ios";
export type StoreGrant = {
  ok: true;
  plan: string;
  billingCycle: "monthly" | "yearly";
  days: number;
  /** Unique per paid period (each renewal has its own), for the ledger. */
  reference: string;
  expiresAt: string;
  needsAcknowledge: boolean;
};
export type StoreRefusal = { ok: false; error: string; code: string };

export const PLAN_DAYS = { monthly: 30, yearly: 365 } as const;

export function parseStoreProductId(id: unknown) {
  if (typeof id !== "string") return null;
  const m = /^frelux_(basic|pro|premium)_(monthly|yearly)$/.exec(id);
  return m ? { plan: m[1], billingCycle: m[2] as "monthly" | "yearly" } : null;
}

const refuse = (code: string, error: string): StoreRefusal => ({ ok: false, code, error });

/** Google Play `purchases.subscriptionsv2.get` response. */
export interface GoogleSubscriptionV2 {
  subscriptionState?: string;
  latestOrderId?: string;
  acknowledgementState?: string;
  lineItems?: { productId?: string; expiryTime?: string }[];
  externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string };
}

export function evaluateGoogleSubscription(
  sub: GoogleSubscriptionV2,
  want: { productId: string; accountId: string; now?: number },
): StoreGrant | StoreRefusal {
  const product = parseStoreProductId(want.productId);
  if (!product) return refuse("UNKNOWN_PRODUCT", "This plan isn't sold in the app.");
  const line = sub.lineItems?.find((l) => l.productId === want.productId);
  if (!line) return refuse("PRODUCT_MISMATCH", "The purchase is for a different plan.");
  const owner = sub.externalAccountIdentifiers?.obfuscatedExternalAccountId;
  if (owner && owner !== want.accountId) {
    return refuse("ACCOUNT_MISMATCH", "This purchase belongs to another FRELUX account.");
  }
  if (!["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD"].includes(sub.subscriptionState ?? "")) {
    return refuse("NOT_ACTIVE", "Google Play reports this subscription isn't active.");
  }
  const expiry = Date.parse(line.expiryTime ?? "");
  if (!Number.isFinite(expiry) || expiry <= (want.now ?? Date.now())) {
    return refuse("EXPIRED", "This subscription has expired.");
  }
  if (!sub.latestOrderId) return refuse("NO_ORDER", "Google Play returned no order for this purchase.");
  return {
    ok: true,
    plan: product.plan,
    billingCycle: product.billingCycle,
    days: PLAN_DAYS[product.billingCycle],
    reference: sub.latestOrderId,
    expiresAt: new Date(expiry).toISOString(),
    needsAcknowledge: sub.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING",
  };
}

/** Decoded payload of an App Store `signedTransactionInfo`. */
export interface AppleTransactionPayload {
  transactionId?: string;
  productId?: string;
  bundleId?: string;
  expiresDate?: number;
  revocationDate?: number;
  appAccountToken?: string;
}

export function evaluateAppleTransaction(
  tx: AppleTransactionPayload,
  want: { productId: string; accountId: string; bundleId: string; now?: number },
): StoreGrant | StoreRefusal {
  const product = parseStoreProductId(want.productId);
  if (!product) return refuse("UNKNOWN_PRODUCT", "This plan isn't sold in the app.");
  if (tx.bundleId !== want.bundleId) return refuse("WRONG_APP", "This purchase was made in another app.");
  if (tx.productId !== want.productId) return refuse("PRODUCT_MISMATCH", "The purchase is for a different plan.");
  if (tx.appAccountToken && tx.appAccountToken.toLowerCase() !== want.accountId.toLowerCase()) {
    return refuse("ACCOUNT_MISMATCH", "This purchase belongs to another FRELUX account.");
  }
  if (tx.revocationDate) return refuse("REVOKED", "Apple refunded or revoked this purchase.");
  if (!tx.expiresDate || tx.expiresDate <= (want.now ?? Date.now())) {
    return refuse("EXPIRED", "This subscription has expired.");
  }
  if (!tx.transactionId) return refuse("NO_ORDER", "Apple returned no transaction.");
  return {
    ok: true,
    plan: product.plan,
    billingCycle: product.billingCycle,
    days: PLAN_DAYS[product.billingCycle],
    reference: tx.transactionId,
    expiresAt: new Date(tx.expiresDate).toISOString(),
    needsAcknowledge: false,
  };
}

/** Reads a JWS payload without checking it; only for answers fetched from Apple over TLS with our key. */
export function decodeJwsPayload<T>(jws: string): T | null {
  const part = jws.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))) as T;
  } catch {
    return null;
  }
}
