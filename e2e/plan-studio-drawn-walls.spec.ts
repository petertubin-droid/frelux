import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Hand-drawn walls in a real browser, at desktop and phone sizes (2026-12-26).
 *
 * The unit suites check the arc maths and the 3D boxes with stubbed layout and
 * no WebGL. This drives the panels a person drives, then reads what the real
 * browser drew: the board's arc paths measured by the browser's own path
 * geometry, and the 3D view's pixels before and after a wall is drawn.
 */

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  // Metres throughout; otherwise the test browser's en-US locale can switch
  // the board to feet part-way through (see plan-studio-editing.spec.ts).
  await page.addInitScript(() => {
    localStorage.setItem(
      "frelux_global_settings_v1",
      JSON.stringify({ measurementSystem: "metric" }),
    );
    localStorage.setItem("frelux_unit_system", "metric");
    // Pin the market too. Unpinned, it is guessed, then settled a few seconds
    // later (NG, then US in a test browser); the shell's materials follow the
    // market, so the 3D scene was rebuilt mid-test and its canvas replaced
    // under the screenshot.
    localStorage.setItem("frelux_market", "NG");
  });
  await page.goto("/plan-studio");
  await expect(page.getByRole("button", { name: /^Add room$/ })).toBeVisible({
    timeout: 60_000,
  });
}

const board = (page: Page) => page.locator("svg[data-zoom]");

/**
 * Add one room and see it counted. The studio page is prerendered, so its
 * "Add room" button is on screen before the app is live; on a slow phone
 * emulation a first tap could land before then and add nothing, and the test
 * went on with a wall and no room. Tap again only while the floor still reads
 * 0 rooms, so a late first tap never makes two.
 */
async function addRoom(page: Page) {
  const add = page.getByRole("button", { name: /^Add room$/ });
  const floor = page.getByRole("tab", { name: /^Floor 1 / }).first();
  await expect(async () => {
    if (
      /\b0 rooms\b/.test(
        (await floor.getAttribute("aria-label")) ?? (await floor.innerText()),
      )
    ) {
      await add.click();
    }
    await expect(floor).toHaveAccessibleName(/^Floor 1 1 room$/, {
      timeout: 3_000,
    });
  }).toPass({ timeout: 45_000 });
}
const wallsPanel = (page: Page) => page.getByRole("region", { name: "Walls" });

/** Type a value into a number box the way a person does: type, then leave it. */
async function setField(page: Page, label: string, value: string) {
  const box = page.getByLabel(label, { exact: true });
  await box.fill(value);
  await box.blur();
}

/** Add one drawn wall and give it a length of 6 m. */
async function addSixMetreWall(page: Page) {
  await wallsPanel(page).getByRole("button", { name: "Add wall" }).click();
  await expect(board(page).locator("[data-wall-id]")).toHaveCount(1);
  await setField(page, "Wall length", "6");
  await expect(
    wallsPanel(page).getByRole("button", { name: /^Wall 1, 6\.00 m/ }),
  ).toBeVisible();
}

test.describe("Plan Studio drawn walls", () => {
  // A real board and a software-drawn 3D scene are slow on a shared CI runner.
  test.setTimeout(120_000);

  test("a curved stretch is drawn as a true arc of the right length", async ({
    page,
  }) => {
    await openStudio(page);
    await addRoom(page);
    await addSixMetreWall(page);

    await page
      .getByRole("button", { name: "Curve a stretch of this wall" })
      .click();
    await setField(page, "Stretch starts at", "1");
    await setField(page, "Stretch ends at", "5");
    await setField(page, "Depth at the middle", "1000");
    await page.getByRole("button", { name: "Apply curve" }).click();

    // A 4 m chord bowed 1 m deep is a circle of radius 2.5 m, and the arc
    // over it is 2 × 2.5 × asin(2 / 2.5) = 4.636 m. The browser's own path
    // geometry, in plan metres, must agree.
    const arcs = board(page).locator("path[data-wall-arc]");
    await expect.poll(() => arcs.count()).toBeGreaterThan(0);
    const measured = await arcs.evaluateAll((paths) =>
      paths.map((path) => ({
        d: path.getAttribute("d") ?? "",
        length: (path as SVGPathElement).getTotalLength(),
      })),
    );
    for (const arc of measured) {
      const radius = Number(arc.d.split(" A ")[1].split(" ")[0]);
      expect(radius).toBeCloseTo(2.5, 3);
    }
    const arcLength = measured.reduce((sum, arc) => sum + arc.length, 0);
    expect(arcLength).toBeCloseTo(2 * 2.5 * Math.asin(2 / 2.5), 2);
    // The two straight ends stay straight lines.
    await expect(board(page).locator("line[data-wall-run]")).toHaveCount(2);

    // Straighten puts back the one 6 m wall.
    await page.getByRole("button", { name: "Straighten" }).click();
    await expect(arcs).toHaveCount(0);
    await expect(
      wallsPanel(page).getByRole("button", { name: /^Wall 1, 6\.00 m/ }),
    ).toBeVisible();
  });

  test("a drawn wall and its door appear in the 3D shell", async ({ page }) => {
    await openStudio(page);
    await addRoom(page);
    await addSixMetreWall(page);
    await wallsPanel(page)
      .getByRole("button", { name: "Add a door to this wall" })
      .click();
    await expect(board(page).locator("[data-wall-opening-id]")).toHaveCount(1);

    // The 3D view is opened only once the drawing is ready: a software-drawn
    // WebGL scene keeps a headless browser busy, so edits are made with it shut.
    const summary = page.getByText(/^Shell from the drawing:/);
    const openings = async () =>
      Number(/(\d+) openings/.exec((await summary.textContent()) ?? "")?.[1]);
    const view = page.getByRole("img", {
      name: /Three-dimensional shell of the drawn plan/,
    });
    const canvas = view.locator("canvas");
    const showShell = async () => {
      const toggle = page.getByRole("button", { name: "Show 3D shell" });
      await toggle.scrollIntoViewIfNeeded();
      await toggle.click();
      await expect(canvas).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1_000);
    };
    const hideShell = () =>
      page.getByRole("button", { name: "Hide 3D shell" }).click();

    await showShell();
    const withWall = await openings();
    expect(withWall).toBeGreaterThanOrEqual(1);
    const pictureWithWall = await canvas.screenshot();
    await hideShell();

    // Taking the wall away takes its door out of the count and the wall out
    // of the picture.
    await wallsPanel(page)
      .getByRole("button", { name: "Delete this wall" })
      .click();
    await expect(board(page).locator("[data-wall-id]")).toHaveCount(0);
    await showShell();
    await expect.poll(openings).toBe(withWall - 1);
    expect(Buffer.compare(await canvas.screenshot(), pictureWithWall)).not.toBe(
      0,
    );
  });
});
