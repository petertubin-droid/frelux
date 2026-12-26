import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * The Plan Studio tour in a real browser (2026-12-14): every step on a desktop
 * and on a phone, with real layout, scrolling and the sticky header. The unit
 * suites check the words and the targets; this checks that the card stays on
 * the screen, the ring lands on the control, and the card never covers the
 * control it is describing when there is room beside it.
 */

type Rect = { x: number; y: number; width: number; height: number };
const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

async function openTour(page: Page) {
  await dismissCookieBanner(page);
  await page.goto("/plan-studio");
  const add = page.getByRole("button", { name: /^Add room$/ });
  await expect(add).toBeVisible({ timeout: 60_000 });
  // A room on the board, so every step's own control is on the page.
  await add.click();
  await page
    .getByRole("button", { name: /Tutorial: open the step-by-step guide/ })
    .click();
  const card = page.locator("[data-tutorial-card]");
  await expect(card).toBeVisible();
  return card;
}

test("every step stays on screen and points at its control", async ({
  page,
}) => {
  // Seventeen steps, each waiting for its scroll to settle.
  test.setTimeout(180_000);
  const card = await openTour(page);
  const mode = await card.getAttribute("data-tutorial-card");
  // The window in CSS pixels: the site's display scale can make the layout
  // viewport wider than the device's own width on a phone.
  const viewport = await page.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const total = Number(
    (await card.getByText(/^Step \d+ of \d+$/).textContent())!.split(" of ")[1],
  );
  expect(total).toBeGreaterThan(10);

  for (let step = 1; step <= total; step += 1) {
    await expect(card.getByText(`Step ${step} of ${total}`)).toBeVisible();
    const ring = page.locator("[data-tutorial-spotlight]");
    await expect(ring, `step ${step} ring`).toHaveCount(1);
    // Settled means the ring has not moved for most of a second; a smooth
    // scroll can take a moment to start, so two equal readings are not enough.
    const readings: number[] = [];
    await expect
      .poll(
        async () => {
          readings.push(
            await page.evaluate(() => {
              const el = document.querySelector("[data-tutorial-spotlight]");
              return el ? Math.round(el.getBoundingClientRect().top) : -1e6;
            }),
          );
          const tail = readings.slice(-5);
          return (
            tail.length === 5 && Math.max(...tail) - Math.min(...tail) <= 1
          );
        },
        {
          message: `step ${step} ring settles`,
          timeout: 10_000,
          intervals: [200],
        },
      )
      .toBe(true);
    const box = (await card.boundingBox())!;
    expect(box.x, `step ${step} left`).toBeGreaterThanOrEqual(0);
    expect(box.y, `step ${step} top`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `step ${step} right`).toBeLessThanOrEqual(
      viewport.width + 1,
    );
    expect(box.y + box.height, `step ${step} bottom`).toBeLessThanOrEqual(
      viewport.height + 1,
    );

    const spot = (await ring.boundingBox())!;
    // The control is on the screen, at least in part.
    expect(spot.y, `step ${step} ring on screen`).toBeLessThan(viewport.height);
    expect(spot.y + spot.height, `step ${step} ring on screen`).toBeGreaterThan(
      0,
    );
    if (mode === "touch") {
      // The sheet runs along the bottom; the control starts above it.
      expect(spot.y, `step ${step} ring above the sheet`).toBeLessThan(box.y);
    } else if (
      Math.max(spot.x, viewport.width - spot.x - spot.width) >=
      box.width + 26
    ) {
      // There is room beside the control, so the card is not on top of it.
      // (In the CAD workspace the board sits between the tool rail and the
      // inspector with less than a card's width either side; the card then
      // takes the board's lower right corner, by design.)
      expect(overlaps(box, spot), `step ${step} card covers control`).toBe(
        false,
      );
    }
    if (step < total) await card.getByRole("button", { name: /Next/ }).click();
  }
  await card.getByRole("button", { name: /Finish/ }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByText(/Tutorial finished/)).toBeVisible();
});

test("Escape on the board lets go of a room and keeps the tour", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "Keyboard step");
  const card = await openTour(page);
  const room = page.getByRole("button", { name: /^Select / }).first();
  await expect(room).toHaveAttribute("aria-pressed", "true");
  await room.focus();
  await page.keyboard.press("Escape");
  await expect(room).toHaveAttribute("aria-pressed", "false");
  await expect(card).toBeVisible();
  await card.focus();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
});

test("a ?tutorial=1 link opens the tour once", async ({ page }) => {
  // Two cold loads of the studio's large chunk.
  test.setTimeout(150_000);
  await dismissCookieBanner(page);
  await page.goto("/plan-studio?tutorial=1");
  const card = page.locator("[data-tutorial-card]");
  await expect(card).toBeVisible({ timeout: 60_000 });
  await card.getByRole("button", { name: "Close the tutorial" }).click();
  await expect(card).toHaveCount(0);
  await expect(page).not.toHaveURL(/tutorial=1/);
  await page.reload();
  await expect(page.getByRole("button", { name: /^Add room$/ })).toBeVisible({
    timeout: 60_000,
  });
  await expect(card).toHaveCount(0);
});
