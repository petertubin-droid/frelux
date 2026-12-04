import { test, expect } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * /calculators is now a permanent redirect to /construction-tools
 * (commit 92034e88 — "unified tool library replacing the
 * Calculators/Estimators split"). These specs verify the legacy URL
 * still lands on the tool library, that the core finish calculators
 * are listed there, and that the paint calculator is navigable.
 */
test.describe("Calculators legacy route", () => {
  test("redirects to the unified tool library and lists core calculators", async ({
    page,
  }) => {
    await dismissCookieBanner(page);
    await page.goto("/calculators");
    await page.waitForLoadState("networkidle");

    // The legacy URL must redirect to the unified tool library.
    expect(page.url()).toContain("/construction-tools");

    // Card titles from the CONSTRUCTION_TOOLS registry (finishes group).
    // The library pages the registry ten cards at a time, so only the first
    // ten tools are on the opening page.
    const firstPageTools = [
      "Paint Calculator",
      "Wall Screeding",
      "Tile Calculator",
    ];

    for (const tool of firstPageTools) {
      await expect(
        page.getByRole("link", { name: new RegExp(tool) }).first(),
      ).toBeVisible();
    }

    // Wall Finish Estimator is the eleventh tool in registry order, so it is
    // the first card on page two.
    await page.goto("/construction-tools?page=2");
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("link", { name: /Wall Finish Estimator/ }).first(),
    ).toBeVisible();
  });

  test("navigates to the paint calculator", async ({ page }) => {
    await dismissCookieBanner(page);
    // The library is grouped by audience and build stage (bfc24ffd), so the
    // finishes trade lives on its own category route, /tools/finishes.
    await page.goto("/tools/finishes");
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("heading", { name: /^Materials & Finishes/ }),
    ).toBeVisible();

    // Scope to the page body so the navigation menu's own tool links cannot
    // satisfy the locator; the card links straight to the calculator.
    await page
      .getByRole("main")
      .locator('a[href="/paint-calculator"]')
      .first()
      .click();
    await page.waitForURL(/\/paint-calculator/);
    expect(page.url()).toContain("/paint-calculator");
  });
});
