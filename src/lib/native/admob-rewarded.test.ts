/**
 * AdMob rewarded flow: consent first, a video carrying server-verification
 * data, and an unlock only once the server has AdMob's signed confirmation.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADMOB_TEST_REWARDED,
  POLL_ATTEMPTS,
  resetAdMobForTests,
  rewardedAdUnit,
  watchAdMobRewardedAd,
  type AdMobLike,
  type AdMobRewardedDeps,
  type RewardStatus,
} from "@/lib/native/admob-rewarded";

vi.mock("@/lib/supabase", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

function setup(over: { plugin?: Partial<AdMobLike>; statuses?: RewardStatus[]; env?: AdMobRewardedDeps["env"] } = {}) {
  const plugin: AdMobLike = {
    initialize: vi.fn(async () => {}),
    requestConsentInfo: vi.fn(async () => ({ status: "OBTAINED", canRequestAds: true })),
    showConsentForm: vi.fn(async () => ({ status: "OBTAINED", canRequestAds: true })),
    requestTrackingAuthorization: vi.fn(async () => {}),
    prepareRewardVideoAd: vi.fn(async () => ({})),
    showRewardVideoAd: vi.fn(async () => ({ type: "unlock", amount: 1 })),
    ...over.plugin,
  };
  const statuses = [...(over.statuses ?? [{ status: "granted", expiresAt: "2026-12-27T23:59:59.999Z" }])];
  const deps: AdMobRewardedDeps = {
    loadPlugin: async () => plugin,
    checkReward: vi.fn(async (): Promise<RewardStatus> => statuses.shift() ?? { status: "pending" }),
    sleep: vi.fn(async () => {}),
    newNonce: () => "nonce-1",
    env: over.env ?? { android: "ca-app-pub-1/2", ios: "ca-app-pub-1/3", dev: false },
  };
  return { plugin, deps };
}

const args = { toolKey: "paint_calculator", clientHash: "hash-1", userId: "u-1", platform: "android" as const };

beforeEach(() => resetAdMobForTests());

describe("choosing the ad unit", () => {
  it("uses the configured unit, Google's test unit in development, and none in an unconfigured release", () => {
    expect(rewardedAdUnit("ios", { ios: "ca-app-pub-1/3", dev: false })).toEqual({ adId: "ca-app-pub-1/3", isTesting: false });
    expect(rewardedAdUnit("android", { dev: true })).toEqual({ adId: ADMOB_TEST_REWARDED.android, isTesting: true });
    expect(rewardedAdUnit("android", { dev: false })).toBeNull();
  });

  it("tells the user when a release build has no ad unit", async () => {
    const { deps, plugin } = setup({ env: { dev: false } });
    expect(await watchAdMobRewardedAd(args, deps)).toMatchObject({ ok: false, error: expect.stringMatching(/aren't set up/) });
    expect(plugin.initialize).not.toHaveBeenCalled();
  });
});

describe("watching a rewarded video", () => {
  it("sends verification data with the video and unlocks once the server confirms", async () => {
    const { deps, plugin } = setup();
    await expect(watchAdMobRewardedAd(args, deps)).resolves.toEqual({ ok: true, expiresAt: "2026-12-27T23:59:59.999Z" });
    expect(plugin.prepareRewardVideoAd).toHaveBeenCalledWith({
      adId: "ca-app-pub-1/2",
      isTesting: false,
      ssv: { userId: "u-1", customData: "paint_calculator|hash-1|nonce-1" },
    });
    expect(deps.checkReward).toHaveBeenCalledWith("nonce-1", "hash-1");
  });

  it("marks signed-out viewers as anonymous", async () => {
    const { deps, plugin } = setup();
    await watchAdMobRewardedAd({ ...args, userId: null }, deps);
    expect(vi.mocked(plugin.prepareRewardVideoAd).mock.calls[0][0].ssv?.userId).toBe("anon");
  });

  it("waits for the confirmation to arrive", async () => {
    const { deps } = setup({ statuses: [{ status: "pending" }, { status: "pending" }, { status: "granted", expiresAt: "e" }] });
    await expect(watchAdMobRewardedAd(args, deps)).resolves.toEqual({ ok: true, expiresAt: "e" });
    expect(deps.checkReward).toHaveBeenCalledTimes(3);
  });

  it("stops waiting after a while and says the reward is on its way", async () => {
    const { deps } = setup({ statuses: [] });
    await expect(watchAdMobRewardedAd(args, deps)).resolves.toMatchObject({ ok: false, pending: true });
    expect(deps.checkReward).toHaveBeenCalledTimes(POLL_ATTEMPTS);
  });

  it("reports a reward the server refused", async () => {
    const { deps } = setup({ statuses: [{ status: "refused", error: "This feature is temporarily disabled." }] });
    await expect(watchAdMobRewardedAd(args, deps)).resolves.toEqual({ ok: false, error: "This feature is temporarily disabled." });
  });

  it("does not unlock when the video is closed early", async () => {
    const { deps } = setup({ plugin: { showRewardVideoAd: vi.fn(async () => ({ type: "", amount: 0 })) } });
    await expect(watchAdMobRewardedAd(args, deps)).resolves.toMatchObject({ ok: false, cancelled: true });
    expect(deps.checkReward).not.toHaveBeenCalled();
  });

  it("explains when no video is available", async () => {
    const { deps } = setup({ plugin: { prepareRewardVideoAd: vi.fn(async () => { throw new Error("No fill"); }) } });
    await expect(watchAdMobRewardedAd(args, deps)).resolves.toMatchObject({ ok: false, error: expect.stringMatching(/No video/) });
  });
});

describe("consent", () => {
  it("shows Google's consent form where it is required, once per launch", async () => {
    const { deps, plugin } = setup({
      plugin: { requestConsentInfo: vi.fn(async () => ({ status: "REQUIRED", isConsentFormAvailable: true, canRequestAds: false })) },
    });
    await watchAdMobRewardedAd(args, deps);
    await watchAdMobRewardedAd(args, deps);
    expect(plugin.showConsentForm).toHaveBeenCalledTimes(1);
    expect(plugin.initialize).toHaveBeenCalledTimes(1);
  });

  it("shows no ad when consent is refused", async () => {
    const { deps, plugin } = setup({
      plugin: {
        requestConsentInfo: vi.fn(async () => ({ status: "REQUIRED", isConsentFormAvailable: true, canRequestAds: false })),
        showConsentForm: vi.fn(async () => ({ status: "REQUIRED", canRequestAds: false })),
      },
    });
    await expect(watchAdMobRewardedAd(args, deps)).resolves.toMatchObject({ ok: false, error: expect.stringMatching(/consent/) });
    expect(plugin.prepareRewardVideoAd).not.toHaveBeenCalled();
  });

  it("asks for App Tracking Transparency on iOS only", async () => {
    const a = setup();
    await watchAdMobRewardedAd(args, a.deps);
    expect(a.plugin.requestTrackingAuthorization).not.toHaveBeenCalled();
    resetAdMobForTests();
    const b = setup();
    await watchAdMobRewardedAd({ ...args, platform: "ios" }, b.deps);
    expect(b.plugin.requestTrackingAuthorization).toHaveBeenCalled();
  });
});
