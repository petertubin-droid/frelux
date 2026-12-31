import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Track My Build in a real browser, on desktop and phone: a homeowner sets a
 * budget, records a payment, corrects it, and finds the ledger still there
 * after a reload, with nothing spilling off a phone screen. A German visitor
 * types amounts as the page shows them (1.250.000) and gets the right money.
 * The behavioral tests cover the logic in jsdom; this covers the real page.
 */

/** The page's own words: English by default, German for the German visit. */
const EN = {
  title: "Start tracking a build",
  name: "Name of the build",
  foundation: "Foundation",
  walls: /^Walls/,
  start: "Start tracking",
  payFor: "What it was for",
  amount: "Amount paid",
  stage: "Stage",
  add: /Add payment/,
  stageBudget: /budget$/,
};
type Words = typeof EN;
const DE: Words = {
  title: "Bauprojekt erfassen",
  name: "Name des Bauprojekts",
  foundation: "Fundament",
  walls: /^Wände/,
  start: "Erfassung starten",
  payFor: "Wofür war es?",
  amount: "Bezahlter Betrag",
  stage: "Bauabschnitt",
  add: /Zahlung hinzufügen/,
  stageBudget: /^Budget für /,
};

async function open(
  page: Page,
  init: Record<string, string> = {},
  words: Words = EN,
) {
  await dismissCookieBanner(page);
  await page.addInitScript((values: Record<string, string>) => {
    if (sessionStorage.getItem("e2e-seeded")) return;
    sessionStorage.setItem("e2e-seeded", "1");
    for (const [key, value] of Object.entries(values))
      localStorage.setItem(key, value);
  }, init);
  await page.goto("/track-my-build");
  await expect(page.getByRole("heading", { name: words.title })).toBeVisible({
    timeout: 60_000,
  });
}

const figure = (page: Page, label: string) =>
  page.locator("dt", { hasText: new RegExp(`^${label}$`) }).locator("+ dd");

async function startBuild(
  page: Page,
  foundation: string,
  walls: string,
  words: Words = EN,
) {
  await page.getByLabel(words.name).fill("Abuja duplex");
  await page.getByLabel(words.foundation, { exact: true }).fill(foundation);
  await page.getByLabel(words.walls).first().fill(walls);
  await page.getByRole("button", { name: words.start, exact: true }).click();
  await expect(page.getByRole("heading", { name: "Abuja duplex" })).toBeVisible(
    { timeout: 30_000 },
  );
}

async function pay(
  page: Page,
  what: string,
  amount: string,
  stage: string,
  words: Words = EN,
) {
  await page.getByLabel(words.payFor).fill(what);
  await page.getByLabel(words.amount).fill(amount);
  await page
    .getByRole("combobox", { name: words.stage, exact: true })
    .selectOption(stage);
  await page.getByRole("button", { name: words.add }).click();
  await expect(page.getByText(what, { exact: true })).toBeVisible();
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

test.describe("Track My Build", () => {
  // A full visit with a reload: allow for a cold page on a busy machine.
  test.setTimeout(120_000);

  test("a homeowner records a payment, corrects it, and still has it after a reload", async ({
    page,
  }) => {
    await open(page, { frelux_market: "NG", frelux_currency: "NGN" });
    await startBuild(page, "1,500,000", "2,000,000");
    await expect(figure(page, "Budget")).toHaveText("₦3,500,000");

    await pay(page, "Cement, 50 bags", "45,000", "walls");
    await expect(figure(page, "Spent so far")).toHaveText("₦45,000");

    await page
      .getByRole("button", { name: "Edit payment: Cement, 50 bags" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Correct a payment" }),
    ).toBeVisible();
    await page.getByLabel("Amount paid").fill("450,000");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(figure(page, "Spent so far")).toHaveText("₦450,000");
    await expect(page.getByText("Payments (1)")).toBeVisible();

    // A stage budget box keeps a decimal point while it is typed.
    const foundation = page.getByLabel("Foundation budget");
    await foundation.fill("1500000.5");
    await expect(foundation).toHaveValue("1500000.5");

    await noSidewaysScroll(page);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Abuja duplex" }),
    ).toBeVisible({ timeout: 60_000 });
    await expect(figure(page, "Spent so far")).toHaveText("₦450,000");
    await expect(
      page.getByText("Cement, 50 bags", { exact: true }),
    ).toBeVisible();
    await noSidewaysScroll(page);
  });

  test("a German visitor's 1.250.000 is one and a quarter million", async ({
    page,
  }) => {
    await open(
      page,
      {
        frelux_market: "NG",
        frelux_currency: "NGN",
        frelux_lang: "de",
        frelux_lang_chosen: "1",
      },
      DE,
    );
    await startBuild(page, "2.000.000", "3.000.000", DE);
    // The page is in German, written phrases included: use its German words.
    await expect(figure(page, "Budget")).toHaveText("₦5.000.000");
    await pay(page, "Maurer, erste Rate", "1.250.000", "walls", DE);
    await expect(
      page.locator("li", { hasText: "Maurer, erste Rate" }),
    ).toContainText("₦1.250.000");
    // Budget boxes show the visitor's grouping when not being typed in.
    await expect(page.getByLabel(DE.stageBudget).first()).toHaveValue(
      /^\d{1,3}(\.\d{3})+$/,
    );
    const stored = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("frelux:build-trackers:v1") ?? "[]")[0]
          .expenses[0].amount,
    );
    expect(stored).toBe(1_250_000);
    await expect(page.locator("time").first()).toHaveText(
      /\d+\. \p{L}+\.? \d{4}/u,
    );
    await noSidewaysScroll(page);
  });
});
