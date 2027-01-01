import { test, expect } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Audit item 29: on a phone, stand-alone links and toggles must be at least
 * 24 x 24 CSS px (WCAG 2.5.8). Exempt, as the criterion allows: links inside a
 * sentence, the skip link (off screen until focused), and checkboxes/radios
 * whose label row is the tap target.
 */
const PAGES = [
  "/",
  "/faq",
  "/design-plans",
  "/renovation-estimator",
  "/global-markets",
  "/colors",
];

for (const path of PAGES) {
  test(`tap targets are at least 24px on ${path}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "touch-screen rule");
    await dismissCookieBanner(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.locator("main").first().waitFor();

    const small = await page.evaluate(() => {
      const bad: string[] = [];
      const sel =
        'a[href], button, summary, select, textarea, input:not([type="hidden"]), [role="button"], [role="tab"]';
      for (const el of document.querySelectorAll<HTMLElement>(sel)) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.width >= 24 && r.height >= 24) continue;
        if (el.classList.contains("sr-only")) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden") continue;
        if (el instanceof HTMLInputElement && /checkbox|radio/.test(el.type)) {
          const label = el.closest("label");
          if (label && label.getBoundingClientRect().height >= 24) continue;
        }
        if (el.tagName === "A" && cs.display === "inline") {
          const parentText = (el.parentElement?.textContent ?? "").trim();
          const own = (el.textContent ?? "").trim();
          if (parentText.length > own.length + 10) continue; // in a sentence
        }
        bad.push(
          `${Math.round(r.width)}x${Math.round(r.height)} ${el.tagName} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}" .${el.className.toString().split(" ").slice(0, 5).join(".")}`,
        );
      }
      return bad;
    });
    expect(small).toEqual([]);
  });
}
