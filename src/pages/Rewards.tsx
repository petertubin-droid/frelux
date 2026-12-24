import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import {
  ArrowLeft,
  Gem,
  Flame,
  Gift,
  Trophy,
  TrendingUp,
  Loader2,
  CheckCircle2,
  Lock,
  Clock,
  Crown,
  FileDown,
  Calculator,
  Zap,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useCredits } from "@/lib/credits-context";
import { useToast } from "@/components/ui/Toast";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import { classNames } from "@/lib/utils";
import { AchievementBadges } from "@/components/ui/AchievementBadges";
import { OfferwallAd } from "@/components/rewarded/OfferwallAd";
import { hasRewardedAdProvider, fetchAdConfig } from "@/lib/ad-config";
import {
  getTokenPurchaseConfig,
  getTokenPurchasePrices,
  resolveTokenCharge,
  initializeTokenPurchase,
  verifyTokenPurchase,
  formatTokenPriceForDisplay,
  tokenPriceDisclosure,
  type TokenPurchaseConfig,
  type TokenPriceRow,
} from "@/lib/token-purchase";
import {
  loadRewardCatalogue,
  loadCreditWallet,
  getCreditTransactions,
  getCurrentWeeklyMission,
  getMissionProgress,
  redeemReward,
  getUnusedRewardGrantCount,
  getRewardedAdConfig,
  getRewardedAdHistory,
  verifyRewardedAd,
  type RewardItem,
  type CreditTransaction,
  type WeeklyMission,
  type MissionProgress,
  type RewardedAdCreditConfig,
  type RewardedAdCreditEvent,
} from "@/lib/credits";
import { getClientHash } from "@/lib/rewarded-access";
import {
  getCreditRewardCandidates,
  REWARDED_AD_BRIDGES,
  type RewardedAdBridgeResult,
} from "@/lib/rewarded-bridges";
import { PlayCircle, Film, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";

// Icon mapping for reward types
const rewardIcon: Record<string, typeof Crown> = {
  ai_token: Crown,
  pdf_export: FileDown,
  calc_unlock: Calculator,
  premium_week: Crown,
};

export default function Rewards() {
  const { t } = useLanguage();
  useBreadcrumbJsonLd([{ name: "Rewards", path: "/rewards" }]);
  useSeo({
    title: "FRELUX Rewards, Earn Credits & Unlock Features",
    description:
      "Earn FRELUX Credits by using the platform, complete weekly missions, maintain activity streaks, and redeem rewards.",
    canonicalPath: "/rewards",
  });

  const { user, session } = useAuth();
  const { wallet, streak, loading, refresh } = useCredits();
  const { toast } = useToast();

  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [mission, setMission] = useState<WeeklyMission | null>(null);
  const [missionProgress, setMissionProgress] = useState<MissionProgress[]>([]);
  // Deep-linkable tab (?tab=offerwall is linked from the CreditsWallet).
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<
    "rewards" | "achievements" | "history" | "offerwall"
  >(
    initialTab === "offerwall" ||
      initialTab === "achievements" ||
      initialTab === "history"
      ? initialTab
      : "rewards",
  );
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [unusedAiTokens, setUnusedAiTokens] = useState(0);
  const [rewardsLoading, setRewardsLoading] = useState(true);
  // What failed to load. An empty list and a failed read are different
  // answers: "No rewards available" or a balance of 0 after a failed read
  // told members something untrue about their account.
  const [catalogueFailed, setCatalogueFailed] = useState(false);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [walletFailed, setWalletFailed] = useState(false);
  // A second tap arrives before React re-renders with `redeeming` set, so
  // state alone let one fast double tap send two redemptions with two
  // different idempotency keys and spend the credits twice.
  const redeemInFlight = useRef(false);
  // Same reason as redeemInFlight: React state only blocks a second tap after
  // the re-render, so two quick taps played two ads or opened two checkouts.
  const adInFlight = useRef(false);
  const purchaseInFlight = useRef(false);
  // A member with no wallet row yet really has 0; a failed read does not.
  const balanceKnown = !loading && !walletFailed;
  const [adConfig, setAdConfig] = useState<RewardedAdCreditConfig | null>(null);
  const [adHistory, setAdHistory] = useState<RewardedAdCreditEvent[]>([]);
  const [watchingAd, setWatchingAd] = useState(false);
  const [adProviderReady, setAdProviderReady] = useState(false);
  const [tokenConfig, setTokenConfig] = useState<TokenPurchaseConfig | null>(
    null,
  );
  const [tokenPrices, setTokenPrices] = useState<TokenPriceRow[]>([]);
  const [purchasing, setPurchasing] = useState(false);
  const { code: displayCurrency } = useDisplayCurrency();

  const loadData = useCallback(async () => {
    if (!user) return;
    setRewardsLoading(true);
    try {
      const [
        rwd,
        txs,
        mis,
        tokens,
        adCfg,
        adHist,
        tokenCfg,
        tokenPrices,
        walletRead,
      ] = await Promise.all([
        loadRewardCatalogue(),
        getCreditTransactions(user.id, { limit: 20 }),
        getCurrentWeeklyMission(),
        getUnusedRewardGrantCount(user.id, "ai_token"),
        getRewardedAdConfig(),
        // Enough of today's events to count against any daily limit: with
        // only the last 10, a limit of 15 could never read as reached.
        getRewardedAdHistory(100),
        getTokenPurchaseConfig(),
        getTokenPurchasePrices(),
        loadCreditWallet(user.id),
      ]);
      setRewards(rwd.items);
      setCatalogueFailed(rwd.failed);
      setTransactions(txs.transactions);
      setHistoryFailed(Boolean(txs.failed));
      setWalletFailed(walletRead.failed);
      setMission(mis);
      setUnusedAiTokens(tokens);
      setAdConfig(adCfg);
      setAdHistory(adHist);
      setTokenConfig(tokenCfg);
      setTokenPrices(tokenPrices);
      // Check if a real rewarded ad provider is configured
      setAdProviderReady(await hasRewardedAdProvider());
      if (mis) {
        const prog = await getMissionProgress(user.id, mis.id);
        setMissionProgress(prog);
      }
    } catch (err) {
      if (import.meta.env.DEV)
        console.error("[Rewards] Failed to load data:", err);
      setCatalogueFailed(true);
      setHistoryFailed(true);
    } finally {
      setRewardsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const retryAll = useCallback(async () => {
    await Promise.all([refresh(), loadData()]);
  }, [refresh, loadData]);

  // Verify a token purchase after returning from Paystack checkout.
  // Runs once on mount; the URL is cleaned immediately so a refresh
  // never double-verifies (server is idempotent regardless).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("token_purchase") !== "verify") return;
    const ref = params.get("ref") ?? params.get("tx_ref");
    if (!ref) return;
    const gw = params.get("gw") === "flutterwave" ? "flutterwave" : "paystack";
    window.history.replaceState({}, "", window.location.pathname);
    (async () => {
      setPurchasing(true);
      try {
        const result = await verifyTokenPurchase(ref, gw);
        if (result.verified) {
          toast({
            type: "success",
            title: "Tokens added!",
            message: result.tokens
              ? `${result.tokens} tokens were added to your balance.`
              : "Your tokens were added to your balance.",
          });
          await refresh();
          await loadData();
        } else {
          toast({
            type: "info",
            title: "Payment not completed",
            message:
              result.error ??
              "If you were charged, your tokens will be credited automatically.",
          });
        }
      } catch {
        // A dropped check used to end in silence: no toast, no tokens shown.
        toast({
          type: "warning",
          title: "Could not confirm the payment yet",
          message:
            "If you were charged, your tokens will be credited automatically. Refresh this page in a minute to see them.",
        });
      } finally {
        setPurchasing(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleBuyTokens() {
    if (!user || !session || purchasing || purchaseInFlight.current) return;
    purchaseInFlight.current = true;
    setPurchasing(true);
    const charge = tokenConfig
      ? resolveTokenCharge(tokenConfig.price_kobo, displayCurrency, tokenPrices)
      : undefined;
    let result: Awaited<ReturnType<typeof initializeTokenPurchase>>;
    try {
      result = await initializeTokenPurchase(
        session.user.email ?? `${user.id}@frelux.app`,
        user.id,
        charge,
      );
    } catch {
      result = { success: false, error: "Please try again." };
    }
    if (result.success && result.authorizationUrl) {
      window.location.assign(result.authorizationUrl);
      return; // leaving the page, keep spinner state
    }
    toast({
      type: "error",
      title: "Couldn't start checkout",
      message: result.error ?? "Please try again.",
    });
    purchaseInFlight.current = false;
    setPurchasing(false);
  }

  async function handleRedeem(reward: RewardItem) {
    if (!user || !session) return;
    if (redeeming || redeemInFlight.current) return; // prevent double-click
    if (walletFailed || !balanceKnown) {
      toast({
        type: "warning",
        title: "Balance not loaded",
        message: "We could not load your balance. Try again before redeeming.",
      });
      return;
    }

    if ((wallet?.balance ?? 0) < reward.credit_cost) {
      toast({
        type: "warning",
        title: "Not enough credits",
        message: `You need ${reward.credit_cost} credits to redeem this.`,
      });
      return;
    }

    redeemInFlight.current = true;
    setRedeeming(reward.reward_key);
    const idempotencyKey = `redeem_${reward.reward_key}_${Date.now()}`;
    let result: Awaited<ReturnType<typeof redeemReward>>;
    try {
      result = await redeemReward(
        session.access_token,
        reward.reward_key,
        idempotencyKey,
        getClientHash(),
      );
    } catch (err) {
      result = { success: false, error: (err as Error)?.message };
    }

    if (result.success) {
      const effectMessage =
        reward.reward_type === "ai_token"
          ? `${reward.name} redeemed, you now have an extra AI estimate ready to use next time.`
          : reward.reward_type === "calc_unlock"
            ? `${reward.name} redeemed, the Advanced Calculator is unlocked for 24 hours.`
            : `${reward.name} has been redeemed.`;
      toast({
        type: "success",
        title: "Reward Unlocked!",
        message: effectMessage,
      });
      await refresh();
      await loadData();
    } else {
      if (result.error === "already_redeemed") {
        toast({
          type: "info",
          title: "Already redeemed",
          message: "This reward was already processed.",
        });
      } else if (result.error === "insufficient_credits") {
        toast({
          type: "warning",
          title: "Insufficient credits",
          message: "You don't have enough credits.",
        });
      } else {
        toast({
          type: "error",
          title: "Redemption failed",
          message: result.error ?? "Please try again.",
        });
      }
    }
    redeemInFlight.current = false;
    setRedeeming(null);
  }

  async function handleWatchAd() {
    if (!user || watchingAd || adInFlight.current) return;
    if (!adConfig?.is_enabled) {
      toast({
        type: "warning",
        title: "Ads unavailable",
        message: "Rewarded ads are currently disabled.",
      });
      return;
    }

    if (!adProviderReady) {
      toast({
        type: "info",
        title: "Coming soon",
        message: "Ad provider is not yet configured. Check back later!",
      });
      return;
    }

    const today = new Date().toISOString().split("T")[0];
    const todayEarned = adHistory.filter(
      (e) => e.created_at.startsWith(today) && e.status === "completed",
    ).length;
    const dailyLimit = adConfig?.daily_earn_limit ?? 10;

    if (todayEarned >= dailyLimit) {
      toast({
        type: "info",
        title: "Daily limit reached",
        message: `You can earn up to ${dailyLimit} ad credits per day. Come back tomorrow!`,
      });
      return;
    }

    adInFlight.current = true;
    setWatchingAd(true);
    try {
      // Multi-provider earn flow (owner directive 2026-09-15): walk every
      // active provider with a real client-side rewarded bridge, in
      // priority order, until one actually shows an ad. We must show the
      // ad from this tap. Browser callbacks are not server-side proof, so
      // the grant endpoint must independently verify each reward.
      const { providers } = await fetchAdConfig();
      const candidates = getCreditRewardCandidates(providers);

      if (candidates.length === 0) {
        toast({
          type: "info",
          title: "Coming soon",
          message: "Ad provider is not yet configured. Check back later!",
        });
        setWatchingAd(false);
        return;
      }

      let adResult: RewardedAdBridgeResult | null = null;
      let activeProviderSlug = "";
      let lastError = "The ad could not be loaded. Please try again.";

      for (const candidate of candidates) {
        const bridge = REWARDED_AD_BRIDGES[candidate.slug];
        if (!bridge) continue;
        try {
          adResult = await bridge(candidate, {
            ymid: getClientHash(),
            toolKey: "earn_credits",
          });
          activeProviderSlug = candidate.slug;
          break;
        } catch (e) {
          // This provider could not show an ad - try the next one.
          lastError =
            e instanceof Error && e.message
              ? e.message
              : "The ad could not be loaded.";
          continue;
        }
      }

      if (!adResult || !activeProviderSlug) {
        toast({
          type: "error",
          title: "Ad failed",
          message: lastError,
        });
        setWatchingAd(false);
        return;
      }

      const adEventId = `ad_${user.id}_${Date.now()}`;

      const result =
        activeProviderSlug === "ayet_studios"
          ? {
              success: true,
              creditsEarned: adResult.verifiedCreditsEarned ?? 0,
              newBalance: adResult.verifiedBalance ?? 0,
              message:
                "ayeT confirmed your completed video through its secure server callback.",
            }
          : await verifyRewardedAd(
              activeProviderSlug,
              adEventId,
              "earn_credits",
              {
                ad_mode: adResult.mode,
                ...(adResult.estimatedPrice != null
                  ? { estimated_price: adResult.estimatedPrice }
                  : {}),
              },
            );
      if (result.success && (result.creditsEarned ?? 0) > 0) {
        toast({
          type: "success",
          title: `+${result.creditsEarned} Credits!`,
          message: result.message ?? "Credits earned from watching ad.",
        });
        await refresh();
        await loadData();
      } else {
        if (result.code === "ALREADY_AWARDED") {
          toast({
            type: "info",
            title: "Already rewarded",
            message: "This ad has already been counted.",
          });
        } else if (result.code === "DAILY_LIMIT") {
          toast({
            type: "info",
            title: "Daily limit reached",
            message: result.error ?? "Come back tomorrow!",
          });
        } else {
          toast({
            type: "error",
            title: "Ad not verified",
            message: result.error ?? "Please try again.",
          });
        }
      }
    } catch {
      toast({
        type: "error",
        title: "Ad failed",
        message: "Unable to verify ad. Please try again.",
      });
    } finally {
      adInFlight.current = false;
      setWatchingAd(false);
    }
  }

  if (!user) {
    return (
      <>
        <PageHeader
          backTo="/"
          backLabel={t("Back to home")}
          eyebrow={t("Rewards")}
          title={t("Sign in to earn FRELUX Credits")}
          subtitle={t(
            "Create a free FRELUX account or sign in to securely earn, save, and use your FRELUX Credits.",
          )}
        />
        <Container className="max-w-md pb-16 pt-10 text-center">
          <div className="mt-6 flex flex-col items-center gap-3">
            <Link
              to="/login/?redirect=/rewards"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {t("Sign In")}
            </Link>
            <Link
              to="/login?redirect=/rewards"
              className="inline-flex items-center gap-2 rounded-xl border border-brand-purple/30 px-6 py-3 text-sm font-bold text-brand-purple transition-colors hover:bg-primary/5"
            >
              {t("Create Free Account")}
            </Link>
            <Link
              to="/"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-muted-foreground dark:text-muted-foreground dark:hover:text-muted-foreground/80"
            >
              {t("Continue browsing FRELUX")}
            </Link>
          </div>
        </Container>
      </>
    );
  }

  const balance = wallet?.balance ?? 0;

  return (
    <>
      <PageHeader
        backTo="/"
        backLabel={t("Back to home")}
        eyebrow={t("Rewards")}
        title={t("FRELUX Rewards")}
        subtitle={t(
          "Earn credits, complete missions, and unlock premium features.",
        )}
      />

      <Container className="max-w-4xl pb-12 pt-8">
        {/* Credit balance + streak overview */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Credits */}
          <div className="rounded-2xl border border-brand-purple/20 bg-gradient-to-br from-primary/5 to-transparent p-6 dark:border-brand-purple/20 dark:bg-card dark:from-primary/5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                <Gem className="h-6 w-6 text-brand-purple" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {t("FRELUX Credits")}
                </p>
                <p className="text-3xl font-bold text-foreground dark:text-primary-foreground">
                  {loading ? (
                    <Loader2
                      aria-hidden="true"
                      className="h-6 w-6 animate-spin"
                    />
                  ) : walletFailed ? (
                    "-"
                  ) : (
                    balance
                  )}
                </p>
              </div>
            </div>
            {walletFailed ? (
              <div
                role="alert"
                className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground"
              >
                <span>{t("We could not load your balance.")}</span>
                <button
                  type="button"
                  onClick={() => void retryAll()}
                  className="font-semibold text-brand-purple underline"
                >
                  {t("Try again")}
                </button>
              </div>
            ) : (
              <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
                <span>Earned: {wallet?.total_earned ?? 0}</span>
                <span>Spent: {wallet?.total_spent ?? 0}</span>
              </div>
            )}
          </div>

          {/* Streak */}
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-transparent p-6 dark:border-amber-500/20 dark:bg-card dark:from-amber-500/5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-500/10">
                <Flame className="h-6 w-6 text-amber-500" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {t("Activity Streak")}
                </p>
                <p className="text-3xl font-bold text-foreground dark:text-primary-foreground">
                  {loading ? (
                    <Loader2
                      aria-hidden="true"
                      className="h-6 w-6 animate-spin"
                    />
                  ) : (
                    (streak?.current_streak ?? 0)
                  )}
                  <span className="ml-1 text-base font-normal text-muted-foreground">
                    day{(streak?.current_streak ?? 0) === 1 ? "" : "s"}
                  </span>
                </p>
              </div>
            </div>
            <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
              <span>Best: {streak?.longest_streak ?? 0} days</span>
              <span>7-day streak → +50 credits</span>
            </div>
          </div>
        </div>

        {/* Watch Ad to Earn Credits */}
        {adConfig?.is_enabled &&
          (() => {
            const today = new Date().toISOString().split("T")[0];
            const todayEarned = adHistory.filter(
              (e) => e.created_at.startsWith(today) && e.status === "completed",
            ).length;
            const dailyLimit = adConfig?.daily_earn_limit ?? 10;
            const creditsPerAd = adConfig?.credits_per_ad ?? 5;
            const canEarn = todayEarned < dailyLimit && adProviderReady;

            return (
              <div className="mb-6 rounded-2xl border border-brand-purple/20 bg-gradient-to-br from-primary/5 to-transparent p-6 dark:border-brand-purple/20 dark:bg-card dark:from-primary/5">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                      <Film className="h-6 w-6 text-brand-purple" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground dark:text-primary-foreground">
                        Watch Ad, Earn {creditsPerAd} Credits
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Today: {todayEarned} / {dailyLimit} ads watched
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={handleWatchAd}
                    disabled={!canEarn || watchingAd}
                    className={classNames(
                      "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all",
                      canEarn && !watchingAd
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : "cursor-not-allowed bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
                    )}
                  >
                    {watchingAd ? (
                      <>
                        <Loader2
                          aria-hidden="true"
                          className="h-4 w-4 animate-spin"
                        />
                        {t("Verifying...")}
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-4 w-4" />
                        {canEarn
                          ? `Watch Ad (+${creditsPerAd})`
                          : adProviderReady
                            ? "Daily limit reached"
                            : "Coming soon"}
                      </>
                    )}
                  </Button>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted dark:bg-white/5">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{
                      width: `${Math.min((todayEarned / dailyLimit) * 100, 100)}%`,
                    }}
                  />
                </div>
              </div>
            );
          })()}

        {/* Buy Tokens, direct purchase via Paystack (admin-configurable) */}
        {tokenConfig?.is_enabled &&
          (() => {
            const charge = resolveTokenCharge(
              tokenConfig.price_kobo,
              displayCurrency,
              tokenPrices,
            );
            const price = formatTokenPriceForDisplay(
              tokenConfig.price_kobo,
              charge,
            );
            const priceNote = tokenPriceDisclosure(
              tokenConfig.price_kobo,
              charge,
            );
            return (
              <div className="mb-6 rounded-2xl border border-brand-purple/20 bg-gradient-to-br from-primary/5 to-transparent p-6 dark:border-brand-purple/20 dark:bg-card dark:from-primary/5">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                      <Zap className="h-6 w-6 text-brand-purple" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground dark:text-primary-foreground">
                        Buy {tokenConfig.token_amount} Tokens, {price}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t(
                          "Instantly top up your balance. Secure card checkout.",
                        )}
                      </p>
                      {priceNote && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {priceNote}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={handleBuyTokens}
                    disabled={purchasing}
                    className={classNames(
                      "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all",
                      !purchasing
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : "cursor-not-allowed bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
                    )}
                  >
                    {purchasing ? (
                      <>
                        <Loader2
                          aria-hidden="true"
                          className="h-4 w-4 animate-spin"
                        />
                        {t("Redirecting...")}
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4" aria-hidden="true" />
                        {t("Buy Tokens")}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            );
          })()}

        {/* Complete Offers, Offerwall.ad */}
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-transparent p-6 dark:border-emerald-500/20 dark:from-emerald-500/5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-500/10">
                <ExternalLink className="h-6 w-6 text-emerald-500" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground dark:text-primary-foreground">
                  Complete Offers: Earn FRELUX Credits
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("Surveys, app installs, and other offers.")}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              type="button"
              onClick={() => setActiveTab("offerwall")}
              aria-label={t("Open the offerwall")}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
            >
              <Crown className="h-4 w-4" />
              {t("Open Offerwall")}
            </Button>
          </div>
        </div>

        {/* Weekly Mission */}
        {mission && (
          <WeeklyMissionCard mission={mission} progress={missionProgress} />
        )}

        {/* Tabs. Four labels with icons do not fit a 412px phone, so the row
            scrolls inside its own box. Without that, the row widened the
            document and the whole page lost its right edge on mobile. */}
        <div className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div
            role="tablist"
            aria-label={t("Rewards sections")}
            className="flex w-max min-w-full gap-2 border-b border-border dark:border-white/5"
          >
            {(
              [
                { key: "rewards", label: "Rewards", icon: Gift },
                { key: "achievements", label: "Achievements", icon: Trophy },
                { key: "offerwall", label: "Offers", icon: ExternalLink },
                { key: "history", label: "History", icon: Clock },
              ] as const
            ).map((tab) => (
              <Button
                variant="ghost"
                key={tab.key}
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={classNames(
                  "flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors",
                  activeTab === tab.key
                    ? "border-brand-purple text-brand-purple"
                    : "border-transparent text-muted-foreground hover:text-card-foreground dark:text-muted-foreground",
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        {activeTab === "rewards" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {unusedAiTokens > 0 && (
              <div className="col-span-full flex items-start gap-2 rounded-xl border border-accent-green/30 bg-accent-green/10 px-4 py-3 text-sm text-card-foreground dark:text-muted-foreground/80">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-green"
                />
                <span>
                  {t("You have")} <strong>{unusedAiTokens}</strong> unused AI
                  Estimate Token{unusedAiTokens > 1 ? "s" : ""}, it&apos;ll be
                  used automatically next time you hit your daily AI limit.
                </span>
              </div>
            )}
            {rewardsLoading && (
              <>
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-2xl border border-border bg-muted/50 p-5 dark:border-white/5 dark:bg-white/5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="h-4 w-32 rounded bg-muted dark:bg-white/10" />
                        <div className="mt-2 h-3 w-48 rounded bg-muted dark:bg-white/5" />
                      </div>
                      <div className="h-8 w-14 rounded-lg bg-muted dark:bg-white/10" />
                    </div>
                    <div className="mt-4 h-10 rounded-xl bg-muted dark:bg-white/10" />
                  </div>
                ))}
              </>
            )}
            {!rewardsLoading && catalogueFailed && (
              <div
                role="alert"
                className="col-span-full flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground"
              >
                <p>{t("Rewards could not be loaded.")}</p>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => void retryAll()}
                >
                  {t("Try again")}
                </Button>
              </div>
            )}
            {!rewardsLoading && !catalogueFailed && rewards.length === 0 && (
              <p className="col-span-full text-center text-sm text-muted-foreground py-8">
                {t("No rewards available.")}
              </p>
            )}
            {!rewardsLoading &&
              rewards.map((reward) => {
                const canAfford = balanceKnown && balance >= reward.credit_cost;
                const isRedeeming = redeeming === reward.reward_key;
                const Icon = rewardIcon[reward.reward_type] ?? Gift;
                return (
                  <div
                    key={reward.id}
                    className={classNames(
                      "rounded-2xl border p-5 transition-all",
                      canAfford
                        ? "border-brand-purple/20 bg-card dark:border-brand-purple/20 dark:bg-card"
                        : "border-border bg-muted/50 opacity-70 dark:border-white/5 dark:bg-white/5",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-1 items-start gap-3">
                        <div
                          className={classNames(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                            reward.reward_type === "ai_token"
                              ? "bg-purple-50 text-purple-500 dark:bg-purple-500/10"
                              : reward.reward_type === "pdf_export"
                                ? "bg-blue-50 text-blue-500 dark:bg-blue-500/10"
                                : reward.reward_type === "calc_unlock"
                                  ? "bg-amber-50 text-amber-500 dark:bg-amber-500/10"
                                  : "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10",
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1">
                          <h3 className="text-base font-bold text-foreground dark:text-primary-foreground">
                            {reward.name}
                          </h3>
                          <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
                            {reward.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1.5">
                        <Gem className="h-3.5 w-3.5 text-brand-purple" />
                        <span className="text-sm font-bold text-brand-purple">
                          {reward.credit_cost}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      onClick={() => handleRedeem(reward)}
                      disabled={!canAfford || isRedeeming}
                      className={classNames(
                        "mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all",
                        canAfford && !isRedeeming
                          ? "bg-primary text-primary-foreground hover:bg-primary/90 press-scale"
                          : "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground cursor-not-allowed",
                      )}
                    >
                      {isRedeeming ? (
                        <>
                          <Loader2
                            aria-hidden="true"
                            className="h-4 w-4 animate-spin"
                          />{" "}
                          Processing...
                        </>
                      ) : canAfford ? (
                        <>
                          <Gift aria-hidden="true" className="h-4 w-4" />{" "}
                          {t("Redeem")}
                        </>
                      ) : !balanceKnown ? (
                        <>
                          {loading
                            ? t("Loading balance...")
                            : t("Balance not loaded")}
                        </>
                      ) : (
                        <>
                          <Lock aria-hidden="true" className="h-4 w-4" /> Need{" "}
                          {reward.credit_cost - balance} more
                        </>
                      )}
                    </Button>
                  </div>
                );
              })}
          </div>
        )}

        {activeTab === "offerwall" &&
          (user ? (
            <OfferwallAd
              userId={user.id}
              onBack={() => setActiveTab("rewards")}
            />
          ) : (
            <div className="flex min-h-[500px] flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-card p-8 text-center dark:border-white/10 dark:bg-card">
              <ExternalLink className="h-10 w-10 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold text-card-foreground dark:text-primary-foreground">
                  {t("Sign in to complete offers")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  The offerwall is personalized to your account, and your
                  credits are credited automatically once an offer is verified.
                </p>
              </div>
            </div>
          ))}

        {activeTab === "achievements" && <AchievementBadges />}

        {activeTab === "history" && (
          <TransactionHistory
            transactions={transactions}
            failed={historyFailed}
            onRetry={() => void retryAll()}
          />
        )}
      </Container>
    </>
  );
}

// =========================================================
// Weekly Mission Card
// =========================================================
function WeeklyMissionCard({
  mission,
  progress,
}: {
  mission: WeeklyMission;
  progress: MissionProgress[];
}) {
  const { t } = useLanguage();
  const tasks = mission.mission_config.tasks ?? [];
  const completedCount = tasks.filter((t) =>
    progress.find((p) => p.task_key === t.key && p.completed),
  ).length;
  const totalTasks = tasks.length;
  const overallProgress =
    totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  return (
    <div className="mb-6 rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-transparent p-6 dark:border-blue-500/20 dark:bg-card dark:from-blue-500/5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-blue-500" />
          <h3 className="text-base font-bold text-foreground dark:text-primary-foreground">
            {t("This Week's Mission")}
          </h3>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-blue-100 px-2.5 py-1 dark:bg-blue-500/10">
          <Gem className="h-3.5 w-3.5 text-blue-500" />
          <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
            +{mission.mission_config.reward_credits}
          </span>
        </div>
      </div>

      {/* Overall progress bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
          <span>
            {completedCount}/{totalTasks} completed
          </span>
          <span>{overallProgress}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-blue-100 dark:bg-blue-500/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-400 to-blue-500 transition-all duration-500"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
      </div>

      {/* Task list */}
      <div className="space-y-2">
        {tasks.map((task) => {
          const prog = progress.find((p) => p.task_key === task.key);
          const current = prog?.progress ?? 0;
          const done = prog?.completed ?? false;
          return (
            <div
              key={task.key}
              className="flex items-center gap-3 rounded-lg border border-blue-100 bg-card p-3 dark:border-blue-500/10 dark:bg-white/5"
            >
              <div
                className={classNames(
                  "flex h-6 w-6 items-center justify-center rounded-full",
                  done
                    ? "bg-blue-500 text-primary-foreground"
                    : "bg-blue-50 text-blue-400 dark:bg-blue-500/10",
                )}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <span className="text-xs font-bold">{current}</span>
                )}
              </div>
              <span
                className={classNames(
                  "flex-1 text-sm",
                  done
                    ? "text-muted-foreground line-through"
                    : "text-card-foreground dark:text-muted-foreground/80",
                )}
              >
                {task.label}
              </span>
              <span className="text-xs text-muted-foreground">
                {current}/{task.target}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =========================================================
// Transaction History
// =========================================================
function TransactionHistory({
  transactions,
  failed,
  onRetry,
}: {
  transactions: CreditTransaction[];
  failed: boolean;
  onRetry: () => void;
}) {
  if (failed) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-border bg-card p-8 text-center dark:border-white/5 dark:bg-card"
      >
        <p className="text-sm text-muted-foreground">
          Your credit history could not be loaded.
        </p>
        <Button
          variant="outline"
          type="button"
          className="mt-3"
          onClick={onRetry}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (transactions.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center dark:border-white/5 dark:bg-card">
        <Clock className="mx-auto h-8 w-8 text-muted-foreground/80" />
        <p className="mt-3 text-sm text-muted-foreground">
          No transactions yet. Start earning credits!
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border dark:border-white/5">
      <div className="divide-y divide-border/50 dark:divide-white/5">
        {transactions.map((tx) => (
          <div
            key={tx.id}
            className="flex items-center gap-3 bg-card px-4 py-3 dark:bg-card"
          >
            <div
              className={classNames(
                "flex h-8 w-8 items-center justify-center rounded-lg",
                tx.amount > 0
                  ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"
                  : "bg-rose-50 text-rose-600 dark:bg-rose-500/10",
              )}
            >
              {tx.amount > 0 ? "↓" : "↑"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground dark:text-muted-foreground/60 truncate">
                {tx.reason}
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date(tx.created_at).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
            <div className="text-right">
              <p
                className={classNames(
                  "text-sm font-bold",
                  tx.amount > 0 ? "text-emerald-600" : "text-rose-500",
                )}
              >
                {tx.amount > 0 ? "+" : ""}
                {tx.amount}
              </p>
              <p className="text-xs text-muted-foreground">
                Bal: {tx.balance_after}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
