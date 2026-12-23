import { useEffect, useState } from "react";
import { fetchAdConfig } from "@/lib/ad-config";
import { displayAdsEnabled } from "@/lib/ad-network-formats";
import { canServeProviderAds, onConsentChange } from "@/lib/ad-consent";
import { adsAllowedForViewer } from "@/lib/ad-entitlement";
import { useAuth } from "@/lib/auth";

/**
 * Adsterra Direct Link / Smartlink unit - ported from Heartsyncx.
 *
 * A Direct Link is not a script: it is a plain URL from the Adsterra
 * dashboard ("Websites > Ad Units > Direct Link") that earns per click.
 * Rendered as a clearly labelled, rel=sponsored text link under the
 * site-wide footer ad slot; gated on the Adsterra provider being active,
 * the advertising consent category being granted, and a configured URL.
 * Never renders when unconfigured - no fake units.
 */
export default function AdsterraDirectLink() {
  const { isPaid, loading: authLoading } = useAuth();
  const [unit, setUnit] = useState<{ url: string; label: string } | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    return onConsentChange(() => setTick((t) => t + 1));
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAdConfig()
      .then(({ providers }) => {
        if (cancelled) return;
        const adsterra = providers.find(
          (p) => p.slug === "adsterra" && p.is_active,
        );
        if (!adsterra) {
          setUnit(null);
          return;
        }
        // Admin toggle parity: when "Display ads" is off for Adsterra the
        // provider may still serve rewarded flows, but visual units -
        // including this Direct Link - must not render.
        if (!displayAdsEnabled(adsterra)) {
          setUnit(null);
          return;
        }
        const creds = (adsterra.credentials ?? {}) as Record<string, unknown>;
        const url =
          typeof creds.direct_link_url === "string"
            ? creds.direct_link_url.trim()
            : "";
        const label =
          typeof creds.direct_link_label === "string" &&
          creds.direct_link_label.trim()
            ? creds.direct_link_label.trim()
            : "Sponsored: check out this offer";
        if (!url || !/^https:\/\//i.test(url)) {
          setUnit(null);
          return;
        }
        setUnit({ url, label });
      })
      .catch(() => setUnit(null));
    return () => {
      cancelled = true;
    };
  }, []);

  if (!adsAllowedForViewer({ isPaid, loading: authLoading })) return null;
  if (!unit) return null;
  // Respect both the third-party review switch and advertising consent.
  if (!canServeProviderAds("adsterra")) return null;

  return (
    <div
      className="flex justify-center py-1 select-none"
      data-ad-slot-family="direct_link"
      aria-label="Advertisement"
    >
      <a
        href={unit.url}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className="text-xs text-muted-foreground/70 underline underline-offset-2 hover:text-foreground transition-colors"
      >
        {unit.label}
      </a>
    </div>
  );
}
