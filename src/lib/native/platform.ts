/**
 * Is FRELUX running inside its native store app (the Capacitor build sold on
 * Google Play and the Apple App Store)?
 *
 * The store app is the only place store rules apply: digital purchases go
 * through Google Play Billing / Apple In-App Purchase, and rewarded videos
 * come from AdMob. The website, including a home-screen install of it, keeps
 * Paystack, Flutterwave and its web ad networks.
 *
 * Capacitor injects `window.Capacitor` before any app code runs, so this is
 * decided synchronously and never changes during a page's life.
 */
export type NativePlatform = "android" | "ios";

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

declare global {
  interface Window {
    Capacitor?: CapacitorGlobal;
  }
}

/** "android" or "ios" inside the store app; null on the web. */
export function getNativePlatform(
  win: Window | undefined = globalThis.window,
): NativePlatform | null {
  const cap = win?.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== "function") return null;
  try {
    if (!cap.isNativePlatform()) return null;
    const platform = cap.getPlatform?.();
    return platform === "android" || platform === "ios" ? platform : null;
  } catch {
    return null;
  }
}

export function isNativeApp(win: Window | undefined = globalThis.window): boolean {
  return getNativePlatform(win) !== null;
}

/** The store's own name, for messages: "Google Play" or "the App Store". */
export function storeName(platform: NativePlatform): string {
  return platform === "android" ? "Google Play" : "the App Store";
}
