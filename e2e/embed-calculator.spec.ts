import { expect, test, type Page } from "@playwright/test";

/**
 * End to end: a publisher pastes the snippet from /embed-calculator into their
 * own page, and a reader on that page uses the calculator inside the frame.
 *
 * The publisher's page is served at a made-up outside origin, and requests for
 * https://freluxtools.com are answered by the local build, so the snippet is
 * tested exactly as copied, origin check included. The preview server does not
 * apply Netlify's header rules (X-Frame-Options, frame-ancestors); those are
 * pinned by scripts/lib/embed-calculator-headers.test.mjs.
 */
const PUBLISHER = "https://publisher.example";

async function serveFreluxFromBuild(page: Page, baseURL: string) {
  await page.route("https://freluxtools.com/**", async (route) => {
    const url = new URL(route.request().url());
    const local = await page.request.get(new URL(url.pathname + url.search, baseURL).toString());
    await route.fulfill({ response: local });
  });
}

async function copySnippet(page: Page, market: string) {
  await page.goto("/embed-calculator");
  await page.getByLabel("Country").selectOption(market);
  return page.getByLabel("Embed code").inputValue();
}

test("the copied snippet works on someone else's site", async ({ page, baseURL }) => {
  const snippet = await copySnippet(page, "NG");
  await serveFreluxFromBuild(page, baseURL!);
  await page.route(`${PUBLISHER}/**`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><body><h1>Building blog</h1>${snippet}</body></html>`,
    }),
  );
  await page.goto(`${PUBLISHER}/blog/how-many-blocks`);

  const frame = page.frameLocator("#frelux-block-calculator");
  await expect(frame.getByRole("heading", { name: "Block and cement calculator" })).toBeVisible();
  await expect(frame.getByText(/50 kg cement bags/)).toBeVisible();

  const iframe = page.locator("#frelux-block-calculator");
  const before = (await iframe.boundingBox())!.height;

  await frame.getByLabel(/Total wall length/).fill("73.2");
  await frame.getByLabel(/Wall height/).fill("3");
  await frame.getByLabel("Doors").fill("6");
  await frame.getByLabel("Windows").fill("8");
  await frame.getByRole("button", { name: "Calculate" }).click();

  const results = frame.getByRole("region", { name: "Results" });
  await expect(results.getByRole("heading", { name: "You need" })).toBeVisible();
  await expect(results).toContainText("196.74 m²");
  await expect(results).toContainText(/bags/);

  // The frame grew to fit, driven by the snippet's own listener.
  await expect
    .poll(async () => (await iframe.boundingBox())!.height)
    .not.toBe(before);

  // The credit is a real link on the publisher's page, not only inside the frame.
  const credit = page.getByRole("link", { name: "Block and cement calculator" });
  await expect(credit).toHaveAttribute("href", /freluxtools\.com\/masonry-calculator\?.*utm_source=embed/);
});

test("a reader who leaves the wall empty is told what to fix", async ({ page }) => {
  await page.goto("/embed/block-calculator/?market=KE");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByRole("alert")).toContainText("Fix these 2 to calculate");
  await expect(page.getByLabel(/Total wall length/)).toBeFocused();
  await expect(page.getByRole("region", { name: "Results" })).not.toContainText("You need");
});

test("the embed page stays out of search and points at the real calculator", async ({ page }) => {
  await page.goto("/embed/block-calculator/?market=US");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://freluxtools.com/masonry-calculator",
  );
  await expect(page.getByLabel("Measure in")).toHaveValue("ft");
});

test("the publisher page previews the chosen country", async ({ page }) => {
  await copySnippet(page, "GH");
  const preview = page.frameLocator('iframe[title*="preview"]');
  await expect(preview.getByText(/Ghana/)).toBeVisible();
});
