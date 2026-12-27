import { useState } from "react";
import { CheckCircle2, Clock, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { formatExpiry, type RewardedAccess } from "@/lib/rewarded-access";
import type { NativePlatform } from "@/lib/native/platform";
import { watchAdMobRewardedAd } from "@/lib/native/admob-rewarded";

interface Props {
  access: RewardedAccess;
  platform: NativePlatform;
  userId: string | null;
  featureName: string;
  features: string[];
  children: React.ReactNode;
}

/**
 * The store app's watch-a-video unlock (AdMob). The tool opens only once
 * the server has AdMob's signed confirmation, then the gate re-reads access.
 */
export function NativeRewardedGate({ access, platform, userId, featureName, features, children }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; pending?: boolean } | null>(null);

  if (access.loading) {
    return (
      <div role="status" className="mt-6 rounded-xl border border-border bg-muted/50 py-6 text-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (access.isUnlocked) {
    return (
      <>
        {children}
        {access.expiresAt && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-accent-green/30 bg-accent-green/10 px-4 py-2 text-xs text-muted-foreground">
            <Clock aria-hidden="true" className="h-3.5 w-3.5 text-accent-green" />
            {formatExpiry(access.expiresAt)}
          </div>
        )}
      </>
    );
  }

  const disabled = access.config?.is_enabled === false;

  async function watch() {
    setBusy(true);
    setMessage(null);
    const result = await watchAdMobRewardedAd({
      toolKey: access.toolKey,
      clientHash: access.clientHash,
      userId,
      platform,
    });
    if (result.ok) {
      await access.refresh();
    } else if (!result.cancelled || result.error) {
      setMessage({ text: result.error, pending: result.pending });
    }
    setBusy(false);
  }

  async function checkAgain() {
    setBusy(true);
    await access.refresh();
    setBusy(false);
  }

  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-brand-purple/20 bg-gradient-to-br from-primary/5 to-transparent p-6 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
        <PlayCircle aria-hidden="true" className="h-6 w-6 text-brand-purple" />
      </div>
      <h3 className="mt-3 text-base font-bold text-foreground">{featureName}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        Watch one short video to use these features free until the end of the day.
      </p>
      <ul className="mx-auto mt-4 max-w-sm space-y-1.5 text-left">
        {features.map((f) => (
          <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-purple" />
            {f}
          </li>
        ))}
      </ul>
      <Button
        type="button"
        onClick={watch}
        disabled={busy || disabled}
        className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold"
      >
        <PlayCircle aria-hidden="true" className="h-4 w-4" />
        {busy ? "Loading video…" : "Watch a video to unlock"}
      </Button>
      {disabled && <p className="mt-2 text-xs text-muted-foreground">This feature is temporarily disabled.</p>}
      {message && (
        <div role={message.pending ? "status" : "alert"} className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          <p>{message.text}</p>
          {message.pending && (
            <button type="button" onClick={checkAgain} disabled={busy} className="mt-2 font-semibold text-brand-purple underline">
              Check again
            </button>
          )}
        </div>
      )}
    </div>
  );
}
