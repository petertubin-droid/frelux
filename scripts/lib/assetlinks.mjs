/**
 * Digital Asset Links for the Google Play app (a Trusted Web Activity).
 *
 * Chrome only opens freluxtools.com full-screen inside the Play app when
 * https://freluxtools.com/.well-known/assetlinks.json names the app's package
 * and the SHA-256 fingerprint of the key Google Play signs it with. Without it
 * the app shows a browser address bar, which Play reviewers reject.
 *
 * The values come from the owner (Play Console → Test and release → App
 * integrity → App signing key certificate), so they are build settings, not
 * code: ANDROID_PACKAGE_NAME and ANDROID_SHA256_CERT_FINGERPRINTS (comma
 * separated; list the upload key too if testers install a locally signed
 * build).
 */
const PACKAGE = /^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/;
const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

/** Normalise "aa:bb..." / "AABB..." to "AA:BB:...". Returns null when invalid. */
export function normaliseFingerprint(raw) {
  const hex = String(raw).trim().toUpperCase().replace(/[^0-9A-F]/g, "");
  if (hex.length !== 64) return null;
  const value = hex.match(/.{2}/g).join(":");
  return FINGERPRINT.test(value) ? value : null;
}

/**
 * The assetlinks.json body as { json }, or { error } explaining what is wrong,
 * or null when neither setting is present (nothing to publish yet).
 */
export function buildAssetLinks({ packageName, fingerprints }) {
  const pkg = (packageName ?? "").trim();
  const list = (fingerprints ?? "")
    .split(/[\s,]+/)
    .map((f) => f.trim())
    .filter(Boolean);
  if (!pkg && list.length === 0) return null;
  if (!PACKAGE.test(pkg)) {
    return { error: `ANDROID_PACKAGE_NAME "${pkg}" is not a valid Android package name.` };
  }
  if (list.length === 0) {
    return { error: "ANDROID_SHA256_CERT_FINGERPRINTS is empty." };
  }
  const normalised = list.map(normaliseFingerprint);
  const bad = list.filter((_, i) => normalised[i] === null);
  if (bad.length > 0) {
    return { error: `Not a SHA-256 fingerprint: ${bad.join(", ")}` };
  }
  return {
    json: [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: pkg,
          sha256_cert_fingerprints: [...new Set(normalised)],
        },
      },
    ],
  };
}
