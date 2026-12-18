import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Browser test: the paint calculator quotes from the coverage rate the
 * administrator configured, and from nothing else.
 *
 * The paint type is served by a stubbed REST layer with a different coverage
 * rate per test, which is exactly the row an administrator edits in Admin,
 * Coverage Rates. The fence is the reported one: 10 partitions, 6 ft by 8 ft,
 * 960 sq ft of both faces.
 *
 *   rate 10 m²/L → 108 sq ft/L → 17.8 L → 1 bucket
 *   rate 6  m²/L →  65 sq ft/L → 29.7 L → 2 buckets
 *
 * If a rate were still written into the code, the second test would quote one
 * bucket and fail.
 */

async function stubPaintTypes(page: Page, coverageRate: number) {
  await page.route(/\/rest\/v1\//, async (route) => {
    const url = route.request().url();
    const body = url.includes("/paint_types")
      ? [
          {
            id: "pt-1",
            name: "Emulsion",
            description: null,
            coverage_rate: coverageRate,
            coverage_unit: "m2_per_liter",
            container_sizes: [4, 20],
            is_active: true,
            sort_order: 1,
            created_at: "2026-01-01",
            updated_at: "2026-01-01",
          },
        ]
      : [];
    await route.fulfill({ status: 200, json: body });
  });
}

async function quoteFence(page: Page) {
  await page.goto("/paint-calculator");
  await page.getByRole("button", { name: /Fence or Gate/i }).first().click();
  await page.getByRole("button", { name: /Continue/i }).click();
  await page.getByRole("button", { name: "Feet", exact: true }).click();
  await page
    .getByRole("spinbutton", { name: /^Length per partition$/ })
    .first()
    .fill("6");
  await page
    .getByRole("spinbutton", { name: /^Height per partition$/ })
    .first()
    .fill("8");
  await page
    .getByRole("spinbutton", { name: /^Partitions$/ })
    .first()
    .fill("10");
  await page.getByRole("button", { name: /Continue/i }).click();
  await page.getByRole("button", { name: /calculate/i }).first().click();
  await expect(page.getByText(/Paintable area/i)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("frelux_market", "NG");
  });
  await dismissCookieBanner(page);
});

test("the configured rate of 10 m²/L quotes one 20 L bucket", async ({
  page,
}) => {
  await stubPaintTypes(page, 10);
  await quoteFence(page);
  await expect(page.getByText(/108 sq ft per coat/i)).toBeVisible();
  await expect(page.getByText(/^1 bucket$/i).first()).toBeVisible();
  await expect(
    page.getByText(/1 × 20 L bucket/i).first(),
  ).toBeVisible();
});

test("the configured rate of 6 m²/L quotes two buckets, with no code change", async ({
  page,
}) => {
  await stubPaintTypes(page, 6);
  await quoteFence(page);
  await expect(page.getByText(/65 sq ft per coat/i)).toBeVisible();
  await expect(page.getByText(/^2 buckets$/i).first()).toBeVisible();
});

test("a paint type with no coverage rate refuses to quote", async ({ page }) => {
  await stubPaintTypes(page, 0);
  await page.goto("/paint-calculator");
  await page.getByRole("button", { name: /Fence or Gate/i }).first().click();
  await page.getByRole("button", { name: /Continue/i }).click();
  await page.getByRole("button", { name: "Feet", exact: true }).click();
  await page
    .getByRole("spinbutton", { name: /^Length per partition$/ })
    .first()
    .fill("6");
  await page
    .getByRole("spinbutton", { name: /^Height per partition$/ })
    .first()
    .fill("8");
  await page
    .getByRole("spinbutton", { name: /^Partitions$/ })
    .first()
    .fill("10");
  await page.getByRole("button", { name: /Continue/i }).click();
  await page.getByRole("button", { name: /calculate/i }).first().click();
  await expect(page.getByText(/Coverage not configured/i).first()).toBeVisible();
  await expect(page.getByText(/Paintable area/i)).toHaveCount(0);
});
