/**
 * Is FRELUX running as an installed app (the Android app from Google Play, or
 * the web app added to a home screen) rather than in a browser tab?
 *
 * Google Play does not allow AdSense or other web ad networks inside an
 * Android app wrapper (a Trusted Web Activity or WebView), and it requires
 * Google Play Billing for digital purchases made inside the app. So ads,
 * watch-an-ad unlocks and external checkout all ask here first.
 *
 * Signals, any one of which is enough:
 *  - the native store app (Capacitor), see src/lib/native/platform.ts.
 *  - `?source=app` on the URL: the manifest's start_url carries it, so every
 *    launch from the Play Store app or a home-screen icon starts with it.
 *  - a referrer of `android-app://...`: what a Trusted Web Activity reports
 *    on its first page.
 *  - a standalone, fullscreen or minimal-ui display mode, or iOS's
 *    navigator.standalone.
 *  - the session flag set by an earlier page of this session, so the answer
 *    survives a reload or a link that drops the query string.
 *
 * The flag lives in sessionStorage on purpose. A Trusted Web Activity shares
 * Chrome's storage, so a localStorage flag would make the visitor's ordinary
 * Chrome tabs behave like the app too.
 *
 * index.html runs the same check inline before the AdSense loader, so the
 * loader starts paused in the app; keep the two in step.
 */

import { isNativeApp } from "@/lib/native/platform";

export const APP_MODE_SESSION_KEY = "frelux_app_mode";
export const APP_MODE_QUERY = "source";
export const APP_MODE_QUERY_VALUE = "app";
export const APP_START_URL = `/?${APP_MODE_QUERY}=${APP_MODE_QUERY_VALUE}`;
const DISPLAY_MODE_QUERY =
  "(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)";

declare global {
  interface Window {
    /** Set by the inline check in index.html. */
    __FRELUX_APP_MODE__?: boolean;
  }
}

export interface AppModeEnvironment {
  search: string;
  referrer: string;
  displayModeMatches: boolean;
  iosStandalone: boolean;
  sessionFlag: boolean;
}

/** Pure decision, so it can be tested without a browser. */
export function isAppEnvironment(env: AppModeEnvironment): boolean {
  if (env.sessionFlag) return true;
  if (env.referrer.startsWith("android-app://")) return true;
  if (env.displayModeMatches || env.iosStandalone) return true;
  try {
    return (
      new URLSearchParams(env.search).get(APP_MODE_QUERY) === APP_MODE_QUERY_VALUE
    );
  } catch {
    return false;
  }
}

function readEnvironment(win: Window): AppModeEnvironment {
  let sessionFlag = false;
  try {
    sessionFlag = win.sessionStorage.getItem(APP_MODE_SESSION_KEY) === "1";
  } catch {
    /* storage blocked */
  }
  let displayModeMatches = false;
  try {
    displayModeMatches = Boolean(win.matchMedia?.(DISPLAY_MODE_QUERY).matches);
  } catch {
    /* no matchMedia */
  }
  return {
    search: win.location?.search ?? "",
    referrer: win.document?.referrer ?? "",
    displayModeMatches,
    iosStandalone:
      (win.navigator as Navigator & { standalone?: boolean }).standalone === true,
    sessionFlag,
  };
}

let cached: boolean | null = null;

/**
 * True when this page is running inside the installed app. Decided once per
 * page load (a session never stops being the app), and remembered for the
 * rest of the session.
 */
export function isInstalledApp(win: Window | undefined = globalThis.window): boolean {
  if (!win) return false;
  if (cached !== null) return cached;
  const inApp =
    win.__FRELUX_APP_MODE__ === true ||
    isNativeApp(win) ||
    isAppEnvironment(readEnvironment(win));
  if (inApp) {
    try {
      win.sessionStorage.setItem(APP_MODE_SESSION_KEY, "1");
    } catch {
      /* storage blocked: the inline flag and the query still hold this load */
    }
    win.document?.documentElement?.setAttribute("data-app-mode", "app");
  }
  cached = inApp;
  return inApp;
}

/** Tests only: forget the cached answer. */
export function resetAppModeForTests(): void {
  cached = null;
}
