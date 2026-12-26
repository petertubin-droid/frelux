import { useEffect, useState, useRef, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { isInstalledApp } from "@/lib/app-mode";
import {
  canServeProviderAds,
  onConsentChange,
  shouldRequestNonPersonalizedAds,
} from "@/lib/ad-consent";
import { MONETAG_TAG_URL, MONETAG_TAG_DOMAIN } from "@/lib/ad-network-formats";
import {
  fetchAdConfig,
  getProvidersForPlacement,
  getAdUnitId,
  getProviderDefaultDisplayUnit,
  shouldDisplayPlacement,
  logAdEvent,
} from "@/lib/ad-config";
import {
  getMonetagDisplayZone,
  getMonetagNativeZone,
} from "@/lib/monetag-rewarded";
import {
  getAdsterraNativeBannerKey,
  getAdsterraNativeBannerSitewide,
} from "@/lib/ad-network-formats";
import { adDebug, instrumentScript } from "@/lib/ad-diagnostics";
import { getSupabase } from "@/lib/supabase-lazy";
import type { DbAdProvider, DbAdPlacement } from "@/types/database";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
    _bsa?: { reload: (el: HTMLElement | null) => void };
  }
}

/**
 * Provider-agnostic ad slot. Reads placement + provider config from the database.
 * Supports fallback chains, if the primary provider has no ad unit configured
 * for this placement, the next provider in the chain is tried.
 *
 * Supported providers:
 * - Google AdSense: <ins class="adsbygoogle"> + push()
 * - Google Ad Manager: GPT container
 * - Media.net: <ins class="adsbygoogle" data-ad-client="cid"> (uses adsbygoogle shim)
 * - Adsterra: script-based ad zone
 * - BuySellAds: _bsa container
 * - Taboola: recommendation widget container
 * - Outbrain: OUTBRAIN container
 * - PropellerAds: script-based zone
 * - Rewarded providers (AdGate, OfferToro, etc.): offerwall iframe containers
 *
 * Ads are never fake, nothing is shown until a real provider + ad unit is configured.
 *
 * Every rendered ad is wrapped in an "Advertisement" label container per Google
 * AdSense placement policies (ads must be clearly distinguishable from content).
 * Pass `hideLabel` only when the caller already provides its own label.
 */

interface ResolvedAd {
  provider: DbAdProvider;
  adUnitId: string;
  placement: DbAdPlacement;
}

// Adsterra helpers (pure functions + per-page density state) live in
// ./adsterra so this file only exports components (react-refresh).
import {
  adsterraInjector,
  extractAdsterraZoneKey,
  reserveAdsterraSlot,
  reserveAdsterraNativeSlot,
} from "./adsterra";

/**
 * Whether a provider's VISUAL display ads are enabled.
 * Admin toggle (Admin → Ads → "Display ads"): when off, the provider stays
 * active for rewarded flows and its impressions keep being logged, but no
 * ad scripts are injected and nothing is rendered visually. Useful for
 * hiding intrusive display networks (e.g. Monetag) while awaiting
 * AdSense approval without losing the provider configuration.
 * Defaults to enabled, only an explicit `false` in settings disables it.
 */
function isDisplayAdsEnabled(provider: DbAdProvider): boolean {
  return provider.settings?.display_ads_enabled !== false;
}

// ============================================================
// Page-level ad density ceiling (owner directive 2026-10-29)
// Long pages (home, learn articles) may show 3 units; every other page 2.
// Enforced here, at the single component every slot goes through, so a page
// that composes several sections cannot exceed the ceiling by accident - the
// failure mode that produced four stacked empty "Advertisement" labels on
// the painting calculator. First slots in DOM order win; later ones mount
// nothing at all.
// ============================================================
const SHORT_PAGE_AD_CAP = 2;
const LONG_PAGE_AD_CAP = 3;
const pageAdCounts = new Map<string, number>();

function adPageKey(): string {
  if (typeof window === "undefined") return "__prerender__";
  const path = window.location.pathname.replace(/\/+$/, "");
  return path === "" ? "/" : path;
}

function adPageCap(key: string): number {
  return key === "/" || key.startsWith("/learn/")
    ? LONG_PAGE_AD_CAP
    : SHORT_PAGE_AD_CAP;
}

/** Test helper: forget per-page counts between renders. */
export function __resetAdPageCounts(): void {
  pageAdCounts.clear();
}

export default function AdSlot({
  slotKey,
  className,
  format = "auto",
  hideLabel = false,
  providerId,
  providerSlug,
  label,
}: {
  slotKey: string;
  className?: string;
  format?: string;
  /** Skip the built-in "Advertisement" label (caller provides their own). */
  hideLabel?: boolean;
  /** Optional: filter to a specific provider by ID. If omitted, uses the full fallback chain. */
  providerId?: string;
  /**
   * Optional: lock the slot to a single provider by slug (e.g. "google_adsense").
   * Slots created with this never fall back to other providers.
   */
  providerSlug?: string;
  /** Optional: override the visible label text (default "Advertisement"). */
  label?: string;
}) {
  const { isPaid } = useAuth();

  const [resolved, setResolved] = useState<ResolvedAd | null | "none">(null);
  const loggedRef = useRef(false);
  const pushRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  // Wraps the whole rendered ad unit. The no-fill watcher queries the
  // AdSense <ins> through this ref: the ins has no ref of its own and
  // containerRef is only attached to SDK-style provider containers.
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Dedup impressions within the same page session to avoid
  // re-mount double-counting when navigating between pages
  function hasLoggedImpressionThisSession(key: string): boolean {
    try {
      const seen = sessionStorage.getItem("frelux_ad_impression_" + key);
      if (seen) return true;
      sessionStorage.setItem("frelux_ad_impression_" + key, "1");
      return false;
    } catch {
      return false; // sessionStorage may be unavailable (private mode)
    }
  }

  // Consent changes re-resolve the slot. AdSense serves non-personalised
  // before any choice; other networks wait for advertising consent
  // (canServeProviderAds decides per provider).
  const [consentTick, setConsentTick] = useState(0);
  // No-fill backfill: when a publisher-only AdSense unit renders and
  // Google marks it unfilled, the slot re-resolves without AdSense so a
  // configured fallback network can fill it. Only used for OPEN chains:
  // providerSlug/providerId-locked slots never cascade (owner directive).
  const [excludeAdsense, setExcludeAdsense] = useState(false);
  // Pub-only AdSense unit that Google marked unfilled on a LOCKED slot:
  // the chain never cascades away (owner directive 2026-10-10), but an
  // empty labeled box must not sit on the page either (owner-reported
  // 2026-10-27: the sticky bottom bar appeared with no ad inside). The
  // wrapper collapses to display:none until Google actually serves.
  const [adsenseUnfilled, setAdsenseUnfilled] = useState(false);
  /**
   * Real fill, measured on the DOM. An empty slot must never show an
   * "Advertisement" label or a bordered box (owner report 2026-10-29: stacked
   * empty labels looked broken). The ad container stays mounted so networks
   * can still fill it; only the label and chrome wait for evidence of a
   * creative with actual height.
   */
  const [filled, setFilled] = useState(false);
  // Claim a slot budget for this page. Lazy init runs once per mount; the
  // cleanup releases it so remounts (navigation, tests) are not penalised.
  const [admitted] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const key = adPageKey();
    const used = pageAdCounts.get(key) ?? 0;
    if (used >= adPageCap(key)) return false;
    pageAdCounts.set(key, used + 1);
    return true;
  });

  useEffect(() => {
    if (!admitted) return;
    const key = adPageKey();
    return () => {
      const used = pageAdCounts.get(key) ?? 1;
      pageAdCounts.set(key, Math.max(0, used - 1));
    };
  }, [admitted]);
  useEffect(() => {
    return onConsentChange(() => setConsentTick((t) => t + 1));
  }, []);

  // Watch the mounted slot for a real creative. AdSense marks fill on
  // data-ad-status; script networks inject an iframe/img into the container.
  useEffect(() => {
    setFilled(false);
    let stop = false;
    const deadline = Date.now() + 10000;
    const tick = () => {
      if (stop) return;
      const root = wrapperRef.current;
      if (root) {
        const ins = root.querySelector("ins.adsbygoogle");
        const status = ins?.getAttribute("data-ad-status");
        if (status === "filled") {
          // AdSense can report "filled" while rendering nothing (blocked or
          // collapsed ad). An empty label strip above blank space is exactly
          // what the owner reported, so require real rendered height too.
          const insBox = ins!.getBoundingClientRect();
          const real = insBox.height > 40 && insBox.width > 100;
          setFilled(real);
        }
        if (status === "unfilled") {
          setFilled(false);
          return;
        }
        {
          // Deliberately excludes <ins.adsbygoogle>: AdSense reserves height on
          // an unfilled ins, so its box is not evidence of a creative.
          const media = root.querySelector(
            "iframe, img, video, canvas",
          ) as HTMLElement | null;
          const box = media?.getBoundingClientRect();
          // A creative must actually occupy space in both directions; a
          // tracking pixel or a collapsed frame is not an ad.
          const real = !!box && box.height > 40 && box.width > 100;
          setFilled(real);
        }
      }
      if (Date.now() > deadline) return;
      timer = window.setTimeout(tick, 500);
    };
    let timer = window.setTimeout(tick, 300);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [slotKey, resolved]);

  useEffect(() => {
    let cancelled = false;
    // Paid subscribers never see ads, resolve to "none" without fetching
    // config or logging impressions.
    if (isPaid || isInstalledApp()) {
      setResolved("none");
      return;
    }
    fetchAdConfig()
      .then(({ providers, placements }) => {
        if (cancelled) return;
        const placement = placements.find((p) => p.placement_key === slotKey);
        if (!placement || !placement.is_active) {
          setResolved("none");
          return;
        }
        if (!shouldDisplayPlacement(placement)) {
          setResolved("none");
          return;
        }

        const chain = getProvidersForPlacement(slotKey, providers, placements);
        // If a specific providerId is requested, filter to just that one.
        // If providerSlug is given, lock the slot to that single provider —
        // dedicated slots (e.g. AdSense-only) never fall back to others.
        const providerChain = chain.filter((p) => {
          if (providerId && p.id !== providerId) return false;
          if (providerSlug && p.slug !== providerSlug) return false;
          if (excludeAdsense && p.slug === "google_adsense") return false;
          return true;
        });
        // Display-disabled providers never claim a slot. Filtering here
        // (instead of only hiding the resolved slot at render time) keeps
        // the fallback chain intact: when a higher-priority provider is
        // toggled off, the next enabled provider fills the slot instead of
        // it resolving to a hidden reserved zone. This also stops
        // impression events from being logged for ads that never render.
        const targetChain = providerChain.filter(
          (p) => isDisplayAdsEnabled(p) && canServeProviderAds(p.slug),
        );

        // Simultaneous multi-provider serving across the page:
        // When multiple providers are active, distribute candidate priority
        // so different slots on the page lead with different providers
        // (Google AdSense, Adsterra, Monetag) at the same time simultaneously.
        const isTestSlot =
          slotKey === "test-slot" || slotKey.startsWith("slot-");
        let chainToUse = targetChain;
        if (
          !isTestSlot &&
          !providerId &&
          !providerSlug &&
          targetChain.length > 1
        ) {
          const isNative =
            format === "native" ||
            placement.placement_type === "native" ||
            slotKey.includes("native");
          if (isNative) {
            const nativeCapable = targetChain.filter((p) => {
              const creds = (p.credentials ?? {}) as Record<string, unknown>;
              if (p.slug === "adsterra")
                return Boolean(creds.native_banner_key);
              if (p.slug === "monetag")
                return Boolean(creds.native_banner_zone_id || creds.zone_id);
              if (p.slug === "google_adsense")
                return Boolean(creds.publisher_id);
              return false;
            });
            if (nativeCapable.length > 1) {
              let hash = 0;
              for (let i = 0; i < slotKey.length; i++)
                hash = (hash << 5) - hash + slotKey.charCodeAt(i);
              const offset = Math.abs(hash) % nativeCapable.length;
              const rotated = [
                ...nativeCapable.slice(offset),
                ...nativeCapable.slice(0, offset),
              ];
              const others = targetChain.filter(
                (p) => !nativeCapable.includes(p),
              );
              chainToUse = [...rotated, ...others];
            }
          } else {
            let hash = 0;
            for (let i = 0; i < slotKey.length; i++)
              hash = (hash << 5) - hash + slotKey.charCodeAt(i);
            const offset = Math.abs(hash) % targetChain.length;
            chainToUse = [
              ...targetChain.slice(offset),
              ...targetChain.slice(0, offset),
            ];
          }
        }

        // Providers that use global credentials (not per-placement ad unit IDs).
        // They can render on any placement as long as their credentials are set.
        const GLOBAL_CREDENTIAL_PROVIDERS = [
          "monetag",
          "adsterra",
          "ezoic",
          "snigel",
          "monumetric",
          "carbon_ads",
          "ethical_ads",
          "amazon_publisher",
          "yllix",
          "revcontent",
        ];

        // ── Pass 1: Per-unit providers (AdSense, Media.net, ...) ──
        // Per-placement mapping wins, but mapping is OPTIONAL (owner
        // directive 2026-10-08): when FRELUX pastes a default display
        // unit into the provider (e.g. one AdSense unit ID), every
        // unmapped display-capable slot fills from it automatically.
        // Rewarded/interstitial placements never take a display unit.
        for (const provider of chainToUse) {
          if (GLOBAL_CREDENTIAL_PROVIDERS.includes(provider.slug)) continue;
          const isRewardedOrInterstitial =
            placement.placement_type === "rewarded" ||
            placement.placement_type === "interstitial";
          const rawUnit =
            getAdUnitId(placement, provider.id) ??
            (isRewardedOrInterstitial
              ? null
              : getProviderDefaultDisplayUnit(provider));
          const adUnitId =
            provider.slug === "adsterra"
              ? extractAdsterraZoneKey(rawUnit)
              : rawUnit;
          if (adUnitId) {
            setResolved({ provider, adUnitId, placement });
            if (
              !loggedRef.current &&
              !hasLoggedImpressionThisSession(
                slotKey + (providerId ?? "") + (providerSlug ?? ""),
              )
            ) {
              loggedRef.current = true;
              logAdEvent({
                event_type: "impression",
                provider_id: provider.id,
                placement_key: slotKey,
                revenue_estimated: 0,
              });
            }
            return;
          }
        }

        // ── Pass 2: Global credential providers ──
        // Only reached when no per-placement provider resolved. This
        // ensures Monetag (site-wide tag) doesn't block AdSense or other
        // specifically-configured providers from rendering.
        // For global providers that also have a per-placement ad unit ID
        // configured, use that ID, it allows dedicated zones per placement.
        for (const provider of chainToUse) {
          if (!GLOBAL_CREDENTIAL_PROVIDERS.includes(provider.slug)) continue;
          const hasCreds = Object.values(provider.credentials ?? {}).some(
            (v) => typeof v === "string" && v.length > 0,
          );
          if (!hasCreds) continue;
          // Adsterra density cap, at most 3 banner renders per page. When
          // the cap is hit, later slots skip Adsterra entirely and fall
          // through to the next provider in the chain (e.g. Monetag), so
          // slots never render empty while another provider could fill them.
          if (provider.slug === "adsterra" && !reserveAdsterraSlot()) continue;

          // Check if this placement has a specific ad unit for this provider
          let perPlacementUnitId =
            provider.slug === "adsterra"
              ? extractAdsterraZoneKey(getAdUnitId(placement, provider.id))
              : getAdUnitId(placement, provider.id);
          // Site-wide Native Banner mode: the Layout container owns the
          // Native Banner zone. Never resolve that zone into an in-slot
          // render (duplicate container-<key> IDs, double fill). NATIVE
          // placements skip Adsterra entirely so the next provider in the
          // chain can try. NON-native placements whose per-placement unit
          // happens to be the native zone key (e.g. an in_article slot the
          // admin mapped to the native zone) stay with Adsterra: clear the
          // per-placement unit so the slot falls through to the provider's
          // banner zone and renders a real banner. Skipping Adsterra here
          // used to hand the slot to Monetag's fallback container, which
          // renders nothing in-slot (verified live: the slot sat as an
          // empty 32px labeled box while the banner zone could fill it).
          if (
            provider.slug === "adsterra" &&
            perPlacementUnitId &&
            perPlacementUnitId === getAdsterraNativeBannerKey(provider) &&
            getAdsterraNativeBannerSitewide(provider)
          ) {
            if (placement.placement_type === "native") continue;
            perPlacementUnitId = "";
          }
          if (perPlacementUnitId) {
            // The Adsterra Native Banner zone has ONE fillable container per
            // page (see reserveAdsterraNativeSlot). A per-placement mapping
            // to the native key must respect the same reservation as the
            // global-key path: without this check, N slots mapped to the
            // native key each resolve it and render N labeled containers
            // for a single possible fill.
            if (
              provider.slug === "adsterra" &&
              perPlacementUnitId === getAdsterraNativeBannerKey(provider) &&
              !getAdsterraNativeBannerSitewide(provider) &&
              !reserveAdsterraNativeSlot(perPlacementUnitId)
            ) {
              perPlacementUnitId = "";
              continue;
            }
            // Has a per-placement zone, render with it
            setResolved({ provider, adUnitId: perPlacementUnitId, placement });
            if (
              !loggedRef.current &&
              !hasLoggedImpressionThisSession(
                slotKey + (providerId ?? "") + (providerSlug ?? ""),
              )
            ) {
              loggedRef.current = true;
              logAdEvent({
                event_type: "impression",
                provider_id: provider.id,
                placement_key: slotKey,
                revenue_estimated: 0,
              });
            }
            return;
          } else {
            // No per-placement zone, global tag handles display.
            // For Monetag specifically, don't render a container (the
            // global tag in Layout.tsx handles it). For other global
            // providers, resolve with empty adUnitId and let the render
            // code handle it.
            if (provider.slug === "monetag") {
              // Monetag site-wide tags are NOT injected (they hijack the
              // tab). In-page display works through a Monetag Native Banner
              // zone: when FRELUX configures one (Admin → Ads → Monetag
              // → "Native Banner Zone ID"), the slot renders an SDK
              // container the tag fills in-page. Without a native zone
              // there is nothing to render in-slot, resolve "none" and do
              // NOT log a placement-level impression (that would be a false
              // impression, no visible ad was shown in this slot).
              const nativeZone = getMonetagNativeZone(provider);
              // The MultiTag zone (credentials.zone_id) is NOT an in-content
              // display zone: injecting its SDK into a slot container renders
              // zero creative and leaves an empty "Advertisement" label
              // (verified live: seven fallback slots on a learn article each
              // rendered 32px of label and no ad). Only a Native Banner zone
              // that is DISTINCT from the MultiTag zone can fill a slot.
              const monetagMultiTagZone = String(
                ((provider.credentials ?? {}) as Record<string, unknown>)
                  .zone_id ?? "",
              ).trim();
              if (nativeZone && nativeZone !== monetagMultiTagZone) {
                setResolved({ provider, adUnitId: nativeZone, placement });
                if (
                  !loggedRef.current &&
                  !hasLoggedImpressionThisSession(
                    slotKey + (providerId ?? "") + (providerSlug ?? ""),
                  )
                ) {
                  loggedRef.current = true;
                  logAdEvent({
                    event_type: "impression",
                    provider_id: provider.id,
                    placement_key: slotKey,
                    revenue_estimated: 0,
                  });
                }
                return;
              }
              // No native zone: Monetag has nothing to render in this
              // slot, but the CHAIN is not done - continue so a later
              // provider (e.g. Adsterra) can still fill it. Resolving
              // "none" here used to cut the fallback chain short.
              continue;
            }
            // Adsterra native placements: when the placement is typed
            // "native" and the configured a Native Banner zone key,
            // resolve with that key so the slot renders Adsterra's native.js
            // unit instead of a fixed-size banner iframe.
            let resolvedUnitId = "";
            if (provider.slug === "adsterra") {
              const nativeKey = getAdsterraNativeBannerKey(provider);
              const isNative =
                format === "native" ||
                placement.placement_type === "native" ||
                slotKey.includes("native");
              if (
                nativeKey &&
                isNative &&
                // Site-wide native mode: Layout injects the single
                // site-wide container, so in-slot native placements
                // resolve nothing (prevents a double render).
                !getAdsterraNativeBannerSitewide(provider)
              ) {
                resolvedUnitId = nativeKey;
              }
              // The Native Banner zone key has exactly one fillable
              // container per page (see reserveAdsterraNativeSlot): every
              // "native" placement on the page resolves the SAME key, but
              // only the first can ever actually fill. Reserve it once and
              // send every later native slot to the next provider in the
              // chain instead of resolving a container that will never fill
              // (verified live: an article with ~9 native slots rendered 1
              // real ad and 8 empty "Advertisement" labels).
              if (
                resolvedUnitId &&
                !reserveAdsterraNativeSlot(resolvedUnitId)
              ) {
                resolvedUnitId = "";
                continue;
              }
              // No native resolution and no banner zone key: this
              // provider has nothing to show in this slot. Skip it
              // (fall through to the next provider in the chain)
              // instead of resolving an empty labeled box.
              if (!resolvedUnitId) {
                // In site-wide mode a native placement must NOT fall into
                // the banner-zone rescue: the fixed-size banner zone
                // (468x60) no-fills in a native slot, and the sitewide
                // container already renders the native zone. Fall through
                // to the next provider instead.
                if (
                  getAdsterraNativeBannerSitewide(provider) &&
                  placement.placement_type === "native"
                ) {
                  continue;
                }
                const creds = (provider.credentials ?? {}) as Record<
                  string,
                  unknown
                >;
                const bannerKey = extractAdsterraZoneKey(
                  typeof creds.key === "string" ? creds.key : "",
                );
                if (!bannerKey) continue;
              }
            }
            setResolved({ provider, adUnitId: resolvedUnitId, placement });
            if (
              !loggedRef.current &&
              !hasLoggedImpressionThisSession(
                slotKey + (providerId ?? "") + (providerSlug ?? ""),
              )
            ) {
              loggedRef.current = true;
              logAdEvent({
                event_type: "impression",
                provider_id: provider.id,
                placement_key: slotKey,
                revenue_estimated: 0,
              });
            }
            return;
          }
        }

        // ── Pass 3: Per-placement ad units for global credential providers ──
        // Already handled in Pass 2 above (global providers with per-placement
        // ad unit IDs are resolved there). This pass is kept as a safety net for
        // any edge case where a global provider has a per-placement ID but no
        // credentials configured.
        for (const provider of chainToUse) {
          if (!GLOBAL_CREDENTIAL_PROVIDERS.includes(provider.slug)) continue;
          if (provider.slug === "adsterra" && !reserveAdsterraSlot()) continue;
          const rawUnit = getAdUnitId(placement, provider.id);
          const adUnitId =
            provider.slug === "adsterra"
              ? extractAdsterraZoneKey(rawUnit)
              : rawUnit;
          // The Native Banner zone has ONE fillable container per page and,
          // in site-wide mode, is owned by the Layout container. Pass 3 is a
          // safety net and must not bypass the Pass 2 guards: without this
          // check a blocked native slot re-resolved the SAME native zone key
          // here and double-rendered it (found by the same-page native-slot
          // regression test once the banner cap stopped masking it).
          if (
            provider.slug === "adsterra" &&
            adUnitId &&
            adUnitId === getAdsterraNativeBannerKey(provider) &&
            (getAdsterraNativeBannerSitewide(provider) ||
              !reserveAdsterraNativeSlot(adUnitId))
          ) {
            continue;
          }
          if (adUnitId) {
            setResolved({ provider, adUnitId, placement });
            if (
              !loggedRef.current &&
              !hasLoggedImpressionThisSession(
                slotKey + (providerId ?? "") + (providerSlug ?? ""),
              )
            ) {
              loggedRef.current = true;
              logAdEvent({
                event_type: "impression",
                provider_id: provider.id,
                placement_key: slotKey,
                revenue_estimated: 0,
              });
            }
            return;
          }
        }

        // ── Pass 4: AdSense publisher-only fallback (LAST resort) ──
        // A publisher_id alone (no per-slot unit) lets AdSense serve
        // responsive auto ads, but it must never claim a slot ahead of a
        // provider that has a REAL configured unit/zone for it. While the
        // AdSense account is pending approval Google no-fills every
        // request: resolving pub-only first starved Adsterra/Monetag of
        // every mixed slot and displayed nothing (owner-reported 2026-10-27).
        // Slots locked with providerSlug/providerId keep their chain and
        // still resolve here; open chains only reach this pass when no
        // configured unit/zone anywhere in the chain could fill the slot.
        for (const provider of chainToUse) {
          if (provider.slug !== "google_adsense") continue;
          if (excludeAdsense) continue;
          if (
            placement.placement_type === "rewarded" ||
            placement.placement_type === "interstitial"
          )
            continue;
          const creds = (provider.credentials ?? {}) as Record<string, unknown>;
          const pubId =
            typeof creds.publisher_id === "string"
              ? creds.publisher_id.trim()
              : "";
          if (!pubId) continue;
          setResolved({ provider, adUnitId: "", placement });
          // Honest impressions: a pub-only unit has no ad unit ID, the
          // fill is NOT guaranteed. The impression is logged by the
          // unfilled-watcher effect once Google actually fills the unit,
          // never on a no-fill.
          return;
        }

        // Fallback: check legacy site_settings config for AdSense
        if (
          targetChain.length === 0 ||
          targetChain.some((p) => p.slug === "google_adsense")
        ) {
          fetchLegacyAdSense(slotKey)
            .then((legacy) => {
              if (cancelled) return;
              setResolved(legacy ?? "none");
            })
            .catch(() => {
              // Legacy config fetch failed (offline / flaky network): render
              // nothing rather than leaving the slot in its loading state.
              if (!cancelled) setResolved("none");
            });
        } else {
          setResolved("none");
        }
      })
      .catch(() => {
        // The ad settings read threw (offline, the database client failed to
        // load): render nothing instead of a slot stuck loading and an
        // unhandled rejection.
        if (!cancelled) setResolved("none");
      });
    return () => {
      cancelled = true;
    };
  }, [slotKey, providerId, providerSlug, isPaid, consentTick, excludeAdsense]);

  // Push to adsbygoogle after the <ins> element is in the DOM
  useEffect(() => {
    if (
      resolved &&
      resolved !== "none" &&
      !pushRef.current &&
      isDisplayAdsEnabled(resolved.provider)
    ) {
      const slug = resolved.provider.slug;
      // Google AdSense and Media.net both use the adsbygoogle push mechanism
      if (slug === "google_adsense" || slug === "media_net") {
        pushRef.current = true;
        try {
          const creds = (resolved.provider.credentials ?? {}) as Record<
            string,
            unknown
          >;
          // Heartsyncx pattern: without advertising consent the unit is
          // pushed with requestNonPersonalizedAds (Google NPA policy).
          (window.adsbygoogle = window.adsbygoogle || []).push(
            shouldRequestNonPersonalizedAds()
              ? {
                  google_ad_client: creds.publisher_id ?? "",
                  requestNonPersonalizedAds: 1,
                }
              : {},
          );
        } catch {
          // AdSense not loaded yet, script will handle it when ready
        }
      }
      // BuySellAds uses _bsa object
      if (slug === "buysellads") {
        pushRef.current = true;
        try {
          if (window._bsa) {
            window._bsa.reload(containerRef.current);
          }
        } catch {
          // BSA not loaded yet
        }
      }
    }
  }, [resolved]);

  // AdSense no-fill watcher (pub-only units): Google marks the <ins>
  // with data-ad-status="unfilled" when it cannot serve. On unfilled
  // (or a 6s zero-height stalemate), an open chain re-resolves without
  // AdSense so a configured fallback network can fill the slot, and the
  // deferred impression is logged only on an actual fill. Locked slots
  // (providerSlug/providerId) never cascade per the owner directive.
  useEffect(() => {
    if (!resolved || resolved === "none") return;
    const { provider, adUnitId, placement } = resolved;
    if (provider.slug !== "google_adsense" || adUnitId) return;
    // A fresh resolution resets any earlier unfilled collapse.
    setAdsenseUnfilled(false);
    if (
      placement.placement_type === "rewarded" ||
      placement.placement_type === "interstitial"
    )
      return;
    if (excludeAdsense) return;

    let cancelled = false;
    const logImpression = () => {
      if (cancelled || loggedRef.current) return;
      if (
        hasLoggedImpressionThisSession(
          slotKey + (providerId ?? "") + (providerSlug ?? ""),
        )
      )
        return;
      loggedRef.current = true;
      logAdEvent({
        event_type: "impression",
        provider_id: provider.id,
        placement_key: slotKey,
        revenue_estimated: 0,
      });
    };
    const cascade = () => {
      if (cancelled) return;
      if (providerSlug || providerId) {
        // Locked slot: never cascade away from AdSense (owner
        // directive 2026-10-10). Collapse the wrapper instead so the
        // slot (and the sticky bottom bar) hides honestly until Google
        // serves - no empty "Advertisement" strip (owner-reported
        // 2026-10-27).
        setAdsenseUnfilled(true);
        return;
      }
      setExcludeAdsense(true);
    };

    const startObserving = (ins: Element) => {
      const status = ins.getAttribute("data-ad-status");
      if (status === "unfilled") {
        cascade();
        return;
      }
      if (status && status !== "unfilled") {
        logImpression();
        return;
      }
      const observer = new MutationObserver(() => {
        const s = ins.getAttribute("data-ad-status");
        if (s === "unfilled") {
          observer.disconnect();
          cascade();
        } else if (s && s !== "unfilled") {
          observer.disconnect();
          logImpression();
        }
      });
      observer.observe(ins, {
        attributes: true,
        attributeFilter: ["data-ad-status"],
      });
      // Zero-height stalemate: no status and nothing rendered after 6s
      // means the network never answered, cascade honestly.
      window.setTimeout(() => {
        observer.disconnect();
        if (cancelled) return;
        const el = ins as HTMLElement;
        if (el.getAttribute("data-ad-status") === "unfilled") {
          cascade();
        } else if (el.getAttribute("data-ad-status")) {
          logImpression();
        } else if (el.clientHeight === 0) {
          cascade();
        } else {
          logImpression();
        }
      }, 6000);
    };

    const findIns = () =>
      wrapperRef.current?.querySelector("ins.adsbygoogle") ?? null;

    // The ins mounts with the render; poll briefly for it to appear.
    let tries = 0;
    const poll = window.setInterval(() => {
      const ins = findIns();
      if (ins) {
        window.clearInterval(poll);
        startObserving(ins);
      } else if (++tries > 20) {
        window.clearInterval(poll);
      }
    }, 100);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [resolved, excludeAdsense, providerSlug, providerId, slotKey]);

  // Inject provider-specific scripts when provider is resolved.
  // Skipped entirely when FRELUX has turned the provider's visual
  // display ads off, no third-party ad scripts load in that case.
  useEffect(() => {
    if (!resolved || resolved === "none") return;
    const { provider } = resolved;
    if (!isDisplayAdsEnabled(provider)) return;
    const creds = provider.credentials ?? {};

    switch (provider.slug) {
      case "google_adsense": {
        if (!creds.publisher_id) break;
        if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
          const s = document.createElement("script");
          s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(creds.publisher_id)}`;
          s.async = true;
          s.setAttribute("crossorigin", "anonymous");
          document.head.appendChild(s);
        }
        break;
      }
      case "media_net": {
        if (!creds.cid) break;
        if (!document.querySelector('script[src*="contextual.media.net"]')) {
          const s = document.createElement("script");
          s.src = `https://contextual.media.net/dmedianet.js?cid=${encodeURIComponent(creds.cid)}&https=1`;
          s.async = true;
          document.head.appendChild(s);
        }
        break;
      }
      case "adsterra": {
        // Rendered per-slot by renderAdsterraBanner() inside the resolved
        // container (see the container effect below). The banner snippet is
        // isolated per iframe, there is no global head script to inject.
        break;
      }
      case "buysellads": {
        if (!creds.site_key) break;
        if (
          !document.querySelector('script[src*="m.servedby-buysellads.com"]')
        ) {
          const s = document.createElement("script");
          s.src = `https://m.servedby-buysellads.com/monetization.js`;
          s.async = true;
          document.head.appendChild(s);
        }
        break;
      }
      case "taboola": {
        if (!document.querySelector('script[src*="cdn.taboola.com"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.src = `https://cdn.taboola.com/libtrc/${encodeURIComponent(creds.publisher_id || "frelux")}/loader.js`;
          s.id = "tb_loader_script";
          document.head.appendChild(s);
        }
        break;
      }
      case "outbrain": {
        if (!document.querySelector('script[src*="widgets.outbrain.com"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.src = "https://widgets.outbrain.com/outbrain.js";
          document.head.appendChild(s);
        }
        break;
      }
      case "propellerads": {
        if (!creds.zone_id) break;
        const hasPropellerTag = Array.from(
          document.querySelectorAll("script[data-propeller-zone]"),
        ).some(
          (el) => el.getAttribute("data-propeller-zone") === creds.zone_id,
        );
        if (!hasPropellerTag) {
          const s = document.createElement("script");
          s.async = true;
          s.setAttribute("data-propeller-zone", creds.zone_id);
          s.src = `https://propropsl.com/${encodeURIComponent(creds.zone_id)}/`;
          document.head.appendChild(s);
        }
        break;
      }
      case "ezoic": {
        if (!creds.site_id) break;
        if (!document.querySelector('script[src*="ezoic"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.setAttribute("data-cfasync", "false");
          s.src = `https://www.ezoic.com/ezoic.js`;
          document.head.appendChild(s);
        }
        break;
      }
      case "snigel": {
        if (!creds.site_id) break;
        if (!document.querySelector('script[src*="snigelweb"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.src = `https://cdn.snigelweb.com/spc/${encodeURIComponent(creds.site_id)}.js`;
          document.head.appendChild(s);
        }
        break;
      }
      case "monumetric": {
        if (!creds.client_id) break;
        if (!document.querySelector('script[src*="monu"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.setAttribute("data-cfasync", "false");
          s.src = `https://serve.monumetric.com/pt/${encodeURIComponent(creds.client_id)}/inview.js`;
          document.head.appendChild(s);
        }
        break;
      }
      case "carbon_ads": {
        if (!document.querySelector('script[src*="srv.carbonads"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.id = "_carbonads_js";
          s.src = `https://srv.carbonads.net/ads/${encodeURIComponent(creds.serve || "")}.js`;
          document.head.appendChild(s);
        }
        break;
      }
      case "ethical_ads": {
        if (!document.querySelector('script[src*="ethicalads"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.src = "https://media.ethicalads.io/media/client/ethicalads.min.js";
          document.head.appendChild(s);
        }
        break;
      }
      case "amazon_publisher": {
        if (!document.querySelector('script[src*="c.amazon-adsystem"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.src = `https://c.amazon-adsystem.com/aax2/apstag.js`;
          document.head.appendChild(s);
        }
        break;
      }
      case "yllix": {
        if (!creds.publisher_id) break;
        if (!document.querySelector('script[src*="yllix"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.src = `https://cdn.yllix.net/ads/ads.js`;
          document.head.appendChild(s);
        }
        break;
      }
      case "revcontent": {
        if (!document.querySelector('script[src*="revcontent"]')) {
          const s = document.createElement("script");
          s.async = true;
          s.src = "https://assets.revcontent.com/revcontent/js/deliver.js";
          document.head.appendChild(s);
        }
        break;
      }
      case "monetag": {
        // Prefer the slot's own zone (per-placement mapping or the Native
        // Banner zone credential); fall back to the display zone only when
        // the slot resolved without one.
        const zone = resolved.adUnitId || getMonetagDisplayZone(provider);
        if (!zone) break;
        const hasMonetagTag = Array.from(
          document.querySelectorAll("script[data-zone]"),
        ).some(
          (el) =>
            (el.getAttribute("src") ?? "").includes(MONETAG_TAG_DOMAIN) &&
            el.getAttribute("data-zone") === zone,
        );
        if (!hasMonetagTag) {
          const s = document.createElement("script");
          s.async = true;
          s.setAttribute("data-cfasync", "false");
          s.setAttribute("data-zone", zone);
          // Pin the tag's config/module requests to quge5.com so the
          // site CSP (script-src/connect-src/frame-src) can reliably allow it.
          s.setAttribute("data-domain", MONETAG_TAG_DOMAIN);
          s.src = MONETAG_TAG_URL;
          instrumentScript("monetag", s, "tag");
          document.head.appendChild(s);
          adDebug("monetag", "tag:injected", { zone, slotKey });
        }
        break;
      }
    }
    // slotKey is a real dependency (adDebug labels + zone config);
    // every injection branch is guarded by a presence check, so a
    // re-run is idempotent.
  }, [resolved, slotKey]);

  // Monetag: render the in-slot native / banner unit into the container
  useEffect(() => {
    if (!resolved || resolved === "none") return;
    const { provider, adUnitId } = resolved;
    if (provider.slug !== "monetag") return;
    if (!isDisplayAdsEnabled(provider)) return;
    const container = containerRef.current;
    if (!container || container.childElementCount > 0) return;
    const zone = adUnitId || getMonetagDisplayZone(provider);
    if (!zone) return;

    const s = document.createElement("script");
    s.async = true;
    s.setAttribute("data-cfasync", "false");
    s.setAttribute("data-zone", zone);
    s.setAttribute("data-domain", MONETAG_TAG_DOMAIN);
    s.src = MONETAG_TAG_URL;
    instrumentScript("monetag", s, `slot:${slotKey}:${zone}`);
    container.appendChild(s);
  }, [resolved, slotKey]);

  // Adsterra: render the banner into the slot container once resolved.
  // Each banner lives in its own iframe with its own atOptions, see
  // renderAdsterraBanner() for the policy/cap details.
  useEffect(() => {
    if (!resolved || resolved === "none") return;
    const { provider, adUnitId } = resolved;
    if (provider.slug !== "adsterra") return;
    if (!isDisplayAdsEnabled(provider)) return;
    const creds = provider.credentials ?? {};
    const key =
      extractAdsterraZoneKey(adUnitId) ||
      extractAdsterraZoneKey(typeof creds.key === "string" ? creds.key : "");
    if (!key) return;
    // Density policy is enforced at resolve time (reserveAdsterraSlot);
    // the slot is already reserved, render here unconditionally.
    const container = containerRef.current;
    if (!container || container.childElementCount > 0) return;
    // Native Banner slots render the in-place native unit; everything else
    // renders the official atOptions/invoke.js banner iframe.
    const nativeKey = getAdsterraNativeBannerKey(provider);
    if (nativeKey && key === nativeKey) {
      adsterraInjector.renderNativeBanner(container, provider, {
        key,
        slotKey,
      });
    } else {
      adsterraInjector.renderBanner(container, provider, { key, slotKey });
    }
  }, [resolved, slotKey]);

  // Paid subscribers never see ads, and neither does the installed app
  // (Google Play bans web ad networks inside an app wrapper).
  if (isPaid || isInstalledApp()) return null;

  if (resolved === null) return null;
  if (resolved === "none") {
    return (
      <div
        className={`hidden rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-6 text-center text-xs text-muted-foreground ${className ?? ""}`}
        aria-hidden="true"
        data-ad-reserved={slotKey}
      >
        Ad placement zone
      </div>
    );
  }

  const { provider, placement } = resolved;

  // Content-driven sizing (2026-09-25): display_rules.min_height is NO
  // LONGER applied as a reserved minHeight on the wrapper. Reserving a
  // fixed block (100-250px) for a unit that serves a shorter creative or
  // no-fills leaves exactly the "big blank area under the ad" this slot
  // must never show. The wrapper is width:100%/height:auto; the rendered
  // creative (iframe, <ins>, native unit) determines the height, and the
  // adsterra injector auto-sizes its frame to the served creative.
  void placement;

  // Display ads turned off for this provider, reserve the layout slot
  // but show nothing (no label, no ad content, no third-party scripts).
  if (!isDisplayAdsEnabled(provider)) {
    return (
      <div
        className={`hidden rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-6 text-center text-xs text-muted-foreground ${className ?? ""}`}
        aria-hidden="true"
        data-ad-reserved={slotKey}
      />
    );
  }

  const { adUnitId } = resolved;
  const creds = provider.credentials ?? {};

  // ============================================================
  // Provider-specific inner content (unwrapped, label applied below)
  // ============================================================
  let adInner: ReactNode = null;

  // Google AdSense rendering
  if (provider.slug === "google_adsense") {
    if (!creds.publisher_id) return null;
    const isNative =
      format === "native" ||
      placement?.placement_type === "native" ||
      slotKey.includes("native");
    adInner = isNative ? (
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={creds.publisher_id}
        {...(adUnitId ? { "data-ad-slot": adUnitId } : {})}
        data-ad-layout="in-article"
        data-ad-format="fluid"
      />
    ) : (
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={creds.publisher_id}
        {...(adUnitId ? { "data-ad-slot": adUnitId } : {})}
        data-ad-format={format || "auto"}
        data-full-width-responsive="true"
      />
    );
  }

  // Media.net rendering (uses same adsbygoogle mechanism)
  else if (provider.slug === "media_net") {
    if (!creds.cid) return null;
    adInner = (
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={creds.cid}
        data-ad-slot={adUnitId}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    );
  }

  // Google Ad Manager rendering
  else if (provider.slug === "google_ad_manager") {
    if (!creds.network_code) return null;
    adInner = (
      <div
        data-ad-provider="gam"
        data-network-code={creds.network_code}
        data-ad-unit={adUnitId}
      />
    );
  }

  // Adsterra rendering
  else if (provider.slug === "adsterra") {
    const adsterraKey = adUnitId || creds.key;
    if (!adsterraKey) return null;
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider="adsterra"
        data-ad-zone={adsterraKey}
        data-ad-placement={slotKey}
      />
    );
  }

  // BuySellAds rendering
  else if (provider.slug === "buysellads") {
    if (!creds.site_key) return null;
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider="buysellads"
        data-bsa-site={creds.site_key}
        data-bsa-zone={adUnitId}
      />
    );
  }

  // Taboola rendering
  else if (provider.slug === "taboola") {
    if (!creds.publisher_id) return null;
    adInner = (
      <div
        id={`taboola-${slotKey}`}
        data-ad-provider="taboola"
        data-placement={creds.placement || slotKey}
      />
    );
  }

  // Outbrain rendering
  else if (provider.slug === "outbrain") {
    if (!creds.widget_id) return null;
    adInner = (
      <div
        className="OUTBRAIN"
        data-widget-id={creds.widget_id}
        data-ob-template={creds.publisher_key || "FRELUX"}
        data-ob-installation-key={slotKey}
      />
    );
  }

  // PropellerAds rendering
  else if (provider.slug === "propellerads") {
    if (!creds.zone_id) return null;
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider="propellerads"
        data-zone-id={creds.zone_id}
        data-ad-placement={slotKey}
      />
    );
  }

  // Ezoic rendering
  else if (provider.slug === "ezoic") {
    if (!creds.site_id) return null;
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider="ezoic"
        data-site-id={creds.site_id}
        data-ad-placement={slotKey}
      />
    );
  }

  // Snigel rendering
  else if (provider.slug === "snigel") {
    if (!creds.site_id) return null;
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider="snigel"
        data-site-id={creds.site_id}
        data-ad-placement={slotKey}
      />
    );
  }

  // Monumetric rendering
  else if (provider.slug === "monumetric") {
    if (!creds.client_id) return null;
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider="monumetric"
        data-client-id={creds.client_id}
        data-ad-placement={slotKey}
      />
    );
  }

  // Carbon Ads rendering
  else if (provider.slug === "carbon_ads") {
    if (!creds.serve) return null;
    adInner = (
      <div
        data-ad-provider="carbon-ads"
        data-serve={creds.serve}
        data-placement={creds.placement || slotKey}
      />
    );
  }

  // EthicalAds rendering
  else if (provider.slug === "ethical_ads") {
    if (!creds.publisher_id) return null;
    adInner = (
      <div
        data-ad-provider="ethical-ads"
        data-ea-publisher={creds.publisher_id}
        data-ea-type={creds.placement || "image-text"}
      />
    );
  }

  // Amazon Publisher (APS) rendering
  else if (provider.slug === "amazon_publisher") {
    if (!creds.publisher_id) return null;
    adInner = (
      <div
        data-ad-provider="amazon"
        data-publisher-id={creds.publisher_id}
        data-slot-id={creds.slot_id}
        data-ad-placement={slotKey}
      />
    );
  }

  // YlliX rendering
  else if (provider.slug === "yllix") {
    if (!creds.publisher_id) return null;
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider="yllix"
        data-publisher-id={creds.publisher_id}
        data-zone-id={creds.zone_id}
        data-ad-placement={slotKey}
      />
    );
  }

  // RevContent rendering
  else if (provider.slug === "revcontent") {
    if (!creds.widget_id) return null;
    adInner = (
      <div
        data-ad-provider="revcontent"
        data-widget-id={creds.widget_id}
        data-sub-id={creds.sub_id || ""}
      />
    );
  }

  // Monetag: the global tag.min.js (injected once in Layout.tsx) handles
  // all display ad formats (popunder, interstitial, in-page push) site-wide.
  // It does NOT render into per-placement container divs, rendering an
  // empty div with an "Advertisement" label looks broken to users.
  // Only render a container if this placement has a specific per-placement
  // ad_unit_id configured (e.g. a dedicated Monetag SDK zone for this slot).
  else if (provider.slug === "monetag") {
    if (!adUnitId) return null;
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider="monetag"
        data-zone={adUnitId}
        data-ad-placement={slotKey}
      />
    );
  }

  // ayeT-Studios in-slot offerwall / engagement unit
  else if (provider.slug === "ayet_studios") {
    const placementId =
      typeof creds.placement_id === "string" ? creds.placement_id.trim() : "";
    const appId = typeof creds.app_id === "string" ? creds.app_id.trim() : "";
    const offerwallUrl = placementId
      ? `https://www.ayetstudios.com/offers/web_offerwall/${encodeURIComponent(placementId)}`
      : appId
        ? `https://ayetstudios.com/offerwall?appid=${encodeURIComponent(appId)}`
        : null;
    if (!offerwallUrl) return null;
    adInner = (
      <iframe
        title="ayeT-Studios Offerwall"
        src={offerwallUrl}
        className="w-full border-0 rounded-xl"
        style={{
          minHeight: "450px",
          height: "480px",
          width: "100%",
          maxWidth: "800px",
          margin: "0 auto",
        }}
        sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
      />
    );
  }

  // Rewarded ad providers (offerwall iframe based), not rendered as regular ad slots
  else if (provider.provider_type === "rewarded") {
    return null;
  }

  // Generic provider container, SDK scripts (when loaded) will fill this
  else {
    adInner = (
      <div
        ref={containerRef}
        data-ad-provider={provider.slug}
        data-ad-unit={adUnitId}
        data-ad-placement={slotKey}
      />
    );
  }

  // ============================================================
  // Wrap with "Advertisement" label per Google AdSense policy
  // (ads must be clearly distinguishable from content)
  // ============================================================
  // Over budget for this page: render nothing, not even a container.
  if (!admitted) return null;

  if (hideLabel) {
    return (
      <div
        // Curvy edges match the site's own surfaces, and the clip keeps a
        // network iframe inside that radius instead of squaring off the corners.
        className={`overflow-hidden rounded-2xl ${className ?? ""}`}
        ref={wrapperRef}
        style={adsenseUnfilled ? { display: "none" } : undefined}
      >
        {adInner}
      </div>
    );
  }

  // Nothing to frame yet: keep the container mounted (so networks can still
  // fill it) but render no label, no border and no padding.
  if (!filled || adsenseUnfilled) {
    return (
      <div
        ref={wrapperRef}
        className={`frelux-ad-unit overflow-hidden rounded-2xl ${className ?? ""}`}
        data-ad-slot-key={slotKey}
        data-ad-filled="false"
        style={adsenseUnfilled ? { display: "none" } : { margin: "0 auto" }}
      >
        <div className="flex justify-center">{adInner}</div>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={`frelux-ad-unit overflow-hidden rounded-2xl ${className ?? ""}`}
      style={{
        /* Curvy edges as the rest of the site: a hairline border instead of
           edge-to-edge rules, so an ad reads as a card sitting on the page. */
        border: "1px solid rgba(0,0,0,0.05)",
        padding: "8px 0",
        margin: "0 auto",
      }}
      data-ad-slot-key={slotKey}
      data-ad-filled="true"
    >
      <div
        className="ad-label-subtle mb-0.5 text-center"
        aria-label={label ?? "Advertisement"}
        style={{
          fontSize: "8px",
          opacity: "0.35",
          color: "inherit",
          letterSpacing: "0.02em",
          fontWeight: 400,
          textTransform: "none",
        }}
      >
        {label ?? "Advertisement"}
      </div>
      <div className="flex justify-center">{adInner}</div>
    </div>
  );
}

// Legacy AdSense config fallback (reads from site_settings)
async function fetchLegacyAdSense(slotKey: string): Promise<ResolvedAd | null> {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("site_settings")
    .select("ads_enabled, adsense_publisher_id, ad_slots")
    .limit(1)
    .maybeSingle();
  if (!data || !data.ads_enabled || !data.adsense_publisher_id) return null;
  const slots = (data.ad_slots as Record<string, string>) ?? {};
  const slotId = slots[slotKey];
  if (!slotId) return null;

  // Find the AdSense provider from ad_providers, or create a synthetic one
  const sb = await getSupabase();
  const { data: provData } = await sb
    .from("ad_providers_public")
    .select("*")
    .eq("slug", "google_adsense")
    .maybeSingle();

  const provider: DbAdProvider = provData ?? {
    id: "legacy-adsense",
    name: "Google AdSense (Legacy)",
    slug: "google_adsense",
    provider_type: "display",
    is_active: true,
    priority: 0,
    credentials: { publisher_id: data.adsense_publisher_id },
    settings: {},
    is_system: true,
    created_at: "",
    updated_at: "",
  };
  provider.credentials = {
    ...provider.credentials,
    publisher_id: data.adsense_publisher_id,
  };

  const placement: DbAdPlacement = {
    id: "",
    placement_key: slotKey,
    placement_name: slotKey,
    placement_type: "banner",
    page_target: "global",
    is_active: true,
    provider_ids: [],
    ad_unit_ids: {},
    sort_order: 0,
    display_rules: {
      mobile: true,
      desktop: true,
      refresh_seconds: 0,
      min_height: 100,
    },
    created_at: "",
    updated_at: "",
  };

  return { provider, adUnitId: slotId, placement };
}
