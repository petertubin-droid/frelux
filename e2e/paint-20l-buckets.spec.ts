import { test, expect } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Browser test: the paint calculator quotes ONLY whole 20 L buckets.
 * Supabase is stubbed in the browser so the wizard renders offline with a
 * paint type that (wrongly) also lists 4 L tins — they must be ignored.
 */
test.beforeEach(async ({ page }) => {
  // The 20 L bucket rule is the Nigerian paint trade's. Without a saved
  // market the app picks one from the browser, and GitHub's runners read as
  // the US, which quotes in US containers: pin the market under test.
  await page.addInitScript(() => {
    window.localStorage.setItem("frelux_market", "NG");
  });
  await dismissCookieBanner(page);
  await page.route(/\/rest\/v1\//, async (route) => {
    const url = route.request().url();
    const body = url.includes("/paint_types")
      ? [
          {
            id: "pt-1",
            name: "Emulsion",
            description: null,
            coverage_rate: 10,
            coverage_unit: "m2_per_liter",
            container_sizes: [1, 4, 20],
            is_active: true,
            sort_order: 1,
            created_at: "2026-01-01",
            updated_at: "2026-01-01",
          },
        ]
      : [];
    await route.fulfill({ status: 200, json: body });
  });
});

test("fence quote is in 20 L buckets only", async ({ page }) => {
  await page.goto("/paint-calculator");
  await page.getByRole("button", { name: /Fence or Gate/i }).first().click();
  await page.getByRole("button", { name: /Continue/i }).click();
  await page.getByRole("button", { name: /^met(er|re)s$/i }).click();
  await page.getByLabel("Length per partition").fill("6");
  await page.getByLabel("Height per partition").fill("5");
  await page
    .getByRole("spinbutton", { name: "Partitions", exact: true })
    .fill("25");
  await page.getByRole("button", { name: /Continue/i }).click();
  await page.getByRole("button", { name: /calculate/i }).first().click();
  const body = page.locator("body");
  await expect(body).toContainText(/\d+ × 20 L bucket/, { timeout: 15_000 });
  await expect(body).not.toContainText(/× (1|4|5|10) L (can|tin)/);
});

test("calculator does not advertise small paint tins", async ({ page }) => {
  await page.goto("/paint-calculator");
  await expect(page).toHaveURL(/paint-calculator/);
  await expect(page.locator("body")).not.toContainText(/1, 4, 20 L/);
});
