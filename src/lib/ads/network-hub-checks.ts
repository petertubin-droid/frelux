/**
 * Checks shared by the Network Hub admin page and the public ad loaders,
 * so a value the admin is allowed to save is exactly a value the site
 * will serve. Before these existed the admin could save an address the
 * site then silently ignored, and still read "Saved".
 */
import { toPublisherId } from "@/lib/ad-sellers";
import { safeHttpUrl } from "@/lib/house-promo";
export {
  isMonetagAutoZoneId,
  MONETAG_AUTO_ZONE_DIGITS,
} from "@/lib/ad-network-formats";

/** Monetag SDK tag: https://<host>/<route>/<zone-id> or an https .js URL. */
export function isServableMonetagSdkUrl(raw: string): boolean {
  const url = raw.trim();
  return (
    /^https:\/\/[a-z0-9.-]+\/\d+\/\d{5,10}$/i.test(url) ||
    /^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9._-]+)+\.js$/i.test(url)
  );
}

/** Monetag zone ids are numbers (3 to 12 digits), as the rewarded and display loaders read them.
 * Site-wide auto zones are narrower: use `isMonetagAutoZoneId`. */
export function isMonetagZoneId(raw: string): boolean {
  return /^\d{3,12}$/.test(raw.trim());
}

/** AdSense `data-ad-slot` values are digits only. */
export function isAdsenseUnitId(raw: string): boolean {
  return /^\d{6,16}$/.test(raw.trim());
}

/** The Adsterra Direct Link renders only for a parsable https:// address. */
export function isServableDirectLink(raw: string): boolean {
  const url = raw.trim();
  if (!/^https:\/\//i.test(url)) return false;
  return safeHttpUrl(url) !== null;
}

/** A typed publisher id that yields no account number (a typo or placeholder). */
export function publisherIdProblem(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  return toPublisherId(v)
    ? null
    : `"${v}" is not a publisher ID. Use the ca-pub-… number from AdSense > Account > Settings.`;
}

/** Each typed additional publisher id that carries no account number. */
export function invalidPublisherTokens(raw: string): string[] {
  return String(raw ?? "")
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter((p) => p && !toPublisherId(p));
}
