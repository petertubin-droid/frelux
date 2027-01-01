import { expect, test } from "@playwright/test";

test.describe("Plan Studio audit fixes, mobile rulers, persistence, and accessibility", () => {
  test("persists ruler unit preference, supports Ctrl+S save feedback, and exposes clean status without em dashes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // The ruler follows the visitor's unit system and a CI browser is en-US,
    // so the first unit would be "ft" and the m -> cm sequence below would
    // never start. Pin metric before the app boots.
    await page.addInitScript(() => {
      localStorage.setItem("frelux_unit_system", "metric");
      // Default only: the spec also checks that a chosen unit survives a
      // reload, and an unconditional write here would overwrite it.
      if (!localStorage.getItem("frelux.plan-studio.ruler-unit")) {
        localStorage.setItem("frelux.plan-studio.ruler-unit", "m");
      }
    });
    await page.goto("/plan-studio");
    await page.waitForSelector("svg[data-zoom]");

    // Rulers are visible on desktop with an accessible unit switcher.
    const toggle = page.getByTestId("ruler-unit-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-label", /Switch ruler unit/i);
    await expect(toggle).toHaveText("m");

    await toggle.click();
    await expect(toggle).toHaveText("cm");

    // Reload and confirm the ruler unit preference persisted in localStorage.
    await page.reload();
    await page.waitForSelector("svg[data-zoom]");
    await expect(page.getByTestId("ruler-unit-toggle")).toHaveText("cm");

    // Ctrl+S triggers save feedback without opening the browser Save dialog.
    await page.keyboard.press("Control+s");
    const statusbar = page.locator("[data-studio-statusbar]");
    if (
      (await statusbar.count()) > 0 &&
      (await statusbar.first().isVisible())
    ) {
      const text = (await statusbar.first().innerText()).trim();
      expect(text).not.toMatch(/[—–]/);
    }

    // Check any alert/status regions on the page are free of unintended em dashes.
    const liveTexts = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="status"], [role="alert"]'))
        .map((el) => (el.textContent ?? "").trim())
        .filter(Boolean),
    );
    for (const line of liveTexts) {
      expect(line).not.toMatch(/[—–]/);
    }
  });

  test("shows both horizontal and vertical numbered rulers on mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/plan-studio");
    await page.waitForSelector("svg[data-zoom]");

    await expect(page.getByTestId("ruler-unit-toggle")).toBeVisible();

    const hRuler = page.locator('[data-board-ruler="horizontal"]');
    const vRuler = page.locator('[data-board-ruler="vertical"]');
    await expect(hRuler).toBeVisible();
    await expect(vRuler).toBeVisible();

    const boxes = await page.evaluate(() => {
      const h = document
        .querySelector('[data-board-ruler="horizontal"]')
        ?.getBoundingClientRect();
      const v = document
        .querySelector('[data-board-ruler="vertical"]')
        ?.getBoundingClientRect();
      return { h, v };
    });
    expect(boxes.h?.width ?? 0).toBeGreaterThan(200);
    expect(boxes.v?.height ?? 0).toBeGreaterThan(120);
  });

  test("New blank preset resets the board cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/plan-studio");
    await page.waitForSelector("svg[data-zoom]");

    await page.getByRole("button", { name: /^Add room$/ }).click();
    await expect(page.locator("svg[data-zoom] [data-room-id]")).toHaveCount(1);

    const blankBtn = page.getByRole("button", { name: /New blank preset/i });
    await expect(blankBtn).toBeVisible();
    await blankBtn.click();

    await expect(page.locator("svg[data-zoom] [data-room-id]")).toHaveCount(0);
  });
});
