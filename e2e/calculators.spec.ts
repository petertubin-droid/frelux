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

    // Scope every assertion to the page body. The shell's own navigation
    // carries tool links (the sidebar lists "Wall Screeding"), so an
    // unscoped locator can be satisfied by the menu while the card grid is
    // empty. That is exactly how this spec went green while the grid broke.
    const library = page.getByRole("main");

    // Titles that do not change with the market. A US visitor sees the
    // screeding tool as "Wall Mudding / Skim Coat" (construction-terminology
    // renames it per market), so it is matched under either name below.
    for (const name of [/Paint Calculator/, /Tile Calculator/]) {
      await expect(library.getByRole("link", { name }).first()).toBeVisible();
    }
    await expect(
      library
        .getByRole("link", { name: /Screeding|Mudding|Skim Coat/ })
        .first(),
    ).toBeVisible();

    // The library shows the whole registry on one page since 6b84c725, so a
    // tool that used to sit on page two must now be on the opening page.
    await expect(
      library.getByRole("link", { name: /Wall Finish Estimator/ }).first(),
    ).toBeVisible();
    await expect(library.getByRole("link").first()).toBeVisible();
    expect(await library.getByRole("link").count()).toBeGreaterThan(40);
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
    // Match the link by its name rather than by href: the category listing
    // writes trailing slashes (/paint-calculator/), so an exact href selector
    // stops matching the day the route normalisation changes.
    await page
      .getByRole("main")
      .getByRole("link", { name: /paint calculator/i })
      .first()
      .click();
    await page.waitForURL(/\/paint-calculator\/?$/);
    expect(page.url()).toContain("/paint-calculator");
  });
});
