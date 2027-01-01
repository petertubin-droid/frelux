/**
 * Audit items 21-23: pages had two "Skip to main content" links (the second
 * after the feedback banner), a skip link with nowhere to land on pages outside
 * the public layout, a page <main> nested inside the layout's <main> on 19
 * pages, a second page-level footer from the display settings panel, and
 * navigation regions with no name on 159 pages.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (s: string) => s, language: "en" }),
}));

import SkipToContent from "@/components/layout/SkipToContent";

const SRC = join(process.cwd(), "src");
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return name.startsWith("__") ? [] : files(path);
    return /\.tsx$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}
const ALL = files(SRC).map((path) => ({
  path: path.slice(process.cwd().length + 1),
  text: readFileSync(path, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ""),
}));

describe("skip link", () => {
  it("moves focus to the main content", () => {
    render(
      <>
        <SkipToContent />
        <div role="status">Feedback banner</div>
        <main id="main-content">
          <h1>Page</h1>
        </main>
      </>,
    );
    expect(
      screen.getAllByRole("link", { name: "Skip to main content" }),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole("link", { name: "Skip to main content" }));
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("still lands on the page's heading where there is no #main-content", () => {
    render(
      <>
        <SkipToContent />
        <div>
          <h1>Sign in</h1>
        </div>
      </>,
    );
    fireEvent.click(screen.getByRole("link", { name: "Skip to main content" }));
    expect(screen.getByRole("heading", { name: "Sign in" })).toHaveFocus();
  });

  it("is rendered once for the whole app, first, and not again by the layout", () => {
    const withSkipText = ALL.filter(
      (f) =>
        /Skip to main content/.test(f.text) &&
        !f.path.endsWith("SkipToContent.tsx"),
    );
    expect(withSkipText.map((f) => f.path)).toEqual([]);
    const app = ALL.find((f) => f.path === "src/App.tsx")!.text;
    const body = app.slice(
      app.indexOf('<ErrorBoundary boundaryName="app-root">'),
    );
    expect(body.indexOf("<SkipToContent />")).toBeGreaterThan(0);
    expect(body.indexOf("<SkipToContent />")).toBeLessThan(
      body.indexOf("<AuthProvider>"),
    );
  });
});

describe("landmarks", () => {
  it("only the public and admin layouts draw a <main>", () => {
    const withMain = ALL.filter((f) =>
      /<main\b|role="main"|as="main"/.test(f.text),
    ).map((f) => f.path);
    expect(withMain.sort()).toEqual([
      "src/components/admin/AdminLayout.tsx",
      "src/components/layout/Layout.tsx",
    ]);
    expect(
      ALL.find((f) => f.path === "src/components/admin/AdminLayout.tsx")!.text,
    ).toMatch(/<main id="main-content"/);
  });

  it("the site footer is the only footer outside a page's content", () => {
    const outside = ALL.filter(
      (f) =>
        /<footer\b/.test(f.text) &&
        (f.path.startsWith("src/components/") || f.path === "src/App.tsx") &&
        !f.path.endsWith("layout/Footer.tsx"),
    ).map((f) => f.path);
    expect(outside).toEqual([]);
  });

  it("every navigation region has a name", () => {
    const unnamed: string[] = [];
    for (const f of ALL)
      for (const m of f.text.matchAll(/<nav\b[^>]*>/g))
        if (!/aria-label/.test(m[0])) unnamed.push(f.path);
    expect(unnamed).toEqual([]);
  });
});
