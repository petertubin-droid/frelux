import { test, expect } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Whole building, both faces, in a real browser: the plaster page measures a
 * building once, prices the inside and the outside, and splits them into now
 * and later. Runs on desktop and on the Pixel 5 project, where the panel must
 * not push the page sideways.
 */
test.describe("Plaster page: inside and outside of one building", () => {
  test("measures both faces and splits the quote into now and later", async ({
    page,
  }) => {
    await dismissCookieBanner(page);
    await page.goto("/plaster-render-calculator");
    await page.waitForLoadState("networkidle");

    const panel = page.getByRole("region", {
      name: /Whole building: inside and outside/i,
    });
    await panel.scrollIntoViewIfNeeded();
    await expect(panel).toBeVisible();
    await expect(
      panel.getByText(/Enter the building length and width/i),
    ).toBeVisible();

    await panel.getByLabel(/Building length/i).fill("10");
    await panel.getByLabel(/Building width/i).fill("8");
    await panel.getByLabel(/Storey height/i).fill("3");
    await panel.getByLabel(/Internal walls per storey/i).fill("24");
    await panel.getByLabel(/Windows: count/i).fill("4");
    await panel.getByLabel(/Internal doors: count/i).fill("3");
    await panel.getByLabel(/Inside rate/i).fill("20");
    await panel.getByLabel(/Outside rate/i).fill("25");
    await panel
      .getByLabel(/What is being done now/i)
      .selectOption("internal_only");

    const external = panel.getByTestId("face-external");
    const internal = panel.getByTestId("face-internal");
    await expect(external).toContainText("later");
    await expect(internal).toContainText("now");
    await expect(internal).toContainText(/bag\(s\) of plaster/);

    const digits = async (testId: string) =>
      Number(
        ((await panel.getByTestId(testId).textContent()) ?? "").replace(
          /[^0-9]/g,
          "",
        ),
      );
    const now = await digits("surfaces-now");
    const later = await digits("surfaces-later");
    const total = await digits("surfaces-total");
    expect(now).toBeGreaterThan(0);
    expect(later).toBeGreaterThan(0);
    // The two phases come from one measurement, so they add to the total.
    expect(now + later).toBe(total);

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
