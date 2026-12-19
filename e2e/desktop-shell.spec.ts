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

test.use({ viewport: { width: 1440, height: 900 } });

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
  const brand = rail(page).getByRole("link", { name: "FRELUX home" });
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
  expect(settled).toBe(304);
  expect(early).toBe(settled);
});

test("collapsing keeps the brand on screen and survives a reload", async ({
  page,
}) => {
  await page.goto("/paint-calculator");
  const headerBrand = page.getByTestId("header-brand-desktop");
  // Rail open: the brand is in the rail, so the header does not repeat it.
  await expect(headerBrand).toBeHidden();

  await rail(page).getByRole("button", { name: "Close navigation" }).click();
  await expect(rail(page)).toHaveAttribute("data-collapsed", "true");
  await expect.poll(() => mainOffset(page)).toBe(72);

  // Collapsed: the rail keeps the mark, the header shows the full wordmark.
  await expect(
    rail(page).locator('img[src="/brand/frelux-mark.png"]'),
  ).toBeVisible();
  await expect(headerBrand).toBeVisible();
  await expect(headerBrand).toContainText("FRELUX");

  await page.reload({ waitUntil: "domcontentloaded" });
  expect(await mainOffset(page)).toBe(72);
  await expect(rail(page)).toHaveAttribute("data-collapsed", "true");

  await rail(page).getByRole("button", { name: "Open navigation" }).click();
  await expect(rail(page)).toHaveAttribute("data-collapsed", "false");
  await expect.poll(() => mainOffset(page)).toBe(304);
  await expect(headerBrand).toBeHidden();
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
