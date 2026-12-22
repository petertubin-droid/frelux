import { test, expect } from "@playwright/test";

/**
 * Browser check: shops and materials are listed through clearly separate
 * paths. Runs signed out, so it is safe against production; posting itself is
 * covered by the behavioural tests and the signed-in run below.
 *
 *   npx playwright test -c playwright-live.config.ts e2e/marketplace-shop-vs-material.spec.ts
 *
 * Set E2E_BASE_URL to run against a local preview instead of freluxtools.com.
 */
const base = process.env.E2E_BASE_URL ?? "";

test.describe("marketplace: shop versus material", () => {
  test("the marketplace offers Sell materials and Add your shop separately", async ({
    page,
  }) => {
    await page.goto(`${base}/marketplace/`);
    const shop = page.getByRole("link", { name: "Add your shop" }).first();
    const materials = page.getByRole("link", { name: "Sell materials" }).first();
    await expect(shop).toBeVisible();
    await expect(materials).toBeVisible();
    await expect(shop).toHaveAttribute("href", /\/marketplace\/products\/post\/\?kind=shop/);
    await expect(materials).toHaveAttribute("href", /\/marketplace\/products\/post\/$/);
  });

  test("the Shops tab's main button opens the shop form", async ({ page }) => {
    await page.goto(`${base}/marketplace/?tab=products&kind=shop`);
    const cta = page.locator('a[href*="/marketplace/products/post/?kind=shop"]').first();
    await expect(cta).toBeVisible();
  });
});

/**
 * Signed-in check. Provide a Supabase session for a disposable test account as
 * E2E_SUPABASE_SESSION (the JSON the app keeps in localStorage) and its storage
 * key as E2E_SUPABASE_STORAGE_KEY. Skipped when they are not set.
 */
const session = process.env.E2E_SUPABASE_SESSION;
const storageKey = process.env.E2E_SUPABASE_STORAGE_KEY;

test.describe("marketplace: signed-in shop form", () => {
  test.skip(!session || !storageKey, "needs a disposable test session");

  test("a shop form asks for shop details and hides price and stock", async ({
    page,
  }) => {
    await page.goto(`${base}/`);
    await page.evaluate(
      ([key, value]) => {
        localStorage.setItem(key, value);
        sessionStorage.setItem("frelux_onboarding_checked", "1");
      },
      [storageKey!, session!],
    );
    await page.goto(`${base}/marketplace/products/post/?kind=shop`);
    await expect(page.getByRole("radio", { name: /shop or business/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(page.getByLabel("Shop name *")).toBeVisible();
    await expect(page.getByLabel("Opening hours")).toBeVisible();
    await expect(page.getByPlaceholder("e.g. 15000")).toBeHidden();
    await page.getByRole("radio", { name: /material or product/i }).click();
    await expect(page).not.toHaveURL(/kind=shop/);
    await expect(page.getByPlaceholder("e.g. 15000")).toBeVisible();
  });
});
