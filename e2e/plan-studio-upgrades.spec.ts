import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { dismissCookieBanner } from "./helpers";

/**
 * Plan Studio upgrades in a real browser (2026-12-13): a door turned into a
 * pair, furniture dragged with a real pointer, and the PNG and PDF downloads
 * rendered by the browser itself. The unit suites stub the rasteriser; this
 * checks that a real browser produces a real PNG and a real PDF.
 */

async function openStudio(page: Page) {
  await dismissCookieBanner(page);
  await page.goto("/plan-studio");
  await expect(page.getByRole("button", { name: /^Add room$/ })).toBeVisible({
    timeout: 60_000,
  });
}

const board = (page: Page) => page.locator("svg[data-zoom]");

test.describe("Plan Studio upgrades", () => {
  test("styled door, dragged furniture, undo", async ({ page, hasTouch }) => {
    await openStudio(page);
    await page.getByRole("button", { name: /^Add room$/ }).click();
    await page
      .getByRole("button", { name: /^Internal door \d+ × \d+$/ })
      .click();
    const door = board(page)
      .locator('[data-opening-id][data-category="internal_door"]')
      .last();
    const id = (await door.getAttribute("data-opening-id"))!;
    await page.getByLabel(`Style of ${id}`).selectOption("double");
    await expect(door.locator('[data-mark="leaf"]')).toHaveCount(2);

    await page.getByRole("button", { name: /^Add (single|twin) bed$/ }).click();
    const bed = board(page).locator("[data-furniture-id]").first();
    await expect(bed).toHaveAttribute("aria-label", /^(Single|Twin) bed/);
    const before = await bed.getAttribute("transform");
    // Centre it on screen, clear of the sticky header.
    await bed.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    const box = (await bed.boundingBox())!;
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const to = { x: from.x + 40, y: from.y + 20 };
    if (hasTouch) {
      // A finger on a phone, as a person drags it.
      const cdp = await page.context().newCDPSession(page);
      const steps = Array.from({ length: 9 }, (_, i) => ({
        x: from.x + ((to.x - from.x) * i) / 8,
        y: from.y + ((to.y - from.y) * i) / 8,
      }));
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [steps[0]],
      });
      for (const point of steps.slice(1)) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [point],
        });
        await page.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    } else {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 8 });
      await page.mouse.up();
    }
    await expect.poll(() => bed.getAttribute("transform")).not.toBe(before);
    const history = page.getByRole("group", { name: "History" });
    await history.getByRole("button", { name: "Undo move furniture" }).click();
    await expect.poll(() => bed.getAttribute("transform")).toBe(before);

    // R turns it from the keyboard.
    await bed.focus();
    await page.keyboard.press("r");
    await expect(bed).toHaveAttribute("aria-label", /turned 90°/);
  });

  test("PNG and PDF downloads are real files at print size", async ({
    page,
  }) => {
    await openStudio(page);
    await page.getByRole("button", { name: /^Add room$/ }).click();
    await page.getByRole("button", { name: /^Add (single|twin) bed$/ }).click();

    const [png] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export PNG" }).click(),
    ]);
    expect(png.suggestedFilename()).toMatch(/\.png$/);
    const pngBytes = await readFile((await png.path())!);
    expect(pngBytes.subarray(1, 4).toString("ascii")).toBe("PNG");
    // IHDR: width and height, big-endian, at 200 dpi on the market's paper:
    // landscape Letter in North America, landscape A4 everywhere else.
    const status = page.getByText(/as a PNG at 1:\d+ on (A4|Letter)\./);
    await expect(status).toBeVisible();
    const paper = /on Letter\./.test((await status.textContent()) ?? "")
      ? { w: 279.4, h: 215.9, w2: 792, h2: 612 }
      : { w: 297, h: 210, w2: 841.89, h2: 595.28 };
    const width = pngBytes.readUInt32BE(16);
    const height = pngBytes.readUInt32BE(20);
    expect(width).toBe(Math.round((paper.w * 200) / 25.4));
    expect(height).toBe(Math.round((paper.h * 200) / 25.4));
    expect(pngBytes.length).toBeGreaterThan(20_000);

    const [pdf] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export PDF" }).click(),
    ]);
    expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
    const pdfBytes = await readFile((await pdf.path())!);
    expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    // jsPDF writes the page box in points, e.g. "[0 0 792. 612.]".
    const mediaBox = pdfBytes
      .toString("latin1")
      .match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
    expect(mediaBox).not.toBeNull();
    expect(Number(mediaBox![1])).toBeCloseTo(paper.w2, 0);
    expect(Number(mediaBox![2])).toBeCloseTo(paper.h2, 0);
    await expect(
      page.getByText(/Print at 100% to keep the scale\./),
    ).toBeVisible();
  });
});
