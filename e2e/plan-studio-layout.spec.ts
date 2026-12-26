/**
 * Plan Studio's drawing area and tool panel in a real browser, at laptop and
 * phone widths (2026-12-25).
 *
 * The layout follows the width of the studio window itself, not the screen:
 * the site's side menu takes ~300 px of a laptop, so a 1440 px screen leaves
 * the window ~1060 px. jsdom has no layout, so the unit suites can only check
 * the class names and the grid template; these tests measure what the browser
 * actually draws: which pane is widest, where the panes sit, whether a phone's
 * tool rows stay one row and scroll sideways, and whether the page ever grows
 * wider than the screen.
 */
import { expect, test, type Page } from "@playwright/test";
import { dismissCookieBanner, preferStudioPageView } from "./helpers";

// Every test here sets its own screen, so it runs once, in the desktop project.
// eslint-disable-next-line no-empty-pattern -- Playwright needs the fixture pattern
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "chromium", "screen sizes are set per test");
});

const LAPTOPS = [
  { name: "13-inch laptop", width: 1280, height: 800 },
  { name: "14-inch laptop", width: 1366, height: 768 },
  { name: "15-inch laptop", width: 1440, height: 900 },
  { name: "desktop monitor", width: 1920, height: 1080 },
];

const PHONES = [
  { name: "small phone", width: 360, height: 740 },
  { name: "phone", width: 390, height: 844 },
];

/** The thresholds in src/lib/plans/studio-layout.ts, read off the window. */
function expectedColumns(windowWidth: number) {
  if (windowWidth >= 1180) return "three";
  if (windowWidth >= 960) return "three-compact";
  if (windowWidth >= 720) return "two";
  return "stacked";
}

const studioWindow = (page: Page) => page.locator("[data-studio-window]");
const rail = (page: Page) => page.locator("[data-studio-rail]");
const drawingArea = (page: Page) =>
  page.locator('section[aria-label="Drafting board"]');
const inspector = (page: Page) => page.locator("[data-studio-inspector]");
const board = (page: Page) => page.locator("svg[data-zoom]");
const rooms = (page: Page) => board(page).locator("[data-room-id]");

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  await preferStudioPageView(page);
  await page.goto("/plan-studio");
  // The studio is a large lazy chunk; the other Plan Studio specs allow a minute.
  await expect(drawingArea(page)).toBeVisible({ timeout: 60_000 });
  // The window is measured after it mounts; until then it is stacked.
  await expect
    .poll(async () => {
      const width = (await studioWindow(page).boundingBox())?.width ?? 0;
      const columns = await studioWindow(page).getAttribute("data-page-columns");
      return columns === expectedColumns(width);
    })
    .toBe(true);
}

/**
 * Brings a tool to the middle of the screen before pressing it. The site's
 * fixed header and the floating feedback button cover the top and bottom
 * edges, where Playwright's own scrolling would leave the tool.
 */
async function press(locator: ReturnType<Page["locator"]>, tap = false) {
  await locator.evaluate((node) =>
    node.scrollIntoView({ block: "center", inline: "center", behavior: "instant" }),
  );
  await (tap ? locator.tap() : locator.click());
}

async function box(page: Page, locator: ReturnType<Page["locator"]>) {
  const found = await locator.boundingBox();
  expect(found, "element has a box").not.toBeNull();
  return found!;
}

/** The page never scrolls sideways: nothing is wider than the screen. */
async function expectNoSidewaysScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
}

for (const laptop of LAPTOPS) {
  test.describe(`on a ${laptop.name} (${laptop.width} x ${laptop.height})`, () => {
    test.use({ viewport: { width: laptop.width, height: laptop.height } });

    test("the drawing area is the widest pane and nothing spills sideways", async ({
      page,
    }) => {
      await openStudio(page);
      const columns = await studioWindow(page).getAttribute("data-page-columns");
      // A laptop always gets the palette beside the board, never stacked.
      expect(columns).not.toBe("stacked");

      const palette = await box(page, rail(page));
      const area = await box(page, drawingArea(page));
      const side = await box(page, inspector(page));

      // Palette on the left, then the board, touching, on one line.
      expect(palette.x + palette.width).toBeLessThanOrEqual(area.x + 1);
      expect(Math.abs(palette.y - area.y)).toBeLessThan(2);
      expect(area.width).toBeGreaterThan(palette.width);

      if (columns === "two") {
        // The inspector moves below the board and takes the full width.
        expect(side.y).toBeGreaterThanOrEqual(area.y + area.height - 1);
      } else {
        // Three panes side by side, the board the widest of them.
        expect(area.x + area.width).toBeLessThanOrEqual(side.x + 1);
        expect(Math.abs(side.y - area.y)).toBeLessThan(2);
        expect(area.width).toBeGreaterThan(side.width);
      }

      // The board itself keeps a usable drawing width on every laptop.
      const drawing = await box(page, board(page));
      expect(drawing.width).toBeGreaterThan(500);
      await expectNoSidewaysScroll(page);
    });

    test("the tool panel matches the room it has", async ({ page }) => {
      await openStudio(page);
      const columns = await studioWindow(page).getAttribute("data-page-columns");
      const palette = await box(page, rail(page));
      const addRoom = rail(page).getByRole("button", { name: /Add room/ });
      await expect(addRoom).toBeVisible();
      const tile = await box(page, addRoom);

      if (columns === "three") {
        // Wide: the full palette with tool names beside their icons.
        expect(palette.width).toBeGreaterThanOrEqual(198);
        expect(palette.width).toBeLessThanOrEqual(202);
        await expect(rail(page)).not.toHaveAttribute("data-rail-captions", "");
        await expect(addRoom).toContainText("Add room");
        expect(tile.width).toBeGreaterThan(150);
      } else {
        // Narrower: captioned icon tiles, so the board keeps its width.
        expect(palette.width).toBeGreaterThanOrEqual(94);
        expect(palette.width).toBeLessThanOrEqual(98);
        await expect(rail(page)).toHaveAttribute("data-rail-captions", "");
        await expect(addRoom).toContainText("Room");
        // Every tile fits inside the palette: no caption is cut off sideways.
        expect(tile.x + tile.width).toBeLessThanOrEqual(palette.x + palette.width + 1);
      }

      // Tools are stacked in a column, each tile below the last.
      const stairs = await box(
        page,
        rail(page).getByRole("button", { name: /Add staircase/ }),
      );
      expect(stairs.y).toBeGreaterThanOrEqual(tile.y + tile.height - 1);
      expect(Math.abs(stairs.x - tile.x)).toBeLessThan(2);
    });

    test("a tool in the panel draws on the board, and the starter card goes", async ({
      page,
    }) => {
      await openStudio(page);
      const starter = page.getByRole("region", { name: "Start drawing" });
      await expect(starter).toBeVisible();
      // The starter card sits over the board, not off to one side.
      const card = await box(page, starter);
      const area = await box(page, drawingArea(page));
      expect(card.x).toBeGreaterThanOrEqual(area.x);
      expect(card.x + card.width).toBeLessThanOrEqual(area.x + area.width + 1);

      await expect(rooms(page)).toHaveCount(0);
      await press(rail(page).getByRole("button", { name: /Add room/ }));
      await expect(rooms(page)).toHaveCount(1);
      await expect(starter).toBeHidden();

      // A named space from the palette adds a second room.
      await press(rail(page).getByRole("button", { name: "Add a bedroom" }).first());
      await expect(rooms(page)).toHaveCount(2);
      await expectNoSidewaysScroll(page);
    });
  });
}

for (const phone of PHONES) {
  test.describe(`on a ${phone.name} (${phone.width} x ${phone.height})`, () => {
    test.use({
      viewport: { width: phone.width, height: phone.height },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
    });

    test("one column: the tool panel above a full-width drawing area", async ({
      page,
    }) => {
      await openStudio(page);
      await expect(studioWindow(page)).toHaveAttribute(
        "data-page-columns",
        "stacked",
      );
      const win = await box(page, studioWindow(page));
      const palette = await box(page, rail(page));
      const area = await box(page, drawingArea(page));
      const side = await box(page, inspector(page));

      // Stacked: palette, then the board, then the inspector.
      expect(area.y).toBeGreaterThanOrEqual(palette.y + palette.height - 1);
      expect(side.y).toBeGreaterThanOrEqual(area.y + area.height - 1);
      // The board takes the window's whole width.
      expect(area.width).toBeGreaterThan(win.width * 0.95);
      const drawing = await box(page, board(page));
      expect(drawing.width).toBeGreaterThan(win.width * 0.85);
      await expectNoSidewaysScroll(page);
    });

    test("each tool group is one row that scrolls sideways, not a wall of buttons", async ({
      page,
    }) => {
      await openStudio(page);
      const spaces = rail(page).getByRole("group", { name: "Add a room or space" });
      await expect(spaces).toBeVisible();
      const row = await spaces.evaluate((node) => {
        const tops = [...node.querySelectorAll("button")].map((button) =>
          Math.round(button.getBoundingClientRect().top),
        );
        return {
          tops: [...new Set(tops)],
          buttons: tops.length,
          scrollWidth: node.scrollWidth,
          clientWidth: node.clientWidth,
          overflowX: getComputedStyle(node).overflowX,
        };
      });
      // All the spaces on a single line...
      expect(row.buttons).toBeGreaterThan(4);
      expect(row.tops).toHaveLength(1);
      // ...longer than the screen, and the row (not the page) scrolls.
      expect(row.scrollWidth).toBeGreaterThan(row.clientWidth);
      expect(["auto", "scroll"]).toContain(row.overflowX);

      const before = await spaces.evaluate((node) => node.scrollLeft);
      await spaces.evaluate((node) => node.scrollBy({ left: 200, behavior: "instant" }));
      const after = await spaces.evaluate((node) => node.scrollLeft);
      expect(after).toBeGreaterThan(before);
      await expectNoSidewaysScroll(page);

      // The drafting tools share a row too.
      const tops = await Promise.all(
        [/Add room/, /Add staircase/, /New blank preset/].map(async (name) =>
          Math.round((await box(page, rail(page).getByRole("button", { name }))).y),
        ),
      );
      expect(new Set(tops).size).toBe(1);
    });

    test("tool tiles are big enough for a fingertip", async ({ page }) => {
      await openStudio(page);
      // The page may be laid out wider than the screen and scaled to fit
      // (the display-size setting), so measure what reaches the glass.
      const scale = await page.evaluate(() => window.visualViewport?.scale ?? 1);
      for (const name of [/Add room/, /Add staircase/, "Add a bedroom"]) {
        const tile = await box(page, rail(page).getByRole("button", { name }).first());
        expect(tile.height * scale).toBeGreaterThanOrEqual(40);
        expect(tile.width * scale).toBeGreaterThanOrEqual(40);
      }
    });

    test("tapping tools draws on the board, including one scrolled into view", async ({
      page,
    }) => {
      await openStudio(page);
      const starter = page.getByRole("region", { name: "Start drawing" });
      await expect(starter).toBeVisible();
      await expect(rooms(page)).toHaveCount(0);

      await press(starter.getByRole("button", { name: "Add your first room" }), true);
      await expect(rooms(page)).toHaveCount(1);
      await expect(starter).toBeHidden();

      // The last space in the row starts off screen; scrolled to, it still works.
      const spaces = rail(page).getByRole("group", { name: "Add a room or space" });
      const last = spaces.getByRole("button").last();
      await press(last, true);
      await expect(rooms(page)).toHaveCount(2);
      await expectNoSidewaysScroll(page);
    });
  });
}

test.describe("turning a laptop window down to phone width", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the panes re-lay as the window narrows and widen again after", async ({
    page,
  }) => {
    await openStudio(page);
    const wide = await studioWindow(page).getAttribute("data-page-columns");
    expect(wide).not.toBe("stacked");

    await page.setViewportSize({ width: 600, height: 900 });
    await expect(studioWindow(page)).toHaveAttribute(
      "data-page-columns",
      "stacked",
    );
    const palette = await box(page, rail(page));
    const area = await box(page, drawingArea(page));
    expect(area.y).toBeGreaterThanOrEqual(palette.y + palette.height - 1);
    await expectNoSidewaysScroll(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(studioWindow(page)).toHaveAttribute("data-page-columns", wide!);
  });
});
