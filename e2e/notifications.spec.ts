/**
 * The notification centre in a real browser, on desktop and phone.
 *
 * Seeds the stored centre the way an earlier visit would have left it, then
 * checks what the visitor sees: the count on the bell, a panel that fits the
 * screen (left to right and right to left), keyboard closing, links that go
 * where they say and settle the count, a list that survives a reload, a second
 * tab that keeps up, and a hostile link from storage that never renders.
 */
import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

const KEY = "frelux:notifications";

function centre(items: Array<Record<string, unknown>>) {
  return JSON.stringify({ version: 1, items });
}

const now = () => new Date().toISOString();

/** Write the stored centre once per test, not again on reload. */
async function seed(
  page: Page,
  value: string,
  extra: Record<string, string> = {},
) {
  await page.addInitScript(
    ([key, stored, more]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem(key, stored);
      for (const [k, v] of Object.entries(more)) localStorage.setItem(k, v);
    },
    [KEY, value, extra] as const,
  );
}

const bell = (page: Page) =>
  page.getByRole("button", { name: /^(Notifications|الإشعارات)/ });

/**
 * The panel sits inside the page the visitor can see. Measured against the
 * page's own width, not the device's: FRELUX's display-scale setting lays a
 * phone page out wider than the screen and zooms it to fit.
 */
async function expectInsideViewport(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  const width = await page.evaluate(() => window.innerWidth);
  expect(box, `${selector} is on screen`).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(width + 0.5);
}

test.beforeEach(async ({ page }) => {
  await dismissCookieBanner(page);
});

test("smoke: the bell is in the header on every kind of page, with no page errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const path of [
    "/",
    "/paint-calculator",
    "/timber-frame",
    "/nonexistent-page",
  ]) {
    await page.goto(path);
    await expect(bell(page)).toBeVisible();
    await expect(bell(page)).toHaveAttribute("aria-label", "Notifications");
  }
  expect(errors).toEqual([]);
});

test("counts what is waiting, opens a panel that fits the screen, and closes on Escape", async ({
  page,
}) => {
  await seed(
    page,
    centre([
      {
        id: "a",
        category: "estimate",
        title: "Estimate saved",
        href: "/timber-frame",
        createdAt: now(),
      },
      {
        id: "b",
        category: "message",
        title: "New reply from Ade",
        createdAt: now(),
      },
    ]),
  );
  await page.goto("/");
  await expect(bell(page)).toHaveAttribute(
    "aria-label",
    "Notifications (2 Unread)",
  );
  await expect(bell(page)).toContainText("2");

  await bell(page).click();
  const dialog = page.getByRole("dialog", { name: "Notifications" });
  await expect(dialog).toBeVisible();
  await expectInsideViewport(page, "#notification-panel");
  await expect(dialog.getByRole("listitem")).toHaveCount(2);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(bell(page)).toBeFocused();
});

test("a link goes to its page, closes the panel and settles the count", async ({
  page,
}) => {
  await seed(
    page,
    centre([
      {
        id: "a",
        category: "estimate",
        title: "Estimate saved",
        href: "/timber-frame",
        createdAt: now(),
      },
      {
        id: "b",
        category: "message",
        title: "New reply from Ade",
        createdAt: now(),
      },
    ]),
  );
  await page.goto("/");
  await bell(page).click();
  await page.getByRole("link", { name: "Estimate saved" }).click();
  await expect(page).toHaveURL(/\/timber-frame$/);
  await expect(
    page.getByRole("dialog", { name: "Notifications" }),
  ).toBeHidden();
  await expect(bell(page)).toHaveAttribute(
    "aria-label",
    "Notifications (1 Unread)",
  );
});

test("reading everything survives a reload", async ({ page }) => {
  await seed(
    page,
    centre([
      {
        id: "a",
        category: "estimate",
        title: "Estimate saved",
        createdAt: now(),
      },
    ]),
  );
  await page.goto("/");
  await bell(page).click();
  await page.getByRole("button", { name: /Mark all as read/ }).click();
  await expect(bell(page)).toHaveAttribute("aria-label", "Notifications");
  await page.reload();
  await expect(bell(page)).toHaveAttribute("aria-label", "Notifications");
  await bell(page).click();
  await expect(page.getByText("Estimate saved")).toBeVisible();
});

test("a second tab keeps up when the first one reads the list", async ({
  page,
  context,
}) => {
  await seed(
    page,
    centre([
      {
        id: "a",
        category: "estimate",
        title: "Estimate saved",
        createdAt: now(),
      },
    ]),
  );
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/paint-calculator");
  await expect(bell(other)).toHaveAttribute(
    "aria-label",
    "Notifications (1 Unread)",
  );

  await bell(page).click();
  await page.getByRole("button", { name: /Mark all as read/ }).click();
  await expect(bell(other)).toHaveAttribute("aria-label", "Notifications");
});

test("a javascript: link edited into storage is never rendered as a link", async ({
  page,
}) => {
  await seed(
    page,
    centre([
      {
        id: "x",
        category: "system",
        title: "Click me",
        href: "javascript:alert(1)",
        createdAt: now(),
      },
    ]),
  );
  await page.goto("/");
  await bell(page).click();
  const dialog = page.getByRole("dialog", { name: "Notifications" });
  await expect(dialog.getByText("Click me")).toBeVisible();
  // The panel's own settings link is the only link; the hostile one is text.
  await expect(dialog.getByRole("link", { name: "Click me" })).toHaveCount(0);
  await expect(dialog.locator('a[href^="javascript"]')).toHaveCount(0);
});

test("in Arabic the page is right to left, the bell speaks Arabic and the panel still fits", async ({
  page,
}) => {
  await seed(
    page,
    centre([
      {
        id: "a",
        category: "estimate",
        title: "Estimate saved",
        createdAt: now(),
      },
    ]),
    { frelux_lang: "ar", frelux_lang_chosen: "1" },
  );
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(bell(page)).toHaveAttribute("aria-label", /^الإشعارات/);
  await bell(page).click();
  await expect(page.getByRole("dialog", { name: "الإشعارات" })).toBeVisible();
  await expectInsideViewport(page, "#notification-panel");
});

test("a save or a reply posted from outside the page's own code reaches the bell", async ({
  page,
}) => {
  // Save functions and the message listener post a browser event, not a
  // React call. This is that event, sent into the real page.
  await page.goto("/paint-calculator");
  await expect(bell(page)).toHaveAttribute("aria-label", "Notifications");
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("frelux:notification", {
        detail: {
          category: "estimate",
          key: "project-saved:e2e",
          title: "Saved on this device",
          body: "Fence, Owerri",
          href: "/my-projects",
        },
      }),
    );
    // A malformed event is dropped, never shown.
    window.dispatchEvent(
      new CustomEvent("frelux:notification", { detail: { title: "x" } }),
    );
  });
  await expect(bell(page)).toHaveAttribute("aria-label", /\(1 /);
  await bell(page).click();
  const panel = page.getByRole("dialog", { name: "Notifications" });
  await expect(panel).toContainText("Fence, Owerri");
  await panel.getByRole("link", { name: "Saved on this device" }).click();
  await expect(page).toHaveURL(/\/my-projects$/);
  // Recorded, so it is still there after a reload.
  await page.reload();
  await expect(bell(page)).toBeVisible();
  const stored = await page.evaluate(() =>
    localStorage.getItem("frelux:notifications"),
  );
  expect(stored).toContain("Fence, Owerri");
});

test("Unread hides what was read, and the settings link opens Notifications in Settings", async ({
  page,
}) => {
  await seed(
    page,
    centre([
      {
        id: "a",
        category: "estimate",
        title: "Estimate saved",
        createdAt: now(),
      },
      {
        id: "b",
        category: "system",
        title: "Prices updated",
        createdAt: now(),
        readAt: now(),
      },
    ]),
  );
  await page.goto("/");
  await bell(page).click();
  const dialog = page.getByRole("dialog", { name: "Notifications" });
  await dialog.getByRole("button", { name: /^Unread/ }).click();
  await expect(dialog.getByText("Prices updated")).toBeHidden();
  await expect(dialog.getByText("Estimate saved")).toBeVisible();
  await dialog.getByRole("link", { name: "Notification settings" }).click();
  await expect(page).toHaveURL(/\/settings\/preferences#notifications$/);
  await expect(
    page.getByRole("heading", { name: "Notifications", level: 2 }),
  ).toBeInViewport();
});

test("a dismissed notice stays dismissed when it is delivered again", async ({
  page,
}) => {
  await seed(
    page,
    centre([
      {
        id: "release:v9",
        key: "release:v9",
        category: "system",
        title: "Undo in Plan Studio",
        createdAt: now(),
      },
    ]),
  );
  await page.goto("/");
  await bell(page).click();
  await page
    .getByRole("button", { name: "Dismiss notification: Undo in Plan Studio" })
    .click();
  await page.reload();
  // The same release notice, delivered on the next visit as it would be.
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("frelux:notification", {
        detail: {
          id: "release:v9",
          key: "release:v9",
          category: "system",
          title: "Undo in Plan Studio",
        },
      }),
    ),
  );
  await expect(bell(page)).toHaveAttribute("aria-label", "Notifications");
  await bell(page).click();
  await expect(page.getByText("No notifications yet")).toBeVisible();
});

test("opening the page a notice points to reads it", async ({ page }) => {
  await seed(
    page,
    centre([
      {
        id: "a",
        category: "estimate",
        title: "Estimate saved",
        href: "/timber-frame",
        createdAt: now(),
      },
    ]),
  );
  await page.goto("/timber-frame");
  await expect(bell(page)).toHaveAttribute("aria-label", "Notifications");
});
