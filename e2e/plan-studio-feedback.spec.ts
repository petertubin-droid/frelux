/**
 * The "Give feedback" invitation on Plan Studio (2026-12-25).
 *
 * It used to float in the bottom-left corner of every page. On Plan Studio
 * that corner is the tool rail on a laptop and the drawing board on a phone,
 * so the card lay on top of edge tools. It now sits in the page, under the
 * studio. These tests check, in a real browser, that nothing floating belongs
 * to feedback, that every tool on the rail and in the inspector is the thing
 * a click at its own position lands on, and that feedback is still reachable.
 */
import { expect, test, type Page } from "@playwright/test";
import { dismissCookieBanner, preferStudioPageView } from "./helpers";

// eslint-disable-next-line no-empty-pattern -- Playwright needs the fixture pattern
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "chromium", "screen sizes are set per test");
});

const SCREENS = [
  { name: "13-inch laptop", width: 1280, height: 800 },
  { name: "15-inch laptop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

const drawingArea = (page: Page) =>
  page.locator('section[aria-label="Drafting board"]');

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  await preferStudioPageView(page);
  await page.goto("/plan-studio");
  await expect(drawingArea(page)).toBeVisible({ timeout: 60_000 });
}

/** Elements that stay put while the page scrolls and mention feedback. */
const floatingFeedback = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((node) => {
        const position = getComputedStyle(node).position;
        return (
          (position === "fixed" || position === "sticky") &&
          /feedback/i.test(
            `${node.getAttribute("aria-label") ?? ""} ${node.textContent ?? ""}`,
          ) &&
          // The page's own wrappers contain everything; only small floats count.
          node.getBoundingClientRect().height < window.innerHeight / 2
        );
      })
      .map((node) => node.outerHTML.slice(0, 120)),
  );

/**
 * Scrolls each tool to the bottom-left of the screen, where the card used to
 * be, and asks the browser what a click at the tool's centre would hit.
 * Returns the tools that something else is lying on.
 */
const coveredTools = (page: Page, scope: string) =>
  page.evaluate((selector) => {
    const covered: string[] = [];
    let checked = 0;
    const tools = document.querySelectorAll<HTMLElement>(
      `${selector} button, ${selector} a[href], ${selector} input, ${selector} select`,
    );
    for (const tool of tools) {
      if (tool.offsetParent === null) continue;
      tool.scrollIntoView({ block: "end", inline: "nearest", behavior: "instant" });
      const box = tool.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue;
      checked += 1;
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(tool.contains(hit) || hit.contains(tool) || hit.closest("label")?.contains(tool))) {
        covered.push(
          `${tool.getAttribute("aria-label") ?? tool.textContent?.trim().slice(0, 40)} <- ${hit?.outerHTML.slice(0, 80)}`,
        );
      }
    }
    return { checked, covered };
  }, scope);

for (const screen of SCREENS) {
  test.describe(`Plan Studio feedback on a ${screen.name}`, () => {
    test.use({ viewport: { width: screen.width, height: screen.height } });

    test("nothing about feedback floats over the page", async ({ page }) => {
      await openStudio(page);
      // The floating card is a lazy chunk; give it the time it used to need.
      await expect(page.locator("[data-feedback-inline]")).toBeAttached();
      await page.waitForLoadState("networkidle");
      expect(await floatingFeedback(page)).toEqual([]);
    });

    test("every tool on the rail is what a click at its position reaches", async ({ page }) => {
      await openStudio(page);
      await page.waitForLoadState("networkidle");
      const rail = await coveredTools(page, "[data-studio-rail]");
      expect(rail.checked, "the rail has tools to check").toBeGreaterThan(5);
      expect(rail.covered).toEqual([]);
    });

    test("every control in the inspector is what a click at its position reaches", async ({ page }) => {
      await openStudio(page);
      await page.waitForLoadState("networkidle");
      const inspector = await coveredTools(page, "[data-studio-inspector]");
      expect(inspector.checked, "the inspector has controls to check").toBeGreaterThan(3);
      expect(inspector.covered).toEqual([]);
    });

    test("feedback is still one click away, in the page under the studio", async ({ page }) => {
      await openStudio(page);
      const note = page.locator("[data-feedback-inline]");
      await note.scrollIntoViewIfNeeded();
      const position = await note.evaluate((node) => getComputedStyle(node).position);
      expect(position).toBe("static");
      const studio = await page.locator("[data-studio-window]").boundingBox();
      const box = await note.boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(studio!.y + studio!.height);
      await note.getByRole("link", { name: "Give feedback" }).click();
      await expect(page).toHaveURL(/\/feedback$/);
    });
  });
}

test("the floating card still shows on other pages", async ({ page }) => {
  await dismissCookieBanner(page);
  await page.goto("/learn");
  await expect(
    page.getByRole("complementary", { name: "Give feedback on FRELUX" }),
  ).toBeVisible({ timeout: 60_000 });
});
