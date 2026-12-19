import { test, expect, type Locator, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * EIFS wall, in a real browser: the starter (base) track runs the full wall
 * perimeter and is cut only where a door reaches the ground, and an opening
 * count of 0 stays 0 and deducts nothing. Figures are worked by hand from the
 * default 40 m x 3 m wall: four 1.5 x 1.2 m windows and one 1.0 m door.
 * Starter track is sold in 3 m pieces.
 */

async function openEstimator(page: Page) {
  await dismissCookieBanner(page);
  await page.goto("/eifs-wall-estimator");
  // The calculator is a lazily loaded chunk; on a cold preview server it can
  // take several seconds to replace the prerendered shell.
  await expect(
    page
      .getByRole("heading", { name: /EIFS \/ ETICS Wall Estimator/i })
      .first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(starterTrack(page)).toBeVisible({ timeout: 30_000 });
}

/** The "PVC Starter Weep Track: N pcs" schedule row. */
const starterTrack = (page: Page) =>
  page.getByText("PVC Starter Weep Track:", { exact: true }).locator("..");

/** Openings summary line under the openings editor. */
const openingsSummary = (page: Page) =>
  page.getByText(/Total Openings Deducted:/).locator("..");

/** Rows are listed windows first, then the door. */
const qty = (page: Page, row: number) =>
  page.getByLabel("Opening count").nth(row);
const width = (page: Page, row: number) =>
  page.getByLabel("Opening width").nth(row);

async function setNumber(box: Locator, value: string) {
  await box.scrollIntoViewIfNeeded();
  await box.fill(value);
  await box.press("Tab");
}

test.describe("EIFS wall estimator: base track and opening counts", () => {
  // Allow for the cold page load above plus several edits per test.
  test.describe.configure({ timeout: 90_000 });

  test("a window-only wall keeps the full base track", async ({ page }) => {
    await openEstimator(page);
    // Default: 40 m less the 1.0 m door = 39 m -> 13 pieces.
    await expect(starterTrack(page)).toContainText("13 pcs");

    const removeDoor = page.getByRole("button", { name: "Remove Entry Door" });
    await removeDoor.scrollIntoViewIfNeeded();
    await removeDoor.click();

    // Windows only: windows sit above the track, so all 40 m -> 14 pieces.
    await expect(openingsSummary(page)).toContainText(
      "Total Openings Deducted: 4",
    );
    await expect(starterTrack(page)).toContainText("14 pcs");
  });

  test("each door cuts the base track by its own width", async ({ page }) => {
    await openEstimator(page);

    // Three 1.0 m doors: 40 - 3 = 37 m -> ceil(12.33) = 13 pieces.
    await setNumber(qty(page, 1), "3");
    await expect(openingsSummary(page)).toContainText(
      "Total Openings Deducted: 7",
    );
    await expect(starterTrack(page)).toContainText("13 pcs");

    // Four 1.5 m doors: 40 - 6 = 34 m -> ceil(11.33) = 12 pieces.
    await setNumber(qty(page, 1), "4");
    await setNumber(width(page, 1), "1.5");
    await expect(starterTrack(page)).toContainText("12 pcs");

    // Windows do not cut it: more windows leave it at 12.
    await setNumber(qty(page, 0), "10");
    await expect(openingsSummary(page)).toContainText(
      "Total Openings Deducted: 14",
    );
    await expect(starterTrack(page)).toContainText("12 pcs");
  });

  test("an opening count of 0 stays 0 and deducts nothing", async ({
    page,
  }) => {
    await openEstimator(page);
    // Default: 4 windows (7.2 m²) + 1 door (2.1 m²) = 9.3 m².
    await expect(openingsSummary(page)).toContainText("Openings Area: 9.3 m²");

    await setNumber(qty(page, 0), "0");
    // Still 0 after leaving the box, not bumped back to 1.
    await expect(qty(page, 0)).toHaveValue("0");

    // Only the door is deducted: 2.1 m², perimeter 2 x (1.0 + 2.1) = 6.2 m.
    const summary = openingsSummary(page);
    await expect(summary).toContainText("Total Openings Deducted: 1");
    await expect(summary).toContainText("Openings Area: 2.1 m²");
    await expect(summary).toContainText("Perimeter: 6.2 m");
    // 4 butterfly patches per opening, door only -> 4.
    await expect(summary).toContainText("45° Butterfly Patches: 4 pcs");

    // A door counted 0 stops cutting the base track: back to the full 40 m.
    await setNumber(qty(page, 1), "0");
    await expect(qty(page, 1)).toHaveValue("0");
    await expect(summary).toContainText("Total Openings Deducted: 0");
    await expect(starterTrack(page)).toContainText("14 pcs");
  });
});
