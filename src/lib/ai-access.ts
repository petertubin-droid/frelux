// AI feature access control.
//
// Identity model:
// - Anonymous user: identified by a random UUID stored in localStorage
//   (client_hash). Usage is tracked by client_hash + date.
// - Authenticated user: identified by their Supabase Auth user ID.
//   Usage is tracked by user_id + date.
//
// SECURITY: The client can only READ usage. It can no longer write usage
// records (INSERT/UPDATE removed via RLS). Usage consumption happens
// exclusively server-side in the edge function after a successful AI
// generation. This prevents users from manipulating their own usage
// count from the browser.
//
// Usage flow:
// 1. fetchAiAccessConfig(), get the configured access mode + daily limit
// 2. getAiUsageStatus(), check remaining uses for today (read-only)
// 3. The edge function consumes usage server-side on success only

import { supabase } from "@/lib/supabase";
import type { AiAccessMode } from "@/types/database";

const CLIENT_ID_KEY = "frelux_ai_client_id";

export interface AiAccessConfig {
  aiEnabled: boolean;
  accessMode: AiAccessMode;
  dailyFreeUses: number;
  rewardedEnabled: boolean;
  paidEnabled: boolean;
  paidPrice: number;
  paidCurrency: string;
  resetPeriod: string;
  adminOverride: boolean;
}

export interface AiUsageStatus {
  usedToday: number;
  remaining: number;
  limit: number;
  resetPeriod: string;
  hasRemaining: boolean;
  /** true if usage is tracked by user_id, false if by anonymous client_hash */
  isAuthenticated: boolean;
}

export type AiAccessDecision =
  | { allowed: true; reason: "free" | "rewarded" | "paid" | "admin_override" }
  | {
      allowed: false;
      reason: "disabled" | "limit_reached" | "not_configured";
      nextAction?: "rewarded" | "paid" | "login" | "none";
    };

export function getClientId(): string {
  if (typeof window === "undefined") return "server";
  let id = localStorage.getItem(CLIENT_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(CLIENT_ID_KEY, id);
  }
  return id;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function fetchAiAccessConfig(): Promise<AiAccessConfig | null> {
  const { data, error } = await supabase
    .from("site_settings")
    .select(
      "ai_enabled, ai_access_mode, ai_daily_free_uses, ai_rewarded_enabled, ai_paid_enabled, ai_paid_price, ai_paid_currency, ai_reset_period, ai_admin_override",
    )
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  return {
    aiEnabled: data.ai_enabled ?? true,
    accessMode: data.ai_access_mode ?? "free",
    dailyFreeUses: data.ai_daily_free_uses ?? 0,
    rewardedEnabled: data.ai_rewarded_enabled ?? false,
    paidEnabled: data.ai_paid_enabled ?? false,
    paidPrice: Number(data.ai_paid_price) || 0,
    paidCurrency: data.ai_paid_currency ?? "NGN",
    resetPeriod: data.ai_reset_period ?? "daily",
    adminOverride: data.ai_admin_override ?? true,
  };
}

// Read-only usage status. For authenticated users, looks up by user_id.
// For anonymous users, looks up by client_hash.
export async function getAiUsageStatus(
  config: AiAccessConfig,
  userId?: string | null,
): Promise<AiUsageStatus> {
  const today = todayStr();
  const isAuthenticated = !!userId;

  let query;
  if (isAuthenticated) {
    query = supabase
      .from("ai_usage_daily")
      .select("uses_consumed")
      .eq("user_id", userId!)
      .eq("usage_date", today)
      .maybeSingle();
  }

  // Guests' rows are not readable from the browser (the open SELECT policy was
  // removed for privacy), so asking only produced a refused request. The
  // server still counts and enforces a guest's uses.
  const { data } = query ? await query : { data: null };
  const usedToday = data?.uses_consumed ?? 0;
  const remaining = Math.max(0, config.dailyFreeUses - usedToday);

  return {
    usedToday,
    remaining,
    limit: config.dailyFreeUses,
    resetPeriod: config.resetPeriod,
    hasRemaining: remaining > 0,
    isAuthenticated,
  };
}

// Check whether the user can make an AI request right now.
export function checkAiAccess(
  config: AiAccessConfig,
  usage: AiUsageStatus,
  isAdmin = false,
  hasPaidAccess = false,
): AiAccessDecision {
  if (!config.aiEnabled) return { allowed: false, reason: "disabled" };
  if (config.accessMode === "disabled")
    return { allowed: false, reason: "disabled" };

  if (isAdmin && config.adminOverride)
    return { allowed: true, reason: "admin_override" };

  // An active subscription unlocks AI in every mode, which is what makes
  // "paid subscription only" usable: the mode below only decides what an
  // unpaid visitor is offered.
  if (hasPaidAccess) return { allowed: true, reason: "paid" };

  if (config.accessMode === "free") {
    return usage.hasRemaining
      ? { allowed: true, reason: "free" }
      : { allowed: false, reason: "limit_reached", nextAction: "none" };
  }

  if (config.accessMode === "rewarded") {
    if (usage.hasRemaining) return { allowed: true, reason: "free" };
    return config.rewardedEnabled
      ? { allowed: false, reason: "limit_reached", nextAction: "rewarded" }
      : { allowed: false, reason: "limit_reached", nextAction: "none" };
  }

  if (config.accessMode === "paid") {
    return config.paidEnabled
      ? { allowed: false, reason: "limit_reached", nextAction: "paid" }
      : { allowed: false, reason: "not_configured", nextAction: "none" };
  }

  if (config.accessMode === "free_rewarded") {
    if (usage.hasRemaining) return { allowed: true, reason: "free" };
    return config.rewardedEnabled
      ? { allowed: false, reason: "limit_reached", nextAction: "rewarded" }
      : { allowed: false, reason: "limit_reached", nextAction: "none" };
  }

  return { allowed: false, reason: "disabled" };
}

// Rewarded access: the server verifies the reward before any access is
// granted. This used to return a hardcoded refusal, which meant the rewarded
// access mode could never grant anything even when a provider was configured.
// It now asks the real rewarded stack, which starts a server-created session
// and only reports success once the provider has confirmed the view.
export async function requestRewardedAccess(
  showRewardedAd: () => Promise<{
    creditsEarned: number;
    newBalance: number;
  }> = async () => {
    const { showAyetRewardedAd } = await import("@/lib/ayet-rewarded");
    return showAyetRewardedAd();
  },
): Promise<{
  granted: boolean;
  reason: string;
}> {
  try {
    const result = await showRewardedAd();
    return {
      granted: true,
      reason: `Reward verified. ${result.creditsEarned} credit(s) added.`,
    };
  } catch (error) {
    return {
      granted: false,
      reason:
        error instanceof Error && error.message
          ? error.message
          : "The reward could not be verified, so access was not granted.",
    };
  }
}

/**
 * Where a user goes when a reward cannot be served. Rewarded mode must never
 * dead-end: if paid access is configured the user is offered it, otherwise the
 * caller is told there is no route rather than shown a button that does nothing.
 */
export function rewardedFailureNextAction(
  config: Pick<AiAccessConfig, "paidEnabled">,
): "paid" | "none" {
  return config.paidEnabled ? "paid" : "none";
}

export interface AiGatewayStatus {
  hasAdCredit: boolean;
  operationsUsed: number;
  operationsRemaining: number;
  isSubscribed: boolean;
  canExecute: boolean;
  reason?: string;
}

/**
 * Check the global centralized AI Gateway status for today.
 */
export async function getAiGatewayStatus(): Promise<AiGatewayStatus> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    const clientHash = getClientId();

    // 1. Check if user has an active subscription
    if (userId) {
      const { data: paidStatus } = await supabase
        .from("user_paid_status")
        .select("is_paid, paid_until")
        .eq("user_id", userId)
        .maybeSingle();

      if (paidStatus?.is_paid) {
        const notExpired =
          !paidStatus.paid_until ||
          new Date(paidStatus.paid_until).getTime() > Date.now();
        if (notExpired) {
          return {
            hasAdCredit: true,
            operationsUsed: 0,
            operationsRemaining: 9999,
            isSubscribed: true,
            canExecute: true,
          };
        }
      }
    }

    // 2. Fetch today's allowance
    const today = new Date().toISOString().split("T")[0];
    let query = supabase
      .from("ai_gateway_daily_allowance")
      .select("has_ad_credit, operations_used")
      .eq("usage_date", today);

    if (userId) {
      query = query.eq("user_id", userId);
    } else {
      query = query.eq("client_hash", clientHash);
    }

    const { data: allowance } = await query.maybeSingle();

    const used = allowance?.operations_used || 0;

    if (used >= 1) {
      return {
        hasAdCredit: allowance?.has_ad_credit ?? false,
        operationsUsed: used,
        operationsRemaining: 0,
        isSubscribed: false,
        canExecute: false,
        reason: userId
          ? "You have used your daily free AI operation. Please visit Profile to earn or buy credits."
          : "You have used your 1 free guest AI operation for today. Please sign in or create an account to continue.",
      };
    }

    if (!allowance || !allowance.has_ad_credit) {
      return {
        hasAdCredit: false,
        operationsUsed: used,
        operationsRemaining: 0,
        isSubscribed: false,
        canExecute: false,
        reason: userId
          ? "Insufficient AI credits. Visit Profile to earn credits or purchase a credit bundle."
          : "Watch a sponsor ad to unlock your 1 daily free guest AI operation.",
      };
    }

    const remaining = Math.max(0, 1 - used);

    return {
      hasAdCredit: true,
      operationsUsed: used,
      operationsRemaining: remaining,
      isSubscribed: false,
      canExecute: remaining > 0,
      reason: undefined,
    };
  } catch (err) {
    console.warn("Error reading AI gateway status:", err);
    return {
      hasAdCredit: false,
      operationsUsed: 0,
      operationsRemaining: 0,
      isSubscribed: false,
      canExecute: false,
      reason: "Could not verify AI access status.",
    };
  }
}

/**
 * Unlocks the 1 daily free AI operation for an anonymous guest after watching an ad.
 */
export async function unlockGuestAiAllowance(
  adProvider = "monetag",
  adEventId?: string,
): Promise<{
  success: boolean;
  error?: string;
  hasAdCredit?: boolean;
  code?: string;
}> {
  try {
    const eventId =
      adEventId ||
      `guest_ad_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const clientHash = getClientId();

    const { data, error } = await supabase.functions.invoke(
      "verify-rewarded-ad",
      {
        body: {
          mode: "unlock_guest",
          adProvider,
          adEventId: eventId,
          clientHash,
        },
        headers: {
          "x-client-hash": clientHash,
        },
      },
    );

    if (error) {
      const msg = error.message || "Failed to verify ad";
      return { success: false, error: msg, code: "EDGE_ERROR" };
    }

    if (!data?.success) {
      return {
        success: false,
        error: data?.error || "Ad verification failed",
        code: data?.code || "VERIFICATION_FAILED",
      };
    }

    return {
      success: true,
      hasAdCredit: true,
    };
  } catch (err) {
    return {
      success: false,
      error: (err as Error).message || "Network error",
      code: "NETWORK_ERROR",
    };
  }
}
