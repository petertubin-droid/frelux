import { test, expect } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Home page smoke tests — verify the landing page loads, has correct
 * branding, and key navigation links work.
 */
test.describe("Home page", () => {
  test("loads and shows FRELUX branding", async ({ page }) => {
    await dismissCookieBanner(page);
    await page.goto("/");
    await expect(page).toHaveTitle(/FRELUX/);
    // The brand home link lives in the header below lg and in the rail at lg
    // and up, so the check is the visible one at whatever width this runs at.
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(
      page
        .getByRole("link", { name: /^FRELUX\b.*\bhome$/i })
        .locator("visible=true")
        .first(),
    ).toBeVisible();
  });

  test("navigates to the calculators page", async ({ page }) => {
    await dismissCookieBanner(page);
    await page.goto("/");
    const calcAccordion = page.locator(
      'footer button[aria-controls="footer-calculators"]',
    );
    if (await calcAccordion.isVisible()) {
      await calcAccordion.click();
    }
    const calcLink = page.locator('footer a[href*="paint-calculator"]').first();
    await calcLink.click();
    await page.waitForLoadState("networkidle");
    expect(page.url()).toContain("/paint-calculator");
  });

  test("has no console errors on load", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const realErrors = errors.filter(
      (e) => !e.includes("supabase") && !e.includes("placeholder"),
    );
    expect(realErrors).toHaveLength(0);
  });
});
