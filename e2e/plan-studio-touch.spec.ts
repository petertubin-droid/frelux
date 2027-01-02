/**
 * Plan Studio on a phone, driven by real touch input (2026-12-13).
 *
 * Touches go in through the browser's own input pipeline (CDP
 * Input.dispatchTouchEvent), the same path a finger takes, so the browser
 * decides what is hit, what scrolls and what zooms. Mouse emulation could not
 * show any of the faults these cover:
 *  - a two-finger pinch zoomed the whole page, not the plan;
 *  - an outer wall's handle sat on the selected room's edge grip;
 *  - keyboard focus painted a black disc metres wide over the drawing.
 */
import {
  expect,
  test,
  devices,
  type CDPSession,
  type Page,
} from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

test.use({ ...devices["Pixel 5"] });
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "Touch input is sent over the Chrome DevTools Protocol.",
);

type Point = { x: number; y: number };

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  await page.goto("/plan-studio");
  const add = page.getByRole("button", { name: /^Add room$/ });
  await expect(add).toBeVisible({ timeout: 90_000 });
  await add.click();
  await add.click();
  const svg = page.locator("svg[data-zoom]");
  await svg.scrollIntoViewIfNeeded();
  return svg;
}

async function swipe(cdp: CDPSession, page: Page, path: Point[]) {
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [path[0]],
  });
  for (const point of path.slice(1)) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [point],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForTimeout(150);
}

const line = (from: Point, to: Point, steps = 8) =>
  Array.from({ length: steps + 1 }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / steps,
    y: from.y + ((to.y - from.y) * i) / steps,
  }));

const centre = (box: {
  x: number;
  y: number;
  width: number;
  height: number;
}) => ({
  x: box.x + box.width / 2,
  y: box.y + box.height / 2,
});

const roomRect = (page: Page, name: string) =>
  page
    .getByRole("button", { name: `Select ${name}` })
    .evaluate((el) =>
      ["x", "y", "width", "height"].map((k) => Number(el.getAttribute(k))),
    );

test("a tap chooses a room and a one-finger drag moves it, page still", async ({
  page,
}) => {
  await openStudio(page);
  const cdp = await page.context().newCDPSession(page);
  const room = page.getByRole("button", { name: "Select Room 2" });
  const at = centre((await room.boundingBox())!);
  await swipe(cdp, page, [at]);
  await expect(room).toHaveAttribute("aria-pressed", "true");

  const before = await roomRect(page, "Room 2");
  const scrollBefore = await page.evaluate(() => scrollY);
  await swipe(cdp, page, line(at, { x: at.x, y: at.y + 60 }));
  const after = await roomRect(page, "Room 2");
  expect(after[1]).toBeGreaterThan(before[1]);
  expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
});

test("a finger on a selected room's edge grip resizes it", async ({ page }) => {
  await openStudio(page);
  const cdp = await page.context().newCDPSession(page);
  const room = page.getByRole("button", { name: "Select Room 2" });
  await swipe(cdp, page, [centre((await room.boundingBox())!)]);
  const grip = page.locator('[data-handle="n"]');
  await expect(grip).toBeVisible();
  const at = centre((await grip.boundingBox())!);
  // What the finger lands on is the grip, not a wall handle drawn over it.
  const hit = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("data-handle"),
    at,
  );
  expect(hit).toBe("n");
  const [, y0, , h0] = await roomRect(page, "Room 2");
  const scrollBefore = await page.evaluate(() => scrollY);
  await swipe(cdp, page, line(at, { x: at.x, y: at.y - 40 }));
  const [, y1, , h1] = await roomRect(page, "Room 2");
  expect(h1).toBeGreaterThan(h0);
  // Room 2 sat on the plan's top edge, so the plan moved down to make room:
  // it is back on the origin, and its bottom wall still lines up with Room 1's.
  expect(y1).toBe(0);
  expect(y0).toBe(0);
  const [, r1y, , r1h] = await roomRect(page, "Room 1");
  expect(r1y + r1h).toBeCloseTo(y1 + h1, 5);
  expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
});

test("a room on the plan's left edge widens leftward, the plan moving over", async ({
  page,
}) => {
  await openStudio(page);
  const cdp = await page.context().newCDPSession(page);
  const room = page.getByRole("button", { name: "Select Room 1" });
  await swipe(cdp, page, [centre((await room.boundingBox())!)]);
  const grip = page.locator('[data-handle="w"]');
  const at = centre((await grip.boundingBox())!);
  const [x0, , w0] = await roomRect(page, "Room 1");
  const [x2] = await roomRect(page, "Room 2");
  expect(x0).toBe(0);
  await swipe(cdp, page, line(at, { x: at.x - 40, y: at.y }));
  const [x1, , w1] = await roomRect(page, "Room 1");
  const [x2After] = await roomRect(page, "Room 2");
  expect(w1).toBeGreaterThan(w0);
  // The plan is back on the origin and the neighbour stepped right by the
  // same amount the room grew: the room's right wall stayed against it.
  expect(x1).toBe(0);
  expect(x2After - x2).toBeCloseTo(w1 - w0, 5);
  await expect(page.getByText(/starts outside the plan's origin/)).toHaveCount(
    0,
  );
  // One undo takes the whole step back.
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  await expect
    .poll(async () => (await roomRect(page, "Room 1")).slice(0, 3))
    .toEqual([x0, 0, w0]);
  expect((await roomRect(page, "Room 2"))[0]).toBe(x2);
});

test("every grip of the selected room is the top thing under a finger", async ({
  page,
}) => {
  await openStudio(page);
  const cdp = await page.context().newCDPSession(page);
  const room = page.getByRole("button", { name: "Select Room 1" });
  await swipe(cdp, page, [centre((await room.boundingBox())!)]);
  const grips = page.locator("[data-handle]");
  await expect(grips).toHaveCount(8);
  for (let i = 0; i < 8; i++) {
    const grip = grips.nth(i);
    const name = await grip.getAttribute("data-handle");
    const at = centre((await grip.boundingBox())!);
    const hit = await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.getAttribute("data-handle"),
      at,
    );
    expect(hit, `grip ${name}`).toBe(name);
  }
});

test("two fingers zoom the plan and leave the page at its own scale", async ({
  page,
}) => {
  const svg = await openStudio(page);
  const cdp = await page.context().newCDPSession(page);
  const scaleBefore = await page.evaluate(
    () => window.visualViewport?.scale ?? 1,
  );
  const box = (await svg.boundingBox())!;
  const mid = { x: box.x + box.width / 2, y: box.y + box.height * 0.6 };
  const fingers = (gap: number) => [
    { x: mid.x - gap, y: mid.y, id: 0 },
    { x: mid.x + gap, y: mid.y, id: 1 },
  ];
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: fingers(30),
  });
  for (let gap = 40; gap <= 120; gap += 10) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: fingers(gap),
    });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForTimeout(200);

  expect(Number(await svg.getAttribute("data-zoom"))).toBeGreaterThan(2);
  expect(
    await page.evaluate(() => window.visualViewport?.scale ?? 1),
  ).toBeCloseTo(scaleBefore, 3);
  // Nothing was edited by the pinch.
  await expect(
    page.getByRole("button", { name: "Undo" }).first(),
  ).toBeVisible();

  // Zoomed, one finger on the grid pans the plan rather than the page.
  const viewBefore = await svg.getAttribute("viewBox");
  const scrollBefore = await page.evaluate(() => scrollY);
  const empty = await page.evaluate(() => {
    const board = document
      .querySelector("svg[data-zoom]")!
      .getBoundingClientRect();
    for (let y = board.bottom - 20; y > board.top + 20; y -= 10) {
      for (let x = board.left + 20; x < board.right - 20; x += 10) {
        const el = document.elementFromPoint(x, y);
        if (el?.getAttribute("fill")?.startsWith("url(#preset-grid"))
          return { x, y };
      }
    }
    return null;
  });
  expect(empty).not.toBeNull();
  await swipe(cdp, page, line(empty!, { x: empty!.x - 60, y: empty!.y }));
  expect(await svg.getAttribute("viewBox")).not.toBe(viewBefore);
  expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
});

test("at full view, a finger on the empty grid scrolls the page", async ({
  page,
}) => {
  const svg = await openStudio(page);
  const cdp = await page.context().newCDPSession(page);
  expect(Number(await svg.getAttribute("data-zoom"))).toBe(1);
  // Find a point that is the board's own grid, not a room and not a card
  // floating over the board.
  const empty = await page.evaluate(() => {
    const board = document
      .querySelector("svg[data-zoom]")!
      .getBoundingClientRect();
    for (
      let y = Math.min(board.bottom, innerHeight) - 20;
      y > board.top + 20;
      y -= 10
    ) {
      for (let x = board.left + 20; x < board.right - 20; x += 10) {
        const el = document.elementFromPoint(x, y);
        if (el?.getAttribute("fill")?.startsWith("url(#preset-grid"))
          return { x, y };
      }
    }
    return null;
  });
  expect(empty).not.toBeNull();
  const before = await page.evaluate(() => scrollY);
  await swipe(cdp, page, line(empty!, { x: empty!.x, y: empty!.y - 150 }, 10));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 50);
});

test("keyboard focus on a room is a thin ring, not the browser's", async ({
  page,
}) => {
  await openStudio(page);
  const room = page.getByRole("button", { name: "Select Room 2" });
  await room.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(room).toBeFocused();
  expect(await room.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe(
    "none",
  );
  await expect(page.locator("[data-focus-ring]")).toHaveCount(1);
});

/**
 * The toolbar steps aside during a drag on a touch screen (2027-01-02).
 *
 * jsdom has no screen, so the unit tests can only see the class and the
 * inert/aria-hidden attributes. Here a real browser with a coarse pointer
 * resolves the (pointer: coarse) media query and computes the styles, while a
 * real finger is still down on the room: the toolbar must actually be
 * invisible, the readout visible where the toolbar was, no toolbar button
 * reachable under the finger, and everything back once the finger lifts.
 */
test("while a finger holds a room the toolbar is really hidden and the readout shows", async ({
  page,
}) => {
  await openStudio(page);
  expect(
    await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
  ).toBe(true);
  const cdp = await page.context().newCDPSession(page);
  const room = page.getByRole("button", { name: "Select Room 2" });
  const at = centre((await room.boundingBox())!);
  const toolbar = page.locator("[data-board-toolbar]");
  const readout = page.getByTestId("drag-readout");

  const toolbarStyle = () =>
    toolbar.evaluate((el) => ({
      visibility: getComputedStyle(el).visibility,
      inert: el.hasAttribute("inert"),
      hidden: el.getAttribute("aria-hidden"),
    }));

  // At rest the toolbar is visible, usable and in its own row.
  expect(await toolbarStyle()).toEqual({
    visibility: "visible",
    inert: false,
    hidden: null,
  });
  const barBefore = (await toolbar.boundingBox())!;
  const boardBefore = (await page.locator("svg[data-zoom]").boundingBox())!;

  // Finger down and moving, not lifted.
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [at],
  });
  for (const p of line(at, { x: at.x + 30, y: at.y + 20 }, 6).slice(1)) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [p],
    });
    await page.waitForTimeout(16);
  }

  await expect(readout).toBeVisible();
  expect(await toolbarStyle()).toEqual({
    visibility: "hidden",
    inert: true,
    hidden: "true",
  });
  // Hidden, not removed: the row keeps its place, so the drawing does not jump.
  const barDuring = (await toolbar.boundingBox())!;
  expect(Math.round(barDuring.height)).toBe(Math.round(barBefore.height));
  const boardDuring = (await page.locator("svg[data-zoom]").boundingBox())!;
  expect(Math.round(boardDuring.y)).toBe(Math.round(boardBefore.y));

  // The readout sits over the toolbar's row and is fully inside the board.
  const r = (await readout.boundingBox())!;
  expect(r.y).toBeLessThan(barDuring.y + barDuring.height);
  const frame = (await page.locator("[data-board-toolbar]").evaluate((el) => {
    const b = el.parentElement!.getBoundingClientRect();
    return { left: b.left, right: b.right };
  }))!;
  expect(r.x).toBeGreaterThanOrEqual(frame.left - 0.5);
  expect(r.x + r.width).toBeLessThanOrEqual(frame.right + 0.5);
  // Nothing of the toolbar is hit where its buttons were.
  const hits = await page.evaluate(
    ({ x, y, w, h }) => {
      const bar = document.querySelector("[data-board-toolbar]")!;
      const pts = [0.15, 0.5, 0.85].map((f) => [x + w * f, y + h / 2]);
      return pts.map(([px, py]) =>
        bar.contains(document.elementFromPoint(px, py)),
      );
    },
    { x: barDuring.x, y: barDuring.y, w: barDuring.width, h: barDuring.height },
  );
  expect(hits).toEqual([false, false, false]);
  await expect(page.getByRole("button", { name: "Zoom in" })).toHaveCount(0);

  // Finger lifts: the toolbar comes straight back and works again.
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(readout).toHaveCount(0);
  expect(await toolbarStyle()).toEqual({
    visibility: "visible",
    inert: false,
    hidden: null,
  });
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
});
