import type { CapacitorConfig } from "@capacitor/cli";

/**
 * FRELUX store app (Google Play + Apple App Store).
 *
 * The app bundles the built site (`dist/`) instead of loading freluxtools.com
 * in a web view: Apple rejects thin web wrappers, and a bundled app opens and
 * works offline without the service worker. Build with `npm run cap:sync`.
 *
 * CAPACITOR_APP_ID must match the package name in Play Console and the bundle
 * ID in App Store Connect; it cannot change after the first upload.
 */
const config: CapacitorConfig = {
  appId: process.env.CAPACITOR_APP_ID || "com.freluxtools.app",
  appName: "FRELUX",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      // The page pads itself clear of the status and gesture bars
      // (--frelux-safe-* in index.css). "css" makes Capacitor inject the
      // --safe-area-inset-* values, which older Android WebViews (< 140)
      // otherwise report as 0, leaving the header under the status bar.
      insetsHandling: "css",
    },
  },
};

export default config;
