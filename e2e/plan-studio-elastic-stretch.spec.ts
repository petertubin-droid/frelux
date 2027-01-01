import { expect, test } from "@playwright/test";

test.describe("Plan Studio elastic room stretch", () => {
  test("stretches a room corner via two-point drag on desktop without console errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/plan-studio");
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    // Load a room into the empty board.
    await page.getByRole("button", { name: /add room/i }).first().click();

    const roomGroup = page.locator("g[data-room-id]").first();
    await expect(roomGroup).toBeVisible();
    const box = await roomGroup.boundingBox();
    expect(box).not.toBeNull();

    // Activate Stretch mode from toolbar.
    const stretchBtn = page.getByTestId("stretch-room-tool");
    await stretchBtn.click();
    await expect(stretchBtn).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("stretch-room-bar")).toBeVisible();

    // Drag across top-right corner diagonally outward.
    const startX = box!.x + box!.width - 4;
    const startY = box!.y + 6;
    const endX = box!.x + box!.width + 48;
    const endY = box!.y + 42;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(endX, endY, { steps: 6 });
    await page.mouse.up();

    await expect(page.locator('polygon[data-stretched="true"]').first()).toBeVisible();
    await expect(page.getByRole("status")).toContainText(/Stretched/i);

    // Exit cleanly with Escape.
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("stretch-room-bar")).toBeHidden();
    expect(errors).toEqual([]);
  });
});
