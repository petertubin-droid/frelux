// Sentry must initialize BEFORE any other code runs
import "./instrument";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { BrandingProvider } from "@/lib/branding";
import { ThemeProvider } from "@/lib/theme";
import {
  LanguageProvider,
  detectInitialLanguage,
  ensureLanguageLoaded,
} from "@/lib/i18n";
import { CurrencyProvider } from "@/lib/international/currency-context";
import { AccessibilityProvider } from "@/lib/accessibility";
import { DisplayPreferencesProvider } from "@/lib/display-preferences";
import { LazyToaster } from "@/components/ui/LazyToaster";
import { initErrorMonitor } from "@/lib/errorMonitor";
import { installChunkReloadHandler } from "@/lib/chunk-reload";

// Catch stale chunk 404s after fresh deployment and reload cleanly once
installChunkReloadHandler();
import { shouldUnregisterWorker } from "@/lib/sw-cleanup";
import { startPwaLifecycle } from "@/lib/pwa-lifecycle";
import "./index.css";
import { isNativeApp } from "@/lib/native/platform";
import { installCanonicalLinkHrefs } from "@/lib/canonical-link-hrefs";

// Initialize FRELUX error monitoring, global error listeners
initErrorMonitor();

// Field performance: sampled, and loaded after the shell so it never competes
// with first paint for a request.
if (import.meta.env.PROD) {
  void import("@/lib/perf/vitals").then((m) => m.installVitalsReporter());
}

function mount() {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ThemeProvider>
        <LanguageProvider>
          <CurrencyProvider>
            <DisplayPreferencesProvider>
              <AccessibilityProvider>
                <BrandingProvider>
                  <App />
                  <LazyToaster />
                </BrandingProvider>
              </AccessibilityProvider>
            </DisplayPreferencesProvider>
          </CurrencyProvider>
        </LanguageProvider>
      </ThemeProvider>
    </StrictMode>,
  );
}

// Machine dictionaries load per language instead of shipping all of them. The
// visitor's own language is fetched before the first paint, so a /es/ entry page
// renders in Spanish straight away rather than flashing English. English needs
// no fetch at all, and a failed fetch still mounts (curated strings render).
ensureLanguageLoaded(detectInitialLanguage()).finally(mount);

// In-app links carry the trailing-slash address the site serves, so Google
// stops finding the redirecting form. See src/lib/canonical-link-hrefs.ts.
if (!isNativeApp()) installCanonicalLinkHrefs(document);

// Register Service Worker for PWA, only in production
// Not in the native store app: it ships its files inside the app, and the
// ad network's push worker must never run there.
if ("serviceWorker" in navigator && import.meta.env.PROD && !isNativeApp()) {
  window.addEventListener("load", () => {
    // Reap service workers this app no longer uses. Browsers keep them alive
    // long after the registering code is gone, and a stale ad-network worker
    // keeps serving its old zone on a device that has moved on. Our own
    // /app-sw.js and /sw-push.js, and the ad network's /sw.js, are kept;
    // anything else goes, which is what removes a superseded worker.
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          const scriptUrl =
            reg.active?.scriptURL ?? reg.installing?.scriptURL ?? "";
          if (shouldUnregisterWorker(scriptUrl, window.location.origin)) {
            reg.unregister().catch(() => {});
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        navigator.serviceWorker.register("/app-sw.js").then(startPwaLifecycle).catch(() => {
          // Service worker registration failed, app still works without offline support
        });
      });
  });
}
