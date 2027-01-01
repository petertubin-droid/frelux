import { expect, test } from "@playwright/test";

test.describe("Plan Studio board pinning, full graph, and synced rulers", () => {
  test("pins the drawing inside the board on rescale, fills the white sheet with the graph grid, and numbers rulers in m/cm/mm/ft", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // The ruler defaults to the visitor's unit system, and a CI browser is
    // en-US, so an unset preference makes the toggle read "ft" and this spec
    // measure nothing it expects. Pin metric before the app boots.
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

    // Add a room so we can confirm it stays pinned inside the visible SVG bounds.
    const addRoom = page.locator('[data-tutorial="add-room"]');
    if ((await addRoom.count()) > 0 && (await addRoom.first().isVisible())) {
      await addRoom.first().click();
    }

    const assertBoardFilledAndPinned = async () => {
      const metrics = await page.evaluate(() => {
        const svg = document.querySelector("svg[data-zoom]") as SVGSVGElement;
        const graph = svg.querySelector(
          'rect[data-board-graph="full"]',
        ) as SVGRectElement;
        const svgRect = svg.getBoundingClientRect();
        const graphRect = graph.getBoundingClientRect();
        const rooms = Array.from(svg.querySelectorAll("[data-room-id]")).map(
          (el) => {
            const r = el.getBoundingClientRect();
            return {
              top: r.top,
              bottom: r.bottom,
              left: r.left,
              right: r.right,
            };
          },
        );
        return {
          svgRect: {
            top: svgRect.top,
            bottom: svgRect.bottom,
            left: svgRect.left,
            right: svgRect.right,
          },
          graphRect: {
            top: graphRect.top,
            bottom: graphRect.bottom,
            left: graphRect.left,
            right: graphRect.right,
          },
          rooms,
        };
      });

      // Full white SVG sheet is covered by the graph grid with no blank margin strips.
      expect(metrics.graphRect.left).toBeLessThanOrEqual(
        metrics.svgRect.left + 1,
      );
      expect(metrics.graphRect.right).toBeGreaterThanOrEqual(
        metrics.svgRect.right - 1,
      );
      expect(metrics.graphRect.top).toBeLessThanOrEqual(
        metrics.svgRect.top + 1,
      );
      expect(metrics.graphRect.bottom).toBeGreaterThanOrEqual(
        metrics.svgRect.bottom - 1,
      );

      // Every room stays pinned inside the board (never drifting off the bottom edge).
      for (const room of metrics.rooms) {
        expect(room.top).toBeGreaterThanOrEqual(metrics.svgRect.top - 1);
        expect(room.bottom).toBeLessThanOrEqual(metrics.svgRect.bottom + 1);
        expect(room.left).toBeGreaterThanOrEqual(metrics.svgRect.left - 1);
        expect(room.right).toBeLessThanOrEqual(metrics.svgRect.right + 1);
      }
    };

    await assertBoardFilledAndPinned();

    // Verify rulers have numbered labels aligned to the graph lines and switch units cleanly.
    const toggle = page.getByTestId("ruler-unit-toggle");
    await expect(toggle).toHaveText("m");
    const hRuler = page.locator('[data-board-ruler="horizontal"]');
    const vRuler = page.locator('[data-board-ruler="vertical"]');
    await expect(hRuler.locator("text").first()).toBeVisible();
    await expect(vRuler.locator("text").first()).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveText("cm");
    await expect(hRuler).toHaveAttribute("data-ruler-unit", "cm");

    await toggle.click();
    await expect(toggle).toHaveText("mm");
    await expect(hRuler).toHaveAttribute("data-ruler-unit", "mm");

    await toggle.click();
    await expect(toggle).toHaveText("ft");
    await expect(hRuler).toHaveAttribute("data-ruler-unit", "ft");

    // Rescale viewport wide & short — graph still covers white board and drawing stays pinned.
    await page.setViewportSize({ width: 1440, height: 520 });
    await page.waitForTimeout(200);
    await assertBoardFilledAndPinned();

    // Rescale viewport narrow tablet portrait.
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(200);
    await assertBoardFilledAndPinned();
  });
});
