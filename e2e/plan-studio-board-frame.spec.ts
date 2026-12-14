/**
 * The board's frame in a real browser (2026-12-13).
 *
 * The framing is decided by media queries and by the viewport, and jsdom
 * evaluates neither: it has no layout, so `border-0` and `h-[100svh]` can only
 * be asserted as strings there. These tests measure the browser's own answer:
 * the computed border width on a phone and on a desktop, the board's rendered
 * height upright and rotated, and whether the screen button really covers the
 * viewport.
 *
 * Everything here is the complaint the owner made, turned into a measurement.
 */
import { expect, test, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

const PHONE = { width: 390, height: 844 };
const ROTATED = { width: 844, height: 390 };
const DESKTOP = { width: 1440, height: 900 };

async function openStudio(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await dismissCookieBanner(page);
  await page.goto("/plan-studio");
  const board = page.locator("[data-board-size]");
  // The studio is a large lazy chunk; the other Plan Studio specs give it a
  // minute too. Five seconds failed intermittently on a loaded runner.
  await expect(board).toBeVisible({ timeout: 60_000 });
  return board;
}

const borderWidth = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((node) => {
    const style = window.getComputedStyle(node);
    return {
      top: parseFloat(style.borderTopWidth || "0"),
      left: parseFloat(style.borderLeftWidth || "0"),
      radius: parseFloat(style.borderTopLeftRadius || "0"),
    };
  });

test.describe("a phone gets no frame", () => {
  test("the board has no border and no rounded corner", async ({ page }) => {
    const board = await openStudio(page, PHONE);
    const frame = await borderWidth(page, "[data-board-size]");
    expect(frame.top).toBe(0);
    expect(frame.left).toBe(0);
    expect(frame.radius).toBe(0);
    // The drawing is the point, so the board keeps most of the screen's width.
    const box = await board.boundingBox();
    expect(box!.width).toBeGreaterThan(PHONE.width * 0.8);
  });

  test("a drawer panel has no border either", async ({ page }) => {
    await openStudio(page, PHONE);
    const panel = page.locator('[aria-label="Plot and walls"]');
    await expect(panel).toBeVisible();
    const frame = await panel.evaluate((node) => {
      const style = window.getComputedStyle(node);
      return {
        top: parseFloat(style.borderTopWidth || "0"),
        left: parseFloat(style.borderLeftWidth || "0"),
      };
    });
    expect(frame.top).toBe(0);
    expect(frame.left).toBe(0);
  });

  test("the note says where the work is easier", async ({ page }) => {
    await openStudio(page, PHONE);
    const note = page.getByText(/easier to draw and edit on a desktop/i);
    await expect(note).toBeVisible();
    // A note, not a paragraph: it must not push the board down the page.
    const box = await note.boundingBox();
    expect(box!.height).toBeLessThan(60);
  });
});

test.describe("a rotated phone gets the whole height", () => {
  test("the board fills the viewport instead of a strip", async ({ page }) => {
    const board = await openStudio(page, ROTATED);
    const box = await board.boundingBox();
    // 100svh, minus nothing: the cap used to make this 46-78% of the height.
    expect(box!.height).toBeGreaterThan(ROTATED.height * 0.9);
    expect(await board.getAttribute("data-board-landscape")).toBe("true");
  });

  test("the landscape control works without turning the phone", async ({ page }) => {
    const board = await openStudio(page, PHONE);
    await page.getByRole("button", { name: /Landscape board/i }).click();
    await expect(board).toHaveAttribute("data-board-landscape", "true");
    const box = await board.boundingBox();
    expect(box!.height).toBeGreaterThan(PHONE.height * 0.9);
    await page.getByRole("button", { name: /Leave landscape board/i }).click();
    await expect(board).not.toHaveAttribute("data-board-landscape", "true");
    const back = await board.boundingBox();
    expect(back!.height).toBeLessThan(box!.height);
  });
});

test.describe("a desktop keeps its sheet, and can take the screen", () => {
  test("the board keeps a visible border and the note is gone", async ({ page }) => {
    await openStudio(page, DESKTOP);
    const frame = await borderWidth(page, "[data-board-size]");
    expect(frame.top).toBeGreaterThan(0);
    expect(frame.radius).toBeGreaterThan(0);
    await expect(page.getByText(/easier to draw and edit on a desktop/i)).toHaveCount(0);
  });

  test("full screen covers the viewport, and gives it back", async ({ page }) => {
    const board = await openStudio(page, DESKTOP);
    const before = await board.boundingBox();
    await page.getByRole("button", { name: /Full screen board/i }).click();
    await expect(board).toHaveAttribute("data-board-fullscreen", "true");
    const full = await board.boundingBox();
    expect(full!.height).toBeGreaterThanOrEqual(DESKTOP.height - 2);
    expect(full!.height).toBeGreaterThan(before!.height);
    // No frame on the screen-filling board.
    expect(await borderWidth(page, "[data-board-size]")).toMatchObject({ top: 0 });
    // The toolbar is outside the fullscreen element, so the exit that matters is
    // the one the board itself carries.
    await page.getByRole("button", { name: /Exit full screen board/i }).click();
    await expect(board).not.toHaveAttribute("data-board-fullscreen", "true");
  });
});
