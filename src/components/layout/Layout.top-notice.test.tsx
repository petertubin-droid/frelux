/**
 * Behaviour: one top notice at a time. While a site notice (maintenance /
 * outage) is live, the release notice waits; once the site notice is gone the
 * release notice takes the slot.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import { CreditsProvider } from "@/lib/credits-context";
import { CurrencyProvider } from "@/lib/international/currency-context";
import { ToastProvider } from "@/components/ui/Toast";
import Layout from "@/components/layout/Layout";
import { getSupabase } from "@/lib/supabase-lazy";

vi.mock("@/components/notices/ReleaseNoticeBanner", () => ({
  ReleaseNoticeBanner: () => <div data-testid="release-notice">New release</div>,
}));

let settingsRow: Record<string, unknown> | null = null;

function settingsChain() {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.limit = () => chain;
  chain.maybeSingle = () => Promise.resolve({ data: settingsRow, error: null });
  return chain;
}

beforeEach(async () => {
  const client = (await getSupabase()) as unknown as {
    from: (t: string) => unknown;
    __origFrom?: (t: string) => unknown;
  };
  const orig = client.__origFrom ?? client.from;
  client.__origFrom = orig;
  client.from = (t: string) => (t === "site_settings" ? settingsChain() : orig(t));
  (window as unknown as { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback =
    (cb) => {
      cb();
      return 0;
    };
});

async function renderLayout() {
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

describe("Layout top notice slot", () => {
  it("hides the release notice while a site notice is live", async () => {
    settingsRow = {
      maintenance_mode: false,
      maintenance_banner_enabled: true,
      maintenance_banner_kind: "outage",
      maintenance_banner_title: "Payments are down",
      maintenance_banner_message: "Card payments are failing right now.",
      maintenance_banner_expires_at: null,
      price_notice_enabled: false,
    };
    await renderLayout();
    await waitFor(() =>
      expect(screen.getAllByText(/Card payments are failing right now/).length).toBeGreaterThan(0),
    );
    expect(screen.queryByTestId("release-notice")).toBeNull();
  });

  it("shows the release notice when no site notice is live", async () => {
    settingsRow = {
      maintenance_mode: false,
      maintenance_banner_enabled: false,
      price_notice_enabled: false,
    };
    await renderLayout();
    expect(await screen.findByTestId("release-notice")).toBeTruthy();
  });
});
