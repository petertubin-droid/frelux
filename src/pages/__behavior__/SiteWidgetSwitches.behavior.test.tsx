/**
 * Behaviour: the mobile bottom navigation bar and live chat switches are saved
 * for the whole site, not the admin's browser.
 *
 * Visitor side renders the real Layout; admin side renders the real
 * AdminSettings page. Both talk to one in-memory site_settings row.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import { CreditsProvider } from "@/lib/credits-context";
import { CurrencyProvider } from "@/lib/international/currency-context";
import { ToastProvider } from "@/components/ui/Toast";
import Layout from "@/components/layout/Layout";
import {
  WIDGET_SETTINGS_STORAGE_KEY,
  resetWidgetSettingsStore,
  setWidgetSettingsClientForTests,
} from "@/lib/widget-settings";
import { createFakeSiteSettings, type FakeSiteSettings } from "@/lib/__tests__/fake-site-settings-client";

// AdminSettings reads its own row through the static client; give it a
// minimal one so the page loads. The widget switches use the fake above.
vi.mock("@/lib/supabase", async (importOriginal) => {
  // Any query chain resolves to an empty answer; the site_settings row the
  // page loads comes back from maybeSingle().
  const row = { id: "row-1", site_name: "FRELUX", manual_paint_bucket_sizes: [20], loader_config: null };
  const chain = (): unknown =>
    new Proxy(() => {}, {
      get(_t, prop) {
        if (prop === "then")
          return (ok: (v: unknown) => void) => ok({ data: [], error: null });
        if (prop === "maybeSingle" || prop === "single")
          return async () => ({ data: row, error: null });
        return () => chain();
      },
      apply: () => chain(),
    });
  return {
    ...(await importOriginal<typeof import("@/lib/supabase")>()),
    supabase: { from: () => chain(), channel: () => chain(), removeChannel: () => {} },
  };
});
vi.mock("@/components/admin/MediaUploader", () => ({ MediaUploader: () => null }));
vi.mock("@/components/layout/MaintenanceTicker", () => ({ default: () => null }));

let db: FakeSiteSettings;
function site(init: Partial<FakeSiteSettings> = {}) {
  const fake = createFakeSiteSettings(init);
  db = fake.db;
  setWidgetSettingsClientForTests(async () => fake.client as never);
}

/** A fresh device: nothing in storage, nothing loaded yet. */
function newDevice() {
  cleanup();
  localStorage.clear();
  resetWidgetSettingsStore();
}

async function visitHome() {
  await act(async () => {
    render(
      <ToastProvider>
        <AuthProvider>
          <CreditsProvider>
            <CurrencyProvider>
              <MemoryRouter initialEntries={["/"]}>
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="*" element={<div>page</div>} />
                  </Route>
                </Routes>
              </MemoryRouter>
            </CurrencyProvider>
          </CreditsProvider>
        </AuthProvider>
      </ToastProvider>,
    );
  });
}

async function openAdminSettings() {
  const { default: AdminSettings } = await import("@/pages/admin/AdminSettings");
  await act(async () => {
    render(
      <MemoryRouter>
        <AdminSettings />
      </MemoryRouter>,
    );
  });
  return screen.findByRole("switch", { name: "Mobile bottom navigation bar" });
}

const bar = () => screen.queryByRole("navigation", { name: "Bottom navigation" });

describe("site-wide widget switches", () => {
  beforeEach(() => newDevice());
  afterEach(() => setWidgetSettingsClientForTests(null));

  it("a visitor's phone shows no bottom bar while the site has it off", async () => {
    site({ row: { id: "row-1", widget_settings: null } });
    await visitHome();
    expect(bar()).toBeNull();
  });

  it("an admin turns the bar on, and a different visitor's phone then shows it", async () => {
    site({ row: { id: "row-1", widget_settings: { bottomNavEnabled: false, liveChatEnabled: false } } });
    const toggle = await openAdminSettings();
    expect(toggle).toHaveAttribute("aria-checked", "false");
    await act(async () => {
      fireEvent.click(toggle);
    });
    expect(
      await screen.findByText("The mobile bottom navigation bar is now on for every visitor."),
    ).toBeInTheDocument();
    expect(db.updates).toEqual([{ bottomNavEnabled: true, liveChatEnabled: false }]);

    newDevice(); // the visitor never touched admin and has nothing stored
    await visitHome();
    await waitFor(() => expect(bar()).not.toBeNull());
  });

  it("an admin turns it off again, and a visitor who had it cached loses it", async () => {
    site({ row: { id: "row-1", widget_settings: { bottomNavEnabled: true, liveChatEnabled: false } } });
    // Visitor saw the bar on an earlier visit
    localStorage.setItem(WIDGET_SETTINGS_STORAGE_KEY, JSON.stringify({ bottomNavEnabled: true }));
    resetWidgetSettingsStore();
    await visitHome();
    expect(bar()).not.toBeNull();

    newDevice();
    const toggle = await openAdminSettings();
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
    await act(async () => {
      fireEvent.click(toggle);
    });
    await screen.findByText("The mobile bottom navigation bar is now off for every visitor.");

    newDevice();
    localStorage.setItem(WIDGET_SETTINGS_STORAGE_KEY, JSON.stringify({ bottomNavEnabled: true }));
    resetWidgetSettingsStore();
    await visitHome();
    await waitFor(() => expect(bar()).toBeNull());
  });

  it("a refused save is named and the switch stays where the site has it", async () => {
    site({ isAdmin: false });
    const toggle = await openAdminSettings();
    await act(async () => {
      fireEvent.click(toggle);
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("only an admin can change it");
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(db.updates).toEqual([]);
  });

  it("a database without the migration says so instead of pretending to save", async () => {
    site({ columnMissing: true });
    const toggle = await openAdminSettings();
    await act(async () => {
      fireEvent.click(toggle);
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Apply the latest migrations");
    expect(
      screen.getByText(/has not been updated for site-wide widget switches yet/, { selector: "p[role=status]" }),
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });
});
