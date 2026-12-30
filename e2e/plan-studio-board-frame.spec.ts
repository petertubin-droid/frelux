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
import { dismissCookieBanner, preferStudioPageView } from "./helpers";

const PHONE = { width: 390, height: 844 };
const ROTATED = { width: 844, height: 390 };
const DESKTOP = { width: 1440, height: 900 };

async function openStudio(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await dismissCookieBanner(page);
  // The board frame of the page view: a visitor who left the CAD workspace.
  await preferStudioPageView(page);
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
    // Since 8d1cd44d a phone shows the numbered vertical ruler beside the
    // board too, so the drawing area measured is the board with that ruler,
    // and the ruler itself must stay a narrow strip.
    const box = await board.boundingBox();
    const ruled = await board.locator("xpath=..").boundingBox();
    expect(ruled!.width).toBeGreaterThan(PHONE.width * 0.8);
    expect(ruled!.width - box!.width).toBeLessThanOrEqual(24);
    expect(box!.width).toBeGreaterThan(PHONE.width * 0.75);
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

/*
 * 18 Dec 2026, the owner: "the plan studio and drawer shows over screen on
 * mobile". Measured on a Pixel 5: on its side, the site's fixed top bar, the
 * sticky section menu, the feedback card and the back-to-top button sat on top
 * of a board ~370 px tall; in full screen, the exit button covered the zoom
 * level and zoom-in. These tests sample the screen the way a finger does.
 */
const coveredShare = (page: Page) =>
  page.locator("[data-board-size]").evaluate((board) => {
    const box = board.getBoundingClientRect();
    const left = Math.max(box.left, 0) + 4;
    const right = Math.min(box.right, window.innerWidth) - 4;
    const top = Math.max(box.top, 0) + 4;
    const bottom = Math.min(box.bottom, window.innerHeight) - 4;
    let total = 0;
    let covered = 0;
    for (let x = left; x < right; x += 16) {
      for (let y = top; y < bottom; y += 16) {
        total += 1;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !board.contains(hit)) covered += 1;
      }
    }
    return total ? covered / total : 1;
  });

test.describe("nothing on the page sits over the board on a phone", () => {
  test("a rotated phone's board is the whole screen, under nothing", async ({ page }) => {
    const board = await openStudio(page, ROTATED);
    await expect(board).toHaveAttribute("data-board-landscape", "true");
    const box = await board.boundingBox();
    expect(box!.y).toBeLessThanOrEqual(1);
    expect(await coveredShare(page)).toBe(0);
  });

  test("a rotated phone can give the screen back to the page and take it again", async ({ page }) => {
    const board = await openStudio(page, ROTATED);
    await page.getByRole("button", { name: /Leave landscape board/i }).click();
    await expect(board).not.toHaveAttribute("data-board-landscape", "true");
    // The drawer is reachable again: the page scrolls past the board.
    await expect(page.locator('[aria-label="Plot and walls"]')).toBeAttached();
    await page.getByRole("button", { name: "Landscape board", exact: true }).click();
    await expect(board).toHaveAttribute("data-board-landscape", "true");
    expect(await coveredShare(page)).toBe(0);
  });

  test("the landscape board asked for on an upright phone is under nothing", async ({ page }) => {
    const board = await openStudio(page, PHONE);
    await page.getByRole("button", { name: "Landscape board", exact: true }).click();
    await expect(board).toHaveAttribute("data-board-landscape", "true");
    expect(await coveredShare(page)).toBe(0);
  });

  test("the full screen exit does not cover the zoom controls", async ({ page }) => {
    const board = await openStudio(page, { width: 360, height: 740 });
    await page.getByRole("button", { name: /Full screen board/i }).click();
    await expect(board).toHaveAttribute("data-board-fullscreen", "true");
    const exit = await page
      .getByRole("button", { name: /Exit full screen board/i })
      .boundingBox();
    for (const name of ["Zoom out", "Zoom level", "Zoom in", "Fit the plan"]) {
      const control = await board.getByLabel(name, { exact: true }).first().boundingBox();
      if (!control) continue;
      const overlaps =
        exit!.x < control.x + control.width &&
        control.x < exit!.x + exit!.width &&
        exit!.y < control.y + control.height &&
        control.y < exit!.y + exit!.height;
      expect(overlaps, `${name} is under the exit button`).toBe(false);
    }
  });

  test("the studio is no wider than the phone", async ({ page }) => {
    await openStudio(page, { width: 360, height: 740 });
    const widths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(widths.scroll).toBeLessThanOrEqual(widths.client);
  });
});
