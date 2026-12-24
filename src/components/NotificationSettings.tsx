import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  Loader2,
  Check,
  AlertTriangle,
  Send,
} from "lucide-react";
import {
  isPushSupported,
  getNotificationPermission,
  subscribeToPushDetailed,
  unsubscribeFromPush,
  hasPushSubscription,
  loadNotificationPreferences,
  saveNotificationPreferences,
  sendTestPushWithRepair,
  ensurePushKeyCurrent,
  DEFAULT_NOTIFICATION_PREFS,
  type NotificationPreferenceSettings,
} from "@/lib/push-notifications";
import { useAuth } from "@/lib/auth";
import { classNames } from "@/lib/utils";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";

const PREF_ITEMS: Array<{
  key: Exclude<keyof NotificationPreferenceSettings, "push_enabled">;
  label: string;
  description: string;
}> = [
  {
    key: "new_message_notify",
    label: "Pro Connect messages",
    description: "New replies from clients or professionals.",
  },
  {
    key: "price_update_notify",
    label: "Material price updates",
    description: "Price moves in your market and weekly summaries.",
  },
  {
    key: "feature_release_notify",
    label: "New feature releases",
    description: "New calculators, upgrades, and important site notices.",
  },
  {
    key: "workflow_notify",
    label: "Workflow updates",
    description: "Status changes on RFIs, submittals, and change orders.",
  },
];

export default function NotificationSettings() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [pushSupported, setPushSupported] = useState(false);
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferenceSettings>(
    DEFAULT_NOTIFICATION_PREFS,
  );
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [savingPref, setSavingPref] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const supported = isPushSupported();
    setPushSupported(supported);
    if (!supported) {
      setLoading(false);
      return;
    }
    setPermission(getNotificationPermission());
    let active = true;
    (async () => {
      // A device subscribed with an outdated key never receives anything;
      // move it onto the key the server signs with before reporting status.
      await ensurePushKeyCurrent().catch(() => false);
      const [has, loadedPrefs] = await Promise.all([
        hasPushSubscription(),
        user
          ? loadNotificationPreferences()
          : Promise.resolve(DEFAULT_NOTIFICATION_PREFS),
      ]);
      if (!active) return;
      setSubscribed(has);
      setPrefs(loadedPrefs);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  async function handleToggle() {
    if (!user) return;
    setActionLoading(true);
    setMessage(null);

    try {
      if (subscribed) {
        const ok = await unsubscribeFromPush();
        if (ok) {
          setSubscribed(false);
          setMessage({
            type: "success",
            text: "Push notifications disabled on this device.",
          });
        } else {
          setMessage({
            type: "error",
            text: "Failed to disable notifications. Try again.",
          });
        }
      } else {
        const result = await subscribeToPushDetailed();
        if (result.ok) {
          setSubscribed(true);
          setPermission("granted");
          const next = { ...prefs, push_enabled: true };
          setPrefs(next);
          await saveNotificationPreferences(next);
          setMessage({
            type: "success",
            text: "Push notifications enabled! You'll get message, price, and release alerts even when the site is closed.",
          });
        } else {
          setPermission(getNotificationPermission());
          setMessage({ type: "error", text: result.message });
        }
      }
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePrefToggle(
    key: Exclude<keyof NotificationPreferenceSettings, "push_enabled">,
  ) {
    if (!user) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSavingPref(key);
    setMessage(null);
    try {
      const ok = await saveNotificationPreferences(next);
      if (!ok) {
        setPrefs(prefs);
        setMessage({
          type: "error",
          text: "Could not save notification preference. Please try again.",
        });
      }
    } finally {
      setSavingPref(null);
    }
  }

  async function handleSendTest() {
    if (!user) return;
    setTesting(true);
    setMessage(null);
    try {
      const res = await sendTestPushWithRepair();
      if (res.ok) {
        setSubscribed(true);
        setMessage({
          type: "success",
          text: `Test notification sent to ${res.sent} active ${res.sent === 1 ? "device" : "devices"}.${res.repaired ? " This device's subscription was refreshed first." : ""}`,
        });
      } else if (res.reason === "not_configured") {
        setMessage({
          type: "error",
          text: "Server Web Push keys are not configured yet. Ask an admin to add them in Integration Center.",
        });
      } else if (res.reason === "no_subscriptions") {
        setMessage({
          type: "error",
          text: "This device isn't registered for push yet. Tap Disable, then Enable, and try the test again.",
        });
      } else if (res.reason === "rejected") {
        setMessage({
          type: "error",
          text: "The browser's push service refused the test even after refreshing this device. Check that notifications are allowed for this site in your browser and phone settings, then tap Disable and Enable.",
        });
      } else {
        setMessage({
          type: "error",
          text: "Could not reach the notification service. Check your connection and try again.",
        });
      }
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 dark:border-white/5 dark:bg-card">
        <Loader2
          aria-hidden="true"
          className="h-5 w-5 animate-spin text-muted-foreground"
        />
        <span className="text-sm text-muted-foreground">
          Checking notification settings…
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 dark:border-white/5 dark:bg-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={classNames(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
              subscribed
                ? "bg-primary/10 text-brand-purple dark:text-brand-purple-lighter"
                : "bg-muted text-muted-foreground dark:bg-white/5",
            )}
          >
            {subscribed ? (
              <Bell aria-hidden="true" className="h-5 w-5" />
            ) : (
              <BellOff aria-hidden="true" className="h-5 w-5" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground dark:text-primary-foreground">
              {t("Push Notifications")}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground dark:text-muted-foreground">
              {pushSupported
                ? subscribed
                  ? "Enabled on this device for messages, price moves, and new releases — even when the site is closed."
                  : "Get instant alerts for Pro Connect messages, material price updates, and new features."
                : "Push notifications aren't supported in this browser."}
            </p>
          </div>
        </div>

        {pushSupported && user && (
          <div className="flex shrink-0 items-center gap-2">
            {subscribed && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSendTest}
                disabled={testing || actionLoading}
                className="gap-1.5 text-xs"
              >
                {testing ? (
                  <Loader2
                    aria-hidden="true"
                    className="h-3.5 w-3.5 animate-spin"
                  />
                ) : (
                  <Send aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                Test
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={handleToggle}
              disabled={actionLoading}
              className={classNames(
                "rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50",
                subscribed
                  ? "border border-border text-muted-foreground hover:bg-muted/50 dark:border-white/10 dark:text-muted-foreground/80 dark:hover:bg-white/5"
                  : "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              {actionLoading ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : subscribed ? (
                "Disable"
              ) : (
                "Enable"
              )}
            </Button>
          </div>
        )}
      </div>

      {user && (
        <div className="mt-4 border-t border-border pt-4 dark:border-white/10">
          <p className="text-xs font-medium text-foreground">
            {t("Alert categories")}
          </p>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
            {PREF_ITEMS.map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 p-2.5 text-xs transition hover:bg-muted/40 dark:border-white/10"
              >
                <input
                  type="checkbox"
                  checked={prefs[item.key]}
                  disabled={savingPref === item.key}
                  onChange={() => handlePrefToggle(item.key)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-primary"
                />
                <span className="min-w-0">
                  <span className="block font-medium text-foreground">
                    {t(item.label)}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {t(item.description)}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {pushSupported && permission === "denied" && (
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <p>
            Notifications are blocked in your browser settings. To enable, go to
            site settings and allow notifications for this website.
          </p>
        </div>
      )}

      {message && (
        <div
          className={classNames(
            "mt-4 flex items-start gap-2 rounded-lg p-3 text-xs",
            message.type === "success"
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
              : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",
          )}
        >
          {message.type === "success" ? (
            <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0"
            />
          )}
          <p>{message.text}</p>
        </div>
      )}
    </div>
  );
}
