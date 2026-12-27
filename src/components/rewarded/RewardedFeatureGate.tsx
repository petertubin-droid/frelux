import { isInstalledApp } from "@/lib/app-mode";
import { getNativePlatform } from "@/lib/native/platform";
import { NativeRewardedGate } from "./NativeRewardedGate";
import { Lock, CheckCircle2, Clock } from "lucide-react";
import { useRewardedAccess, formatExpiry } from "@/lib/rewarded-access";
import { RewardedAdModal } from "./RewardedAdModal";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";

interface Props {
  toolKey: string;
  featureName: string;
  features: string[];
  children: (access: ReturnType<typeof useRewardedAccess>) => React.ReactNode;
}

export function RewardedFeatureGate({
  toolKey,
  featureName,
  features,
  children,
}: Props) {
  const { t } = useLanguage();
  const access = useRewardedAccess(toolKey);
  const { isPaid, user } = useAuth();
  const nativePlatform = getNativePlatform();

  // Paid subscribers bypass the ad gate entirely.
  if (isPaid) return <>{children(access)}</>;

  // The store app shows AdMob rewarded videos (web ad networks are not
  // allowed there).
  if (nativePlatform) {
    return (
      <NativeRewardedGate
        access={access}
        platform={nativePlatform}
        userId={user?.id ?? null}
        featureName={featureName}
        features={features}
      >
        {children(access)}
      </NativeRewardedGate>
    );
  }

  // A home-screen install of the website shows no ads at all, so the tool is
  // simply open there.
  if (isInstalledApp()) return <>{children(access)}</>;

  if (access.loading) {
    return (
      <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-border bg-muted/50 py-6 text-sm text-muted-foreground dark:border-white/5 dark:bg-white/5 dark:text-muted-foreground">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-brand-purple dark:border-white/10 dark:border-t-brand-purple-lighter" />
        Loading…
      </div>
    );
  }

  if (access.error && !access.isUnlocked) {
    return (
      <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {access.error}
      </div>
    );
  }

  if (access.isUnlocked) {
    return (
      <>
        {children(access)}
        {access.expiresAt && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-accent-green/30 bg-accent-green/10 px-4 py-2 text-xs text-muted-foreground">
            <Clock
              aria-hidden="true"
              className="h-3.5 w-3.5 text-accent-green"
            />
            {formatExpiry(access.expiresAt)}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className="mt-6 overflow-hidden rounded-2xl border border-brand-purple/20 bg-gradient-to-br from-primary/5 to-transparent">
        <div className="p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Lock aria-hidden="true" className="h-6 w-6 text-brand-purple" />
          </div>
          <h3 className="mt-3 text-base font-bold text-foreground dark:text-primary-foreground">
            {featureName}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Unlock advanced features by watching a short ad. No subscriptions,
            no payments. Just one ad for full access until 11:59 PM today.
          </p>
          <div className="mx-auto mt-4 max-w-sm space-y-1.5 text-left">
            {features.map((f) => (
              <div
                key={f}
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                <CheckCircle2
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-brand-purple"
                />
                {f}
              </div>
            ))}
          </div>
          <Button
            variant="default"
            type="button"
            onClick={access.requestUnlock}
            disabled={
              !access.config?.is_enabled ||
              (!access.primaryProvider && !access.fallbackProvider)
            }
            className="mt-5 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <Lock aria-hidden="true" className="h-4 w-4" />
            {t("Watch Ad to Unlock Advanced Calculator")}
          </Button>
          {!access.config?.is_enabled && (
            <p className="mt-2 text-xs text-muted-foreground">
              {t("This feature is temporarily disabled.")}
            </p>
          )}
          {access.config?.is_enabled &&
            !access.primaryProvider &&
            !access.fallbackProvider && (
              <p className="mt-2 text-xs text-muted-foreground">
                No ad provider is configured yet. Coming soon!
              </p>
            )}
        </div>
      </div>
      {/* Issue #8 fix: Only show modal when actively requesting unlock, not when already unlocked */}
      {(access.showAdModal || access.adLoading) && (
        <RewardedAdModal
          access={access}
          featureName={featureName}
          features={features}
        />
      )}
    </>
  );
}
