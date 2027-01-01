/**
 * Behavioural tests for the browser tab title.
 *
 * The live audit (1 Jan 2027) found ~44 pages whose correct title was in the
 * HTML, then turned into "FRELUX SMART CALC | Every Trade. Every Cost. One
 * Platform." once the site branding loaded, and two template pages whose tab
 * read just "Template". A visitor with several FRELUX tabs open could not tell
 * them apart, and Google reads the hydrated title too.
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const brandingRow = vi.fn();
vi.mock("@/lib/supabase-lazy", () => ({
  isSupabaseConfigured: true,
  getSupabase: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => brandingRow() }),
      }),
    }),
  }),
}));

type AnyFn = (...args: unknown[]) => unknown;
const templates = {
  getPublicTemplateBySlug: vi.fn<AnyFn>(),
  getRelatedPublicTemplates: vi.fn<AnyFn>(async () => []),
};
vi.mock("@/lib/templates", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("@/lib/templates");
  return {
    ...actual,
    getPublicTemplateBySlug: (...a: unknown[]) => templates.getPublicTemplateBySlug(...a),
    getRelatedPublicTemplates: (...a: unknown[]) => templates.getRelatedPublicTemplates(...a),
  };
});
vi.mock("@/lib/auth", () => ({ useAuth: vi.fn(() => ({ user: null, loading: false })) }));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

import { BrandingProvider } from "@/lib/branding";
import { ToastProvider } from "@/components/ui/Toast";
import TemplateDetail from "@/pages/TemplateDetail";
import { FALLBACK_TEMPLATES } from "@/lib/template-data";

const BRAND = "FRELUX SMART CALC | Every Trade. Every Cost. One Platform.";

beforeEach(() => {
  vi.clearAllMocks();
  brandingRow.mockResolvedValue({ data: null, error: null });
});
afterEach(() => {
  document.title = "";
  document.head.querySelectorAll('meta[name="robots"]').forEach((m) => m.remove());
});

describe("Branding never replaces a page's own tab title", () => {
  it("keeps the page title after the branding loads", async () => {
    document.title = "About FRELUX | FRELUX";
    render(
      <BrandingProvider>
        <p>About page</p>
      </BrandingProvider>,
    );
    await waitFor(() => expect(brandingRow).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(document.title).toBe("About FRELUX | FRELUX");
  });

  it("keeps the page title when an admin-set branding row loads too", async () => {
    brandingRow.mockResolvedValue({
      data: {
        id: "b1",
        website_name: "FRELUX SMART CALC",
        website_tagline: "Every Trade. Every Cost. One Platform.",
        browser_title: "Custom Brand Title",
        primary_color: "#7C3AED",
        secondary_color: "#0B1120",
        accent_color: "#F97316",
        favicon_url: null,
        pwa_icon_url: null,
        is_active: true,
      },
      error: null,
    });
    document.title = "Contact | FRELUX";
    render(
      <BrandingProvider>
        <p>Contact page</p>
      </BrandingProvider>,
    );
    await waitFor(() => expect(brandingRow).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(document.title).toBe("Contact | FRELUX");
  });

  it("fills in the brand title only when the document has none", async () => {
    document.title = "";
    render(
      <BrandingProvider>
        <p>untitled</p>
      </BrandingProvider>,
    );
    await waitFor(() => expect(document.title).toBe(BRAND));
  });
});

const renderTemplate = (slug: string) => {
  // useSeo reads the real address bar, as it does in the browser.
  window.history.pushState({}, "", `/templates/${slug}/`);
  return render(
    <MemoryRouter initialEntries={[`/templates/${slug}`]}>
      <ToastProvider>
        <Routes>
          <Route path="/templates/:slug" element={<TemplateDetail />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
};

describe("Template page tab title", () => {
  it("does not write a bare 'Template' title while the template loads", async () => {
    document.title = "Hall Cornice POP Ceiling | FRELUX template";
    templates.getPublicTemplateBySlug.mockReturnValue(new Promise(() => {}));
    renderTemplate("hall-cornice-pop-ceiling");
    await new Promise((r) => setTimeout(r, 20));
    expect(document.title).toBe("Hall Cornice POP Ceiling | FRELUX template");
  });

  it("keeps the prerendered title when the template fails to load over the network", async () => {
    document.title = "Balcony Screed | FRELUX template";
    templates.getPublicTemplateBySlug.mockRejectedValue(new Error("network down"));
    renderTemplate("balcony-screed");
    await screen.findByText("Template Not Found");
    expect(document.title).toBe("Balcony Screed | FRELUX template");
  });

  it("names a template that truly does not exist and keeps it out of search", async () => {
    document.title = "";
    templates.getPublicTemplateBySlug.mockResolvedValue(null);
    renderTemplate("no-such-template");
    await screen.findByText("Template Not Found");
    await waitFor(() => expect(document.title).toBe("Template Not Found | FRELUX"));
    expect(document.title).not.toBe("Template");
    const robots = document.head.querySelector('meta[name="robots"]');
    expect(robots?.getAttribute("content") ?? "").toMatch(/noindex/);
  });

  it("opens a shipped template from the bundled copy with its own name", async () => {
    const bundled = FALLBACK_TEMPLATES.find((t) => t.slug === "hall-cornice-pop-ceiling")!;
    templates.getPublicTemplateBySlug.mockResolvedValue(bundled);
    renderTemplate("hall-cornice-pop-ceiling");
    expect(await screen.findAllByText(bundled.name)).not.toHaveLength(0);
    expect(document.title).not.toBe("Template");
  });
});
