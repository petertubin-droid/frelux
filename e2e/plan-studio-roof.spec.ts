import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * The generated roof in a real browser (2026-12-29): the four settings, the
 * roof plan layer over the drawing, the take-off and its prices, and the way a
 * screen reader is given the same figures the eye is. jsdom covers the logic;
 * this checks the real page, real layout and the accessibility tree.
 */

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      "frelux_global_settings_v1",
      JSON.stringify({ measurementSystem: "metric" }),
    );
    localStorage.setItem("frelux_unit_system", "metric");
  });
  await page.goto("/plan-studio");
  await expect(page.getByRole("button", { name: /^Add room$/ })).toBeVisible({
    timeout: 60_000,
  });
}

async function openRoof(page: Page) {
  await page.getByRole("button", { name: "Show roof" }).click();
  await expect(page.getByLabel("Roof style")).toBeVisible();
}

test.describe("Plan Studio roof", () => {
  test("generates a roof from the plan, draws it and prices it", async ({
    page,
  }) => {
    await openStudio(page);
    await page.getByRole("button", { name: /^Add room$/ }).click();
    await openRoof(page);

    // The four settings the roof is generated from, at their defaults.
    await expect(page.getByLabel("Roof style")).toHaveValue("hip");
    await expect(page.getByLabel(/^Pitch/)).toHaveValue("25");
    await expect(page.getByLabel(/Eaves overhang/)).toHaveValue("750");
    await expect(page.getByLabel("Roofing material")).toHaveValue(
      "longspan-045",
    );

    // One 3.6 × 3.0 m room, grown by the 750 mm eaves: 5.1 × 4.5 m of roof.
    const summary = page.getByTestId("roof-summary");
    await expect(summary).toContainText("22.9 m² in plan");
    await expect(summary).toContainText("Hip");
    await expect(summary).toContainText("25°");
    // Four hips at the corners and a ridge along the length.
    await expect(summary).toContainText(/ridge \d+\.\d\d m/);
    await expect(summary).toContainText(/hip \d+\.\d\d m/);

    // The drawing: eaves dashed, ridge and hips bold, one arrow per face.
    await page.getByRole("button", { name: /Show roof plan/ }).click();
    const layer = page.locator("[data-roof-layer]");
    await expect(layer).toBeVisible();
    await expect(layer.locator("[data-roof-eaves]")).toHaveCount(1);
    await expect(layer.locator("[data-roof-crease]")).not.toHaveCount(0);
    // And the same roof drawn as a sheet, with its own title and description.
    const sheet = page.getByRole("img", { name: "Roof plan" });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator("title")).toHaveText(/roof plan/i);

    // The take-off prices what the geometry measured.
    const table = page.getByTestId("roof-takeoff");
    await expect(table).toBeVisible();
    // The table is named for a reader by its caption, and its columns by headers.
    await expect(table.getByRole("columnheader")).toHaveCount(4);
    await expect(table).toContainText("Longspan aluminium");
    await expect(table).toContainText("Ridge caps");
    await expect(table).toContainText("Rafters");
    // No price book is reachable from this build, so the money says so rather
    // than showing a made-up figure. The quantities are still measured.
    await expect(table).toContainText(/no price|Unpriced/);
    // Every line says why it has no figure, and the total stays blank rather
    // than pretending to be zero.
    await expect(page.getByTestId("roof-total")).toHaveText("—");

    // A screen reader is given the figures in words, not only in the drawing.
    const described = page.getByTestId("roof-plan-description");
    await expect(described).toContainText(/hip roof at 25 degrees/i);
    await expect(described).toContainText(/eaves outline runs/i);

    // Turning the pitch up raises the roof and moves the figures with it.
    await page.getByLabel(/^Pitch/).fill("35");
    await expect(summary).toContainText("35°");
    await expect(described).toContainText(/at 35 degrees/i);
  });

  test("follows a wall as it is dragged, and the cost follows the roof", async ({
    page,
  }) => {
    await openStudio(page);
    const add = page.getByRole("button", { name: /^Add room$/ });
    await add.click();
    await openRoof(page);
    await page.getByRole("button", { name: /Show roof plan/ }).click();

    const before = await page.getByTestId("roof-summary").textContent();
    const takeoffTable = page.getByTestId("roof-takeoff");
    const coveringBefore = await takeoffTable.textContent();

    // Widen the room from the inspector: the roof, the drawing and the money
    // all move without a rebuild or a reload.
    await page.getByLabel(/^Width \(/).fill("8");
    await expect(page.getByTestId("roof-summary")).not.toHaveText(before!);
    await expect(takeoffTable).not.toHaveText(coveringBefore!);
    const layer = page.locator("[data-roof-layer]");
    await expect(layer.locator("[data-roof-eaves]")).toHaveCount(1);
  });

  test("is usable from the keyboard, and says what it changed", async ({
    page,
  }) => {
    await openStudio(page);
    await page.getByRole("button", { name: /^Add room$/ }).click();
    await openRoof(page);

    // The style is a labelled select, reachable and changeable by keyboard.
    const style = page.getByLabel("Roof style");
    await style.focus();
    await page.keyboard.press("ArrowDown");
    await expect(style).not.toHaveValue("hip");
    // The change is announced in the live region, with the new figures.
    await expect(page.getByTestId("roof-summary")).toContainText(/Gable/);
    await expect(page.getByTestId("roof-summary")).toHaveAttribute(
      "aria-live",
      "polite",
    );

    // Every control has an accessible name, so nothing is "edit" or "slider".
    for (const name of [
      "Roof style",
      "Roofing material",
      /^Pitch/,
      /^Eaves overhang/,
    ]) {
      await expect(page.getByLabel(name)).toBeVisible();
    }
  });
});
