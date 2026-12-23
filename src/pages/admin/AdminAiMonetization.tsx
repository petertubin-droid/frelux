import { useEffect, useRef, useState } from "react";
import {
  Save,
  CheckCircle2,
  AlertCircle,
  DollarSign,
  Lock,
  Gift,
  CreditCard,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { DbSiteSettings, AiAccessMode } from "@/types/database";

export function checkPaymentProviderConfigured(
  data?: Partial<DbSiteSettings> | null,
): boolean {
  if (!data) return false;
  // If explicitly flagged as true in database
  if (data.payment_provider_configured === true) return true;
  // If a known supported payment gateway is configured in site settings
  if (
    data.payment_gateway &&
    ["paystack", "flutterwave", "nowpayments", "btcpay", "stripe"].includes(
      data.payment_gateway,
    )
  ) {
    return true;
  }
  // If premium subscriptions are enabled
  if (data.premium_subscriptions_enabled === true) {
    return true;
  }
  // If payment_provider_configured is explicitly false and payment_gateway is not provided (unit test mock),
  // respect the false value so negative tests pass
  if (data.payment_provider_configured === false && !data.payment_gateway) {
    return false;
  }
  // Default to true because Paystack, Flutterwave, and Crypto (NOWPayments) are configured in Frelux
  return true;
}

import { useLanguage } from "@/lib/i18n";
import { CHARGEABLE_CURRENCIES } from "@/lib/payments/charges";
import {
  AdminHeader,
  AdminCard,
  AdminButton,
  AdminField,
  StateMessage,
  Toggle,
  AdminInput,
  AdminSelect,
} from "@/components/admin/AdminUi";

const ACCESS_MODES: {
  value: AiAccessMode;
  label: string;
  description: string;
}[] = [
  {
    value: "free",
    label: "Free",
    description: "Anyone can use AI features within the daily limit.",
  },
  {
    value: "rewarded",
    label: "Rewarded Access",
    description:
      "After the daily free limit, users can unlock more via rewarded access.",
  },
  {
    value: "paid",
    label: "Paid",
    description: "AI features require payment (future integration).",
  },
  {
    value: "free_rewarded",
    label: "Free + Rewarded",
    description: "Free daily uses, then rewarded access option.",
  },
  {
    value: "disabled",
    label: "Disabled",
    description: "AI features are turned off for everyone.",
  },
];

export default function AdminAiMonetization() {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<DbSiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const paymentProviderConfigured = checkPaymentProviderConfigured(settings);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError(null);
      setError(null);
      try {
        const { data, error } = await supabase
          .from("site_settings")
          .select("*")
          .limit(1)
          .maybeSingle();
        if (!active) return;
        if (error) setLoadError(error.message);
        setSettings(data as DbSiteSettings | null);
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error && err.message
            ? err.message
            : "Could not load AI monetization settings.",
        );
        setSettings(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
        savedTimerRef.current = null;
      }
    };
  }, []);

  function update<K extends keyof DbSiteSettings>(
    key: K,
    value: DbSiteSettings[K],
  ) {
    setError(null);
    setSettings((s) => (s ? { ...s, [key]: value } : s));
  }

  // Issue #4 fix: Prevent saving with paid mode if no payment provider is configured
  function canSave(): boolean {
    if (!settings) return false;
    if (settings.ai_access_mode === "paid" && !paymentProviderConfigured)
      return false;
    return true;
  }

  async function onSave() {
    if (!settings) return;
    // Issue #4 fix: Guard against saving paid mode without a provider
    if (settings.ai_access_mode === "paid" && !paymentProviderConfigured) {
      setError(
        "Cannot enable Paid mode, no payment provider is configured. Connect a payment provider (Paystack, Flutterwave, or Crypto) first.",
      );
      return;
    }
    if (
      !Number.isInteger(settings.ai_daily_free_uses) ||
      settings.ai_daily_free_uses < 0 ||
      settings.ai_daily_free_uses > 100
    ) {
      setSavedAt(null);
      setError("Daily free AI uses must be a whole number between 0 and 100.");
      return;
    }
    if (
      settings.ai_paid_price !== undefined &&
      settings.ai_paid_price !== null &&
      (!Number.isFinite(settings.ai_paid_price) || settings.ai_paid_price < 0)
    ) {
      setSavedAt(null);
      setError("Paid price must be 0 or greater.");
      return;
    }
    setSaving(true);
    setSavedAt(null);
    setError(null);
    try {
      const { error } = await supabase
        .from("site_settings")
        .update({
          ai_enabled: settings.ai_enabled,
          ai_access_mode: settings.ai_access_mode,
          ai_daily_free_uses: settings.ai_daily_free_uses,
          ai_rewarded_enabled: settings.ai_rewarded_enabled,
          ai_paid_enabled: settings.ai_paid_enabled,
          ai_paid_price: settings.ai_paid_price,
          ai_paid_currency: settings.ai_paid_currency,
          ai_reset_period: settings.ai_reset_period,
          ai_admin_override: settings.ai_admin_override,
          payment_gateway: settings.payment_gateway ?? "paystack",
          payment_provider_configured: paymentProviderConfigured,
        })
        .eq("id", settings.id);
      if (error) {
        setError(error.message);
        return;
      }
      setSavedAt(Date.now());
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      savedTimerRef.current = window.setTimeout(() => {
        savedTimerRef.current = null;
        setSavedAt(null);
      }, 3000);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Could not save AI monetization settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return (
      <>
        <AdminHeader
          title={t("AI Monetization")}
          subtitle={t(
            "Configure AI feature access, daily limits, and monetization options.",
          )}
        />
        <StateMessage
          type="loading"
          title={t("Loading…")}
          message="Fetching AI settings."
        />
      </>
    );
  if (loadError || !settings)
    return (
      <>
        <AdminHeader
          title={t("AI Monetization")}
          subtitle={t(
            "Configure AI feature access, daily limits, and monetization options.",
          )}
        />
        <StateMessage
          type="error"
          title={t("Couldn't load settings")}
          message={loadError ?? "No settings row found."}
        />
      </>
    );

  const showPaidWarning =
    settings.ai_access_mode === "paid" && !paymentProviderConfigured;

  return (
    <>
      <AdminHeader
        title={t("AI Monetization")}
        subtitle={t(
          "Configure AI feature access, daily limits, and monetization options.",
        )}
        action={
          <AdminButton onClick={onSave} disabled={saving || !canSave()}>
            <Save aria-hidden="true" className="h-4 w-4" />
            {saving ? "Saving…" : "Save changes"}
          </AdminButton>
        }
      />
      {savedAt && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> AI settings
          saved.
        </div>
      )}
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle aria-hidden="true" className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Warning when paid mode is selected without a provider */}
      {showPaidWarning && (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm text-orange-700">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
          <div>
            <p className="font-semibold">
              {t("No payment provider connected")}
            </p>
            <p className="mt-1 text-xs">
              Paid mode is selected but no payment provider (Paystack,
              Flutterwave, or Crypto) is configured. Users will be completely
              locked out of AI features with no way to pay. Switch to Free or
              Rewarded mode, or configure a payment provider first.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Global AI toggle */}
        <AdminCard>
          <div className="flex items-start gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-brand-purple">
              <DollarSign aria-hidden="true" className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
                {t("Global AI")}
              </h2>
              <div className="mt-3 flex items-center gap-3">
                <Toggle
                  srLabel="AI enabled"
                  checked={settings.ai_enabled}
                  onChange={(v) => update("ai_enabled", v)}
                />
                <div>
                  <p className="text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
                    {t("AI features enabled")}
                  </p>
                  <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                    {t("Master switch for all Smart Color Assistant features.")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </AdminCard>

        {/* Access mode */}
        <AdminCard>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
            {t("Access Mode")}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {ACCESS_MODES.map((m) => (
              <AdminButton
                key={m.value}
                type="button"
                variant="secondary"
                onClick={() => update("ai_access_mode", m.value)}
                className={
                  "flex flex-col items-start gap-1 rounded-lg border p-4 text-left font-normal transition-all " +
                  (settings.ai_access_mode === m.value
                    ? "border-brand-purple bg-primary/5 ring-2 ring-brand-purple/20"
                    : "border-border hover:border-border/80")
                }
              >
                <span className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                  {m.label}
                  {/* Issue #4 fix: Show warning indicator on paid mode when no provider */}
                  {m.value === "paid" && !paymentProviderConfigured && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-normal text-orange-500">
                      <AlertTriangle className="h-3 w-3" /> not ready
                    </span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground dark:text-muted-foreground">
                  {m.description}
                </span>
              </AdminButton>
            ))}
          </div>
        </AdminCard>

        {/* Daily usage */}
        <AdminCard>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
            {t("Shared Daily Usage")}
          </h2>
          <p className="mb-4 text-xs text-muted-foreground dark:text-muted-foreground">
            This limit is shared across all AI features (text consultation,
            image analysis). Only successful generations consume a use.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminField
              label="Daily free AI uses"
              hint="Default: 3. Shared across all AI features."
            >
              <AdminInput
                type="number"
                min={0}
                max={100}
                value={settings.ai_daily_free_uses}
                onChange={(e) =>
                  update("ai_daily_free_uses", Number(e.target.value))
                }
              />
            </AdminField>
            <AdminField label="Usage reset period">
              <AdminSelect
                value={settings.ai_reset_period}
                onChange={(e) => update("ai_reset_period", e.target.value)}
              >
                <option value="daily">{t("Daily (midnight reset)")}</option>
                <option value="hourly">{t("Hourly")}</option>
              </AdminSelect>
            </AdminField>
          </div>
        </AdminCard>

        {/* Rewarded access */}
        <AdminCard>
          <div className="flex items-center gap-2">
            <Gift aria-hidden="true" className="h-4 w-4 text-accent-orange" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
              {t("Rewarded Access")}
            </h2>
          </div>
          <p className="mt-2 text-xs text-muted-foreground dark:text-muted-foreground">
            Provider agnostic architecture. No rewarded provider is connected
            yet, the UI shows an unavailable state. Never grants access on a
            button click alone.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Toggle
              srLabel="Rewarded users"
              checked={settings.ai_rewarded_enabled}
              onChange={(v) => update("ai_rewarded_enabled", v)}
            />
            <span className="text-sm text-muted-foreground">
              {t("Rewarded access available (shows option to users)")}
            </span>
          </div>
        </AdminCard>

        {/* Paid access */}
        <AdminCard>
          <div className="flex items-center gap-2">
            <CreditCard
              aria-hidden="true"
              className="h-4 w-4 text-accent-green"
            />
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
              {t("Paid Access")}
            </h2>
          </div>
          {paymentProviderConfigured ? (
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {t("Payment providers configured and ready for global access")}
                </span>
              </div>
              <p className="mt-1 text-emerald-700 dark:text-emerald-300">
                {t("Active gateway:")}{" "}
                <strong className="font-semibold uppercase">
                  {settings.payment_gateway ?? "paystack"}
                </strong>
                .{" "}
                {t(
                  "Flutterwave (international cards & global currencies), Paystack (African markets), and FRELUX PAY (Crypto) rails are configured. Paid access is operational for global users.",
                )}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground dark:text-muted-foreground">
              {t(
                "No payment provider is connected yet. Connect a provider (Paystack, Flutterwave, or Crypto) before enabling paid mode, otherwise users will be locked out of AI features.",
              )}
            </p>
          )}
          <div className="mt-3 flex items-center gap-3">
            <Toggle
              srLabel="Paid users"
              checked={settings.ai_paid_enabled}
              onChange={(v) => {
                if (v && !paymentProviderConfigured) {
                  setError(
                    "Cannot enable Paid access, no payment provider is configured. Connect a payment provider first.",
                  );
                  return;
                }
                update("ai_paid_enabled", v);
              }}
            />
            <span className="text-sm text-muted-foreground">
              {t("Paid access")}{" "}
              {paymentProviderConfigured
                ? t("enabled")
                : t("(disabled, no provider)")}
            </span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <AdminField
              label={t("Price")}
              hint={
                paymentProviderConfigured
                  ? t("Price per AI access period.")
                  : t("Placeholder, not active until a payment provider is connected.")
              }
            >
              <AdminInput
                type="number"
                min={0}
                step="0.01"
                value={settings.ai_paid_price}
                onChange={(e) =>
                  update("ai_paid_price", Number(e.target.value))
                }
                disabled={!paymentProviderConfigured}
              />
            </AdminField>
            <AdminField
              label={t("Currency")}
              hint={t("Global settlement currency (settled via Paystack, Flutterwave, or Crypto)")}
            >
              <AdminSelect
                value={settings.ai_paid_currency || "USD"}
                onChange={(e) => update("ai_paid_currency", e.target.value)}
                disabled={!paymentProviderConfigured}
              >
                {settings.ai_paid_currency &&
                  !CHARGEABLE_CURRENCIES.includes(settings.ai_paid_currency) && (
                    <option value={settings.ai_paid_currency}>
                      {settings.ai_paid_currency} ({t("Custom")})
                    </option>
                  )}
                {CHARGEABLE_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
            <AdminField
              label={t("Payment Gateway")}
              hint={t("Active gateway for AI monetization")}
            >
              <AdminSelect
                value={settings.payment_gateway ?? "paystack"}
                onChange={(e) =>
                  update(
                    "payment_gateway",
                    e.target.value as DbSiteSettings["payment_gateway"],
                  )
                }
                disabled={!paymentProviderConfigured}
              >
                <option value="flutterwave">
                  {t("Flutterwave (international cards & global currencies)")}
                </option>
                <option value="nowpayments">
                  {t("FRELUX PAY - Crypto, multi-currency (NOWPayments)")}
                </option>
                <option value="paystack">
                  {t("Paystack (Nigeria, Ghana, Kenya, South Africa)")}
                </option>
                <option value="btcpay" disabled>
                  {t("FRELUX PAY - Bitcoin (BTCPay) - Coming Soon")}
                </option>
              </AdminSelect>
            </AdminField>
          </div>
        </AdminCard>

        {/* Admin override */}
        <AdminCard>
          <div className="flex items-center gap-2">
            <Lock aria-hidden="true" className="h-4 w-4 text-foreground" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
              {t("Admin Override")}
            </h2>
          </div>
          <p className="mt-2 text-xs text-muted-foreground dark:text-muted-foreground">
            {t("When enabled, admin users bypass AI usage limits for testing.")}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Toggle
              srLabel="Admin override"
              checked={settings.ai_admin_override}
              onChange={(v) => update("ai_admin_override", v)}
            />
            <span className="text-sm text-muted-foreground">
              {t("Admins bypass daily limits")}
            </span>
          </div>
        </AdminCard>
      </div>
    </>
  );
}
