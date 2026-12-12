import { expect, test, type Locator, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Plan Studio, drawn on in a real browser.
 *
 * The bugs this guards against were only visible with a real pointer: a click
 * on a room selected it and the same click, bubbling to the board, cleared it
 * again, so the name field and door tools never stayed open; and every pointer
 * step of a resize re-ran the page's takeoff, so a room trailed the pointer.
 */

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  // The site scrolls smoothly; a pointer aimed at a spot on the board while
  // the page is still gliding lands somewhere else. Scroll at once in tests.
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "html, body { scroll-behavior: auto !important; }";
      document.head.appendChild(style);
    });
  });
  await page.goto("/plan-studio");
  await page.getByRole("button", { name: /Add room/ }).click();
  await expect(page.getByLabel("Selected room name")).toBeVisible();
  await centreBoard(page);
}

/**
 * Bring the board to the middle of the screen. Playwright's own
 * scrollIntoViewIfNeeded does not reliably move an SVG shape into view, and
 * pointer positions are read off the screen, so the board must be on it.
 */
async function centreBoard(page: Page) {
  await page.evaluate(() =>
    document
      .querySelector('svg[aria-label^="Draft of"]')
      ?.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}

/** A point on a room's wall, a few pixels inside it. */
async function wallPoint(
  room: Locator,
  wall: "north" | "south" | "east" | "west",
) {
  const box = await room.boundingBox();
  if (!box) throw new Error("room not drawn");
  const inset = 4;
  if (wall === "north") return { x: box.x + box.width / 2, y: box.y + inset };
  if (wall === "south")
    return { x: box.x + box.width / 2, y: box.y + box.height - inset };
  if (wall === "west") return { x: box.x + inset, y: box.y + box.height / 2 };
  return { x: box.x + box.width - inset, y: box.y + box.height / 2 };
}

test.describe("Plan Studio board", () => {
  test("a clicked room stays selected and can be named", async ({ page }) => {
    await openStudio(page);
    const board = page.getByRole("img", { name: /^Draft of/ });
    await centreBoard(page);
    const boardBox = (await board.boundingBox())!;
    // An empty corner of the board clears the selection...
    await page.mouse.click(boardBox.x + 8, boardBox.y + 8);
    await expect(page.getByLabel("Selected room name")).toHaveCount(0);
    // ...and a click on the room brings it back, and it stays.
    await page.getByRole("button", { name: "Select Room 1" }).click();
    const name = page.getByLabel("Selected room name");
    await expect(name).toBeVisible();
    await page.waitForTimeout(300);
    await expect(name).toBeVisible();
    await name.fill("Master bedroom");
    await expect(
      page.getByRole("button", { name: "Select Master bedroom" }),
    ).toBeVisible();
  });

  test("double click on a room puts the cursor in its name", async ({
    page,
  }) => {
    await openStudio(page);
    await page.getByRole("button", { name: "Select Room 1" }).dblclick();
    await expect(page.getByLabel("Selected room name")).toBeFocused();
  });

  test("doors and windows are placed by clicking a wall", async ({ page }) => {
    await openStudio(page);
    const room = page.getByRole("button", { name: "Select Room 1" });

    await page.getByRole("button", { name: "Door", exact: true }).click();
    await expect(
      page.getByText(/Click a wall to place the door/),
    ).toBeVisible();
    await centreBoard(page);
    const south = await wallPoint(room, "south");
    await page.mouse.move(south.x, south.y);
    await expect(page.getByTestId("placement-ghost")).toBeVisible();
    await page.mouse.click(south.x, south.y);
    await expect(
      page
        .getByRole("button", {
          name: /Internal doors on the south wall of Room 1$/,
        })
        .first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "Window", exact: true }).click();
    await centreBoard(page);
    await centreBoard(page);
    const north = await wallPoint(room, "north");
    await page.mouse.click(north.x, north.y);
    await expect(
      page
        .getByRole("button", { name: /Windows on the north wall of Room 1$/ })
        .first(),
    ).toBeVisible();
  });

  test("a corner drag resizes the room in one undoable step", async ({
    page,
  }) => {
    await openStudio(page);
    // Metres or feet, as the browser's locale chooses; the test reads either.
    const width = page.getByLabel(/^Selected room width/);
    const before = await width.inputValue();
    expect(Number(before)).toBeGreaterThan(0);
    await centreBoard(page);
    const corner = page.locator('[data-corner="se"]');
    const box = (await corner.boundingBox())!;
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (let step = 1; step <= 20; step += 1) {
      await page.mouse.move(start.x + step * 3, start.y + step * 2);
    }
    await page.mouse.up();
    // The drag is saved on release; the fields follow on the next render.
    await expect
      .poll(async () => Number(await width.inputValue()))
      .toBeGreaterThan(Number(before));
    await page.getByRole("button", { name: /^Undo$/ }).click();
    await expect(width).toHaveValue(before);
  });
});
