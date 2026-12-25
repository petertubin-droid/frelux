/**
 * Monetag integration bridge.
 *
 * Monetag serves FRELUX via a website multi-tag zone (tag.min.js) plus an
 * optional SDK script for zones created through the Monetag dashboard
 * ("SDK" / rewarded zones). Both are client-side only, zone IDs and SDK
 * URLs are public values exposed to every visitor, not secrets.
 *
 * Two display modes, resolved at runtime:
 *
 * 1. SDK mode, if the SDK script is configured (provider credential
 *    `sdk_url`, or the script was already loaded), it exposes a global
 *    `show_<zone>()` function returning a Promise that resolves when the
 *    rewarded ad is watched and closed. This is the preferred path: it
 *    gives a true completion callback.
 *
 * Standard website tag mode has no completion callback and is not a
 * rewarded-ad proof. It may be used for display placements elsewhere, but
 * it must never resolve a rewarded flow or authorize a credit grant.
 */

import type { DbAdProvider } from "@/types/database";
import { adDebug, instrumentScript } from "@/lib/ad-diagnostics";
import { MONETAG_TAG_URL, MONETAG_TAG_DOMAIN } from "@/lib/ad-network-formats";

/**
 * Monetag multi-tag CDN. `data-domain` pins the tag's config/module
 * requests to this domain so the site CSP can reliably allow it
 * (mirrors the tag already embedded in index.html).
 */

export interface MonetagShowResult {
  /** How the ad was served. */
  mode: "sdk" | "tag";
  /** SDK mode: whether Monetag reported a monetized ("valued") event. */
  valued: boolean | null;
  /** SDK mode: Monetag's estimated revenue for the impression, if reported. */
  estimatedPrice: number | null;
}

/**
 * Resolve the Monetag zone ID from the Verified provider only
 * (Admin → Ads → Monetag → "Rewarded Zone ID" credential for rewarded
 * flows, falling back to the shared "Zone ID" credential, then the
 * provider's `zone_id` / `sub_id` settings). There is deliberately NO
 * hardcoded fallback: if the Admin has not configured a zone, this returns
 * null and callers must not serve or inject any Monetag tag. Zone IDs are
 * public client-side values, not secrets, the requirement to keep them in
 * Admin is about controlling which zone serves production traffic.
 */
export function getMonetagZone(provider?: DbAdProvider | null): string | null {
  const creds = (provider?.credentials ?? {}) as Record<string, unknown>;
  const settings = (provider?.settings ?? {}) as Record<string, unknown>;
  const raw =
    creds.rewarded_zone_id ??
    settings.rewarded_zone_id ??
    creds.zone_id ??
    settings.zone_id ??
    settings.sub_id;
  const zone =
    typeof raw === "string" || typeof raw === "number"
      ? String(raw).trim()
      : "";
  return zone || null;
}

/**
 * Resolve the Monetag DISPLAY zone ID, the website multi-tag zone used
 * by tag.min.js for display formats (onclick, vignette, in-page push).
 *
 * This deliberately does NOT fall back to `rewarded_zone_id`: rewarded
 * SDK zones (e.g. omg10.com/4/<id>) are only servable through the SDK
 * script, and requesting them through the website tag endpoint returns
 * 404, which silently disables ALL display ads site-wide. Only the
 * Verified display "Zone ID" (or legacy `format` credential)
 * belongs in the website tag's data-zone attribute.
 */
export function getMonetagDisplayZone(
  provider?: DbAdProvider | null,
): string | null {
  const creds = (provider?.credentials ?? {}) as Record<string, unknown>;
  const settings = (provider?.settings ?? {}) as Record<string, unknown>;
  const raw = creds.zone_id ?? settings.zone_id ?? creds.format;
  const zone =
    typeof raw === "string" || typeof raw === "number"
      ? String(raw).trim()
      : "";
  return zone || null;
}

/**
 * Monetag in-page push zone.
 *
 * Admin -> Ads saves the dedicated push zone as `inpage_push_zone_id` (the
 * same key Layout's site-wide auto zones read); `push_zone_id` / `push_zone`
 * are older spellings still honoured. A dedicated value must be a 4 to 10
 * digit zone ID (the rule the site-wide tags use); a malformed one resolves
 * to null rather than serving push on another zone. Only when no dedicated
 * zone is set does push ride the display zone (Monetag lets a zone carry
 * both formats), and that too must be numeric.
 */
export function getMonetagPushZone(
  provider?: DbAdProvider | null,
): string | null {
  const creds = (provider?.credentials ?? {}) as Record<string, unknown>;
  const settings = (provider?.settings ?? {}) as Record<string, unknown>;
  const text = (raw: unknown) =>
    typeof raw === "string" || typeof raw === "number"
      ? String(raw).trim()
      : "";
  const dedicated = [
    creds.inpage_push_zone_id,
    creds.push_zone_id,
    settings.push_zone_id,
    settings.push_zone,
  ]
    .map(text)
    .find((v) => v.length > 0);
  if (dedicated) return /^\d{4,10}$/.test(dedicated) ? dedicated : null;
  const display = getMonetagDisplayZone(provider) ?? "";
  return /^\d{3,12}$/.test(display) ? display : null;
}

/**
 * Resolve the optional Monetag Native Banner zone (from the provider
 * dashboard). Monetag's in-page display format, a Native Banner, renders
 * into the SDK container AdSlot provides. Zone IDs are numeric; anything
 * else resolves to null (no in-page display) so we never inject a bogus tag.
 */
export function getMonetagNativeZone(
  provider?: DbAdProvider | null,
): string | null {
  const creds = (provider?.credentials ?? {}) as Record<string, unknown>;
  const raw = creds.native_banner_zone_id;
  const zone =
    typeof raw === "string" || typeof raw === "number"
      ? String(raw).trim()
      : "";
  return /^\d{3,12}$/.test(zone) ? zone : null;
}

/** Resolve the optional Monetag SDK script URL (from the provider dashboard). */
export function getMonetagSdkUrl(
  provider?: DbAdProvider | null,
): string | null {
  const creds = (provider?.credentials ?? {}) as Record<string, unknown>;
  const raw = creds.sdk_url;
  if (typeof raw !== "string" || !raw.trim()) return null;
  const url = raw.trim();
  return url.startsWith("https://") ? url : null;
}

function injectScript(
  src: string,
  attrs: Record<string, string>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-monetag-src="${src}"]`,
    );
    if (existing) {
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.async = true;
    s.setAttribute("data-monetag-src", src);
    s.setAttribute("data-cfasync", "false");
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    instrumentScript("monetag", s, "script");
    s.onload = () => {
      adDebug("monetag", "script:loaded", { src });
      resolve();
    };
    s.onerror = () => {
      adDebug("monetag", "script:error", { src });
      reject(new Error("Monetag script failed to load"));
    };
    document.head.appendChild(s);
  });
}

/**
 * Derive the zone a Monetag SDK script URL actually serves. SDK URLs
 * carry their zone in the path (e.g. https://omg10.com/4/11712895 →
 * 11712895) and create the global show_<zone>() for THAT zone, not for
 * whatever zone ID is passed as the data-zone attribute. When FRELUX
 * configured only a display zone_id but the SDK URL points at a rewarded
 * SDK zone, resolving the SDK's own zone is what makes the show_<zone>()
 * callback (and therefore a real completion signal) reachable.
 */
export function getMonetagSdkZone(
  sdkUrl: string | null | undefined,
): string | null {
  if (!sdkUrl) return null;
  const m = sdkUrl.match(/\/(?:4|loader)\/(\d{4,12})/);
  return m ? m[1] : null;
}

/** Load the Monetag website multi-tag for a zone (deduped). */
export function loadMonetagTag(zone: string): Promise<void> {
  return injectScript(MONETAG_TAG_URL, {
    "data-zone": zone,
    "data-domain": MONETAG_TAG_DOMAIN,
  });
}

/** Load the Monetag SDK script for a zone (deduped). Creates `show_<zone>()`. */
export function loadMonetagSdk(sdkUrl: string, zone: string): Promise<void> {
  return injectScript(sdkUrl, {
    "data-zone": zone,
    "data-sdk": `show_${zone}`,
  });
}

type MonetagShowFn = (
  opts?: Record<string, unknown>,
) => Promise<Record<string, unknown>>;

function getSdkShowFn(zone: string): MonetagShowFn | null {
  const fn = (window as unknown as Record<string, unknown>)[`show_${zone}`];
  return typeof fn === "function" ? (fn as MonetagShowFn) : null;
}

/**
 * Show a Monetag rewarded ad.
 *
 * Must be called from a direct user gesture (e.g. the "Watch Ad" button's
 * click handler), mobile browsers block window-opening ad formats outside
 * a tap, which is why this is invoked inside `watchAd()`.
 *
 * - If the SDK is available (loaded or loadable), shows the rewarded ad and
 *   resolves when the user finishes watching it.
 * - If no SDK completion callback is available, rejects. A display tag
 *   load or elapsed timer cannot prove that a rewarded view completed.
 */
export async function showMonetagRewardedAd(opts: {
  zone: string;
  /** User/session identifier passed through to Monetag postbacks. */
  ymid?: string;
  /** Placement label for Monetag reporting. */
  requestVar?: string;
  sdkUrl?: string | null;
  /** Max seconds to wait for the SDK script to load before falling back to tag mode. */
  sdkTimeoutMs?: number;
  /** Minimum watch time in milliseconds before resolving in tag mode.
   * Ensures the user actually waits for the ad period before the reward is granted. */
  minWatchTimeMs?: number;
}): Promise<MonetagShowResult> {
  const { zone, ymid, requestVar, sdkUrl } = opts;
  const sdkTimeoutMs = opts.sdkTimeoutMs ?? 4000;
  const minWatchTimeMs = opts.minWatchTimeMs ?? 5000;

  // The SDK script URL carries its own zone (e.g. /4/11712895); the show_
  // global is created for THAT zone. Prefer it over the passed zone when they
  // differ, so the completion callback is actually reachable.
  const sdkZone = getMonetagSdkZone(sdkUrl) ?? zone;

  // SDK mode: function already present (script loaded previously) or loadable
  const existingFn = getSdkShowFn(sdkZone);
  if (existingFn) {
    adDebug("monetag", "rewarded:sdk-show", { zone: sdkZone });
    const result = await existingFn({ type: "end", ymid, requestVar });
    return {
      mode: "sdk",
      valued: result?.reward_event_type === "valued",
      estimatedPrice:
        typeof result?.estimated_price === "number"
          ? (result.estimated_price as number)
          : null,
    };
  }

  if (sdkUrl) {
    try {
      await Promise.race([
        loadMonetagSdk(sdkUrl, sdkZone),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("SDK load timeout")), sdkTimeoutMs),
        ),
      ]);
      const fn = getSdkShowFn(sdkZone);
      if (fn) {
        const result = await fn({ type: "end", ymid, requestVar });
        return {
          mode: "sdk",
          valued: result?.reward_event_type === "valued",
          estimatedPrice:
            typeof result?.estimated_price === "number"
              ? (result.estimated_price as number)
              : null,
        };
      }
    } catch {
      // SDK unavailable, fall through to the website tag below.
    }
  }

  // The standard site tag has no callback proving a user completed a
  // rewarded view. Never translate script load or time spent into a reward.
  throw new Error(
    "Monetag rewarded ads require a configured SDK zone with a completion callback. The display tag cannot verify a rewarded view.",
  );
}
