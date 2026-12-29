import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Plan Studio as a visitor from abroad meets it, in a real browser on desktop
 * and phone (2026-12-29): a US visit draws a US building in feet and inches,
 * a UK visit a British one in metres, and a Nigerian visit keeps its 9 inch
 * block and longspan hip roof. jsdom covers the logic; this checks the real
 * page, its layout and that nothing spills off a phone screen.
 */

type Visit = { market: string; length: "feet" | "meters"; currency: string };

async function openStudio(page: Page, visit: Visit) {
  await dismissCookieBanner(page);
  await page.addInitScript((v: Visit) => {
    localStorage.setItem("frelux_market", v.market);
    localStorage.setItem("frelux_length_unit", v.length);
    localStorage.setItem("frelux_area_unit", v.length === "feet" ? "sqft" : "sqm");
    localStorage.setItem("frelux_currency", v.currency);
  }, visit);
  await page.goto("/plan-studio");
  await expect(page.getByRole("button", { name: /^Add room$/ })).toBeVisible({
    timeout: 60_000,
  });
}

async function openRoof(page: Page) {
  await page.getByRole("button", { name: "Show roof" }).click();
  await expect(page.getByLabel("Roof style")).toBeVisible();
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

test.describe("Plan Studio for each country", () => {
  test("United States: CMU walls, a shingle gable, feet and inches", async ({
    page,
  }) => {
    await openStudio(page, { market: "US", length: "feet", currency: "USD" });
    await expect(page.getByLabel("External wall thickness")).toHaveValue("203");
    await expect(page.getByLabel("Internal wall thickness")).toHaveValue("102");
    // Drawn on an inch grid, not a metric one, without the visitor switching.
    await expect(page.getByText(/snaps to\s+1 inch/)).toBeAttached();

    await page.getByRole("button", { name: /^Add room$/ }).click();
    await openRoof(page);
    await expect(page.getByLabel("Roof style")).toHaveValue("gable");
    await expect(page.getByLabel(/^Pitch/)).toHaveValue("27");
    await expect(page.getByLabel(/Eaves overhang/)).toHaveValue("450");
    await expect(page.getByLabel("Roofing material")).toHaveValue(
      "asphalt-shingle",
    );
    // Counted in bundles, never "sheets", and never priced from another
    // material's rate.
    const table = page.getByTestId("roof-takeoff");
    await expect(table).toContainText(/Asphalt shingles/);
    await expect(page.locator("body")).not.toContainText(
      "Asphalt shingles, sheets",
    );
    await expect(page.getByTestId("roof-total")).toHaveText("—");
    await noSidewaysScroll(page);
  });

  test("United Kingdom: cavity wall, a tiled gable, in metres", async ({
    page,
  }) => {
    await openStudio(page, { market: "GB", length: "meters", currency: "GBP" });
    await expect(page.getByLabel("External wall thickness")).toHaveValue("275");
    await expect(page.getByLabel("Internal wall thickness")).toHaveValue("100");
    await expect(page.getByText(/snaps to\s+1 inch/)).toHaveCount(0);

    await page.getByRole("button", { name: /^Add room$/ }).click();
    await openRoof(page);
    await expect(page.getByLabel("Roof style")).toHaveValue("gable");
    await expect(page.getByLabel(/^Pitch/)).toHaveValue("35");
    await expect(page.getByLabel("Roofing material")).toHaveValue(
      "concrete-tile",
    );
    // A steeper pitch changes the roof figures at once.
    const summary = page.getByTestId("roof-summary");
    const before = await summary.textContent();
    await page.getByLabel(/^Pitch/).fill("45");
    await page.getByLabel(/^Pitch/).blur();
    await expect(summary).not.toHaveText(before ?? "");
    await noSidewaysScroll(page);
  });

  test("Nigeria keeps its 9 inch block and longspan hip roof", async ({
    page,
  }) => {
    await openStudio(page, { market: "NG", length: "meters", currency: "NGN" });
    await expect(page.getByLabel("External wall thickness")).toHaveValue("225");
    await expect(page.getByLabel("Internal wall thickness")).toHaveValue("150");
    await openRoof(page);
    await expect(page.getByLabel("Roof style")).toHaveValue("hip");
    await expect(page.getByLabel("Roofing material")).toHaveValue(
      "longspan-045",
    );
    await noSidewaysScroll(page);
  });
});
