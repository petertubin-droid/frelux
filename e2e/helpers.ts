/**
 * E2E test helpers for the FRELUX app.
 */

/**
 * Pre-set localStorage flags so the cookie banner and onboarding tour
 * don't appear and intercept clicks during tests.
 *
 * - `frelux_cookie_consent` — prevents the CookieBanner overlay
 * - `frelux_onboarding_complete` — prevents the OnboardingTour overlay
 * - `frelux_entry_seen_v1` — prevents the first-visit EntryExperience
 *   overlay (added 2026-09-30), which is fixed z-[9999] and intercepts
 *   every click until dismissed — the cause of the CI red X since it
 *   landed (fresh CI browser contexts always count as first visits)
 */
export async function dismissCookieBanner(
  page: import("@playwright/test").Page,
): Promise<void> {
  const consent = {
    version: 2,
    categories: { essential: true, analytics: false, advertising: false },
    timestamp: Date.now(),
    source: "banner",
  };
  await page.addInitScript((c) => {
    localStorage.setItem("frelux_cookie_consent", JSON.stringify(c));
    localStorage.setItem("frelux_onboarding_complete", "true");
    localStorage.setItem("frelux_entry_seen_v1", "1");
  }, consent);
}

/**
 * Plan Studio opens as the full-screen CAD workspace on a desktop and on a
 * touch screen held landscape (2026-12-26). Specs that measure the studio as
 * part of the page start with the visitor's own "leave the workspace" choice
 * stored, as a visitor who prefers the page view would have it.
 */
export async function preferStudioPageView(
  page: import("@playwright/test").Page,
): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("frelux.planStudio.workspace", "off");
  });
}
