/**
 * Rewarded videos in the FRELUX store app, from AdMob.
 *
 * Flow: ask for ad consent where the law needs it (Google's UMP form) and,
 * on iOS, App Tracking Transparency → load a rewarded ad carrying
 * server-side verification data → show it → when AdMob reports the reward,
 * wait for AdMob's signed callback to reach verify-rewarded-ad, which is
 * what actually unlocks the tool. The app never unlocks on the SDK's word.
 *
 * Ad unit IDs come from VITE_ADMOB_REWARDED_ANDROID / VITE_ADMOB_REWARDED_IOS.
 * Release builds fall back to FRELUX's own units below (public IDs, not
 * secrets), so a plain `npm run cap:sync` ships working rewarded videos.
 * Development builds use Google's public test units so we never click our
 * own live ads.
 */
import type { NativePlatform } from "@/lib/native/platform";
import { supabase } from "@/lib/supabase";

/** Google's published test rewarded units (never earn money, always fill). */
export const ADMOB_TEST_REWARDED = {
  android: "ca-app-pub-3940256099942544/5224354917",
  ios: "ca-app-pub-3940256099942544/1712485313",
} as const;

/** FRELUX's live AdMob rewarded units. The AdMob app ID lives in AndroidManifest.xml. */
export const FRELUX_ADMOB_REWARDED = {
  android: "ca-app-pub-4906239537212380/4812622053",
  ios: "",
} as const;

export interface AdMobLike {
  initialize(options?: Record<string, unknown>): Promise<void>;
  requestConsentInfo(): Promise<{ status: string; isConsentFormAvailable?: boolean; canRequestAds: boolean }>;
  showConsentForm(): Promise<{ status: string; canRequestAds: boolean }>;
  requestTrackingAuthorization(): Promise<void>;
  prepareRewardVideoAd(options: {
    adId: string;
    isTesting?: boolean;
    ssv?: { userId?: string; customData?: string };
  }): Promise<unknown>;
  showRewardVideoAd(): Promise<{ type: string; amount: number } | undefined>;
}

export type RewardStatus =
  | { status: "granted"; expiresAt: string }
  | { status: "pending" }
  | { status: "refused"; error: string };

export interface AdMobRewardedDeps {
  loadPlugin(): Promise<AdMobLike>;
  checkReward(nonce: string, clientHash: string): Promise<RewardStatus>;
  sleep(ms: number): Promise<void>;
  newNonce(): string;
  env: { android?: string; ios?: string; dev: boolean };
}

export type WatchResult =
  | { ok: true; expiresAt: string }
  | { ok: false; cancelled?: boolean; pending?: boolean; error: string };

export function rewardedAdUnit(platform: NativePlatform, env: AdMobRewardedDeps["env"]) {
  const configured = platform === "android" ? env.android : env.ios;
  if (configured) return { adId: configured, isTesting: false };
  if (env.dev) return { adId: ADMOB_TEST_REWARDED[platform], isTesting: true };
  return null;
}

async function checkRewardOnServer(nonce: string, clientHash: string): Promise<RewardStatus> {
  const { data, error } = await supabase.functions.invoke("verify-rewarded-ad", {
    body: { adProvider: "admob", adEventId: nonce, clientHash },
  });
  const d = (data ?? {}) as { success?: boolean; expiresAt?: string; code?: string; error?: string };
  if (d.success && d.expiresAt) return { status: "granted", expiresAt: d.expiresAt };
  if (error) {
    // A 409 carries the refusal in its body; anything else is "not yet".
    const ctx = (error as { context?: Response }).context;
    if (ctx?.status === 409) {
      const body = (await ctx.json().catch(() => ({}))) as { error?: string };
      return { status: "refused", error: body.error ?? "The reward couldn't be confirmed." };
    }
  }
  return { status: "pending" };
}

export const defaultAdMobDeps: AdMobRewardedDeps = {
  loadPlugin: async () => (await import("@capacitor-community/admob")).AdMob as unknown as AdMobLike,
  checkReward: checkRewardOnServer,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  newNonce: () => crypto.randomUUID(),
  env: {
    android: import.meta.env.VITE_ADMOB_REWARDED_ANDROID || (import.meta.env.DEV ? undefined : FRELUX_ADMOB_REWARDED.android),
    ios: import.meta.env.VITE_ADMOB_REWARDED_IOS || (import.meta.env.DEV ? undefined : FRELUX_ADMOB_REWARDED.ios || undefined),
    dev: Boolean(import.meta.env.DEV),
  },
};

let ready: Promise<boolean> | null = null;

/** Initialise AdMob and settle consent once per launch; false = no ads allowed. */
async function prepare(plugin: AdMobLike, platform: NativePlatform): Promise<boolean> {
  await plugin.initialize({});
  if (platform === "ios") await plugin.requestTrackingAuthorization().catch(() => {});
  let info = await plugin.requestConsentInfo();
  if (info.status === "REQUIRED" && info.isConsentFormAvailable) {
    info = await plugin.showConsentForm();
  }
  return info.canRequestAds;
}

export const POLL_ATTEMPTS = 10;
export const POLL_INTERVAL_MS = 1500;

export async function watchAdMobRewardedAd(
  args: { toolKey: string; clientHash: string; userId: string | null; platform: NativePlatform },
  deps: AdMobRewardedDeps = defaultAdMobDeps,
): Promise<WatchResult> {
  const unit = rewardedAdUnit(args.platform, deps.env);
  if (!unit) return { ok: false, error: "Rewarded videos aren't set up in this version of the app yet." };

  let plugin: AdMobLike;
  try {
    plugin = await deps.loadPlugin();
    ready ??= prepare(plugin, args.platform).catch((e) => {
      ready = null;
      throw e;
    });
    if (!(await ready)) {
      ready = null;
      return { ok: false, error: "Ads can't be shown without your consent. You can change this in the privacy settings." };
    }
  } catch {
    return { ok: false, error: "Ads couldn't start. Check your connection and try again." };
  }

  const nonce = deps.newNonce();
  try {
    await plugin.prepareRewardVideoAd({
      ...unit,
      ssv: {
        userId: args.userId ?? "anon",
        customData: `${args.toolKey}|${args.clientHash}|${nonce}`,
      },
    });
  } catch {
    return { ok: false, error: "No video is available right now. Please try again in a minute." };
  }

  let reward: { type: string; amount: number } | undefined;
  try {
    reward = await plugin.showRewardVideoAd();
  } catch {
    return { ok: false, error: "The video stopped before it finished. Please try again." };
  }
  if (!reward || !(reward.amount > 0)) {
    return { ok: false, cancelled: true, error: "Watch the whole video to unlock." };
  }

  for (let i = 0; i < POLL_ATTEMPTS; i++) {
    const r = await deps.checkReward(nonce, args.clientHash);
    if (r.status === "granted") return { ok: true, expiresAt: r.expiresAt };
    if (r.status === "refused") return { ok: false, error: r.error };
    await deps.sleep(POLL_INTERVAL_MS);
  }
  return {
    ok: false,
    pending: true,
    error: "Your reward is on its way. The tool unlocks as soon as AdMob confirms it, usually within a minute.",
  };
}

/** Tests only. */
export function resetAdMobForTests(): void {
  ready = null;
}
