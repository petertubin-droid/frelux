import { siteConfig } from "@/config/site";
import {
  getStoredConsent,
  hasConsent,
  type CookieConsent,
} from "@/lib/cookie-consent";

/**
 * Ad-serving consent gate - the Heartsyncx pattern applied to Frelux.
 *
 * Consent rules:
 *  - Google AdSense always serves. Without the advertising category it
 *    requests Non-Personalized Ads (NPA) per Google policy, so a first-time
 *    visitor who has not answered the banner still sees AdSense ads.
 *  - Personalization-heavy networks (Monetag, Adsterra, and every other
 *    third-party ad network) require the `advertising` consent category.
 *
 * Frelux previously injected ad scripts without a consent gate - this
 * module is the single source of truth for that gate, consumed by AdSlot
 * (in-slot rendering), Layout (site-wide script injection) and the
 * Adsterra Direct Link renderer.
 *
 * Rewarded flows (monetag-rewarded / adsense-rewarded) are opt-in user
 * actions, not passive tracking; they keep their own gating.
 */

/** True once the visitor has answered the consent banner (either way). */
export function hasAnyConsentChoice(): boolean {
  return getStoredConsent() !== null;
}

/** The stored consent record, or null when the banner is unanswered. */
export function currentAdConsent(): CookieConsent | null {
  return getStoredConsent();
}

/** True when the visitor granted the advertising consent category. */
export function hasAdvertisingConsent(): boolean {
  return hasConsent("advertising");
}

/**
 * Whether a provider may serve ads to this visitor right now.
 *
 * - google_adsense (and its media_net shim) → always allowed. Until the
 *   visitor grants advertising, units are pushed as Non-Personalized Ads
 *   (see shouldRequestNonPersonalizedAds), which Google serves without
 *   consent. Before this, an unanswered banner meant no ads at all, and most
 *   visitors never answer it.
 * - Every other network (monetag, adsterra, propellerads, ezoic, …) →
 *   requires the advertising category (an explicit "Accept").
 */
/**
 * Test-only override for the third-party review switch.
 *
 * Production reads siteConfig. Provider component tests exercise Adsterra and
 * Monetag behaviour that the switch deliberately disables while AdSense is
 * reviewing the site, so they flip this in a beforeEach and reset it after.
 */
let thirdPartyOverride: boolean | null = null;

export function setThirdPartyNetworksForTests(value: boolean | null): void {
  thirdPartyOverride = value;
}

function thirdPartyNetworksEnabled(): boolean {
  return thirdPartyOverride ?? siteConfig.ads.thirdPartyNetworksEnabled;
}

export function canServeProviderAds(slug: string): boolean {
  // Google's review sees the whole page: another network's pop-unders or push
  // ads can sink an AdSense application on their own. Google's own providers
  // stay available; every third-party network is off while the switch is off.
  if (
    slug !== "google_adsense" &&
    slug !== "media_net" &&
    !thirdPartyNetworksEnabled()
  ) {
    return false;
  }
  if (slug === "google_adsense" || slug === "media_net") return true;
  return hasAdvertisingConsent();
}

/**
 * True when an AdSense unit should be pushed with
 * requestNonPersonalizedAds: 1 (no advertising consent granted).
 */
export function shouldRequestNonPersonalizedAds(): boolean {
  return !hasAdvertisingConsent();
}

/** Event names dispatched when the visitor's consent changes. */
export const CONSENT_CHANGE_EVENTS = [
  "frelux:cookie-consent",
  "frelux:cookie-consent-withdrawn",
] as const;

/** Subscribe to consent changes (banner accept/reject, settings, withdraw). */
export function onConsentChange(cb: () => void): () => void {
  const handler = () => cb();
  CONSENT_CHANGE_EVENTS.forEach((e) => window.addEventListener(e, handler));
  return () => {
    CONSENT_CHANGE_EVENTS.forEach((e) =>
      window.removeEventListener(e, handler),
    );
  };
}
