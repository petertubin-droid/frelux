import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Plan Studio editing in a real browser (2026-12-12): real pointer drags on the
 * board, real keyboard shortcuts, and undo/redo from the board's own controls.
 * The jsdom suites cover the same paths with stubbed layout; this checks them
 * against real layout, focus and pointer capture.
 */

const roomNamed = (page: Page, name: string) =>
  page.getByRole("button", { name: `Select ${name}` });
const num = async (page: Page, label: RegExp) =>
  Number(await page.getByLabel(label).inputValue());

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  // The numbers below are metres. Pin the unit setting: otherwise the
  // visitor's detected market (en-US in the test browser) can switch the
  // board to feet part-way through, which happened on the slower mobile
  // run and made the same 2.5 m ceiling read back as 8.2 ft.
  await page.addInitScript(() => {
    localStorage.setItem(
      "frelux_global_settings_v1",
      JSON.stringify({ measurementSystem: "metric" }),
    );
    localStorage.setItem("frelux_unit_system", "metric");
  });
  await page.goto("/plan-studio");
  await expect(page.getByRole("button", { name: /^Add room$/ })).toBeVisible({
    timeout: 60_000,
  });
}

test.describe("Plan Studio editing", () => {
  test("drag, resize, keys, undo and redo on a real board", async ({
    page,
  }) => {
    await openStudio(page);
    const add = page.getByRole("button", { name: /^Add room$/ });
    await add.click();
    await add.click();
    const history = page.getByRole("group", { name: "History" });
    await expect(
      history.getByRole("button", { name: "Undo add room" }),
    ).toBeEnabled();

    // Drag Room 2 down with the mouse; one undo step, named for the room.
    const room = roomNamed(page, "Room 2");
    await room.scrollIntoViewIfNeeded();
    const box = (await room.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 60, {
      steps: 8,
    });
    await expect(page.getByTestId("drag-readout")).toContainText("Room 2");
    await page.mouse.up();
    await expect.poll(() => num(page, /^Top \(/)).toBeGreaterThan(0.5);
    await history.getByRole("button", { name: "Undo move Room 2" }).click();
    await expect.poll(() => num(page, /^Top \(/)).toBe(0);
    await history.getByRole("button", { name: "Redo move Room 2" }).click();
    await expect.poll(() => num(page, /^Top \(/)).toBeGreaterThan(0.5);

    // Pull the east edge grip: the left edge stays where it was.
    const leftBefore = await num(page, /^Left \(/);
    const widthBefore = await num(page, /^Width \(/);
    const grip = page.locator('[data-handle="e"]');
    await grip.scrollIntoViewIfNeeded();
    const g = (await grip.boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2 + 50, g.y + g.height / 2, {
      steps: 6,
    });
    await page.mouse.up();
    await expect.poll(() => num(page, /^Left \(/)).toBeCloseTo(leftBefore);
    await expect
      .poll(() => num(page, /^Width \(/))
      .toBeGreaterThan(widthBefore);

    // Keyboard: arrows move, Ctrl+Z / Ctrl+Shift+Z. The step is one grid step
    // in the unit the visitor works in (50 mm, or 1 inch), ten with Shift, so
    // the checks compare against the starting value rather than a fixed size.
    await roomNamed(page, "Room 2").focus();
    const left = await num(page, /^Left \(/);
    await page.keyboard.press("Shift+ArrowRight");
    await expect.poll(() => num(page, /^Left \(/)).toBeGreaterThan(left);
    const moved = await num(page, /^Left \(/);
    await page.keyboard.press("Control+z");
    await expect.poll(() => num(page, /^Left \(/)).toBeCloseTo(left);
    await page.keyboard.press("Control+Shift+z");
    await expect.poll(() => num(page, /^Left \(/)).toBeCloseTo(moved);
    const widthNow = await num(page, /^Width \(/);
    await page.keyboard.press("Alt+ArrowRight");
    await expect.poll(() => num(page, /^Width \(/)).toBeGreaterThan(widthNow);

    // Typing in a field and stepping it with the arrow keys.
    const width = page.getByLabel(/^Width \(/);
    const typed = Math.round(widthNow) + 2;
    await width.fill(String(typed));
    await width.press("ArrowUp");
    await width.press("Enter");
    await expect.poll(() => num(page, /^Width \(/)).toBeGreaterThan(typed);
    const stepped = await num(page, /^Width \(/);
    await expect(page.getByLabel("Drawn size")).toContainText(
      stepped.toFixed(2),
    );

    // Copy with Ctrl+D lands clear; Delete removes; undo brings it back.
    await roomNamed(page, "Room 2").focus();
    await page.keyboard.press("Control+d");
    await expect(page.getByLabel("Room name")).toHaveValue("Room 2 copy");
    await page.keyboard.press("Delete");
    await expect(roomNamed(page, "Room 2 copy")).toHaveCount(0);
    await page.keyboard.press("Control+z");
    await expect(roomNamed(page, "Room 2 copy")).toHaveCount(1);
    await expect(page.locator('[data-faulty="true"]')).toHaveCount(0);

    // One ceiling for the whole floor.
    await roomNamed(page, "Room 2 copy").click();
    const ceiling = page.getByLabel(/^Ceiling \(/);
    await ceiling.focus();
    await ceiling.press("Shift+ArrowDown");
    await ceiling.press("Enter");
    const lowered = await ceiling.inputValue();
    await page
      .getByRole("button", {
        name: /Use this ceiling for every room on floor 1/,
      })
      .click();
    await roomNamed(page, "Room 1").click();
    await expect(page.getByLabel(/^Ceiling \(/)).toHaveValue(lowered);

    // Zoom in and fit again.
    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect(page.getByLabel("Zoom level")).toHaveText("125%");
    await page.getByRole("button", { name: "Fit the plan" }).click();
    await expect(page.getByLabel("Zoom level")).toHaveText("100%");
  });

  test("openings, door swings and a staircase to a second floor", async ({
    page,
  }) => {
    await openStudio(page);
    await page.getByRole("button", { name: /^New blank preset$/ }).click();
    await page.getByRole("button", { name: /^Add room$/ }).click();
    await page.getByLabel("Room name").fill("Lounge");
    await page.getByLabel("New opening wall").selectOption("south");
    await page.getByRole("button", { name: /^Place opening$/ }).click();

    // The door just placed is the last listed; slide it along its wall.
    const hinge = page.getByRole("button", { name: /^Hinge side of / }).last();
    const id = (await hinge.getAttribute("aria-label"))!.replace(
      "Hinge side of ",
      "",
    );
    const offsetField = page.getByLabel(`At mm of ${id}`, { exact: true });
    const before = Number(await offsetField.inputValue());
    const mark = page.locator(`[data-opening-id="${id}"]`);
    const grip = mark.locator("[data-opening-grip]");
    await grip.scrollIntoViewIfNeeded();
    const m = (await grip.boundingBox())!;
    await page.mouse.move(m.x + m.width / 2, m.y + m.height / 2);
    await page.mouse.down();
    await page.mouse.move(m.x + m.width / 2 + 40, m.y + m.height / 2, {
      steps: 6,
    });
    await page.mouse.up();
    await expect
      .poll(async () => Number(await offsetField.inputValue()))
      .toBeGreaterThan(before);

    // Flip the hinge and swing.
    await hinge.click();
    await expect(hinge).toContainText("far end");
    await page.getByRole("button", { name: `Swing of ${id}` }).click();
    await expect(mark.locator("[data-door-swing='out']")).toHaveCount(1);

    // A staircase brings floor 2 with it.
    await page.getByRole("button", { name: /^Add staircase$/ }).click();
    const tabs = page.getByRole("tablist", { name: "Floors" }).getByRole("tab");
    await expect(tabs).toHaveCount(2);
    await expect(page.getByTestId("stair-flight")).toContainText("risers");
    await expect(page.getByText(/has no staircase/)).toHaveCount(0);
    await tabs.nth(1).click();
    await expect(page.locator("[data-ghost-room]")).toHaveCount(2);
    await expect(roomNamed(page, "Staircase")).toHaveCount(1);
  });
});
