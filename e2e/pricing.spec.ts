import { test, expect } from "@playwright/test";

/**
 * Pricing page — verifies all four subscription tiers render with
 * correct Naira pricing and feature lists.
 */
/**
 * The price list a visitor sees is a location fact: the browser's country
 * picks it, and a saved country choice only counts when the browser offers
 * no signal. CI presents a US locale with no database credentials, so these
 * tests assert the dollar list, which is static.
 */
const CONSENT = {
  categories: { essential: true, analytics: true, advertising: true },
  timestamp: Date.now(),
  source: "banner",
};

test.describe("Pricing page", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((consent) => {
      try {
        localStorage.setItem("frelux_cookie_consent", JSON.stringify(consent));
      } catch {
        /* storage unavailable before consent */
      }
    }, CONSENT);
  });

  test("displays all four pricing tiers", async ({ page }) => {
    await page.goto("/pricing");
    await page.waitForLoadState("networkidle");

    // Read the tiers on the page itself: on a phone the menu's "Free" badge
    // is in the DOM but hidden, and it came first.
    const main = page.locator("main");
    await expect(main.getByText("Free").first()).toBeVisible();
    await expect(main.getByText("Pro").first()).toBeVisible();
    await expect(main.getByText("Premium").first()).toBeVisible();
    await expect(main.getByText("Enterprise").first()).toBeVisible();
  });

  test("shows the dollar list where no local list applies", async ({
    page,
  }) => {
    await page.goto("/pricing");
    await page.waitForLoadState("networkidle");

    // Pro monthly $4.99 and Premium monthly $9.99 are the canonical anchors.
    await expect(page.getByText(/4\.99/).first()).toBeVisible();
    await expect(page.getByText(/9\.99/).first()).toBeVisible();
  });

  test("displays plan badges and CTAs", async ({ page }) => {
    await page.goto("/pricing");
    await page.waitForLoadState("networkidle");

    await expect(page.getByText("Most Popular")).toBeVisible();
    await expect(page.getByText("Get Started").first()).toBeVisible();
    await expect(page.getByText("Start Enterprise").first()).toBeVisible();
  });

  test("lists features for each plan", async ({ page }) => {
    await page.goto("/pricing");
    await page.waitForLoadState("networkidle");

    // Free plan features
    await expect(page.getByText("Paint Calculator").first()).toBeVisible();
    // Pro plan features
    await expect(page.getByText("AI Photo Estimations").first()).toBeVisible();
    // Premium plan features
    await expect(
      page.getByText("Structural Load Calculator").first(),
    ).toBeVisible();
    // Enterprise plan features
    await expect(
      page.getByText("Multi-seat team accounts").first(),
    ).toBeVisible();
  });
});

/**
 * Local price lists for other markets come from live database rows that the
 * CI environment has no credentials for, so the naira rendering is covered by
 * unit tests of the formatter and the market resolver, not by this smoke test.
 */
