/**
 * The Plan Studio CAD workspace in a real browser (2026-12-21, redesigned
 * 2026-12-26: it opens on its own on a desktop and keeps a visitor's choice to
 * leave it).
 *
 * jsdom has no layout, so whether the tool palette, the board and the drawer
 * really sit side by side and fill the screen can only be measured here.
 */
import { expect, test, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

async function openStudio(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await dismissCookieBanner(page);
  await page.goto("/plan-studio");
  await expect(page.locator("[data-board-size]")).toBeVisible({
    timeout: 60_000,
  });
  const notNow = page.getByRole("button", { name: "Not now" });
  // On a rotated phone the board-only layer covers the offer; it can stay.
  await notNow.click({ timeout: 2_000 }).catch(() => {});
}

async function enterWorkspace(page: Page) {
  const open = page.locator("[data-studio-window][data-workspace]");
  if (await open.isVisible().catch(() => false)) return;
  // A rotated phone opens on the board-only landscape layer, which offers the
  // workspace itself; everywhere else the title bar's button does.
  const fromBoard = page.getByRole("button", {
    name: "Show the board with the drawer",
  });
  if (await fromBoard.isVisible().catch(() => false)) await fromBoard.click();
  else await page.getByRole("button", { name: /CAD workspace/ }).click();
  await expect(
    page.locator("[data-studio-window][data-workspace]"),
  ).toBeVisible();
}

const box = async (page: Page, selector: string) => {
  const rect = await page.locator(selector).first().boundingBox();
  if (!rect) throw new Error(`${selector} has no box`);
  return rect;
};

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "rotated phone", width: 844, height: 390 },
]) {
  test(`workspace fills the ${size.name} screen with tools, board and drawer side by side`, async ({
    page,
  }) => {
    await openStudio(page, size);
    await enterWorkspace(page);
    // The page's own CSS pixels: a phone renders at a display scale, so the
    // layout viewport is larger than the device size.
    const screenSize = await page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }));
    const win = await box(page, "[data-studio-window]");
    expect(Math.round(win.x)).toBe(0);
    expect(Math.round(win.y)).toBe(0);
    expect(Math.abs(win.height - screenSize.height)).toBeLessThanOrEqual(1);
    expect(win.width).toBeGreaterThanOrEqual(screenSize.width - 20);

    // A rotated phone opens on the canvas; the inspector is one tap away.
    const toggle = page.getByRole("button", { name: /^Inspector$/ });
    if ((await toggle.getAttribute("aria-pressed")) === "false")
      await toggle.click();
    const rail = await box(page, "[data-studio-rail]");
    const board = await box(page, '[data-tutorial="board"]');
    const drawer = await box(page, "[data-studio-inspector]");
    expect(rail.x + rail.width).toBeLessThanOrEqual(board.x + 1);
    expect(board.x + board.width).toBeLessThanOrEqual(drawer.x + 1);
    expect(drawer.x + drawer.width).toBeLessThanOrEqual(screenSize.width + 1);
    // Everything is on screen at once, and the board is the larger pane.
    expect(drawer.y).toBeLessThan(screenSize.height);
    expect(board.width).toBeGreaterThan(drawer.width);
    expect(board.height).toBeGreaterThanOrEqual(240);

    await page.keyboard.press("Escape");
    await expect(
      page.locator("[data-studio-window][data-workspace]"),
    ).toHaveCount(0);
  });
}

test("workspace stacks the board over the drawer on an upright phone", async ({
  page,
}) => {
  await openStudio(page, { width: 390, height: 844 });
  await enterWorkspace(page);
  const board = await box(page, '[data-tutorial="board"]');
  const drawer = await box(page, "[data-studio-inspector]");
  expect(drawer.y).toBeGreaterThanOrEqual(board.y);
  expect(drawer.y).toBeLessThan(await page.evaluate(() => window.innerHeight));
  // The page under the workspace does not scroll.
  expect(await page.evaluate(() => document.body.style.overflow)).toBe(
    "hidden",
  );
});

test("drawer groups collapse and the inspector keeps working in the workspace", async ({
  page,
}) => {
  await openStudio(page, { width: 1440, height: 900 });
  await enterWorkspace(page);
  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(page.locator("#inspector-plot")).toBeHidden();
  await page.getByRole("button", { name: /^Add room$/ }).click();
  await expect(page.locator("#inspector-rooms")).toBeVisible();
  await expect(page.locator("[data-room-id]")).toHaveCount(1);
});

test("the CAD workspace opens on its own on a desktop and remembers leaving", async ({
  page,
}) => {
  // Three cold loads of the studio's large chunk.
  test.setTimeout(180_000);
  await openStudio(page, { width: 1440, height: 900 });
  const win = page.locator("[data-studio-window][data-workspace]");
  await expect(win).toBeVisible();
  await expect(page.getByTestId("studio-save-state")).toHaveText(
    /Not saved yet/,
  );
  await page.getByRole("button", { name: /^Add room$/ }).click();
  await page.getByRole("button", { name: /^Save$/ }).click();
  await expect(page.getByTestId("studio-save-state")).toHaveText("Saved");
  await page.getByRole("button", { name: /Leave workspace/ }).click();
  await expect(win).toHaveCount(0);
  await page.reload();
  await expect(page.locator("[data-board-size]")).toBeVisible({
    timeout: 60_000,
  });
  await expect(win).toHaveCount(0);
  await page.getByRole("button", { name: /CAD workspace/ }).click();
  await expect(win).toBeVisible();
  await page.reload();
  await expect(win).toBeVisible({ timeout: 60_000 });
});

test("hiding the inspector gives its width to the canvas", async ({ page }) => {
  await openStudio(page, { width: 1440, height: 900 });
  await enterWorkspace(page);
  const before = await box(page, '[data-tutorial="board"]');
  await page.getByRole("button", { name: /^Inspector$/ }).click();
  await expect(page.locator("[data-studio-inspector]")).toBeHidden();
  await expect
    .poll(async () => (await box(page, '[data-tutorial="board"]')).width)
    .toBeGreaterThan(before.width + 200);
  // Drawing still works with the inspector away.
  await page.getByRole("button", { name: /^Add room$/ }).click();
  await expect(page.locator("svg[data-zoom] [data-room-id]")).toHaveCount(1);
});

test("the light drafting sheet sits inside dark workspace chrome", async ({
  page,
}) => {
  await openStudio(page, { width: 1440, height: 900 });
  const rgb = async (selector: string) => {
    const colour = await page
      .locator(selector)
      .first()
      .evaluate((node) => getComputedStyle(node).backgroundColor);
    return (colour.match(/\d+/g) ?? []).map(Number).slice(0, 3);
  };
  // Redesigned 2026-12-26 (a535f8e7): a white drafting sheet in dark CAD chrome.
  const sheet = await rgb(".plan-studio-sheet");
  expect(Math.min(...sheet)).toBeGreaterThanOrEqual(240);
  const chrome = await rgb("[data-studio-titlebar]");
  expect(Math.max(...chrome)).toBeLessThanOrEqual(40);
  // The plan name on the dark title bar is written in a light ink, not the
  // page's dark text.
  const field = await page
    .getByRole("textbox", { name: "Plan name" })
    .evaluate((node) => getComputedStyle(node).color);
  const ink = (field.match(/\d+/g) ?? []).map(Number).slice(0, 3);
  expect(Math.min(...ink)).toBeGreaterThanOrEqual(200);
});
