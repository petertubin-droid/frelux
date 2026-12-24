/**
 * OfferwallAd, Responsive Offerwall.ad iframe component.
 *
 * Only renders after authentication has been confirmed.
 * Uses the authenticated user's stable Supabase Auth UUID as the
 * Offerwall visitor ID (uid parameter).
 *
 * Credits are NEVER awarded by this component. The Offerwall.ad
 * provider sends a server-to-server postback when a user completes
 * an offer. The rewarded-postback edge function validates and
 * awards credits through the award_offerwall_credits RPC.
 */

import { useState, useRef, useCallback, useEffect } from "react";
import {
  Loader2,
  AlertCircle,
  ArrowLeft,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";

interface OfferwallAdProps {
  /** The authenticated user's stable Supabase Auth UUID */
  userId: string;
  /** Called when the user wants to go back to the rewards area */
  onBack?: () => void;
}

// Fallback wall URL, used when no offerwall_ad provider is configured in the DB
const FALLBACK_WALL_URL =
  "https://offerwall.ad/wall/1b50ede6cf94ed6dbeedb6274efc2b6d";

/**
 * Adds the member's id to the wall URL. A saved wall URL that already has a
 * query string used to become `...?a=1?uid=...`, which the wall reads as no
 * uid at all; a bad saved URL falls back to the default wall.
 */
export function buildOfferwallUrl(
  wallUrl: string | null | undefined,
  userId: string,
): string {
  let url: URL;
  try {
    url = new URL(wallUrl || FALLBACK_WALL_URL);
    if (url.protocol !== "https:") throw new Error("not https");
  } catch {
    url = new URL(FALLBACK_WALL_URL);
  }
  url.searchParams.set("uid", userId);
  return url.toString();
}

export function OfferwallAd({ userId, onBack }: OfferwallAdProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [offerwallUrl, setOfferwallUrl] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Fetch the offerwall URL from the ad_providers table (offerwall_ad slug).
  // Falls back to the hardcoded URL if no DB config exists.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { getSupabase } = await import("@/lib/supabase-lazy");
        const supabase = await getSupabase();
        const { data } = await supabase
          .from("ad_providers_public")
          .select("credentials")
          .eq("slug", "offerwall_ad")
          .eq("is_active", true)
          .maybeSingle();

        if (!cancelled) {
          setOfferwallUrl(
            buildOfferwallUrl(data?.credentials?.wall_url, userId),
          );
        }
      } catch {
        if (!cancelled) setOfferwallUrl(buildOfferwallUrl(null, userId));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const handleLoad = useCallback(() => {
    setLoading(false);
  }, []);

  const handleError = useCallback(() => {
    setLoading(false);
    setError(true);
  }, []);

  const handleRetry = useCallback(() => {
    setError(false);
    setLoading(true);
    // Force iframe reload by toggling src
    if (iframeRef.current) {
      const src = iframeRef.current.src;
      iframeRef.current.src = "";
      requestAnimationFrame(() => {
        if (iframeRef.current) iframeRef.current.src = src;
      });
    }
  }, []);

  return (
    <div className="w-full">
      {/* Header bar */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <ExternalLink className="h-4 w-4 text-brand-purple" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              Complete Offers: Earn FRELUX Credits
            </h3>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground">
              Complete available offers to earn FRELUX Credits. Rewards vary by
              offer.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {offerwallUrl && (
            <a
              href={offerwallUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-brand-purple transition-colors hover:bg-primary/10"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t("Open offers in a new tab")}
            </a>
          )}
          {onBack && (
            <Button
              variant="ghost"
              type="button"
              onClick={onBack}
              className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-card-foreground dark:hover:bg-white/10 dark:hover:text-primary-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("Back to Rewards")}
            </Button>
          )}
        </div>
      </div>

      {/* Iframe container, responsive, no horizontal scroll */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card dark:border-white/10 dark:bg-card">
        {/* Loading overlay, absolutely positioned so it doesn't affect layout */}
        {loading && !error && (
          <div className="absolute inset-0 z-10 flex min-h-[500px] flex-col items-center justify-center gap-3 p-8 bg-card dark:bg-card">
            <Loader2 className="h-8 w-8 animate-spin text-brand-purple" />
            <p className="text-sm font-medium text-muted-foreground dark:text-muted-foreground">
              Loading offerwall…
            </p>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground">
              {t("This may take a few seconds.")}
            </p>
          </div>
        )}

        {/* Error state, replaces the iframe entirely */}
        {error ? (
          <div className="flex min-h-[500px] flex-col items-center justify-center gap-4 p-8">
            <AlertCircle className="h-10 w-10 text-red-400" />
            <div className="text-center">
              <p className="text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
                {t("Unable to load the offerwall")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
                {t("This might be a temporary issue. Please try again.")}
              </p>
            </div>
            <Button
              variant="default"
              type="button"
              onClick={handleRetry}
              className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors hover:bg-primary/90"
            >
              <RefreshCw className="h-4 w-4" />
              {t("Retry")}
            </Button>
          </div>
        ) : (
          /* The actual Offerwall iframe */
          <iframe
            ref={iframeRef}
            src={offerwallUrl ?? undefined}
            title={t("Frelux Offerwall: Earn Credits")}
            className="block w-full border-0"
            style={{
              height: "70vh",
              minHeight: "500px",
              maxHeight: "900px",
              maxWidth: "100%",
            }}
            allow="clipboard-write"
            onLoad={handleLoad}
            onError={handleError}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          />
        )}
      </div>

      {/* The wall's provider decides which sites may show it inside a page.
          When this site is not on its list the browser shows an empty or
          refused panel and gives the page no way to tell, so the new-tab
          link is always offered. */}
      {offerwallUrl && (
        <p className="mt-3 text-xs text-muted-foreground">
          {t("Offers not showing?")}{" "}
          <a
            href={offerwallUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand-purple underline underline-offset-2"
          >
            {t("Open them in a new tab")}
          </a>
          . {t("Credits still go to your account.")}
        </p>
      )}

      {/* Info footer */}
      <div className="mt-3 flex items-start gap-2 rounded-lg bg-muted/50 p-3 dark:bg-white/5">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <p className="text-xs text-muted-foreground dark:text-muted-foreground">
          Credits are awarded automatically after you complete an offer. The
          offerwall provider confirms completion securely. You don&apos;t need
          to do anything extra. Your FRELUX Credit balance will update once the
          offer is verified.
        </p>
      </div>
    </div>
  );
}
