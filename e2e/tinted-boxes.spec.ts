import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Tinted boxes, end to end, in the built stylesheet.
 *
 * The pale -50 boxes force black text in light mode and become a dark card
 * with white text in dark mode. Those rules used to be grouped :is(...) lists
 * inside @layer base, which made the browser test every element on the page
 * against about 144 rules on each change, and adding a room on the Plan
 * Studio board spent most of its restyle time there. They are now plain
 * selector lists. These tests pin what the boxes look like, so the faster
 * form keeps the old behaviour, including which side wins against a utility.
 */

const BLACK = "rgb(0, 0, 0)";
const WHITE = "rgb(255, 255, 255)";

const MARKUP = `
  <div id="tint-fixture" style="position:fixed;top:0;left:0;z-index:2147483647">
    <div id="box" class="bg-blue-50">
      Box text
      <p id="para">Paragraph</p>
      <span id="span">Span</span>
      <a id="link" href="#x">Link</a>
      <div id="inner-tint" class="bg-white text-blue-700">Own background</div>
    </div>
    <div id="amber100" class="bg-amber-100"><span id="amber100-span">x</span></div>
    <div id="override" class="bg-amber-50 dark:bg-amber-950">Override</div>
    <p id="outside" class="text-blue-700">Outside any box</p>
    <button id="hover-tint" type="button" class="hover:bg-blue-50 text-blue-700">Hover me</button>
  </div>`;

async function mount(page: Page, dark: boolean) {
  await page.evaluate(
    ({ markup, dark }) => {
      document.getElementById("tint-fixture")?.remove();
      document.documentElement.classList.toggle("dark", dark);
      document.body.insertAdjacentHTML("beforeend", markup);
    },
    { markup: MARKUP, dark },
  );
}

const style = (page: Page, id: string, prop: "color" | "backgroundColor") =>
  page
    .locator(`#${id}`)
    .evaluate((el, p) => getComputedStyle(el)[p as "color"], prop);

test.beforeEach(async ({ page }) => {
  await dismissCookieBanner(page);
  await page.goto("/terms");
  await page.waitForLoadState("domcontentloaded");
});

test("light mode: a pale box and the text inside it are black", async ({
  page,
}) => {
  await mount(page, false);
  expect(await style(page, "box", "color")).toBe(BLACK);
  expect(await style(page, "para", "color")).toBe(BLACK);
  expect(await style(page, "span", "color")).toBe(BLACK);
  // An element with its own background keeps its own text colour.
  expect(await style(page, "inner-tint", "color")).not.toBe(BLACK);
  // Text outside any box is left alone.
  expect(await style(page, "outside", "color")).not.toBe(BLACK);
});

test("dark mode: pale boxes take the card surface and white text", async ({
  page,
}) => {
  await mount(page, true);
  const card = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.className = "bg-card";
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  });
  expect(await style(page, "box", "backgroundColor")).toBe(card);
  expect(await style(page, "amber100", "backgroundColor")).toBe(card);
  expect(await style(page, "box", "color")).toBe(WHITE);
  expect(await style(page, "para", "color")).toBe(WHITE);
  expect(await style(page, "link", "color")).toBe(WHITE);
  expect(await style(page, "amber100-span", "color")).toBe(WHITE);
  expect(await style(page, "inner-tint", "color")).not.toBe(WHITE);
});

test("the tint keeps its old weight against a dark: background utility", async ({
  page,
}) => {
  await mount(page, true);
  const card = await style(page, "box", "backgroundColor");
  // Before the rewrite, Tailwind's hover: copies of the grouped rule made the
  // tint outrank dark:bg-amber-950 on the same element. That is what users
  // see today, so the rewrite keeps it.
  expect(await style(page, "override", "backgroundColor")).toBe(card);
});

test("a hover:bg-*-50 control turns its text black on hover in light mode", async ({
  page,
}) => {
  await mount(page, false);
  expect(await style(page, "hover-tint", "color")).not.toBe(BLACK);
  await page.locator("#hover-tint").hover();
  await expect
    .poll(() => style(page, "hover-tint", "color"))
    .toBe(BLACK);
});
