import { afterEach, describe, expect, it } from "vitest";
import { getNativePlatform, isNativeApp, storeName } from "@/lib/native/platform";
import { isInstalledApp, resetAppModeForTests } from "@/lib/app-mode";

afterEach(() => {
  delete window.Capacitor;
  resetAppModeForTests();
});

describe("native store app detection", () => {
  it("is the web when Capacitor is absent or reports the web platform", () => {
    expect(getNativePlatform()).toBeNull();
    window.Capacitor = { isNativePlatform: () => false, getPlatform: () => "web" };
    expect(isNativeApp()).toBe(false);
  });

  it("names Android and iOS inside the store app", () => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android" };
    expect(getNativePlatform()).toBe("android");
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios" };
    expect(getNativePlatform()).toBe("ios");
    expect(storeName("ios")).toBe("the App Store");
    expect(storeName("android")).toBe("Google Play");
  });

  it("survives a broken bridge", () => {
    window.Capacitor = { isNativePlatform: () => { throw new Error("bridge"); } };
    expect(getNativePlatform()).toBeNull();
  });

  it("counts the store app as the installed app, so web ads stay off there", () => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android" };
    resetAppModeForTests();
    expect(isInstalledApp()).toBe(true);
  });
});
