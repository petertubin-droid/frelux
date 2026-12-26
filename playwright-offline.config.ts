import { defineConfig, devices } from "@playwright/test";

/**
 * Offline / installed-app browser checks. Separate from playwright.config.ts
 * because that config switches service workers off, and these tests are
 * about the service worker. Needs a production build (the worker is made by
 * scripts/generate-sw.mjs during `npm run build`).
 *
 *   npm run build && npx playwright test -c playwright-offline.config.ts
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: /offline-app\.spec\.ts/,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:4173",
    serviceWorkers: "allow",
    launchOptions: {
      // Hosts without Playwright's own browser download can point at a
      // system Chromium: PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/chromium
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--proxy-server=http://127.0.0.1:0",
        "--proxy-bypass-list=localhost;127.0.0.1",
      ],
    },
  },
  projects: [{ name: "android-phone", use: { ...devices["Pixel 5"] } }],
  webServer: {
    command: "npm run preview",
    url: "http://localhost:4173",
    reuseExistingServer: true,
  },
});
