/**
 * Writes dist/.well-known/assetlinks.json from ANDROID_PACKAGE_NAME and
 * ANDROID_SHA256_CERT_FINGERPRINTS (see scripts/lib/assetlinks.mjs).
 *
 * Not set: prints a reminder and writes nothing, so the website still builds
 * before the Play app exists. Set but wrong: fails the build, because a wrong
 * fingerprint silently gives the app an address bar.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { buildAssetLinks } from "./lib/assetlinks.mjs";

const result = buildAssetLinks({
  packageName: process.env.ANDROID_PACKAGE_NAME,
  fingerprints: process.env.ANDROID_SHA256_CERT_FINGERPRINTS,
});

if (result === null) {
  console.warn(
    "⚠️  assetlinks.json not written: set ANDROID_PACKAGE_NAME and ANDROID_SHA256_CERT_FINGERPRINTS " +
      "(Play Console → App integrity → App signing key) so the Play app opens without an address bar.",
  );
  process.exit(0);
}
if (result.error) {
  console.error(`❌ assetlinks.json: ${result.error}`);
  process.exit(1);
}
mkdirSync("dist/.well-known", { recursive: true });
writeFileSync("dist/.well-known/assetlinks.json", `${JSON.stringify(result.json, null, 2)}\n`);
console.log(
  `✅ assetlinks.json written for ${result.json[0].target.package_name} ` +
    `(${result.json[0].target.sha256_cert_fingerprints.length} fingerprint(s))`,
);
