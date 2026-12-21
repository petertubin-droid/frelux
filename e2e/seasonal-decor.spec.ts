import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Browser test: the Christmas look an administrator saves in
 * Admin > Seasonal Decorations reaches real visitors.
 *
 * - Snow falls as ❄ crystals on a canvas that never catches a click.
 * - On phones the bottom navigation bar wears the Santa cap on its corner and
 *   a snow heap along its top edge, and every tab still works.
 * - Reduced-motion visitors keep the look with nothing moving.
 * - A visitor who turned decorations off gets the plain bar.
 *
 * The saved settings are served by a stubbed REST layer, exactly the
 * site_settings.seasonal_decor value the admin page writes.
 */

const CHRISTMAS = {
  enabled: true,
  theme: "christmas",
  schedule: { mode: "always", start: "12-01", end: "01-06" },
  accessory: "santa-hat",
  wordmark: "none",
  animation: "sway",
  speed: "slow",
  particles: "snow",
  density: "light",
  scope: "page",
  allowVisitorDismiss: true,
  greeting: "Merry Christmas",
  bottomNavDecor: true,
};

async function serveSeason(
  page: Page,
  decor: Record<string, unknown>,
  // The bottom bar is an admin-controlled, site-wide widget (off by default),
  // served from site_settings.widget_settings like the seasonal look.
  widgets: Record<string, unknown> | null = {
    bottomNavEnabled: true,
    liveChatEnabled: false,
  },
) {
  await page.route(/\/rest\/v1\//, async (route) => {
    const req = route.request();
    const url = decodeURIComponent(req.url());
    const wantsObject = (req.headers()["accept"] ?? "").includes(
      "vnd.pgrst.object",
    );
    if (url.includes("/site_settings") && url.includes("seasonal_decor")) {
      const row = { seasonal_decor: decor };
      await route.fulfill({ status: 200, json: wantsObject ? row : [row] });
      return;
    }
    if (url.includes("/site_settings") && url.includes("widget_settings")) {
      const row = { widget_settings: widgets };
      await route.fulfill({ status: 200, json: wantsObject ? row : [row] });
      return;
    }
    await route.fulfill({ status: 200, json: [] });
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("frelux_market", "NG");
  });
  await dismissCookieBanner(page);
});

test.describe("seasonal decorations on phones", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("Santa cap and snow heap dress the bottom bar without blocking it", async ({
    page,
  }) => {
    await serveSeason(page, CHRISTMAS);
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Bottom navigation" });
    await expect(nav).toBeVisible();

    const decor = nav.getByTestId("nav-seasonal");
    await expect(decor).toHaveAttribute("data-animated", "true");
    await expect(decor).toHaveAttribute("aria-hidden", "true");
    const cap = nav.getByTestId("nav-seasonal-accessory");
    await expect(cap).toHaveAttribute("data-accessory", "santa-hat");
    const heap = nav.getByTestId("nav-snow-heap");
    await expect(heap).toBeVisible();

    const navBox = (await nav.boundingBox())!;
    const heapBox = (await heap.boundingBox())!;
    const hatBox = (await cap
      .getByTestId("seasonal-accessory")
      .boundingBox())!;
    // The heap rises above the bar's top edge and stays within its width.
    expect(heapBox.y).toBeLessThan(navBox.y);
    expect(heapBox.y + heapBox.height).toBeGreaterThan(navBox.y);
    expect(heapBox.x).toBeGreaterThanOrEqual(navBox.x);
    expect(heapBox.x + heapBox.width).toBeLessThanOrEqual(
      navBox.x + navBox.width + 0.5,
    );
    // The cap sits on the bar's leading top corner, like the logo's.
    expect(hatBox.y).toBeLessThan(navBox.y + 6);
    expect(hatBox.x).toBeLessThan(navBox.x + navBox.width * 0.15);
    // The decoration never takes a tap.
    const pe = await decor.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(pe).toBe("none");

    // The header logo wears the same cap.
    await expect(
      page.locator("header").getByTestId("seasonal-accessory").first(),
    ).toHaveAttribute("data-accessory", "santa-hat");

    // Snow falls as crystals on a non-interactive canvas.
    const snow = page.getByTestId("seasonal-particles");
    await expect(snow).toHaveAttribute("data-kind", "snow");
    expect(
      await snow.evaluate((el) => getComputedStyle(el).pointerEvents),
    ).toBe("none");

    // Tapping the tab right under the cap still navigates.
    await nav.getByRole("link", { name: "Tools" }).tap();
    await expect(page).toHaveURL(/\/construction-tools/);
    await nav.getByRole("link", { name: "Home" }).tap();
    await expect(page).toHaveURL(/\/$/);
  });

  test("no horizontal overflow from the decoration", async ({ page }) => {
    await serveSeason(page, CHRISTMAS);
    await page.goto("/");
    await expect(page.getByTestId("nav-snow-heap")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("reduced-motion visitors keep the look, standing still", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await serveSeason(page, CHRISTMAS);
    await page.goto("/");
    const decor = page.getByTestId("nav-seasonal");
    await expect(decor).toHaveAttribute("data-animated", "false");
    await expect(page.getByTestId("nav-snow-heap")).toBeVisible();
    await expect(page.getByTestId("seasonal-particles")).toHaveCount(0);
  });

  test("a visitor who switched decorations off gets the plain bar", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("frelux:seasonal-decor-dismissed", "1");
    });
    await serveSeason(page, CHRISTMAS);
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Bottom navigation" });
    await expect(nav).toBeVisible();
    await expect(nav.getByTestId("nav-seasonal")).toHaveCount(0);
    await expect(page.getByTestId("seasonal-particles")).toHaveCount(0);
  });

  test("an admin who turns the bar decoration off keeps the bar plain", async ({
    page,
  }) => {
    await serveSeason(page, { ...CHRISTMAS, bottomNavDecor: false });
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Bottom navigation" });
    await expect(nav).toBeVisible();
    // Snow still falls; only the bar stays plain.
    await expect(page.getByTestId("seasonal-particles")).toHaveAttribute(
      "data-kind",
      "snow",
    );
    await expect(nav.getByTestId("nav-seasonal")).toHaveCount(0);
  });
});

test.describe("bottom bar switch is site-wide", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a phone that never visited admin shows the bar when the site has it on", async ({
    page,
  }) => {
    await serveSeason(page, CHRISTMAS, { bottomNavEnabled: true, liveChatEnabled: false });
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Bottom navigation" })).toBeVisible();
  });

  test("a phone that cached the bar on loses it once the site has it off", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "frelux_widget_settings_v1",
        JSON.stringify({ bottomNavEnabled: true, liveChatEnabled: false }),
      );
    });
    await serveSeason(page, CHRISTMAS, null);
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Bottom navigation" })).toHaveCount(0);
  });
});
