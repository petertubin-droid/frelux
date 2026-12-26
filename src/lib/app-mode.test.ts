import { afterEach, describe, expect, it } from "vitest";
import {
  APP_START_URL,
  isAppEnvironment,
  isInstalledApp,
  resetAppModeForTests,
} from "./app-mode";
import { adsAllowedForViewer } from "./ad-entitlement";
import { firstBlockingGate } from "./ad-gate";
import manifest from "../../public/manifest.json";

const browserTab = {
  search: "",
  referrer: "https://www.google.com/",
  displayModeMatches: false,
  iosStandalone: false,
  sessionFlag: false,
};

afterEach(() => {
  resetAppModeForTests();
  sessionStorage.clear();
  document.documentElement.removeAttribute("data-app-mode");
  delete window.__FRELUX_APP_MODE__;
  window.history.replaceState(null, "", "/");
});

describe("isAppEnvironment", () => {
  it("is a browser tab by default", () => {
    expect(isAppEnvironment(browserTab)).toBe(false);
  });

  it.each([
    ["the manifest start URL", { search: "?source=app" }],
    ["a Trusted Web Activity referrer", { referrer: "android-app://com.freluxtools.app/" }],
    ["a standalone display mode", { displayModeMatches: true }],
    ["an iOS home-screen launch", { iosStandalone: true }],
    ["an earlier page of this session", { sessionFlag: true }],
  ])("recognises the app from %s", (_label, change) => {
    expect(isAppEnvironment({ ...browserTab, ...change })).toBe(true);
  });

  it("does not treat a different source value as the app", () => {
    expect(isAppEnvironment({ ...browserTab, search: "?source=apple" })).toBe(false);
  });
});

describe("isInstalledApp", () => {
  it("remembers the app for the session, but not in localStorage", () => {
    window.history.replaceState(null, "", APP_START_URL);
    expect(isInstalledApp()).toBe(true);
    expect(sessionStorage.getItem("frelux_app_mode")).toBe("1");
    expect(localStorage.getItem("frelux_app_mode")).toBeNull();
    expect(document.documentElement.getAttribute("data-app-mode")).toBe("app");

    // A later page without the query string is still the app.
    resetAppModeForTests();
    window.history.replaceState(null, "", "/tools");
    expect(isInstalledApp()).toBe(true);
  });

  it("follows the inline check in index.html", () => {
    window.__FRELUX_APP_MODE__ = true;
    expect(isInstalledApp()).toBe(true);
  });

  it("is false in an ordinary tab", () => {
    expect(isInstalledApp()).toBe(false);
    expect(document.documentElement.hasAttribute("data-app-mode")).toBe(false);
  });
});

describe("ads inside the installed app", () => {
  it("a free viewer gets ads in a browser tab but none in the app", () => {
    expect(adsAllowedForViewer({ isPaid: false, loading: false })).toBe(true);
    resetAppModeForTests();
    window.__FRELUX_APP_MODE__ = true;
    expect(adsAllowedForViewer({ isPaid: false, loading: false })).toBe(false);
  });

  it("the page-level ad gate stops at the installed-app gate", () => {
    const base = {
      pathname: "/tools",
      isPaid: false,
      authLoading: false,
      hasConsentChoice: true,
      slowNetwork: false,
    };
    expect(firstBlockingGate(base)).toBeNull();
    expect(firstBlockingGate({ ...base, installedApp: true })).toBe("installed-app");
  });

  it("the manifest launches into app mode", () => {
    expect(manifest.start_url).toBe(APP_START_URL);
  });
});
