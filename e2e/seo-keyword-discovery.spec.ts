import { expect, test } from "@playwright/test";

/**
 * What a crawler that does not run JavaScript reads (most AI assistants opening
 * a link) against what the visitor's browser shows after hydration. The two
 * titles must match, and each page must carry the search it answers. Runs
 * against the prerendered build served by `npm run preview`.
 */
const PAGES: Array<{
  path: string;
  title: RegExp;
  body?: RegExp[];
  /**
   * The route sits behind RequireSession (cb4ee29: uploads are parsed only
   * for a signed-in person). A logged-out browser is sent to the login page
   * after hydration, so only the served HTML carries the keyword title.
   */
  signInRequired?: boolean;
}> = [
  {
    path: "/market/ng/",
    title: /^Construction & Concrete Calculator Nigeria$/,
    body: [
      /href="\/concrete-takeoff-calculator\/"/,
      /href="\/external-scaffolding-calculator\/"/,
      /href="\/material-prices\/"/,
    ],
  },
  {
    path: "/construction-tools/",
    title: /^Construction Material Calculators and Estimating Tools$/,
  },
  {
    path: "/about/",
    title: /^About FRELUXTOOLS: Construction Calculators and Estimating$/,
    body: [/FRELUXTOOLS, at freluxtools.com, is the same platform/],
  },
  { path: "/reinforcement/", title: /Reinforcement Bar Calculator/i },
  { path: "/external-scaffolding-calculator/", title: /Scaffolding Cost Calculator/i },
  {
    path: "/blueprint-takeoff/",
    title: /Quantity Takeoff Software/i,
    signInRequired: true,
  },
];

const titleOf = (html: string) =>
  (/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "")
    .replace(/&amp;/g, "&")
    .trim();

test.describe("SEO keyword discovery", () => {
  // A skip callback only receives fixtures, never testInfo, so the project
  // check runs in a hook where testInfo exists.
  // eslint-disable-next-line no-empty-pattern -- Playwright needs the destructuring
  test.beforeEach(async ({}, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium",
      "server HTML is the same for every device",
    );
  });

  for (const p of PAGES) {
    test(`${p.path} serves its keyword title without JavaScript and keeps it after hydration`, async ({
      page,
      request,
    }) => {
      const res = await request.get(p.path);
      expect(res.status()).toBe(200);
      const html = await res.text();
      const served = titleOf(html);
      expect(served).toMatch(p.title);
      for (const re of p.body ?? []) expect(html).toMatch(re);

      await page.goto(p.path);
      if (p.signInRequired) {
        // Logged out: the app sends the visitor to sign in and brings them
        // back to this page afterwards.
        await expect(page).toHaveURL(
          (url) =>
            url.pathname.replace(/\/$/, "") === "/login" &&
            url.searchParams.get("redirect") === p.path,
          { timeout: 15_000 },
        );
        return;
      }
      await expect.poll(async () => page.title(), { timeout: 15_000 }).toBe(served);
    });
  }

  test("llms.txt is served and names the brand and the missed searches", async ({
    request,
  }) => {
    const res = await request.get("/llms.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toMatch(/^# FRELUXTOOLS/);
    expect(text).toContain("concrete calculator Nigeria");
    expect(text).toContain("https://freluxtools.com/construction-tools/");
  });
});
