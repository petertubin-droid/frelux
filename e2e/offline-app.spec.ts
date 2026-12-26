import { test, expect, type Page } from "@playwright/test";

/**
 * The installed Android app (a Trusted Web Activity) offline, as Google Play
 * reviews it: launched from the manifest's start_url, it must never show the
 * browser's "no internet" page. A page opened before comes back from the
 * phone; one never opened shows FRELUX's own offline page with a retry and the
 * pages that are available.
 */

async function launchApp(page: Page) {
  await page.goto("/?source=app");
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The worker controls pages from the next load on.
  await page.reload();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test.describe("installed app offline", () => {
  test("launches in app mode with no ads loaded", async ({ page }) => {
    await launchApp(page);
    await expect(page.locator("html")).toHaveAttribute("data-app-mode", "app");
    expect(await page.evaluate(() => (window as unknown as { __FRELUX_APP_MODE__?: boolean }).__FRELUX_APP_MODE__)).toBe(true);
    await expect(page.locator("ins.adsbygoogle:visible")).toHaveCount(0);
  });

  test("a page opened before still opens with no connection", async ({ page, context }) => {
    await launchApp(page);
    await page.goto("/construction-tools");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Construction Tools");
    await page.waitForLoadState("networkidle");

    await context.setOffline(true);
    await page.goto("/construction-tools");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Construction Tools");
    await context.setOffline(false);
  });

  test("a page never opened shows the offline page, not the browser error", async ({ page, context }) => {
    await launchApp(page);
    await page.goto("/construction-tools");
    await page.waitForLoadState("networkidle");

    await context.setOffline(true);
    await page.goto("/case-studies");
    await expect(page).toHaveTitle(/You're offline/);
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();

    const saved = page.getByRole("region", { name: "Available offline" });
    await expect(saved.getByRole("link", { name: "Construction tools" })).toBeVisible();

    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("status")).toHaveText(/Still no connection/);

    // Coming back online reloads into the page that was asked for.
    await context.setOffline(false);
    await expect(page).not.toHaveTitle(/You're offline/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/case-studies/);
  });

  test("the worker loads Workbox from this site, not a CDN", async ({ request }) => {
    const sw = await (await request.get("/app-sw.js")).text();
    expect(sw).toMatch(/importScripts\('\/workbox-v[\d.]+\/workbox-sw\.js'\)/);
    expect(sw).not.toContain("storage.googleapis.com");
    expect(sw).not.toContain("__WORKBOX_DIR__");
  });

  test("a calculator never opened works on the first offline launch", async ({ page, context }) => {
    await launchApp(page);
    // The installed app saves every calculator ahead of time.
    const result = await page.evaluate(
      () =>
        new Promise<{ saved: number; total: number }>((resolve) => {
          const channel = new MessageChannel();
          channel.port1.onmessage = (event) => resolve(event.data);
          navigator.serviceWorker.controller!.postMessage({ type: "WARM_OFFLINE" }, [channel.port2]);
        }),
    );
    expect(result.total).toBeGreaterThan(100);
    expect(result.saved).toBe(result.total);

    await context.setOffline(true);
    await page.goto("/paint-calculator");
    await expect(page).not.toHaveTitle(/You're offline/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/paint/i);
    await page.waitForTimeout(1500);
    await expect(page.getByRole("heading", { name: /something went wrong|failed to load/i })).toHaveCount(0);
    // The calculator itself rendered from the saved files, not an error screen.
    await expect(page.getByText(/Calculate paint quantities/i).first()).toBeVisible();
    await context.setOffline(false);
  });

  test("turning notifications on keeps the offline worker in control", async ({ page }) => {
    await launchApp(page);
    // What the notification settings do in production: register the push worker.
    const script = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.register("/app-sw.js");
      await navigator.serviceWorker.ready;
      return (reg.active ?? reg.waiting ?? reg.installing)!.scriptURL;
    });
    expect(script).toMatch(/\/app-sw\.js$/);
    expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toMatch(/\/app-sw\.js$/);
  });
});
