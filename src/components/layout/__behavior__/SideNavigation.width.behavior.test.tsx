import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import AppRail from "../AppRail";

/**
 * The side navigation is wide enough to read its labels, but never so wide
 * that it hides the page. jsdom has no layout engine, so the widths are
 * resolved as maths from the real CSS and class names, and the label
 * behaviour is checked on the rendered rail.
 */

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, profile: null, signOut: vi.fn() }),
}));
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (value: string) => value, language: "en" }),
}));

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const css = read("src/index.css");
const navbar = read("src/components/layout/Navbar.tsx");

const REM = 16;
const clampMatch = css.match(
  /--rail-open-w:\s*clamp\(([\d.]+)rem,\s*([\d.]+)vw,\s*([\d.]+)rem\)/,
);

/** Width of the open desktop rail, in px, at a given screen width. */
function railWidth(viewport: number): number {
  if (!clampMatch) throw new Error("--rail-open-w clamp() not found");
  const [, min, vw, max] = clampMatch.map(Number);
  return Math.min(Math.max(min * REM, (vw / 100) * viewport), max * REM);
}

/** Width of the phone/tablet drawer, in px, from its min(...) class. */
const drawerMatch = navbar.match(
  /w-\[min\(([\d.]+)rem,calc\(100vw-([\d.]+)rem\)\)\]/,
);
function drawerWidth(viewport: number): number {
  if (!drawerMatch) throw new Error("drawer min() width not found");
  const [, max, gap] = drawerMatch.map(Number);
  return Math.min(max * REM, viewport - gap * REM);
}

const renderRail = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRail />
    </MemoryRouter>,
  );

describe("desktop side navigation width", () => {
  const DESKTOPS = [1024, 1280, 1366, 1440, 1680, 1920, 2560, 3840];

  it("is wider than before on common laptop and desktop screens", () => {
    const OLD = 19 * REM;
    expect(railWidth(1024)).toBe(OLD);
    for (const w of [1440, 1680, 1920]) {
      expect(railWidth(w)).toBeGreaterThan(OLD);
    }
    // The labelled column (rail minus the 4.5rem icon strip) gains room too.
    expect(railWidth(1920) - 4.5 * REM).toBeGreaterThan(232);
  });

  it("never takes more than a quarter of the screen or covers the page", () => {
    for (const w of DESKTOPS) {
      const rail = railWidth(w);
      expect(rail).toBeLessThanOrEqual(Math.max(w * 0.25, 19 * REM));
      expect(rail).toBeLessThanOrEqual(26 * REM);
      // The page beside it keeps a readable column on every desktop.
      expect(w - rail).toBeGreaterThanOrEqual(720);
    }
  });

  it("pushes the page aside rather than drawing over it", () => {
    // Content, header and footer all use the same --rail-w the rail draws.
    expect(css).toMatch(/--rail-w:\s*var\(--rail-open-w\)/);
    expect(read("src/components/layout/Layout.tsx")).toContain(
      "lg:pl-[var(--rail-w)]",
    );
    expect(navbar).toContain("lg:left-[var(--rail-w)]");
  });

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-rail");
  });

  it("draws the open rail at the shared width and shrinks to icons when closed", async () => {
    const { container } = renderRail("/paint-calculator");
    const shell = container.querySelector("[data-collapsed]") as HTMLElement;
    expect(shell.className).toContain("w-[var(--rail-open-w)]");
    const column = container.querySelector("[data-open]") as HTMLElement;
    expect(column.className).toContain("w-[calc(var(--rail-open-w)-4.5rem)]");

    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));
    await waitFor(() => expect(shell.dataset.collapsed).toBe("true"));
    expect(shell.className).toContain("w-[4.5rem]");
    expect(shell.className).not.toContain("w-[var(--rail-open-w)]");
  });

  it("wraps long menu names instead of cutting them off with …", () => {
    const { container } = renderRail("/");
    const labels = Array.from(
      container.querySelectorAll("[data-open] a span, [data-open] button span"),
    ).filter((el) => (el.textContent ?? "").trim().length > 3);
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(label.className).not.toMatch(/\btruncate\b/);
    }
  });
});

describe("phone and tablet menu drawer width", () => {
  it("is wider on larger phones and tablets than the old 332px", () => {
    expect(drawerWidth(430)).toBeGreaterThan(332);
    expect(drawerWidth(768)).toBe(25 * REM);
  });

  it("always leaves a strip of the page visible, so it never fills the screen", () => {
    for (const w of [320, 360, 375, 390, 414, 430, 600, 768, 1023]) {
      const visible = w - drawerWidth(w);
      expect(visible).toBeGreaterThanOrEqual(4 * REM);
      expect(drawerWidth(w)).toBeLessThan(w);
    }
    // Still usable on the smallest phones.
    expect(drawerWidth(320)).toBeGreaterThanOrEqual(256);
  });

  it("lets drawer menu names wrap instead of truncating them", () => {
    const drawer = navbar.slice(
      navbar.indexOf('aria-label="FRELUX navigation menu"'),
    );
    expect(drawer).toContain('"min-w-0 break-words text-left leading-snug"');
    expect(drawer).not.toContain('<span className="truncate text-left">');
    expect(navbar).not.toContain("max-w-[88vw]");
  });
});
