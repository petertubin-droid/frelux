import { chromium } from "playwright";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 1200 } });
await context.addInitScript(() => localStorage.setItem("frelux_market", "NG"));
const page = await context.newPage();
await page.goto("http://127.0.0.1:4178/build-to-roof-estimator?plan=2br-bungalow-standard-a&type=2br-bungalow", { waitUntil: "networkidle" });
await page.waitForTimeout(4000);
const values = await page.evaluate(() =>
  Array.from(document.querySelectorAll("input"))
    .filter((el) => el.value)
    .map((el) => `${el.name || el.id || el.getAttribute("aria-label") || "field"}=${el.value}`)
    .slice(0, 12),
);
console.log("prefilled:", JSON.stringify(values));
await browser.close();
