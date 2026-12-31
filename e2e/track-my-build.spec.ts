import { test, expect, type Page } from "@playwright/test";
import { dismissCookieBanner } from "./helpers";

/**
 * Track My Build in a real browser, on desktop and phone: a homeowner sets a
 * budget, records a payment, corrects it, and finds the ledger still there
 * after a reload, with nothing spilling off a phone screen. A German visitor
 * types amounts as the page shows them (1.250.000) and gets the right money.
 * The behavioral tests cover the logic in jsdom; this covers the real page.
 */

async function open(page: Page, init: Record<string, string> = {}) {
  await dismissCookieBanner(page);
  await page.addInitScript((values: Record<string, string>) => {
    if (sessionStorage.getItem("e2e-seeded")) return;
    sessionStorage.setItem("e2e-seeded", "1");
    for (const [key, value] of Object.entries(values))
      localStorage.setItem(key, value);
  }, init);
  await page.goto("/track-my-build");
  await expect(
    page.getByRole("heading", { name: "Start tracking a build" }),
  ).toBeVisible({ timeout: 60_000 });
}

const figure = (page: Page, label: string) =>
  page.locator("dt", { hasText: new RegExp(`^${label}$`) }).locator("+ dd");

async function startBuild(page: Page, foundation: string, walls: string) {
  await page.getByLabel("Name of the build").fill("Abuja duplex");
  await page.getByLabel("Foundation", { exact: true }).fill(foundation);
  await page.getByLabel(/^Walls/).first().fill(walls);
  // In German the page's own translation may already have renamed it.
  await page
    .getByRole("button", {
      name: /^(Start tracking|Beginnen Sie mit der Verfolgung)$/,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Abuja duplex" }),
  ).toBeVisible({ timeout: 30_000 });
}

async function pay(page: Page, what: string, amount: string, stage: string) {
  await page.getByLabel("What it was for").fill(what);
  await page.getByLabel("Amount paid").fill(amount);
  await page.getByRole("combobox", { name: "Stage", exact: true }).selectOption(stage);
  await page.getByRole("button", { name: /Add payment/ }).click();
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
    await expect(page.getByText("Cement, 50 bags", { exact: true })).toBeVisible();
    await noSidewaysScroll(page);
  });

  test("a German visitor's 1.250.000 is one and a quarter million", async ({
    page,
  }) => {
    await open(page, {
      frelux_market: "NG",
      frelux_currency: "NGN",
      frelux_lang: "de",
      frelux_lang_chosen: "1",
    });
    await startBuild(page, "2.000.000", "3.000.000");
    // The page is in German, so its labels are too: check the figures by
    // their German format rather than by an English label.
    await expect(figure(page, "Budget")).toHaveText("₦5.000.000");
    await pay(page, "Maurer, erste Rate", "1.250.000", "walls");
    await expect(
      page.locator("li", { hasText: "Maurer, erste Rate" }),
    ).toContainText("₦1.250.000");
    // Budget boxes show the visitor's grouping when not being typed in.
    await expect(page.getByLabel(/budget$/).first()).toHaveValue(/^\d{1,3}(\.\d{3})+$/);
    const stored = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("frelux:build-trackers:v1") ?? "[]")[0]
          .expenses[0].amount,
    );
    expect(stored).toBe(1_250_000);
    await expect(page.locator("time").first()).toHaveText(/\d+\. \p{L}+\.? \d{4}/u);
    await noSidewaysScroll(page);
  });
});
