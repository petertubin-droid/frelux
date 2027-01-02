import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      "frelux_global_settings_v1",
      JSON.stringify({ measurementSystem: "metric" }),
    );
    localStorage.setItem("frelux_unit_system", "metric");
    localStorage.setItem("frelux_market", "NG");
  });
  await page.goto("/plan-studio");
  await expect(page.getByRole("button", { name: /^Add room$/ })).toBeVisible({
    timeout: 60_000,
  });
}

const board = (page: Page) => page.locator("svg[data-zoom]");
const wallsPanel = (page: Page) => page.getByRole("region", { name: "Walls" });

test.describe("Plan Studio empty auto-save, persistent walls, and standalone wall costing", () => {
  test.setTimeout(90_000);

  test("auto-saves an empty board after deleting the last room across reload", async ({
    page,
  }) => {
    await openStudio(page);
    await page.getByRole("button", { name: /^Add room$/ }).click();
    await expect(board(page).locator("[data-room-id]")).toHaveCount(1);
    await expect(page.getByTestId("studio-autosave-state")).toHaveAttribute(
      "data-autosave-state",
      "saved",
    );

    await page
      .getByRole("button", { name: /Remove room|Delete room/i })
      .click();
    await expect(board(page).locator("[data-room-id]")).toHaveCount(0);
    await expect(page.getByTestId("studio-autosave-state")).toHaveAttribute(
      "data-autosave-state",
      "saved",
    );

    await page.reload();
    await expect(page.getByRole("button", { name: /^Add room$/ })).toBeVisible({
      timeout: 60_000,
    });
    await expect(board(page).locator("[data-room-id]")).toHaveCount(0);
  });

  test("added wall stays visible on the board after tapping elsewhere and is costed standalone", async ({
    page,
  }) => {
    await openStudio(page);
    // Standalone wall with zero rooms: must render on board and show real cost.
    await wallsPanel(page).getByRole("button", { name: "Add wall" }).click();
    await expect(board(page).locator("[data-wall-id]")).toHaveCount(1);
    await expect(page.getByTestId("studio-cost-total")).toContainText("₦");

    // Tap empty board area to deselect: wall must remain present and visible.
    const box = await board(page).boundingBox();
    if (box) {
      await page.mouse.click(box.x + 12, box.y + 12);
    }
    await expect(
      board(page).locator("[data-wall-id] [data-wall-run]"),
    ).toHaveCount(1);
  });
});
