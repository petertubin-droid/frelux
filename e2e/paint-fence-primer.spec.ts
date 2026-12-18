import { test, expect } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Browser test for the reported fence: 6 ft between pillars, 8 ft high, 10
 * partitions, wall primer included.
 *
 * 10 × 6 × 8 × 2 faces = 960 sq ft = 89.19 m².
 * Paint: 89.19 × 2 coats ÷ 10 m²/L = 17.8 L, so 1 × 20 L bucket, 2.2 L spare.
 * Primer: 89.19 ÷ (10 × 1.3) = 6.9 L, so 1 × 20 L bucket, 13.1 L spare.
 * The page must ask for two buckets, and say what each one is for.
 *
 * Supabase is stubbed in the browser so the wizard renders offline with the
 * same paint type and coverage the unit tests use.
 */
test.beforeEach(async ({ page }) => {
  // Pin the market: without one the app picks from the browser, and the pack
  // wording and 20 L rule under test are the Nigerian paint trade's.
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

async function ownerFence(page: import("@playwright/test").Page) {
  await page.goto("/paint-calculator");
  await page.getByRole("button", { name: /Fence or Gate/i }).first().click();
  await page.getByRole("button", { name: /Continue/i }).click();
  await page.getByRole("button", { name: "Feet", exact: true }).click();
  await page.getByLabel("Length per partition").fill("6");
  await page.getByLabel("Height per partition").fill("8");
  await page
    .getByRole("spinbutton", { name: "Partitions", exact: true })
    .fill("10");
  await page.getByRole("button", { name: /Continue/i }).click();
}

test("a primed fence asks for the paint bucket and the primer bucket", async ({
  page,
}) => {
  await ownerFence(page);

  // Turn the primer on where it lives, beside its own wording.
  // The row that holds the primer wording and the switch itself.
  const primerRow = page.locator(
    'div:has(> button[role="switch"]):has-text("Include primer / sealer")',
  );
  await primerRow.first().locator('button[role="switch"]').click();

  await page.getByRole("button", { name: /calculate/i }).first().click();

  const body = page.locator("body");
  await expect(body).toContainText(/960 sq ft/, { timeout: 15_000 });
  // The headline counts both products, and the sub-line says so.
  await expect(body).toContainText(/2 buckets/);
  await expect(body).toContainText(/estimated paint and primer buckets/i);
  // The container list names each bucket, so the second is not a mystery.
  await expect(body).toContainText(/1 × 20 L bucket/);
  await expect(body).toContainText(/1 × 20 L primer bucket/);
  // Spare litres are stated per product.
  await expect(body).toContainText(/Excess primer/);
});

test("the same fence without primer asks for one bucket", async ({ page }) => {
  await ownerFence(page);
  await page.getByRole("button", { name: /calculate/i }).first().click();

  const body = page.locator("body");
  await expect(body).toContainText(/960 sq ft/, { timeout: 15_000 });
  await expect(body).toContainText(/1 bucket/);
  await expect(body).not.toContainText(/primer bucket/i);
});
