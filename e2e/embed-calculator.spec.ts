import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * End to end: a publisher pastes the snippet from /embed-calculator into their
 * own page, and a reader on that page uses the calculator inside the frame.
 *
 * The publisher's page is served at a made-up outside origin, and requests for
 * https://freluxtools.com are answered by the local build, so the snippet is
 * tested exactly as copied, origin check included. The preview server does not
 * apply Netlify's header rules, so the framing headers from public/_headers are
 * replayed on those answers: every matching rule applies and, as on the live
 * host, a later rule replaces a header an earlier one set. That lets a real
 * browser enforce X-Frame-Options and frame-ancestors in the tests below.
 */
const PUBLISHER = "https://publisher.example";

type HeaderRule = { pattern: RegExp; headers: [string, string][] };

function readHostHeaderRules(): HeaderRule[] {
  const rules: HeaderRule[] = [];
  for (const line of readFileSync("public/_headers", "utf8").split("\n")) {
    if (line.startsWith("/")) {
      const glob = line.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      rules.push({ pattern: new RegExp(`^${glob}$`), headers: [] });
    } else if (/^\s+[A-Za-z-]+:/.test(line) && rules.length) {
      const i = line.indexOf(":");
      rules[rules.length - 1].headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}

const FRAMING_HEADERS = new Set(["x-frame-options", "content-security-policy"]);

function hostHeadersFor(pathname: string, rules: HeaderRule[]) {
  const out: Record<string, string> = {};
  for (const rule of rules)
    if (rule.pattern.test(pathname))
      for (const [name, value] of rule.headers)
        if (FRAMING_HEADERS.has(name.toLowerCase())) out[name.toLowerCase()] = value;
  return out;
}

async function serveFreluxFromBuild(page: Page, baseURL: string) {
  const rules = readHostHeaderRules();
  await page.route("https://freluxtools.com/**", async (route) => {
    const url = new URL(route.request().url());
    const local = await page.request.get(new URL(url.pathname + url.search, baseURL).toString());
    const headers = { ...local.headers() };
    for (const name of Object.keys(headers)) if (FRAMING_HEADERS.has(name)) delete headers[name];
    await route.fulfill({ response: local, headers: { ...headers, ...hostHeadersFor(url.pathname, rules) } });
  });
}

async function publish(page: Page, body: string) {
  await page.route(`${PUBLISHER}/**`, (route) =>
    route.fulfill({ contentType: "text/html", body: `<!doctype html><html><body>${body}</body></html>` }),
  );
  await page.goto(`${PUBLISHER}/blog/how-many-blocks`);
}

async function copySnippet(page: Page, market: string) {
  await page.goto("/embed-calculator");
  await page.getByLabel("Country").selectOption(market);
  return page.getByLabel("Embed code").inputValue();
}

test("the copied snippet works on someone else's site", async ({ page, baseURL }) => {
  const snippet = await copySnippet(page, "NG");
  await serveFreluxFromBuild(page, baseURL!);
  await publish(page, `<h1>Building blog</h1>${snippet}`);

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
  // The default snippet carries all four calculators, so the credit is named
  // for the set and points at the one the frame opens on (blocks).
  const credit = page.getByRole("link", { name: "Construction calculators" });
  await expect(credit).toHaveAttribute("href", /freluxtools\.com\/masonry-calculator\?.*utm_source=embed/);
});

test("the host rules let other sites frame /embed/ but not the rest of FRELUX", async ({ page, baseURL }) => {
  const rules = readHostHeaderRules();
  const embed = hostHeadersFor("/embed/block-calculator/", rules);
  expect(embed["content-security-policy"]).toMatch(/frame-ancestors \*/);
  expect(embed["x-frame-options"]).not.toMatch(/^(DENY|SAMEORIGIN)$/i);
  expect(hostHeadersFor("/masonry-calculator", rules)["content-security-policy"]).toMatch(/frame-ancestors 'self'$/);

  await serveFreluxFromBuild(page, baseURL!);
  const appResponse = page.waitForResponse("https://freluxtools.com/embed-calculator");
  await publish(
    page,
    `<iframe id="widget" src="https://freluxtools.com/embed/block-calculator/?market=NG" style="width:100%;height:600px"></iframe>
     <iframe id="app" src="https://freluxtools.com/embed-calculator" style="width:100%;height:600px"></iframe>`,
  );

  await expect(
    page.frameLocator("#widget").getByRole("heading", { name: "Block and cement calculator" }),
  ).toBeVisible();

  // The browser refuses to render the normal site inside someone else's page:
  // The page was delivered, but Chromium never commits it into the frame.
  expect((await appResponse).status()).toBe(200);
  const app = await (await page.locator("#app").elementHandle())!.contentFrame();
  await page.waitForTimeout(1000);
  expect(app!.url()).not.toContain("freluxtools.com");
  const text = await app!.evaluate(() => document.body?.innerText ?? "").catch(() => "");
  expect(text).not.toMatch(/embed|calculator/i);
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

test("a reader works wall by wall with their own prices, and the answer follows the boxes", async ({ page }) => {
  await page.goto("/embed/block-calculator/?market=NG");
  await page.getByLabel("Wall by wall").check();
  await page.getByLabel("Wall 1 length (m)").fill("10");
  await page.getByLabel("Wall 1 height (m)").fill("3");
  await page.getByRole("button", { name: "Add a wall" }).click();
  await page.getByLabel("Wall 2 length (m)").fill("6");
  await page.getByLabel("Wall 2 height (m)").fill("2.7");
  await page.getByText(/Add your prices/).click();
  await page.getByLabel("Price per block (NGN)").fill("650");
  await page.getByRole("button", { name: "Calculate" }).click();
  const results = page.getByRole("region", { name: "Results" });
  await expect(results).toContainText("2 walls, 46.2 m²");
  await expect(page.getByRole("region", { name: "Cost with your prices" })).toContainText("Not priced: cement, sand.");
  const before = await results.locator(".fx-item dd").first().textContent();
  await page.getByLabel("Wall 2 height (m)").fill("5.4");
  await expect(results.locator(".fx-item dd").first()).not.toHaveText(before!);
});

test("a publisher's prefill, dark theme and colour reach the frame", async ({ page }) => {
  await page.goto("/embed/block-calculator/?market=GH&theme=dark&accent=ffeb3b&length=20&height=3");
  await expect(page.locator("html")).toHaveAttribute("data-fx-theme", "dark");
  await expect(page.getByRole("heading", { name: "You need" })).toBeVisible();
  const colours = await page.getByRole("button", { name: "Calculate" }).evaluate((b) => {
    const s = getComputedStyle(b);
    return [s.backgroundColor, s.color];
  });
  expect(colours).toEqual(["rgb(255, 235, 59)", "rgb(15, 23, 42)"]);
});

test("the widget stays usable on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/embed/block-calculator/?market=KE");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await page.getByRole("button", { name: "Calculate" }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});
