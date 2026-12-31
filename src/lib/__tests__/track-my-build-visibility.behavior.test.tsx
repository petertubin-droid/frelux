import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AboutPlatform from "@/components/home/AboutPlatform";
import { HOME_SEO_DESCRIPTION } from "@/pages/Home";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";

/**
 * Track My Build must be findable from everything a search engine, an AI
 * assistant or an installed-app user reads first: the homepage description and
 * social cards, the homepage structured data, the homepage body (live and
 * prerendered), the app manifest and llms.txt.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

function metaContent(html: string, attr: "name" | "property", key: string) {
  const re = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`, "i");
  return html.match(re)?.[1]?.replace(/&amp;/g, "&") ?? null;
}

describe("Track My Build in search and app metadata", () => {
  const indexHtml = read("index.html");

  it("is named in the homepage description searchers see", () => {
    expect(HOME_SEO_DESCRIPTION).toMatch(/build budget tracker/i);
    expect(HOME_SEO_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it("reaches the static description and both social cards", () => {
    for (const [attr, key] of [
      ["name", "description"],
      ["property", "og:description"],
      ["name", "twitter:description"],
    ] as const) {
      expect(metaContent(indexHtml, attr, key), key).toBe(HOME_SEO_DESCRIPTION);
    }
  });

  it("is listed as a feature in the homepage structured data", () => {
    const blocks = [...indexHtml.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => JSON.parse(m[1]));
    const nodes = blocks.flatMap((b) => b["@graph"] ?? [b]);
    const app = nodes.find((n) => n["@id"] === "https://freluxtools.com/#app");
    expect(app).toBeTruthy();
    expect(app.featureList.some((f: string) => f.startsWith("Track My Build:"))).toBe(true);
    expect(read("src/pages/Home.tsx")).toMatch(/"Track My Build: site payments tracked/);
  });

  it("is linked from the prerendered homepage body", () => {
    const map = read("scripts/seo-content-map.mjs");
    const start = map.indexOf('  "/": `');
    const home = map.slice(start, map.indexOf("`,", start));
    expect(home).toContain('<a href="/track-my-build/">Track My Build</a>');
  });

  it("is a home-screen shortcut and in the description of the installed app", () => {
    const manifest = JSON.parse(read("public/manifest.json"));
    expect(manifest.description).toMatch(/Track My Build/);
    const shortcut = manifest.shortcuts.find((s: { url: string }) => s.url === "/track-my-build");
    expect(shortcut?.name).toBe("Track My Build");
    expect(shortcut.short_name.length).toBeLessThanOrEqual(12);
    expect(read("src/App.tsx")).toContain('path="/track-my-build"');
  });

  it("is an entry point AI assistants read in llms.txt", () => {
    const llms = read("public/llms.txt");
    expect(llms).toContain("https://freluxtools.com/track-my-build/ - Track My Build");
    expect(llms).toMatch(/construction expense tracker[^\n]*track-my-build/);
  });

  it("is a registered tool page, so it gets tool structured data and a sitemap entry", () => {
    expect(CONSTRUCTION_TOOLS.some((t) => t.to === "/track-my-build")).toBe(true);
    expect(read("scripts/generate-sitemap.mjs")).toContain('path: "/track-my-build"');
  });
});

describe("homepage About section", () => {
  it("sends a visitor who wants to track spending to Track My Build", () => {
    render(
      <MemoryRouter>
        <AboutPlatform />
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Track My Build" });
    expect(link.getAttribute("href")).toBe("/track-my-build");
    expect(link.closest("p")?.textContent).toMatch(/track every site payment against your budget, stage by stage/);
  });
});
