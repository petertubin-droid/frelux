/**
 * The FRELUX plans sold inside the store app, and their store product IDs.
 *
 * Create these exact IDs as auto-renewing subscriptions in Play Console
 * (Monetize → Subscriptions) and App Store Connect (Subscriptions, one group
 * "FRELUX plans"). The server keeps the same table in
 * supabase/functions/_shared/store-purchase-rules.ts; keep the two in step.
 */
import type { SubscriptionPlan } from "@/lib/subscription";

export type StorePlan = Exclude<SubscriptionPlan, "free" | "enterprise">;
export type BillingCycle = "monthly" | "yearly";

export const STORE_PLANS: readonly StorePlan[] = ["basic", "pro", "premium"];

export function storeProductId(plan: StorePlan, cycle: BillingCycle): string {
  return `frelux_${plan}_${cycle}`;
}

export const STORE_PRODUCT_IDS: readonly string[] = STORE_PLANS.flatMap((p) => [
  storeProductId(p, "monthly"),
  storeProductId(p, "yearly"),
]);

export function isStorePlan(plan: string): plan is StorePlan {
  return (STORE_PLANS as readonly string[]).includes(plan);
}

export function parseStoreProductId(
  id: string,
): { plan: StorePlan; cycle: BillingCycle } | null {
  const m = /^frelux_(basic|pro|premium)_(monthly|yearly)$/.exec(id);
  return m ? { plan: m[1] as StorePlan, cycle: m[2] as BillingCycle } : null;
}
