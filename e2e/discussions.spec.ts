import { expect, test } from "@playwright/test";

/**
 * FRELUX Discussions in a real browser.
 *
 * The suite runs against the CI build, which has a placeholder Supabase URL and
 * therefore no forum data. That is the honest thing to assert here: the pages
 * render, they do not throw, and the states that need no database (the sign-in
 * gate, a missing thread, the empty board) say the right thing. The populated
 * path is covered by the behaviour tests with a mocked client and verified
 * against the live project separately.
 */

test.describe("FRELUX Discussions", () => {
  test("the hub renders with its heading and no page errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/discussions");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /discussion/i,
    );
    await expect(
      page.getByText(/Read anything without an account/i),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a board with no data shows the empty state, not a fake thread", async ({
    page,
  }) => {
    await page.goto("/discussions/nigeria/material-prices");
    // Either the board has threads (a build with a database) or it says so.
    const empty = page.getByTestId("empty-board");
    const rows = page.getByTestId("thread-row");
    await expect(empty.or(rows.first())).toBeVisible({ timeout: 30_000 });
    if (await empty.isVisible()) {
      await expect(empty).toContainText(/No threads in/);
      await expect(
        empty.getByRole("link", { name: /Start the first thread/ }),
      ).toBeVisible();
    }
  });

  test("a signed-out visitor is asked to sign in before posting", async ({
    page,
  }) => {
    await page.goto("/discussions/nigeria/material-prices/new");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Sign in to start a thread/i,
    );
    const signIn = page.getByRole("link", { name: /^Sign in$/ });
    await expect(signIn).toBeVisible();
    // The return path is kept, so signing in comes back to the composer.
    await expect(signIn).toHaveAttribute("href", /redirect=/);
  });

  test("a thread address that has no thread says so", async ({ page }) => {
    await page.goto(
      "/discussions/nigeria/material-prices/a-thread-that-does-not-exist",
    );
    await expect(page.getByText("That thread is not here")).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page.getByRole("link", { name: /Back to the board/ }),
    ).toBeVisible();
  });

  test("the forum is readable without JavaScript-rendered login walls", async ({
    page,
  }) => {
    // Reading must not depend on a session: no redirect to /login on a read page.
    await page.goto("/discussions");
    await expect(page).toHaveURL(/\/discussions/);
  });
});
