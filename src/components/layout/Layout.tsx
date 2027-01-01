import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { useScrollableRegionsFocusable } from "@/lib/a11y/scrollable-regions";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

const GuideMount = lazy(() => import("@/components/calculators/GuideMount"));
// The answer registry is ~34 KB of copy for every tool route. Imported
// statically it rode in the entry chunk and pushed it over the bundle budget;
// it sits below the page content, so it can arrive after the shell.
const HowManyAnswer = lazy(() => import("@/components/seo/HowManyAnswer"));
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { PriceBookProvider } from "@/lib/pricing/price-book-context";
import { isToolRoute } from "@/config/tool-index";
import { shouldShowLayoutAd } from "@/lib/ad-placement-policy";
// Ads are route-gated and non-critical, so they load after the shell instead
// of riding in the entry chunk: AdSlot pulls the ad config and network
// modules with it, and the gate below means the chunk is only fetched on
// pages that actually show an ad.
const AdSlot = lazy(() => import("@/components/ui/AdSlot"));
import { LocalePrompt } from "@/components/ui/LocalePrompt";
import { Wrench } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import SeasonalEffects from "@/components/seasonal/SeasonalEffects";
const NoticeBanner = lazy(() => import("@/components/layout/NoticeBanner"));
import { selectNotice, type NoticeToShow } from "@/config/site-notices";
const ReleaseNoticeBanner = lazy(() =>
  import("@/components/notices/ReleaseNoticeBanner").then((m) => ({
    default: m.ReleaseNoticeBanner,
  })),
);
// The desktop rail is chrome for a viewport the first paint may not even have;
// keeping it out of the entry lets a phone skip its code entirely.
const AppRail = lazy(() =>
  import("@/components/layout/AppRail").then((m) => ({ default: m.default })),
);
// Footer, the release notice strip and the ad runtime all sit below the fold
// or run after paint, so they belong in their own chunks rather than in the
// entry the first paint waits on.
const Footer = lazy(() => import("@/components/layout/Footer"));
const AdsterraDirectLink = lazy(
  () => import("@/components/ui/AdsterraDirectLink"),
);
const AdPushWorkerGate = lazy(() =>
  import("@/components/ads/AdPushWorkerGate").then((m) => ({
    default: m.AdPushWorkerGate,
  })),
);
import {
  canServeProviderAds,
  hasAdvertisingConsent,
  hasAnyConsentChoice,
  onConsentChange,
} from "@/lib/ad-consent";
import { firstBlockingGate, markAdGate } from "@/lib/ad-gate";
import { isInstalledApp } from "@/lib/app-mode";
import { useCommandPalette } from "@/components/ui/useCommandPalette";
import { loadAdRuntime } from "@/lib/ad-runtime";

// The in-page push unit reads the ad config and injects a tag after mount, so it
// can arrive after the shell instead of holding two ad modules in the entry.
// The size bar only appears on calculator routes, and it carries the building
// schedule, the preset catalogue and the plan importer behind it. Deferred, none
// of that is a request a first-time visitor pays for.
const BuildingSizeBar = lazy(() =>
  import("@/components/measurement/BuildingSizeBar").then((m) => ({
    default: m.BuildingSizeBar,
  })),
);

const MonetagInPagePush = lazy(() =>
  import("@/components/ads/MonetagInPagePush").then((m) => ({
    default: m.MonetagInPagePush,
  })),
);
// The floating unit converter opens on demand, so it loads after first paint
// (it renders inside the dock's own Suspense below).
const ConversionDock = lazy(
  () => import("@/components/convert/ConversionDock"),
);
import { useWidgetSettings } from "@/lib/widget-settings";
import { isOnboardingComplete } from "@/lib/onboarding";
import { trackVisit } from "@/lib/achievements";
import { shouldLoadAdSdks, shouldAnimate } from "@/lib/network";
import BackToTopButton from "@/components/ui/BackToTopButton";
import { isServableMonetagSdkUrl } from "@/lib/ads/network-hub-checks";
import { isForwardStepLabel, scrollToPageTop } from "@/lib/ux/scroll-to-top";

/**
 * The viewport frame animates a registered custom property, which the browser
 * cannot hand to the compositor, so it repaints continuously. That is free on a
 * desktop GPU and measurable jank on a phone, so phones skip it entirely.
 */
function isSmallScreen() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  try {
    return window.matchMedia("(max-width: 767px)").matches;
  } catch {
    return false;
  }
}
import { trackReturnVisitRewards } from "@/lib/rewards-integration";
import type { Achievement } from "@/lib/achievements";
import { getSupabase } from "@/lib/supabase-lazy";
import { useAuth } from "@/lib/auth";
import { useMarket } from "@/lib/international/market-context";
import { isCalculatorPath } from "@/lib/market-notice";
import {
  hideAdContainers,
  pauseAdsenseRequests,
  purgeInjectedAdTags,
  purgeThirdPartyAdTags,
} from "@/lib/ad-entitlement";
import { useLanguage } from "@/lib/i18n";
import ErrorBoundary from "@/components/ErrorBoundary";
import { lazyWithRetry } from "@/lib/lazy-retry";
import {
  installRoutePrefetch,
  scheduleIdleNavigationWarm,
} from "@/lib/perf/route-preload";
import BrandedLoader from "@/components/ui/BrandedLoader";

// Lazy-loaded below-the-fold components, not visible on first paint
const SupportChatWidget = lazyWithRetry(
  () => import("@/components/layout/SupportChatWidget"),
  "SupportChatWidget",
);
const MobileBottomNav = lazy(() => import("@/components/ui/MobileBottomNav"));
const BottomAdSlot = lazy(() => import("@/components/ads/BottomAdSlot"));
const NeonFrame = lazy(() => import("@/components/ui/NeonFrame"));
const OfflineIndicator = lazy(() =>
  import("@/components/ui/OfflineIndicator").then((m) => ({
    default: m.OfflineIndicator,
  })),
);
const CommandPalette = lazy(() =>
  import("@/components/ui/CommandPalette").then((m) => ({
    default: m.CommandPalette,
  })),
);
const OnboardingTour = lazy(() =>
  import("@/components/ui/OnboardingTour").then((m) => ({
    default: m.OnboardingTour,
  })),
);
const AchievementToast = lazy(() =>
  import("@/components/ui/AchievementBadges").then((m) => ({
    default: m.AchievementToast,
  })),
);

/**
 * The building size control belongs on the tools, not on marketing pages: it is
 * only useful where a calculator will read the building.
 */

export default function Layout() {
  const { t } = useLanguage();
  const { marketCode } = useMarket();
  const navigate = useNavigate();
  const { user, isPaid, loading: authLoading } = useAuth();
  const [maintenance, setMaintenance] = useState(false);
  // The ticker is independent of the maintenance gate: it informs without
  // closing the site, and it is fed by the same row and the same subscription.
  // The strip is one surface with several voices: maintenance, update, price,
  // information, holiday and Christmas. selectNotice decides which one shows,
  // so an operator's own notice always wins over an automatic price line.
  const [siteNotice, setSiteNotice] = useState<NoticeToShow | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [newAchievements, setNewAchievements] = useState<Achievement[]>([]);
  // Adsterra Native Banner rendered site-wide (one container + tag on
  // every public page; admin pages never mount Layout).
  const [adsterraNative, setAdsterraNative] = useState<{
    key: string;
    src: string;
  } | null>(null);
  const location = useLocation();
  const { open: cmdOpen, setOpen: setCmdOpen } = useCommandPalette();
  const { bottomNavEnabled, liveChatEnabled } = useWidgetSettings();
  // Wide tables in sideways-scrolling boxes get a Tab stop so keyboard users
  // can scroll them too (audit item 19).
  useScrollableRegionsFocusable(
    () => document.getElementById("main-content"),
    [location.pathname],
  );

  // Start a page's download when the visitor aims at its link, so selecting a
  // screen does not wait on the network. Every route is a lazy chunk, so this
  // is the part of the wait that can be removed before the click.
  useEffect(() => {
    if (import.meta.env.MODE === "test") return;
    const stopIntent = installRoutePrefetch();
    // Phones have no hover, so the navigation's first few pages are also
    // fetched once the visitor starts using the page (not on Data Saver/2G).
    const stopIdle = scheduleIdleNavigationWarm();
    return () => {
      stopIntent();
      stopIdle();
    };
  }, []);

  // One shared behavior for forward-step controls across calculators and tools.
  // Capture clicks from the main content only, then scroll after React has
  // committed the next step so the new section starts at the viewport top.
  useEffect(() => {
    let firstFrame = 0;
    let secondFrame = 0;
    const handleForwardStepClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest("button, [role=button], a[href]");
      if (!control || control.hasAttribute("disabled")) return;
      // Navigation-contained Next controls are pagination, not workflow steps.
      if (control.closest("nav, [aria-label*=pagination i]")) return;
      const main = document.getElementById("main-content");
      if (!main?.contains(control)) return;
      const label =
        control.getAttribute("aria-label") || control.textContent || "";
      if (!isForwardStepLabel(label)) return;

      if (typeof window.requestAnimationFrame === "function") {
        firstFrame = window.requestAnimationFrame(() => {
          secondFrame = window.requestAnimationFrame(() => scrollToPageTop());
        });
      } else {
        setTimeout(() => scrollToPageTop(), 0);
      }
    };
    document.addEventListener("click", handleForwardStepClick, true);
    return () => {
      document.removeEventListener("click", handleForwardStepClick, true);
      if (firstFrame) window.cancelAnimationFrame(firstFrame);
      if (secondFrame) window.cancelAnimationFrame(secondFrame);
    };
  }, []);

  // Track visit and check onboarding on first load
  const mountedRef = useRef(true);
  useEffect(() => {
    const newlyUnlocked = trackVisit();
    if (newlyUnlocked.length > 0) {
      setNewAchievements(newlyUnlocked);
      setTimeout(() => setNewAchievements([]), 5000);
    }
    // Fire-and-forget: track return visit for credits/streak (authenticated users only)
    trackReturnVisitRewards();
    if (!isOnboardingComplete() && location.pathname === "/") {
      setTimeout(() => setShowOnboarding(true), 800);
    }

    return () => {
      mountedRef.current = false;
    };
  }, [location.pathname]);

  // Consent tick: bumped whenever the visitor's consent changes, so the
  // site-wide injection effect below re-runs (accepting the banner turns
  // the tags on without a reload; the effect itself is idempotent and
  // dedupes every script by marker).
  const [consentTick, setConsentTick] = useState(0);
  useEffect(() => {
    return onConsentChange(() => setConsentTick((t) => t + 1));
  }, []);

  // ── Site-wide ad format tags: injected ONCE on first public page load ──
  // Only non-intrusive, in-page-safe formats are injected here: AdSense
  // page-level ads and Adsterra site-wide scripts (when their zone keys
  // are configured in Admin → Ads). Monetag monetizes through the
  // site-wide SDK zone tag (credentials.sdk_url), per-format auto
  // zones (Vignette / Interstitial / Popunder) and the rewarded flow.
  // All of it is gated by the display_ads_enabled toggle.
  // Admin pages don't use Layout at all (separate AdminLayout), so the
  // admin guard is belt-and-suspenders.
  useEffect(() => {
    // Every gate that can stop an ad SDK is recorded on <html> as
    // data-ad-gate, so "why is there no ad?" has an answer in devtools and on
    // Admin, Network Hub, Live ad gate, instead of a silent empty page.
    const blocked = firstBlockingGate({
      pathname: window.location.pathname,
      isPaid: Boolean(isPaid),
      authLoading: Boolean(authLoading),
      hasConsentChoice: hasAnyConsentChoice(),
      slowNetwork: !shouldLoadAdSdks(),
      installedApp: isInstalledApp(),
    });
    if (blocked) {
      markAdGate(blocked);
      return;
    }
    const advertisingGranted = hasAdvertisingConsent();

    let cancelled = false;
    (async () => {
      // The format helpers and the diagnostics helper arrive with the ad,
      // rather than as two requests before the first screen.
      const { formats, diagnostics } = await loadAdRuntime();
      const { instrumentScript, adDebug } = diagnostics;
      const { MONETAG_TAG_DOMAIN } = formats;
      let adsterraSiteWide: Array<{ format: string; src: string }> = [];
      let monetagAutoZones: Array<{
        format: string;
        zone: string;
        src: string;
      }> = [];
      let monetagSdkUrl: string | null = null;
      let adsensePubId: string | null = null;
      try {
        const [{ fetchAdConfig }] = await Promise.all([
          import("@/lib/ad-config"),
        ]);
        const { providers, unavailable } = await fetchAdConfig();
        // The database refused the read: say so in the readout rather than
        // "No active ad provider", which sends an admin to check rows that
        // are fine.
        if (unavailable) {
          if (!cancelled) markAdGate("config-unavailable");
          return;
        }
        // ── Additional format tags (additive; dormant until configured) ──
        // NOTE: Monetag's site-wide SDK zone tag (credentials.sdk_url)
        // is the primary Monetag revenue path (popunder / on-click
        // formats). It is restored here, injected once per session and
        // gated by the display_ads_enabled toggle.
        // AdSense page-level ads (Auto / Anchor / Vignette / Interstitial):
        // the script + page-level push runs only when the publisher toggled
        // at least one page-level format on here. The exact format mix is
        // fine-tuned in the AdSense dashboard (Auto ads settings).
        const adsense = providers.find(
          (p) => p.slug === "google_adsense" && p.is_active,
        );
        if (!adsense) markAdGate("no-provider");
        else if (!formats.displayAdsEnabled(adsense))
          markAdGate("display-disabled");
        if (adsense && formats.displayAdsEnabled(adsense)) {
          const as = (adsense.settings ?? {}) as Record<string, unknown>;
          const ac = (adsense.credentials ?? {}) as Record<string, unknown>;
          const pubId =
            typeof ac.publisher_id === "string" ? ac.publisher_id.trim() : "";
          const pageLevelWanted =
            as.auto_ads === true ||
            as.anchor_ads === true ||
            as.vignette_ads === true ||
            as.interstitial_ads === true;
          if (!pubId) markAdGate("no-publisher");
          else if (!pageLevelWanted) markAdGate("page-level-off");
          if (pubId && pageLevelWanted) adsensePubId = pubId;
        }

        // Adsterra Interstitial / Popunder / Social Bar site-wide scripts
        const adsterra = providers.find(
          (p) => p.slug === "adsterra" && p.is_active,
        );
        if (adsterra) {
          const { getAdsterraServeDomain } =
            await import("@/components/ui/adsterra");
          const adsterraServeDomain = getAdsterraServeDomain(adsterra);
          adsterraSiteWide = formats.getAdsterraSiteWideScripts(
            adsterra,
            adsterraServeDomain,
          );
          // Site-wide Native Banner: the Native Banner zone
          // (native_banner_key credential) renders ONE unit on every
          // public page via the container div in the JSX below.
          if (
            canServeProviderAds("adsterra") &&
            formats.displayAdsEnabled(adsterra) &&
            formats.getAdsterraNativeBannerSitewide(adsterra)
          ) {
            const nativeKey = formats.getAdsterraNativeBannerKey(adsterra);
            if (nativeKey && !cancelled) {
              const scriptFile =
                formats.getAdsterraNativeBannerScript(adsterra) === "invoke"
                  ? "invoke.js"
                  : "native.js";
              setAdsterraNative({
                key: nativeKey,
                // The Native Banner zone serves from the host in its own
                // dashboard snippet (e.g. plNNNN.profitableratecpmnetwork.com),
                // not from the generic banner serve_domain.
                src: `https://${formats.getAdsterraNativeBannerServeDomain(adsterra)}/${nativeKey}/${scriptFile}`,
              });
            }
          }
        }

        // Monetag admin-configured auto zones (Vignette / Interstitial /
        // Popunder). These are true website zones FRELUX explicitly
        // created per format in the Monetag dashboard, injected per zone
        // with data-sdk-ignore so they never create global show_ fns.
        // Rewarded/Social-Bar SDK zones are NOT auto zones and must never
        // be loaded here (they hijack the page, see monetag-rewarded.ts).
        const monetag = providers.find(
          (p) => p.slug === "monetag" && p.is_active,
        );
        if (monetag) {
          monetagAutoZones = formats.getMonetagAutoZoneScripts(monetag);
          // Site-wide SDK zone tag (popunder formats). Injected only
          // when FRELUX enabled display ads for Monetag.
          if (formats.displayAdsEnabled(monetag)) {
            const mc = (monetag.credentials ?? {}) as Record<string, unknown>;
            const sdkUrl =
              typeof mc.sdk_url === "string" ? mc.sdk_url.trim() : "";
            // Monetag SDK tag shape: https://<host>/<route>/<zone-id> or valid https script URL
            if (isServableMonetagSdkUrl(sdkUrl)) {
              monetagSdkUrl = sdkUrl;
            }
          }
        }
      } catch {
        // Ad config unavailable, do not inject anything, but say so rather
        // than leave the readout at "not run yet".
        if (!cancelled) markAdGate("config-unavailable");
        return;
      }
      if (cancelled) return;

      // Mirror index.html consent state on window.adsbygoogle:
      // - unanswered banner -> NPA on, requests NOT paused (crawler & default)
      // - accepted advertising -> NPA off, requests NOT paused
      // - explicitly declined -> NPA on, requests paused
      const explicitDecline = hasAnyConsentChoice() && !advertisingGranted;
      const adQueue = (window.adsbygoogle = window.adsbygoogle ?? []) as
        | unknown[]
        | (unknown[] & {
            pauseAdRequests?: number;
            requestNonPersonalizedAds?: number;
          });
      (
        adQueue as unknown[] & {
          pauseAdRequests?: number;
          requestNonPersonalizedAds?: number;
        }
      ).requestNonPersonalizedAds = advertisingGranted ? 0 : 1;
      (adQueue as unknown[] & { pauseAdRequests?: number }).pauseAdRequests =
        explicitDecline ? 1 : 0;

      // AdSense page-level ads, inject once, never remove.
      if (adsensePubId && !explicitDecline && !cancelled) {
        // Load the library only once per page: AdSlot's in-slot injection
        // loads the exact same script (without our marker attribute), so
        // guard on the URL, not on data-adsense-page-level.
        if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
          const s = document.createElement("script");
          s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsensePubId)}`;
          s.async = true;
          s.crossOrigin = "anonymous";
          s.setAttribute("data-adsense-page-level", "true");
          document.head.appendChild(s);
        }
        // The page-level push (Anchor / Vignette / Auto ads) must run
        // exactly once per page regardless of which injection loaded the
        // library - a marker on the window, not on the script element.
        const w = window as typeof window & {
          __freluxAdsensePageLevelPushed?: boolean;
        };
        if (!w.__freluxAdsensePageLevelPushed) {
          w.__freluxAdsensePageLevelPushed = true;
          window.adsbygoogle = window.adsbygoogle || [];
          window.adsbygoogle.push(
            advertisingGranted
              ? {
                  google_ad_client: adsensePubId,
                  enable_page_level_ads: true,
                }
              : {
                  google_ad_client: adsensePubId,
                  enable_page_level_ads: true,
                  requestNonPersonalizedAds: 1,
                },
          );
        }
        markAdGate("injected");
      } else if (adsensePubId && explicitDecline && !cancelled) {
        markAdGate("consent-declined");
      }

      // Adsterra site-wide scripts (Interstitial / Popunder / Social
      // Bar / In-Page Push / Skim): third-party switch + advertising consent.
      // A "Reject" or a withdrawal after an earlier "Accept" also takes away
      // the tags that accept put in, not only the ones still to come.
      if (!canServeProviderAds("adsterra")) {
        adsterraSiteWide = [];
        setAdsterraNative(null);
        purgeThirdPartyAdTags("adsterra");
      }
      for (const a of adsterraSiteWide) {
        if (cancelled) return;
        if (
          document.querySelector(`script[data-adsterra-format="${a.format}"]`)
        )
          continue;
        const s = document.createElement("script");
        s.src = a.src;
        s.setAttribute("data-adsterra-format", a.format);
        s.async = true;
        s.setAttribute("data-cfasync", "false");
        instrumentScript("adsterra", s, `sitewide:${a.format}`);
        document.head.appendChild(s);
        adDebug("adsterra", "sitewide:injected", {
          format: a.format,
          src: a.src,
        });
      }
      // Monetag admin-configured auto zones (Vignette / Interstitial /
      // Popunder), one tag per zone, deduped per format. Third-party switch
      // + advertising consent required.
      if (!canServeProviderAds("monetag")) {
        monetagAutoZones = [];
        purgeThirdPartyAdTags("monetag");
      }
      for (const m of monetagAutoZones) {
        if (cancelled) return;
        if (document.querySelector(`script[data-monetag-auto="${m.format}"]`))
          continue;
        // MonetagInPagePush may already have put the push tag in; one push
        // tag per page, whichever path got there first.
        if (
          m.format === "inpage_push" &&
          document.querySelector("script[data-frelux-monetag-push]")
        )
          continue;
        const s = document.createElement("script");
        s.src = m.src;
        s.async = true;
        s.setAttribute("data-cfasync", "false");
        s.setAttribute("data-zone", m.zone);
        s.setAttribute("data-domain", MONETAG_TAG_DOMAIN);
        s.setAttribute("data-sdk-ignore", "true");
        s.setAttribute("data-monetag-auto", m.format);
        instrumentScript("monetag", s, `auto:${m.format}`);
        document.head.appendChild(s);
        adDebug("monetag", "auto-zone:injected", {
          format: m.format,
          zone: m.zone,
        });
      }
      // Monetag site-wide SDK zone (popunder / on-click formats) :
      // the tag that carries Monetag's main display revenue.
      // Injected once per session; the SDK manages its own display
      // cadence and click handling.
      if (!canServeProviderAds("monetag")) monetagSdkUrl = null;
      if (
        monetagSdkUrl &&
        !cancelled &&
        !document.querySelector('script[data-monetag-sdk="true"]')
      ) {
        const s = document.createElement("script");
        s.src = monetagSdkUrl;
        s.async = true;
        s.setAttribute("data-cfasync", "false");
        s.setAttribute("data-monetag-sdk", "true");
        instrumentScript("monetag", s, "sdk:sitewide");
        document.head.appendChild(s);
        adDebug("monetag", "sdk-zone:injected", {
          src: monetagSdkUrl,
        });
      }
      // No cleanup, tags persist for the entire page session
    })();

    return () => {
      cancelled = true;
    };
  }, [consentTick, isPaid, authLoading]);

  // Entitlement enforcement: if the viewer is (or becomes) a paid subscriber
  // after a tag already went in, remove the tags and hide their containers.
  // Covers an upgrade in another tab and a slow auth resolve racing the
  // injection above.
  useEffect(() => {
    if (authLoading) return;
    if (!isPaid) return;
    purgeInjectedAdTags();
    pauseAdsenseRequests();
    hideAdContainers();
    setAdsterraNative(null);
  }, [isPaid, authLoading]);

  // Adsterra Native Banner (site-wide): load the zone tag after the
  // container div is committed. The tag renders the native unit into
  // the `container-<key>` div rendered above the footer.
  useEffect(() => {
    if (authLoading || isPaid) return;
    if (!adsterraNative || !canServeProviderAds("adsterra")) return;
    const { key, src } = adsterraNative;
    let cancelled = false;
    void (async () => {
      const { diagnostics } = await loadAdRuntime();
      if (cancelled) return;
      const { instrumentScript, adDebug } = diagnostics;
      const container = document.getElementById(`container-${key}`);
      if (!container) return;
      if (
        document.querySelector('script[data-adsterra-native-sitewide="true"]')
      )
        return;
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.setAttribute("data-cfasync", "false");
      s.setAttribute("data-adsterra-native", "true");
      s.setAttribute("data-adsterra-native-sitewide", "true");
      s.setAttribute("data-ad-zone", key);
      instrumentScript("adsterra", s, `native-sitewide:${key}`);
      document.head.appendChild(s);
      adDebug("adsterra", "native-sitewide:injected", { src });
    })();
    return () => {
      cancelled = true;
    };
  }, [adsterraNative, isPaid, authLoading, consentTick]);

  // ── Maintenance mode check: deferred to idle callback to avoid blocking initial render ──
  useEffect(() => {
    let channel: ReturnType<
      Awaited<ReturnType<typeof getSupabase>>["channel"]
    > | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let active = true;

    // Defer to idle callback so it doesn't compete with initial paint/hydration
    const ric = (cb: () => void) => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        (
          window as unknown as {
            requestIdleCallback: (cb: () => void) => number;
          }
        ).requestIdleCallback(cb);
      } else {
        setTimeout(cb, 200);
      }
    };

    async function checkMaintenance() {
      try {
        const supabase = await getSupabase();
        if (!active) return;
        const { data: session } = await supabase.auth.getSession();
        let admin = false;
        if (session.session) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", session.session.user.id)
            .maybeSingle();
          admin = profile?.role === "admin";
        }
        if (!active) return;
        setIsAdmin(admin);

        const NOTICE_COLUMNS =
          "maintenance_mode, maintenance_banner_enabled, maintenance_banner_message, maintenance_banner_kind, maintenance_banner_title, maintenance_banner_expires_at, price_notice_enabled, price_notice_message";

        // The column list is a runtime choice (full, legacy, minimal), which
        // PostgREST cannot type, so the row is read as an untyped record and
        // narrowed where each field is used.
        type SettingsRead = {
          data: Record<string, unknown> | null;
          error: { code?: string | null; message?: string | null } | null;
        };
        const readSettings = async (columns: string): Promise<SettingsRead> => {
          const { data, error } = await supabase
            .from("site_settings")
            .select(columns)
            .limit(1)
            .maybeSingle();
          return {
            data: (data ?? null) as Record<string, unknown> | null,
            error: error ? { code: error.code, message: error.message } : null,
          };
        };

        let { data, error } = await readSettings(NOTICE_COLUMNS);

        // A database that has not run the notice-kinds migration answers
        // PGRST204 for the newer names only. The strip still works in its
        // maintenance voice, so fall back one step at a time instead of
        // dropping the announcement entirely.
        if (error) {
          const missingBannerColumns =
            error.code === "PGRST204" ||
            error.message?.includes("maintenance_banner") ||
            error.message?.includes("price_notice") ||
            error.message?.includes("schema cache");
          if (!missingBannerColumns) {
            console.warn(
              "[maintenance] Failed to check site_settings:",
              error.message,
            );
            return;
          }

          const legacy = await readSettings(
            "maintenance_mode, maintenance_banner_enabled, maintenance_banner_message",
          );
          if (legacy.error) {
            const older = await readSettings("maintenance_mode");
            if (!active) return;
            setMaintenance(!!older.data?.maintenance_mode);
            setSiteNotice(null);
            return;
          }
          data = legacy.data;
          error = null;
        }

        if (!active) return;
        setMaintenance(!!data?.maintenance_mode);
        const row = (data ?? {}) as Record<string, unknown>;
        setSiteNotice(
          selectNotice(
            {
              enabled: !!row.maintenance_banner_enabled,
              kind: (row.maintenance_banner_kind as string | null) ?? null,
              title: (row.maintenance_banner_title as string | null) ?? null,
              message:
                (row.maintenance_banner_message as string | null) ?? null,
              expiresAt:
                (row.maintenance_banner_expires_at as string | null) ?? null,
            },
            {
              enabled: row.price_notice_enabled !== false,
              message: (row.price_notice_message as string | null) ?? null,
              at: (row.price_notice_at as string | null) ?? null,
            },
          ),
        );
      } catch (error) {
        if (active) console.warn("[maintenance] Check failed:", error);
      }
    }

    ric(() => void checkMaintenance());

    // Real-time subscription: detect maintenance changes immediately.
    getSupabase()
      .then((sb) => {
        if (!active) return;
        channel = sb
          .channel("site_settings_maintenance")
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "site_settings" },
            (payload) => {
              if (!active) return;
              const row = payload.new as Record<string, unknown> | null;
              setMaintenance(!!row?.maintenance_mode);
              setSiteNotice(
                selectNotice(
                  {
                    enabled: !!row?.maintenance_banner_enabled,
                    kind:
                      typeof row?.maintenance_banner_kind === "string"
                        ? row.maintenance_banner_kind
                        : null,
                    title:
                      typeof row?.maintenance_banner_title === "string"
                        ? row.maintenance_banner_title
                        : null,
                    message:
                      typeof row?.maintenance_banner_message === "string"
                        ? row.maintenance_banner_message
                        : null,
                    expiresAt:
                      typeof row?.maintenance_banner_expires_at === "string"
                        ? row.maintenance_banner_expires_at
                        : null,
                  },
                  {
                    enabled: row?.price_notice_enabled !== false,
                    message:
                      typeof row?.price_notice_message === "string"
                        ? row.price_notice_message
                        : null,
                    at:
                      typeof row?.price_notice_at === "string"
                        ? row.price_notice_at
                        : null,
                  },
                ),
              );
            },
          )
          .subscribe();
      })
      .catch((error) => {
        if (active) console.warn("[maintenance] Realtime setup failed:", error);
      });

    // Polling fallback: check every 30 seconds in case realtime misses.
    pollTimer = setInterval(() => void checkMaintenance(), 30_000);

    return () => {
      active = false;
      if (channel) {
        void getSupabase()
          .then((sb) =>
            sb.removeChannel(channel as Parameters<typeof sb.removeChannel>[0]),
          )
          .catch(() => {});
      }
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [location.pathname]);

  // ── Client onboarding redirect: if logged-in client hasn't completed onboarding, redirect there ──
  useEffect(() => {
    if (!user) return;
    // Don't redirect if already on onboarding, login, or admin pages
    if (
      location.pathname === "/onboarding" ||
      location.pathname.startsWith("/login") ||
      location.pathname.startsWith("/admin")
    )
      return;
    // Only check once per session
    if (sessionStorage.getItem("frelux_onboarding_checked")) return;
    (async () => {
      const sb = await getSupabase();
      const { data: profile } = await sb
        .from("profiles")
        .select("account_type, onboarding_completed")
        .eq("id", user.id)
        .maybeSingle();
      if (profile?.account_type === "client" && !profile.onboarding_completed) {
        // Keep where the person was going so onboarding can return them
        // there (for example /marketplace/post/) instead of the homepage.
        const here = `${location.pathname}${location.search}`;
        navigate(
          here && here !== "/"
            ? `/onboarding?next=${encodeURIComponent(here)}`
            : "/onboarding",
          { replace: true },
        );
      }
      sessionStorage.setItem("frelux_onboarding_checked", "1");
    })();
  }, [user, location.pathname, location.search, navigate]);

  if (maintenance && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-muted/50 px-4 text-center dark:bg-background">
        <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-brand-purple">
          <Wrench className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-foreground dark:text-primary-foreground">
          {t("Under Maintenance")}
        </h1>
        <p className="mt-2 max-w-md text-muted-foreground dark:text-muted-foreground">
          {t("We're making some improvements. Please check back soon.")}
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-clip">
      {/* Whisper-quiet brand backdrop behind all page content (the
          hero and footer carry the visible treatment on top of this) */}
      <div
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        aria-hidden="true"
      >
        <img
          src="/assets/entry/entry-bg.jpg"
          alt="Architectural backdrop"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover opacity-[0.05] dark:opacity-[0.10]"
        />
        <div
          className="absolute inset-0"
          style={{
            opacity: 0.2,
            backgroundImage:
              "linear-gradient(rgba(109,40,217,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(109,40,217,0.10) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
      </div>
      <a
        href="#main-content"
        className="sr-only sr-only-focusable absolute left-4 top-4 z-[100] rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
      >
        {t("Skip to main content")}
      </a>
      <Suspense fallback={null}>
        <AppRail variant="public" />
      </Suspense>
      <Navbar />
      {/* Seasonal snow/confetti chosen in Admin > Seasonal Decorations. Renders
          nothing unless a season is running, and never for reduced motion. */}
      <SeasonalEffects />
      {/* Site-wide neon viewport frame: illuminates ALL screen edges,
          completing the header and bottom-nav edge lights. Decorative,
          pointer-events-disabled, sits under the chrome (z-25). */}
      <Suspense fallback={null}>
        {/* Purely decorative: skipped on slow links and for reduced motion,
            so a 2G visitor downloads no animation code at all. */}
        {shouldAnimate() && !isSmallScreen() && <NeonFrame />}
      </Suspense>
      <main
        id="main-content"
        data-calculator-page={String(isCalculatorPath(location.pathname))}
        className="w-full flex-1 min-h-[calc(100svh-4rem)] pt-[calc(4rem+var(--frelux-safe-top))] pb-36 md:pb-0 lg:pl-[var(--rail-w)] lg:transition-[padding-left] lg:duration-300 motion-reduce:transition-none"
        role="main"
      >
        {siteNotice && (
          <Suspense fallback={null}>
            <NoticeBanner
              kind={siteNotice.kind}
              title={siteNotice.title}
              message={siteNotice.message}
              automatic={siteNotice.automatic}
            />
          </Suspense>
        )}
        {/* Reads release_notices at runtime, so a published notice appears
            without a deploy and hides itself when it expires. */}
        {/* One top notice at a time: on a phone a site notice plus a release
            notice plus the market caveat filled the first screen. A live
            site notice (maintenance, outage) takes the slot. */}
        {!siteNotice && (
          <Suspense fallback={null}>
            <ReleaseNoticeBanner />
          </Suspense>
        )}
        {/* The market caveat qualifies a calculation result, so it is scoped
            to calculator pages rather than printed above every route. */}
        {[
          "US",
          "GB",
          "CN",
          "AU",
          "IN",
          "NG",
          "MX",
          "SA",
          "CA",
          "DE",
          "JP",
          "NL",
        ].includes(marketCode) &&
          isCalculatorPath(location.pathname) && (
            <details
              role="note"
              aria-label="Market estimate notice"
              className="group mx-auto mt-2 w-[min(100%-2rem,80rem)] rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-1.5 text-xs text-amber-900 dark:text-amber-200"
            >
              {/* Collapsed to one line so it doesn't stack up with other
                  notices on a phone; the full caveat is one tap away. */}
              <summary className="cursor-pointer list-none font-semibold [&::-webkit-details-marker]:hidden">
                {marketCode} estimates are preliminary.{" "}
                <span className="font-normal underline group-open:hidden">
                  Details
                </span>
              </summary>
              <p className="mt-1">
                Local standards, methods, product sizes, and prices may be
                unverified. Confirm project-specific requirements and current
                supplier pricing locally; structural and safety-critical results
                require review by a licensed local professional.
              </p>
            </details>
          )}
        <BuildingSizeProvider>
          <PriceBookProvider>
            {isToolRoute(location.pathname) && (
              <Suspense fallback={null}>
                <BuildingSizeBar />
              </Suspense>
            )}
            {/* One boundary for every page under this layout. It stays mounted
                across navigations, so moving between pages keeps the current
                page on screen until the next page's code has arrived instead
                of flashing the loader. */}
            <Suspense fallback={<BrandedLoader />}>
              <Outlet />
            </Suspense>
            <Suspense fallback={null}>
              <GuideMount />
            </Suspense>
            <Suspense fallback={null}>
              <HowManyAnswer />
            </Suspense>
            {shouldShowLayoutAd(location.pathname) && (
              <Suspense fallback={null}>
                <AdSlot
                  slotKey="content_native"
                  className="mx-auto mt-10 max-w-5xl px-4 sm:px-6"
                />
              </Suspense>
            )}
          </PriceBookProvider>
        </BuildingSizeProvider>
        <LocalePrompt />
        {/* Holds the space the bottom ad occupies, so the last line of a long
            calculator can be scrolled above it instead of under it. Collapses
            to zero while no ad is showing. */}
        <div
          aria-hidden="true"
          data-bottom-ad-spacer="true"
          className="h-[var(--frelux-bottom-ad-h,0px)] md:hidden"
        />
      </main>
      {/* Owner directive 2026-10-29: the sticky bottom anchor was removed
          because it covered the mobile bottom navigation. No ad may be
          fixed to the viewport bottom; bottom-of-content units live inside
          the page flow (e.g. learn_article_end). */}
      <Suspense fallback={null}>
        <AdsterraDirectLink />
      </Suspense>
      {/* Monetag in-page push: global overlay, one per session, so every
          page keeps its two-unit budget while push still serves sitewide. */}
      <Suspense fallback={null}>
        <MonetagInPagePush />
      </Suspense>
      <Suspense fallback={null}>
        <AdPushWorkerGate />
      </Suspense>
      {adsterraNative && !isPaid && canServeProviderAds("adsterra") && (
        <div
          id={`container-${adsterraNative.key}`}
          data-adsterra-native-sitewide="container"
          className="mx-auto w-full max-w-5xl px-4 py-2"
          aria-label={t("Advertisement")}
        />
      )}
      {/* The footer lives outside <main>, so it needs the same desktop rail
          offset or its left edge slides under the rail. */}
      <div className="lg:pl-[var(--rail-w)] lg:transition-[padding-left] lg:duration-300 motion-reduce:transition-none">
        <Suspense fallback={null}>
          <Footer />
        </Suspense>
      </div>
      <BackToTopButton />
      <ErrorBoundary boundaryName="offline-indicator" silent>
        <Suspense fallback={null}>
          <OfflineIndicator />
        </Suspense>
      </ErrorBoundary>
      <ErrorBoundary boundaryName="support-chat" silent>
        <Suspense fallback={null}>
          {liveChatEnabled && <SupportChatWidget />}
        </Suspense>
      </ErrorBoundary>
      <ErrorBoundary boundaryName="dock-and-nav" silent>
        <Suspense fallback={null}>
          <ConversionDock />
          {bottomNavEnabled && <MobileBottomNav />}
          <BottomAdSlot />
        </Suspense>
      </ErrorBoundary>
      <ErrorBoundary boundaryName="command-palette" silent>
        <Suspense fallback={null}>
          <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
        </Suspense>
      </ErrorBoundary>
      {showOnboarding && (
        <ErrorBoundary boundaryName="onboarding-tour" silent>
          <Suspense fallback={null}>
            <OnboardingTour onComplete={() => setShowOnboarding(false)} />
          </Suspense>
        </ErrorBoundary>
      )}
      <ErrorBoundary boundaryName="achievement-toast" silent>
        <Suspense fallback={null}>
          <AchievementToast
            achievements={newAchievements}
            onDismiss={() => setNewAchievements([])}
          />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
