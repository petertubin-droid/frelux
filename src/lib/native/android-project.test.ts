/**
 * The Android project ships in the repo so `npm run cap:sync` and the
 * "Android app" GitHub workflow build the same app. These checks keep the
 * AdMob wiring from drifting: the app ID in the manifest (missing = crash at
 * launch), the rewarded unit release builds fall back to, and the server's
 * ad-unit allow-list.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRELUX_ADMOB_REWARDED, rewardedAdUnit } from "./admob-rewarded";

const manifest = readFileSync("android/app/src/main/AndroidManifest.xml", "utf8");
const gradle = readFileSync("android/app/build.gradle", "utf8");
const capConfig = readFileSync("capacitor.config.ts", "utf8");
const workflow = readFileSync(".github/workflows/android-app.yml", "utf8");

describe("Android app project", () => {
  it("declares the FRELUX AdMob app ID from the same account as the rewarded unit", () => {
    const appId = manifest.match(/com\.google\.android\.gms\.ads\.APPLICATION_ID"\s+android:value="([^"]+)"/)?.[1];
    expect(appId).toBe("ca-app-pub-4906239537212380~2242299038");
    expect(FRELUX_ADMOB_REWARDED.android.split("/")[0]).toBe(appId!.split("~")[0]);
  });

  it("uses a real rewarded unit in release builds and Google's test unit in development", () => {
    expect(rewardedAdUnit("android", { android: FRELUX_ADMOB_REWARDED.android, dev: false })).toEqual({
      adId: "ca-app-pub-4906239537212380/4812622053",
      isTesting: false,
    });
    expect(rewardedAdUnit("android", { dev: true })?.isTesting).toBe(true);
    expect(workflow).toContain(`VITE_ADMOB_REWARDED_ANDROID: ${FRELUX_ADMOB_REWARDED.android}`);
  });

  it("keeps the package name in step with the Capacitor config", () => {
    const configured = capConfig.match(/CAPACITOR_APP_ID \|\| "([^"]+)"/)?.[1];
    expect(gradle).toContain(`applicationId "${configured}"`);
    expect(gradle).toContain(`namespace = "${configured}"`);
  });

  it("never signs with a committed key and lets CI raise the version for each upload", () => {
    expect(gradle).toMatch(/keystore\.properties/);
    expect(gradle).toMatch(/ANDROID_VERSION_CODE/);
    expect(readFileSync("android/.gitignore", "utf8")).toMatch(/keystore\.properties[\s\S]*\*\.jks/);
  });

  it("asks for the advertising ID permission AdMob needs", () => {
    expect(manifest).toContain("com.google.android.gms.permission.AD_ID");
  });
});
