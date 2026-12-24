"use client";

import {
  adminGetTokenPurchaseConfig,
  adminUpdateTokenPurchaseConfig,
  adminGetTokenPurchases,
  adminGetTokenPrices,
  adminSaveTokenPrice,
  formatNaira,
  formatMinor,
  type TokenPurchaseConfig,
  type TokenPriceRow,
} from "@/lib/token-purchase";
import { DISPLAY_CURRENCIES } from "@/lib/international/fx-display";
import {
  currencyMinorUnits,
  minorToMajor,
} from "@/lib/international/currency-units";
import { useState, useEffect, useCallback } from "react";
import {
  Coins,
  Film,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Save,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { classNames } from "@/lib/utils";
import {
  adminGetAllWallets,
  adminGetAllTransactions,
  adminGetAllFeatureCosts,
  adminUpdateFeatureCost,
  adminUpdateAdConfig,
  adminGetRewardedAdConfig,
  adminGetAllAdCreditEvents,
  adminGetAllAiFeatureUsage,
  adminAdjustCreditsV2,
  adminGetCreditOverviewTotals,
  type CreditOverviewTotals,
  type CreditWallet,
  type CreditTransaction,
  type AiFeatureCost,
  type RewardedAdCreditConfig,
  type RewardedAdCreditEvent,
} from "@/lib/credits";
import { Button } from "@/components/ui/shadcn/button";
import { StatusBadge } from "@/components/admin/AdminUi";
import { useLanguage } from "@/lib/i18n";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { NumericInput } from "@/components/ui/NumericInput";

/** Rows each list loads; stats over a full page cover only that page. */
/** Token pack whose prices this page edits (1 = Starter). */
const STARTER_PACK_ID = 1;
const LIST_LIMIT = 100;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isWhole = (n: unknown, min: number): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= min;

/** Decimal places typed, e.g. "12.345" → 3. */
function decimalsTyped(raw: string): number {
  const dot = raw.indexOf(".");
  return dot === -1 ? 0 : raw.length - dot - 1;
}

type Tab =
  | "overview"
  | "features"
  | "ad_config"
  | "token_shop"
  | "transactions"
  | "users"
  | "audit";

export default function AdminCreditsAds() {
  const { t } = useLanguage();
  const { user: _user } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("overview");
  const [wallets, setWallets] = useState<CreditWallet[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [features, setFeatures] = useState<AiFeatureCost[]>([]);
  const [adConfig, setAdConfig] = useState<RewardedAdCreditConfig | null>(null);
  const [adEvents, setAdEvents] = useState<RewardedAdCreditEvent[]>([]);
  // Exact totals from the server; null while that function is not deployed.
  const [serverTotals, setServerTotals] =
    useState<CreditOverviewTotals | null>(null);
  const [aiUsage, setAiUsage] = useState<
    Array<{
      id: string;
      user_id: string;
      feature_key: string;
      credits_spent: number;
      unlocked_via_ad: boolean;
      created_at: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [editingFeature, setEditingFeature] = useState<
    Record<string, Partial<AiFeatureCost>>
  >({});
  const [savingFeature, setSavingFeature] = useState<string | null>(null);
  const [adConfigDraft, setAdConfigDraft] =
    useState<RewardedAdCreditConfig | null>(null);
  const [savingAdConfig, setSavingAdConfig] = useState(false);
  const [tokenConfigDraft, setTokenConfigDraft] =
    useState<TokenPurchaseConfig | null>(null);
  const [savingTokenConfig, setSavingTokenConfig] = useState(false);
  const [tokenPurchases, setTokenPurchases] = useState<
    Awaited<ReturnType<typeof adminGetTokenPurchases>>
  >([]);
  const [adjustUserId, setAdjustUserId] = useState("");
  const [tokenPrices, setTokenPrices] = useState<TokenPriceRow[]>([]);
  const [tokenPriceDrafts, setTokenPriceDrafts] = useState<
    Record<string, string>
  >({});
  const [savingTokenPrice, setSavingTokenPrice] = useState<string | null>(null);
  const [adjustAmount, setAdjustAmount] = useState(0);
  const [adjustReason, setAdjustReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    let results;
    try {
      results = await Promise.all([
        adminGetAllWallets(LIST_LIMIT),
        adminGetAllTransactions(LIST_LIMIT),
        adminGetAllFeatureCosts(),
        adminGetRewardedAdConfig(),
        adminGetAllAdCreditEvents(LIST_LIMIT),
        adminGetAllAiFeatureUsage(LIST_LIMIT),
        adminGetTokenPurchaseConfig(),
        adminGetTokenPurchases(LIST_LIMIT),
        adminGetTokenPrices(),
        adminGetCreditOverviewTotals(),
      ]);
    } catch (err) {
      // A thrown read used to leave the spinner up forever, and a refused
      // read used to come back as an empty list that looked like real data.
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setLoadError(
        `Could not load credits and ads data${detail}. Nothing is shown so empty lists and zero totals are not mistaken for the real figures.`,
      );
      setLoading(false);
      return;
    }
    const [
      w,
      tx,
      feat,
      cfg,
      adEvt,
      usage,
      tokenCfg,
      purchases,
      tokenPrices,
      totals,
    ] = results;
    setServerTotals(totals);
    setWallets(w);
    setTransactions(tx);
    setFeatures(feat);
    setAdConfig(cfg);
    setAdConfigDraft(cfg);
    setAdEvents(adEvt);
    setAiUsage(usage);
    setTokenConfigDraft(tokenCfg);
    setTokenPurchases(purchases);
    // This page edits the Starter pack's prices; rows for other packs must
    // not show up (or be overwritten) in these boxes.
    const starterPrices = tokenPrices.filter(
      (r) => (r.pack_id ?? STARTER_PACK_ID) === STARTER_PACK_ID,
    );
    setTokenPrices(starterPrices);
    setTokenPriceDrafts(
      Object.fromEntries(
        starterPrices
          .filter((r) => r.is_active)
          .map((r) => [
            r.currency_code,
            String(minorToMajor(r.price_minor, r.currency_code)),
          ]),
      ),
    );
    const edit: Record<string, Partial<AiFeatureCost>> = {};
    feat.forEach((f) => {
      edit[f.id] = { ...f };
    });
    setEditingFeature(edit);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Stats: exact server totals when available; otherwise the loaded rows.
  const completedAds = adEvents.filter((e) => e.status === "completed");
  const totalIssued =
    serverTotals?.totalIssued ??
    wallets.reduce((s, w) => s + (w.total_earned ?? 0), 0);
  const totalConsumed =
    serverTotals?.totalConsumed ??
    wallets.reduce((s, w) => s + (w.total_spent ?? 0), 0);
  const totalAdsCompleted = serverTotals?.adsCompleted ?? completedAds.length;
  const totalCreditsFromAds =
    serverTotals?.creditsFromAds ??
    completedAds.reduce((s, e) => s + e.credits_awarded, 0);

  async function handleSaveFeature(id: string) {
    const f = features.find((x) => x.id === id);
    const draft = editingFeature[id];
    if (!f || !draft) return;
    const name = (draft.feature_name ?? f.feature_name ?? "").trim();
    const cost = draft.credit_cost ?? f.credit_cost;
    const limit = draft.daily_usage_limit ?? f.daily_usage_limit;
    const problem = !name
      ? "Enter a feature name."
      : !isWhole(cost, 0)
        ? "Credit cost must be a whole number of credits, 0 or more."
        : !isWhole(limit, 0)
          ? "Daily usage limit must be a whole number, 0 or more (0 = unlimited)."
          : null;
    if (problem) {
      toast({
        type: "error",
        title: `${name || "Feature"} not saved`,
        message: problem,
      });
      return;
    }
    setSavingFeature(id);
    try {
      // Only the editable columns: the draft also carries id, key and dates.
      const ok = await adminUpdateFeatureCost(id, {
        feature_name: name,
        description: (draft.description ?? f.description ?? "").trim() || null,
        credit_cost: cost,
        daily_usage_limit: limit,
        requires_credits: draft.requires_credits ?? f.requires_credits,
        ad_unlock_enabled: draft.ad_unlock_enabled ?? f.ad_unlock_enabled,
        is_enabled: draft.is_enabled ?? f.is_enabled,
      });
      if (ok) {
        toast({ type: "success", title: "Feature cost updated" });
        await load();
      } else {
        toast({
          type: "error",
          title: "Failed to update",
          message:
            "Nothing was saved. Your account may not be allowed to change feature costs.",
        });
      }
    } catch {
      toast({
        type: "error",
        title: "Failed to update",
        message: "Please try again.",
      });
    } finally {
      setSavingFeature(null);
    }
  }

  async function handleSaveAdConfig() {
    if (!adConfigDraft) return;
    const d = adConfigDraft;
    const problem = !isWhole(d.credits_per_ad, 1)
      ? "Credits per ad must be a whole number, at least 1."
      : !isWhole(d.daily_earn_limit, 1)
        ? "Daily earn limit must be a whole number, at least 1."
        : !isWhole(d.cooldown_seconds, 0)
          ? "Cooldown must be a whole number of seconds, 0 or more."
          : !isWhole(d.min_interval_seconds, 0)
            ? "Minimum interval must be a whole number of seconds, 0 or more."
            : null;
    if (problem) {
      toast({ type: "error", title: "Ad config not saved", message: problem });
      return;
    }
    setSavingAdConfig(true);
    try {
      const ok = await adminUpdateAdConfig({
        credits_per_ad: d.credits_per_ad,
        daily_earn_limit: d.daily_earn_limit,
        cooldown_seconds: d.cooldown_seconds,
        min_interval_seconds: d.min_interval_seconds,
        is_enabled: d.is_enabled,
      });
      if (ok) {
        toast({ type: "success", title: "Ad config updated" });
        await load();
      } else {
        toast({
          type: "error",
          title: "Failed to update config",
          message:
            "Nothing was saved. Your account may not be allowed to change it.",
        });
      }
    } catch {
      toast({
        type: "error",
        title: "Failed to update config",
        message: "Please try again.",
      });
    } finally {
      setSavingAdConfig(false);
    }
  }

  async function handleSaveTokenConfig() {
    if (!tokenConfigDraft) return;
    if (
      !isWhole(tokenConfigDraft.token_amount, 1) ||
      !Number.isFinite(tokenConfigDraft.price_kobo) ||
      tokenConfigDraft.price_kobo < 10000
    ) {
      toast({
        type: "error",
        title: "Invalid configuration",
        message:
          "Tokens per pack must be a whole number above 0 and the price at least ₦100.",
      });
      return;
    }
    setSavingTokenConfig(true);
    try {
      const ok = await adminUpdateTokenPurchaseConfig({
        token_amount: tokenConfigDraft.token_amount,
        price_kobo: tokenConfigDraft.price_kobo,
        is_enabled: tokenConfigDraft.is_enabled,
      });
      if (ok) {
        toast({ type: "success", title: "Token shop updated" });
        await load();
      } else {
        toast({
          type: "error",
          title: "Failed to update token shop",
          message:
            "Nothing was saved. Your account may not be allowed to change it.",
        });
      }
    } catch {
      toast({
        type: "error",
        title: "Failed to update token shop",
        message: "Please try again.",
      });
    } finally {
      setSavingTokenConfig(false);
    }
  }

  async function handleSaveTokenPrice(code: string) {
    const raw = (tokenPriceDrafts[code] ?? "").trim();
    // Blank or 0 deliberately switches the currency back to the naira
    // conversion. Anything else must be a real, positive price.
    const major = raw === "" ? 0 : Number(raw);
    const units = currencyMinorUnits(code);
    const problem = !Number.isFinite(major)
      ? `${code} price must be a number.`
      : major < 0
        ? `${code} price cannot be negative. Leave it empty or 0 to stop selling in ${code}.`
        : major > 0 && decimalsTyped(raw) > units
          ? units === 0
            ? `${code} has no minor units: enter a whole amount.`
            : `${code} allows at most ${units} decimal places.`
          : null;
    if (problem) {
      toast({
        type: "error",
        title: `${code} price not saved`,
        message: problem,
      });
      return;
    }
    setSavingTokenPrice(code);
    try {
      const ok = await adminSaveTokenPrice(code, major, STARTER_PACK_ID);
      if (ok) {
        toast({
          type: "success",
          title: "Token price updated",
          message:
            major > 0 ? `${code} price saved.` : `${code} price deactivated.`,
        });
        await load();
      } else {
        toast({ type: "error", title: `Failed to update ${code} price` });
      }
    } catch {
      toast({
        type: "error",
        title: `Failed to update ${code} price`,
        message: "Please try again.",
      });
    } finally {
      setSavingTokenPrice(null);
    }
  }

  async function handleAdjust() {
    const userId = adjustUserId.trim();
    const reason = adjustReason.trim();
    const problem =
      !userId || !reason
        ? "User ID and reason are required"
        : !UUID_RE.test(userId)
          ? "User ID must be the user's UUID"
          : !Number.isInteger(adjustAmount) || adjustAmount === 0
            ? "Amount must be a whole number of credits, not 0"
            : null;
    if (problem) {
      toast({ type: "error", title: problem });
      return;
    }
    setAdjusting(true);
    try {
      const result = await adminAdjustCreditsV2(userId, adjustAmount, reason);
      if (result.success) {
        toast({
          type: "success",
          title: `Credits adjusted. New balance: ${result.newBalance}`,
        });
        setAdjustUserId("");
        setAdjustAmount(0);
        setAdjustReason("");
        await load();
      } else {
        toast({
          type: "error",
          title: result.error ?? "Failed to adjust credits",
        });
      }
    } catch {
      toast({ type: "error", title: "Failed to adjust credits" });
    } finally {
      setAdjusting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <AdminPageHeader title={t("Credits & Rewarded Ads")} />
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {loadError}
        </div>
        <Button type="button" onClick={() => load()}>
          Try again
        </Button>
      </div>
    );
  }

  const partialStats =
    !serverTotals &&
    (wallets.length >= LIST_LIMIT || adEvents.length >= LIST_LIMIT);

  const tabs: [Tab, string][] = [
    ["overview", "Overview"],
    ["features", "AI Feature Costs"],
    ["ad_config", "Ad Config"],
    ["token_shop", "Token Shop"],
    ["transactions", "Transactions"],
    ["users", "User Balances"],
    ["audit", "Audit & Fraud"],
  ];

  return (
    <div className="space-y-6">
      <div>
        <AdminPageHeader
          title={t("Credits & Rewarded Ads")}
          description={
            <>
              {t(
                "FRELUX Credits wallet, AI feature costs, and the credit packages customers can buy. Reward tasks live under Reward Tasks, and SDK unlocks under Rewarded Access (SDK).",
              )}
            </>
          }
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={<Coins className="h-4 w-4 text-accent-green" />}
          label="Total Issued"
          value={totalIssued}
        />
        <StatCard
          icon={<TrendingDown className="h-4 w-4 text-brand-purple" />}
          label="Total Consumed"
          value={totalConsumed}
        />
        <StatCard
          icon={<Film className="h-4 w-4 text-brand-purple" />}
          label="Ads Completed"
          value={totalAdsCompleted}
        />
        <StatCard
          icon={
            <TrendingUp
              aria-hidden="true"
              className="h-4 w-4 text-accent-green"
            />
          }
          label="Credits from Ads"
          value={totalCreditsFromAds}
        />
      </div>

      {serverTotals && (
        <p className="text-xs text-muted-foreground">
          {`Totals across all ${serverTotals.walletCount.toLocaleString()} ${
            serverTotals.walletCount === 1 ? "wallet" : "wallets"
          } and every completed ad.`}
        </p>
      )}

      {partialStats && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          {wallets.length >= LIST_LIMIT
            ? `Issued and consumed totals cover the ${LIST_LIMIT} most recently updated wallets only. `
            : ""}
          {adEvents.length >= LIST_LIMIT
            ? `Ad totals cover the latest ${LIST_LIMIT} ad events only.`
            : ""}
        </p>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-border p-1 dark:border-white/10">
        {tabs.map(([key, label]) => (
          <Button
            variant="ghost"
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={classNames(
              "rounded-lg px-3 py-2 text-xs font-semibold transition-all",
              tab === key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-card-foreground dark:text-muted-foreground dark:hover:text-primary-foreground",
            )}
          >
            {label}
          </Button>
        ))}
      </div>

      {/* Overview */}
      {tab === "overview" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border p-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {t("System Status")}
            </h3>
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground dark:text-muted-foreground">
                  {t("Rewarded Ads")}
                </span>
                <span
                  className={classNames(
                    "font-semibold",
                    adConfig?.is_enabled ? "text-accent-green" : "text-red-400",
                  )}
                >
                  <StatusBadge
                    status={adConfig?.is_enabled ? "Active" : "Disabled"}
                  />
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground dark:text-muted-foreground">
                  {t("Credits per ad")}
                </span>
                <span className="font-semibold text-foreground dark:text-primary-foreground">
                  {adConfig?.credits_per_ad ?? 5}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground dark:text-muted-foreground">
                  {t("Daily earn limit")}
                </span>
                <span className="font-semibold text-foreground dark:text-primary-foreground">
                  {adConfig?.daily_earn_limit ?? 10}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground dark:text-muted-foreground">
                  {t("Active AI features")}
                </span>
                <span className="font-semibold text-foreground dark:text-primary-foreground">
                  {features.filter((f) => f.is_enabled).length} /{" "}
                  {features.length}
                </span>
              </div>
            </div>
          </div>

          {/* Recent transactions */}
          <div className="rounded-xl border border-border p-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {t("Recent Transactions")}
            </h3>
            <div className="mt-3 space-y-2">
              {transactions.slice(0, 10).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-medium text-card-foreground dark:text-muted-foreground/60">
                      {tx.reason}
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      {new Date(tx.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <span
                    className={classNames(
                      "font-bold",
                      tx.amount > 0 ? "text-accent-green" : "text-brand-purple",
                    )}
                  >
                    {tx.amount > 0 ? "+" : ""}
                    {tx.amount}
                  </span>
                </div>
              ))}
              {transactions.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t("No transactions yet")}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI Feature Costs */}
      {tab === "features" && (
        <div className="space-y-3">
          {features.map((f) => {
            const draft = editingFeature[f.id] ?? {};
            return (
              <div
                key={f.id}
                className="rounded-xl border border-border p-4 dark:border-white/10"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">
                      {t("Feature Name")}
                    </label>
                    <input
                      aria-label={t("Feature Name")}
                      value={draft.feature_name ?? f.feature_name}
                      onChange={(e) =>
                        setEditingFeature((s) => ({
                          ...s,
                          [f.id]: { ...s[f.id], feature_name: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">
                      {t("Credit Cost")}
                    </label>
                    <NumericInput
                      aria-label={t("Credit cost in tokens")}
                      value={draft.credit_cost ?? f.credit_cost}
                      onValueChange={(n) =>
                        setEditingFeature((s) => ({
                          ...s,
                          [f.id]: {
                            ...s[f.id],
                            credit_cost: n,
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">
                      Daily Usage Limit (0=unlimited)
                    </label>
                    <NumericInput
                      aria-label="Daily Usage Limit (0=unlimited)"
                      value={draft.daily_usage_limit ?? f.daily_usage_limit}
                      onValueChange={(n) =>
                        setEditingFeature((s) => ({
                          ...s,
                          [f.id]: {
                            ...s[f.id],
                            daily_usage_limit: n,
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">
                      {t("Description")}
                    </label>
                    <input
                      aria-label={t("Description")}
                      value={draft.description ?? f.description ?? ""}
                      onChange={(e) =>
                        setEditingFeature((s) => ({
                          ...s,
                          [f.id]: { ...s[f.id], description: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-4">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground dark:text-muted-foreground/80">
                    <input
                      type="checkbox"
                      checked={draft.requires_credits ?? f.requires_credits}
                      onChange={(e) =>
                        setEditingFeature((s) => ({
                          ...s,
                          [f.id]: {
                            ...s[f.id],
                            requires_credits: e.target.checked,
                          },
                        }))
                      }
                      className="h-3.5 w-3.5 rounded"
                    />
                    {t("Requires Credits")}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground dark:text-muted-foreground/80">
                    <input
                      type="checkbox"
                      checked={draft.ad_unlock_enabled ?? f.ad_unlock_enabled}
                      onChange={(e) =>
                        setEditingFeature((s) => ({
                          ...s,
                          [f.id]: {
                            ...s[f.id],
                            ad_unlock_enabled: e.target.checked,
                          },
                        }))
                      }
                      className="h-3.5 w-3.5 rounded"
                    />
                    {t("Ad Unlock Enabled")}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground dark:text-muted-foreground/80">
                    <input
                      type="checkbox"
                      checked={draft.is_enabled ?? f.is_enabled}
                      onChange={(e) =>
                        setEditingFeature((s) => ({
                          ...s,
                          [f.id]: { ...s[f.id], is_enabled: e.target.checked },
                        }))
                      }
                      className="h-3.5 w-3.5 rounded"
                    />
                    {t("Enabled")}
                  </label>
                </div>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => handleSaveFeature(f.id)}
                  disabled={savingFeature === f.id}
                  className="mt-3 flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {savingFeature === f.id ? (
                    <Loader2
                      aria-hidden="true"
                      className="h-3.5 w-3.5 animate-spin"
                    />
                  ) : (
                    <Save aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  Save
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Ad Config */}
      {tab === "ad_config" && adConfigDraft && (
        <div className="rounded-xl border border-border p-4 dark:border-white/10">
          <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
            {t("Rewarded Ad Credit Configuration")}
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                {t("Credits per Ad")}
              </label>
              {/* NumericInput: the old box snapped a cleared value to 1, so
                  clearing and typing 5 saved 15. */}
              <NumericInput
                aria-label={t("Credits per Ad")}
                min={1}
                step={1}
                value={adConfigDraft.credits_per_ad}
                onValueChange={(n) =>
                  setAdConfigDraft({
                    ...adConfigDraft,
                    credits_per_ad: n,
                  })
                }
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                {t("Daily Earn Limit")}
              </label>
              {/* NumericInput: the old box snapped a cleared value to 1, so
                  clearing and typing 5 saved 15. */}
              <NumericInput
                aria-label={t("Daily Earn Limit")}
                min={1}
                step={1}
                value={adConfigDraft.daily_earn_limit}
                onValueChange={(n) =>
                  setAdConfigDraft({
                    ...adConfigDraft,
                    daily_earn_limit: n,
                  })
                }
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                {t("Cooldown (seconds)")}
              </label>
              <NumericInput
                aria-label={t("Cooldown (seconds)")}
                value={adConfigDraft.cooldown_seconds}
                onValueChange={(n) =>
                  setAdConfigDraft({
                    ...adConfigDraft,
                    cooldown_seconds: n,
                  })
                }
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                {t("Min Interval Between Ads (seconds)")}
              </label>
              <NumericInput
                aria-label={t("Min Interval Between Ads (seconds)")}
                value={adConfigDraft.min_interval_seconds}
                onValueChange={(n) =>
                  setAdConfigDraft({
                    ...adConfigDraft,
                    min_interval_seconds: n,
                  })
                }
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
          </div>
          <div className="mt-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground dark:text-muted-foreground/80">
              <input
                type="checkbox"
                checked={adConfigDraft.is_enabled}
                onChange={(e) =>
                  setAdConfigDraft({
                    ...adConfigDraft,
                    is_enabled: e.target.checked,
                  })
                }
                className="h-3.5 w-3.5 rounded"
              />
              {t("Rewarded Ads Enabled")}
            </label>
          </div>
          <Button
            variant="default"
            type="button"
            onClick={handleSaveAdConfig}
            disabled={savingAdConfig}
            className="mt-4 flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold hover:bg-primary/90 disabled:opacity-50"
          >
            {savingAdConfig ? (
              <Loader2
                aria-hidden="true"
                className="h-3.5 w-3.5 animate-spin"
              />
            ) : (
              <Save aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            Save Configuration
          </Button>
        </div>
      )}

      {tab === "ad_config" && !adConfigDraft && (
        <p
          role="alert"
          className="rounded-xl border border-border p-4 text-sm text-red-600 dark:border-white/10"
        >
          The rewarded ad configuration could not be read, so there is nothing
          safe to edit. Check that the config row exists and that your account
          can read it.
        </p>
      )}

      {tab === "token_shop" && !tokenConfigDraft && (
        <p
          role="alert"
          className="rounded-xl border border-border p-4 text-sm text-red-600 dark:border-white/10"
        >
          The token shop configuration could not be read, so there is nothing
          safe to edit. Check that the config row exists and that your account
          can read it.
        </p>
      )}

      {/* Token Shop, Paystack token purchase configuration */}
      {tab === "token_shop" && tokenConfigDraft && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border p-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {t("Token Purchase Configuration (Paystack)")}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              The pack shown on the Rewards page. Price is charged in Naira via
              Paystack; users are credited instantly after payment.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  {t("Tokens per Pack")}
                </label>
                <NumericInput
                  aria-label={t("Tokens per Pack")}
                  value={tokenConfigDraft.token_amount}
                  min={1}
                  onValueChange={(n) =>
                    setTokenConfigDraft({
                      ...tokenConfigDraft,
                      token_amount: n,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Price (NGN / ₦)
                </label>
                <NumericInput
                  aria-label="Token pack price (NGN)"
                  value={tokenConfigDraft.price_kobo / 100}
                  min={100}
                  onValueChange={(n) =>
                    setTokenConfigDraft({
                      ...tokenConfigDraft,
                      price_kobo: Math.round(n * 100),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
              </div>
            </div>
            <div className="mt-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground dark:text-muted-foreground/80">
                <input
                  type="checkbox"
                  checked={tokenConfigDraft.is_enabled}
                  onChange={(e) =>
                    setTokenConfigDraft({
                      ...tokenConfigDraft,
                      is_enabled: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 rounded"
                />
                {t("Token Purchases Enabled")}
              </label>
            </div>
            <p className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground dark:bg-white/5">
              Users see:{" "}
              <span className="font-semibold text-foreground dark:text-primary-foreground">
                Buy {tokenConfigDraft.token_amount} Tokens:{" "}
                {formatNaira(tokenConfigDraft.price_kobo)}
              </span>
            </p>
            <Button
              variant="default"
              type="button"
              onClick={handleSaveTokenConfig}
              disabled={savingTokenConfig}
              className="mt-4 flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold hover:bg-primary/90 disabled:opacity-50"
            >
              {savingTokenConfig ? (
                <Loader2
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin"
                />
              ) : (
                <Save aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              Save Token Shop
            </Button>
          </div>

          <div className="rounded-xl border border-border p-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {t("International Prices (Flutterwave)")}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Charge tokens directly in a visitor's currency. A visitor with a
              matching display currency sees this exact price and pays it via
              Flutterwave. Leave a price empty or 0 to keep that currency on the
              approximate naira conversion.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {DISPLAY_CURRENCIES.filter((c) => c.code !== "NGN").map((c) => {
                const saved = tokenPrices.find(
                  (r) =>
                    r.currency_code === c.code &&
                    r.is_active &&
                    r.price_minor > 0,
                );
                return (
                  <div
                    key={c.code}
                    className="rounded-lg border border-border p-2.5 dark:border-white/10"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground dark:text-primary-foreground">
                        {c.symbol} {c.code}
                      </span>
                      {saved && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                          {t("Active")}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        aria-label={`Token price (${c.code})`}
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder={t("Not sold in this currency")}
                        value={tokenPriceDrafts[c.code] ?? ""}
                        onChange={(e) =>
                          setTokenPriceDrafts({
                            ...tokenPriceDrafts,
                            [c.code]: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-xs dark:border-white/10 dark:bg-card dark:text-primary-foreground"
                      />
                      <Button
                        variant="ghost"
                        type="button"
                        aria-label={`Save ${c.code} price`}
                        onClick={() => handleSaveTokenPrice(c.code)}
                        disabled={savingTokenPrice === c.code}
                        className="shrink-0 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90"
                      >
                        {savingTokenPrice === c.code ? (
                          <Loader2
                            aria-hidden="true"
                            className="h-3 w-3 animate-spin"
                          />
                        ) : (
                          "Save"
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-border p-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {t("Recent Token Purchases")}
            </h3>
            {tokenPurchases.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("No token purchases yet.")}
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {tokenPurchases.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-border p-3 dark:border-white/10"
                  >
                    <div>
                      <p className="text-xs font-semibold text-foreground dark:text-primary-foreground">
                        {p.tokens_credited} tokens:{" "}
                        {p.currency && p.currency !== "NGN"
                          ? formatMinor(p.amount_kobo, p.currency)
                          : formatNaira(p.amount_kobo)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {p.reference} •{" "}
                        {new Date(p.created_at).toLocaleString()}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Transactions */}
      {tab === "transactions" && (
        <div className="space-y-2">
          {transactions.map((tx) => (
            <div
              key={tx.id}
              className="flex items-center justify-between rounded-lg border border-border p-3 dark:border-white/10"
            >
              <div>
                <p className="text-xs font-semibold text-foreground dark:text-primary-foreground">
                  {tx.reason}
                </p>
                <p className="text-xs text-muted-foreground">
                  {tx.type} • {new Date(tx.created_at).toLocaleString()} •
                  Balance: {tx.balance_after}
                </p>
                {tx.reference_id && (
                  <p className="text-xs text-muted-foreground">
                    Ref: {tx.reference_id}
                  </p>
                )}
              </div>
              <span
                className={classNames(
                  "text-sm font-bold",
                  tx.amount > 0 ? "text-accent-green" : "text-brand-purple",
                )}
              >
                {tx.amount > 0 ? "+" : ""}
                {tx.amount}
              </span>
            </div>
          ))}
          {transactions.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t("No transactions")}
            </p>
          )}
        </div>
      )}

      {/* User Balances */}
      {tab === "users" && (
        <div className="space-y-4">
          {/* Manual adjustment */}
          <div className="rounded-xl border border-border p-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {t("Manual Credit Adjustment")}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
              {t("Adjust a user's FRELUX Credits. A reason is mandatory.")}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <input
                aria-label={t("User ID (UUID)")}
                placeholder={t("User ID (UUID)")}
                value={adjustUserId}
                onChange={(e) => setAdjustUserId(e.target.value)}
                className="rounded-lg border border-border px-3 py-2 text-xs dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
              <NumericInput
                aria-label={t("Amount (+/-)")}
                step={1}
                value={adjustAmount}
                placeholder={t("Amount (+/-)")}
                onValueChange={setAdjustAmount}
                className="rounded-lg border border-border px-3 py-2 text-xs dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
              <input
                aria-label={t("Reason (required)")}
                placeholder={t("Reason (required)")}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                className="rounded-lg border border-border px-3 py-2 text-xs dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <Button
              variant="default"
              type="button"
              onClick={handleAdjust}
              disabled={adjusting}
              className="mt-3 flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold hover:bg-primary/90 disabled:opacity-50"
            >
              {adjusting ? (
                <Loader2
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin"
                />
              ) : (
                <Coins className="h-3.5 w-3.5" />
              )}
              Adjust Credits
            </Button>
          </div>

          {/* Wallet list */}
          <div className="space-y-2">
            {wallets.map((w) => (
              <div
                key={w.user_id}
                className="flex items-center justify-between rounded-lg border border-border p-3 dark:border-white/10"
              >
                <div>
                  <p className="text-xs font-semibold text-foreground dark:text-primary-foreground">
                    {w.user_id.slice(0, 8)}…
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Earned: {w.total_earned} • Spent: {w.total_spent}
                  </p>
                </div>
                <span className="flex items-center gap-1 text-sm font-bold text-foreground dark:text-primary-foreground">
                  <Coins className="h-3.5 w-3.5 text-accent-green" />
                  {w.balance}
                </span>
              </div>
            ))}
            {wallets.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t("No wallets")}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Audit & Fraud Monitoring */}
      {tab === "audit" && (
        <div className="space-y-4">
          {/* Ad credit events */}
          <div className="rounded-xl border border-border p-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {t("Rewarded Ad Events")}
            </h3>
            <div className="mt-3 space-y-2">
              {adEvents.slice(0, 20).map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-medium text-card-foreground dark:text-muted-foreground/60">
                      {evt.ad_provider}
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      {new Date(evt.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={classNames(
                        "font-semibold",
                        evt.status === "completed"
                          ? "text-accent-green"
                          : "text-red-400",
                      )}
                    >
                      {evt.status}
                    </span>
                    {evt.credits_awarded > 0 && (
                      <span className="font-bold text-accent-green">
                        +{evt.credits_awarded}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {adEvents.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t("No ad events")}
                </p>
              )}
            </div>
          </div>

          {/* AI feature usage */}
          <div className="rounded-xl border border-border p-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {t("AI Feature Usage")}
            </h3>
            <div className="mt-3 space-y-2">
              {aiUsage.slice(0, 20).map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-medium text-card-foreground dark:text-muted-foreground/60">
                      {u.feature_key}
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      {new Date(u.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {u.unlocked_via_ad ? (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-brand-purple">
                        {t("Ad")}
                      </span>
                    ) : (
                      <span className="rounded bg-accent-green/10 px-1.5 py-0.5 text-xs font-semibold text-accent-green">
                        {u.credits_spent}cr
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {aiUsage.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t("No usage records")}
                </p>
              )}
            </div>
          </div>

          {/* Fraud indicators */}
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
                {t("Fraud Monitoring")}
              </h3>
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-muted-foreground dark:text-muted-foreground/80">
              <p>
                • Duplicate ad events are prevented by the{" "}
                <code>UNIQUE(user_id, ad_provider, ad_event_id)</code>{" "}
                constraint.
              </p>
              <p>
                • Daily earn limit: {adConfig?.daily_earn_limit ?? 10} credits
                per user per day.
              </p>
              <p>
                • Min interval between ad rewards:{" "}
                {adConfig?.min_interval_seconds ?? 30} seconds.
              </p>
              <p>
                • All credit awards/deductions use atomic PostgreSQL functions
                with idempotency protection.
              </p>
              <p>
                • Client-side credit costs are never trusted, the server reads
                costs from <code>ai_feature_costs</code>.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-border p-3 dark:border-white/10">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
      </div>
      <p className="mt-1 text-xl font-bold text-foreground dark:text-primary-foreground">
        {value.toLocaleString()}
      </p>
    </div>
  );
}
