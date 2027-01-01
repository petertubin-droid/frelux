/**
 * Behavioural tests for page hero images: a visitor opening Global
 * Markets, Escrow or the Merchant API page gets a background picture
 * that the site itself serves. The live audit found a 404 on
 * /lovable-uploads/hero_background.png (Global Markets) and a blocked
 * third-party Unsplash image (Escrow). These tests render the pages
 * and check every hero image points at a file that exists in public/,
 * and that no page source loads images from images.unsplash.com or the
 * retired /lovable-uploads/ folder.
 */
import React from "react";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/payments/escrow-client", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("@/lib/payments/escrow-client");
  return {
    ...actual,
    fetchMyEscrowContracts: vi.fn(async () => ({ data: [], error: null })),
    fetchMilestones: vi.fn(async () => ({ data: [], error: null })),
  };
});
vi.mock("@/components/escrow/NewEscrowContractForm", () => ({
  default: () => <div>new contract form</div>,
}));

import GlobalMarkets from "@/pages/GlobalMarkets";
import DiasporaEscrow from "@/pages/DiasporaEscrow";
import { DEMO_ESCROW_CONTRACT } from "@/lib/payments/diaspora-escrow";

const ROOT = resolve(__dirname, "../../..");
const PUBLIC = join(ROOT, "public");

/** A root-relative URL the site serves from public/. */
const servedFile = (url: string) => join(PUBLIC, url.replace(/^\//, "").split("?")[0]);

const bgUrl = (el: HTMLElement) => {
  const m = /url\(['"]?([^'")]+)['"]?\)/.exec(el.style.backgroundImage);
  return m ? m[1] : "";
};

describe("Hero images are served by the site itself", () => {
  it("Global Markets shows a background image that exists, hidden from screen readers", () => {
    render(
      <MemoryRouter>
        <GlobalMarkets />
      </MemoryRouter>,
    );
    const img = screen.getByTestId("global-markets-hero-bg") as HTMLImageElement;
    const src = img.getAttribute("src") ?? "";
    expect(src.startsWith("/")).toBe(true);
    expect(src).not.toContain("lovable-uploads");
    expect(existsSync(servedFile(src)), src).toBe(true);
    // Decorative: empty alt so it is not read out.
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("aria-hidden")).toBe("true");
  });

  it("Escrow hero background is a local file, not a third-party image the browser blocks", async () => {
    render(
      <MemoryRouter>
        <DiasporaEscrow />
      </MemoryRouter>,
    );
    const bg = screen.getByTestId("escrow-hero-bg");
    const url = bgUrl(bg);
    expect(url.startsWith("/")).toBe(true);
    expect(existsSync(servedFile(url)), url).toBe(true);
    expect(bg.getAttribute("aria-hidden")).toBe("true");
  });

  it("every Escrow milestone sample photo is a local file", () => {
    const urls = JSON.stringify(DEMO_ESCROW_CONTRACT).match(/"url":"([^"]+)"/g) ?? [];
    expect(urls.length).toBeGreaterThan(0);
    for (const m of urls) {
      const url = m.slice(7, -1);
      expect(url.startsWith("/"), url).toBe(true);
      expect(existsSync(servedFile(url)), url).toBe(true);
    }
  });

  it("no page or component loads images from Unsplash or the retired /lovable-uploads/ folder", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) {
          if (name === "__tests__" || name === "__behavior__") continue;
          walk(p);
        } else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
          const s = readFileSync(p, "utf8");
          if (/images\.unsplash\.com|["'(]\/lovable-uploads\//.test(s)) offenders.push(p.slice(ROOT.length + 1));
        }
      }
    };
    walk(join(ROOT, "src"));
    expect(offenders).toEqual([]);
  });
});
