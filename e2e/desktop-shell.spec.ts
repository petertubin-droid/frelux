import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Desktop shell, end to end.
 *
 * The desktop rail used to carry a lettered "F" tile instead of the FRELUX
 * logo, the Home column printed "No tools match" with an empty quote, tool
 * names were cut off mid-word, and the page jumped sideways on a first visit
 * because the HTML started collapsed while the rail opened expanded. These
 * tests drive a real browser at desktop sizes and check each of those.
 */

test.skip(
  ({ isMobile }) => isMobile,
  "The rail is a desktop (lg and up) surface.",
);

const VIEWPORT = { width: 1440, height: 900 };
test.use({ viewport: VIEWPORT });

/**
 * The open rail's width, as src/index.css sets it:
 * --rail-open-w: clamp(19rem, 25vw, 26rem). 360px at 1440px wide.
 */
const OPEN_RAIL_PX = Math.min(
  26 * 16,
  Math.max(19 * 16, VIEWPORT.width * 0.25),
);

const rail = (page: Page) =>
  page.getByRole("complementary", { name: "Primary navigation" });

async function mainOffset(page: Page) {
  return page
    .locator("#main-content")
    .evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft));
}

test.beforeEach(async ({ page }) => {
  await dismissCookieBanner(page);
});

test("the rail shows the real FRELUX logo and wordmark, not a letter tile", async ({
  page,
}) => {
  await page.goto("/paint-calculator");
  const brand = rail(page).getByRole("link", { name: /^FRELUX\b.*\bhome$/i });
  await expect(brand).toBeVisible();

  const mark = brand.locator('img[src="/brand/frelux-mark.png"]');
  await expect(mark).toBeVisible();
  // The image actually decoded: a broken src would leave naturalWidth at 0.
  await expect
    .poll(() => mark.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  const box = await mark.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(24);

  await expect(brand).toContainText("FRELUX");
  // No bare one-letter placeholder left in the brand slot.
  expect((await brand.innerText()).trim()).not.toBe("F");

  await brand.click();
  await expect(page).toHaveURL(/\/$/);
});

test("a first visit opens expanded with no sideways jump", async ({ page }) => {
  await page.goto("/paint-calculator", { waitUntil: "domcontentloaded" });
  // Before the lazy rail has mounted, the offset is already the expanded one.
  const early = await mainOffset(page);
  await expect(rail(page)).toBeVisible();
  await expect(rail(page)).toHaveAttribute("data-collapsed", "false");
  const settled = await mainOffset(page);
  expect(settled).toBe(OPEN_RAIL_PX);
  expect(early).toBe(settled);
});

/** Every visible FRELUX logo on screen, rail and header together. */
async function visibleLogos(page: Page) {
  return page.locator('img[src="/brand/frelux-mark.png"]').evaluateAll(
    (imgs) =>
      imgs.filter((img) => {
        const box = img.getBoundingClientRect();
        const style = getComputedStyle(img);
        return (
          box.width > 0 &&
          box.height > 0 &&
          box.top < window.innerHeight &&
          style.visibility !== "hidden"
        );
      }).length,
  );
}

test("one logo on screen, open or collapsed, and the choice survives a reload", async ({
  page,
}) => {
  await page.goto("/paint-calculator");
  await expect(rail(page)).toBeVisible();
  // Regression (2026-12-22): folding the rail brought a second wordmark into
  // the header beside the rail's mark, so the desktop showed two logos.
  await expect(page.getByTestId("header-brand-desktop")).toHaveCount(0);
  await expect.poll(() => visibleLogos(page)).toBe(1);

  await rail(page).getByRole("button", { name: "Close navigation" }).click();
  await expect(rail(page)).toHaveAttribute("data-collapsed", "true");
  await expect.poll(() => mainOffset(page)).toBe(72);
  await expect(
    rail(page).locator('img[src="/brand/frelux-mark.png"]'),
  ).toBeVisible();
  await expect.poll(() => visibleLogos(page)).toBe(1);

  await page.reload({ waitUntil: "domcontentloaded" });
  expect(await mainOffset(page)).toBe(72);
  await expect(rail(page)).toHaveAttribute("data-collapsed", "true");

  await rail(page).getByRole("button", { name: "Open navigation" }).click();
  await expect(rail(page)).toHaveAttribute("data-collapsed", "false");
  await expect.poll(() => mainOffset(page)).toBe(OPEN_RAIL_PX);
  await expect.poll(() => visibleLogos(page)).toBe(1);
});

test("main menu, then sub menu, then page: the sub menu slides out from behind the main menu", async ({
  page,
}) => {
  await page.goto("/paint-calculator");
  const main = rail(page).locator('[data-rail-layer="main"]');
  const sub = rail(page).locator('[data-rail-layer="sub"]');
  await expect(sub).toHaveAttribute("data-open", "true");

  const mainBox = (await main.boundingBox())!;
  const subBox = (await sub.boundingBox())!;
  const pageLeft = (await page
    .locator("#main-content > *")
    .first()
    .boundingBox())!.x;
  // Left to right: main menu, sub menu, page, with nothing overlapping.
  expect(Math.round(subBox.x)).toBe(Math.round(mainBox.x + mainBox.width));
  expect(pageLeft).toBeGreaterThanOrEqual(subBox.x + subBox.width - 1);
  // The main menu is stacked above the sub menu, so it covers it while it
  // slides rather than the list sliding over the icons.
  const z = async (selector: string) =>
    Number(
      await rail(page)
        .locator(selector)
        .evaluate((el) => getComputedStyle(el).zIndex),
    );
  expect(await z('[data-rail-layer="main"]')).toBeGreaterThan(
    await z('[data-rail-layer="sub"]'),
  );

  await rail(page).getByRole("button", { name: "Close navigation" }).click();
  await expect(sub).toHaveAttribute("data-open", "false");
  // Slid fully behind the main menu: its right edge reaches no further than
  // the main menu's, and nothing in it can be reached.
  await expect
    .poll(async () => {
      const box = await sub.boundingBox();
      return box ? Math.round(box.x + box.width) : 0;
    })
    .toBeLessThanOrEqual(Math.round(mainBox.x + mainBox.width));
  await expect(sub).toHaveAttribute("inert", "");
  await expect(
    page.getByRole("navigation", { name: "Construction Tools" }),
  ).toHaveCount(0);

  // The current workspace icon slides it back out.
  await rail(page)
    .getByRole("navigation", { name: "Site sections" })
    .getByLabel("Construction Tools")
    .click();
  await expect(sub).toHaveAttribute("data-open", "true");
  await expect
    .poll(async () => Math.round((await sub.boundingBox())!.x))
    .toBe(Math.round(mainBox.x + mainBox.width));
  await expect(
    page.getByRole("navigation", { name: "Construction Tools" }),
  ).toBeVisible();
});

test("the Home column is a directory, not an empty search result", async ({
  page,
}) => {
  await page.goto("/");
  const column = rail(page);
  await expect(column.getByText(/No tools match/)).toHaveCount(0);
  const directory = column.getByTestId("rail-directory");
  await expect(directory).toBeVisible();
  const link = directory.getByRole("link", { name: /Construction Tools/ });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/construction-tools/);
});

test("tool names in the rail are readable in full", async ({ page }) => {
  await page.goto("/paint-calculator");
  const column = rail(page).getByRole("navigation", {
    name: "Construction Tools",
  });
  const label = column.getByText("Building Typology Comparison", {
    exact: true,
  });
  await expect(label).toBeVisible();
  // Not clipped: the text fits inside its two-line box.
  const clipped = await label.evaluate(
    (el) =>
      el.scrollHeight > el.clientHeight + 1 ||
      el.scrollWidth > el.clientWidth + 1,
  );
  expect(clipped).toBe(false);
});

test("the header search field opens the command palette", async ({ page }) => {
  await page.goto("/paint-calculator");
  const search = page.getByTestId("header-search-desktop");
  await expect(search).toBeVisible();
  const box = await search.boundingBox();
  // A real search field, not a small pill.
  expect(box!.width).toBeGreaterThanOrEqual(320);
  await search.click();
  await expect(
    page.getByRole("dialog", { name: "Command palette" }),
  ).toBeVisible();
});

for (const width of [1024, 1280, 1440, 1920]) {
  test(`no horizontal overflow and header clears the rail at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/paint-calculator");
    await expect(rail(page)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);

    const railBox = await rail(page).boundingBox();
    const headerBox = await page.locator("header").first().boundingBox();
    // The header starts where the rail ends, so neither paints over the other.
    expect(Math.round(headerBox!.x)).toBe(Math.round(railBox!.width));
    // The account button is still on screen at the narrowest desktop width.
    const account = page.getByRole("button", { name: "Sign in" }).first();
    const accountBox = await account.boundingBox();
    expect(accountBox!.x + accountBox!.width).toBeLessThanOrEqual(width);
  });
}
