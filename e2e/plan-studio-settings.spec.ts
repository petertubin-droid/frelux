/**
 * Admin > Plan Studio heights in a real browser (2026-12-27).
 *
 * jsdom has no stylesheet, so it cannot tell a class Tailwind generated from
 * one it never saw. The saved heights used to become runtime classes such as
 * `h-[455px]`, which do not exist in the built CSS, and the board got no height
 * at all. These tests measure the rendered board instead.
 *
 * The saved row is supplied the way a returning visitor gets it, from the
 * settings cache, with the site_settings read blocked so the live row cannot
 * replace it mid-test.
 */
import { expect, test, type Page } from "@playwright/test";
import { dismissCookieBanner, preferStudioPageView } from "./helpers";

const CUSTOM = {
  boardHeights: {
    compact: { phone: 250, desktop: 410 },
    standard: { phone: 333, desktop: 455 },
    tall: { phone: 470, desktop: 777 },
  },
  defaultBoardSize: "standard",
  autosaveEnabled: true,
  tutorialEnabled: false,
};

async function openWithSaved(
  page: Page,
  viewport: { width: number; height: number },
  saved: unknown,
) {
  await page.setViewportSize(viewport);
  await dismissCookieBanner(page);
  await preferStudioPageView(page);
  await page.route("**/rest/v1/site_settings*", (route) => route.abort());
  await page.addInitScript((value) => {
    localStorage.setItem("frelux_plan_studio_settings_v1", JSON.stringify(value));
    localStorage.setItem("frelux.plan-board-size", "standard");
  }, saved);
  await page.goto("/plan-studio");
  const board = page.locator("[data-board-size]");
  await expect(board).toBeVisible({ timeout: 60_000 });
  return board;
}

const height = (page: Page) =>
  page
    .locator("[data-board-size]")
    .evaluate((node) => Math.round(node.getBoundingClientRect().height));

test.describe("saved Plan Studio heights reach the board", () => {
  test("a custom laptop height is the board's rendered height", async ({ page }) => {
    await openWithSaved(page, { width: 1440, height: 900 }, CUSTOM);
    await expect.poll(() => height(page)).toBe(455);
  });

  test("a custom phone height is the board's rendered height", async ({ page }) => {
    await openWithSaved(page, { width: 390, height: 844 }, CUSTOM);
    await expect.poll(() => height(page)).toBe(333);
  });

  test("heights reset to the shipped ones draw the shipped board", async ({ page }) => {
    await openWithSaved(page, { width: 1440, height: 900 }, {
      ...CUSTOM,
      boardHeights: {
        compact: { phone: 270, desktop: 380 },
        standard: { phone: 370, desktop: 520 },
        tall: { phone: 480, desktop: 720 },
      },
    });
    await expect.poll(() => height(page)).toBe(520);
  });
});
