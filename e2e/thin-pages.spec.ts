import { test, expect } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import type { AddressInfo } from "node:net";
import { dismissCookieBanner } from "./helpers";

/**
 * Thin pages: held back from the index, unchanged for a visitor.
 *
 * The site publishes ~40 pages that are real, linked and useful to somebody who
 * arrives, and have nothing to say to a search engine yet: empty category
 * listings, sections waiting for data, forms nobody searches for. They are
 * noindexed in three places that must agree:
 *
 *   1. the prerendered HTML, which is what a crawler reads first,
 *   2. the X-Robots-Tag in public/_headers, which outranks the meta and survives
 *      hydration,
 *   3. the client, which must not loosen the meta back to "index" when the app
 *      takes over the page.
 *
 * Point 3 is the one that silently rots, and point 1 decides whether the page is
 * indexed at all. Both need the host's routing, not vite preview's: preview
 * answers /gallery with the single-page shell, so the app hydrates the shell and
 * this suite would be testing the wrong document. The server below resolves a URL
 * to the prerendered file the way Netlify does, which is what ships.
 */

const THIN_EXACT = "/gallery";
const THIN_PREFIXED = "/marketplace/category/cement-aggregates";
const INDEXABLE = ["/", "/paint-calculator"];

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

/** A static file per URL, the way the host serves the prerendered build. */
function resolveFile(url: string): string | null {
  const clean = decodeURIComponent(url.split("?")[0].split("#")[0]);
  const withoutSlash = clean.replace(/\/+$/, "");
  const candidates = [
    join("dist", clean),
    join("dist", `${withoutSlash}.html`),
    join("dist", withoutSlash || ".", "index.html"),
  ];
  for (const file of candidates) {
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

let server: Server;
let baseURL = "";

test.beforeAll(async () => {
  server = createServer((request, response) => {
    const file = resolveFile(request.url ?? "/");
    if (!file) {
      response.writeHead(404, { "content-type": "text/plain" });
      response.end("not found");
      return;
    }
    response.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    });
    response.end(readFileSync(file));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  baseURL = `http://127.0.0.1:${port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test.describe("thin pages stay out of the index", () => {
  for (const path of [THIN_EXACT, THIN_PREFIXED]) {
    test(`${path} ships noindex in its static HTML`, async ({ request }) => {
      const response = await request.get(`${baseURL}${path}`);
      expect(response.status()).toBe(200);
      const html = await response.text();
      // The prerendered document, before any JavaScript: this is what a crawler
      // that does not execute scripts receives.
      const robots = html.match(/<meta\s+name="robots"\s+content="([^"]*)"/i);
      expect(robots?.[1] ?? "").toMatch(/noindex/i);
      expect(robots?.[1] ?? "").toMatch(/follow/i);
    });

    test(`${path} keeps noindex after the app hydrates`, async ({ page }) => {
      await page.goto(`${baseURL}${path}`);
      await dismissCookieBanner(page);
      // Give the single-page app its turn to rewrite the head.
      await page.waitForLoadState("networkidle");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /noindex/i,
      );
    });

    test(`${path} is still a page a visitor can use`, async ({ page }) => {
      await page.goto(`${baseURL}${path}`);
      await dismissCookieBanner(page);
      // Noindex is a decision for search engines only: the page keeps its
      // heading, its landmark and its links, and a screen reader still gets a
      // title to announce.
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page).not.toHaveTitle(/something went wrong/i);
    });
  }

  for (const path of INDEXABLE) {
    test(`${path} is still indexable`, async ({ page }) => {
      await page.goto(`${baseURL}${path}`);
      await dismissCookieBanner(page);
      await page.waitForLoadState("networkidle");
      const content =
        (await page.locator('meta[name="robots"]').getAttribute("content")) ??
        "";
      expect(content).toMatch(/index/i);
      expect(content).not.toMatch(/noindex/i);
    });
  }
});
