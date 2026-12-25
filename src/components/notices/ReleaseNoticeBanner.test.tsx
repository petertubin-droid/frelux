/**
 * The banner honours what the admin set (banner switch, link) and what the
 * visitor set (price and feature notices), and picks up a notice published
 * in this browser without a reload.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { PublishedNotice, NoticePreferences } from "@/lib/site-notifications/delivery";

const state = vi.hoisted(() => ({
  rows: [] as PublishedNotice[],
  prefs: { price_update_notify: true, feature_release_notify: true } as NoticePreferences,
  prefsFor: [] as Array<string | null | undefined>,
}));

vi.mock("@/lib/auth", () => ({
  useAuthSafe: () => ({ user: { id: "member-1" }, loading: false }),
}));
vi.mock("@/lib/supabase", () => ({ isSupabaseConfigured: true, supabase: {} }));
vi.mock("@/lib/site-notifications/client", () => ({
  fetchPublishedNotices: vi.fn(async () => state.rows),
  fetchNoticePreferences: vi.fn(async (id: string | null | undefined) => {
    state.prefsFor.push(id);
    return state.prefs;
  }),
}));

import { ReleaseNoticeBanner } from "./ReleaseNoticeBanner";
import { announceSiteNoticesChanged } from "@/lib/site-notifications/delivery";

const hours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const row = (o: Partial<PublishedNotice>): PublishedNotice => ({
  id: "n1",
  title: "New: Fence calculator",
  body: "Price a fence in a minute.",
  category: "feature",
  href: "/fence-calculator",
  show_banner: true,
  show_in_bell: true,
  published_at: hours(-1),
  expires_at: hours(23),
  ...o,
});

const renderBanner = () =>
  render(
    <MemoryRouter>
      <ReleaseNoticeBanner />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.rows = [];
  state.prefs = { price_update_notify: true, feature_release_notify: true };
  state.prefsFor = [];
  window.localStorage.clear();
});
afterEach(cleanup);

describe("ReleaseNoticeBanner", () => {
  it("shows the newest notice with its on-site link", async () => {
    state.rows = [row({})];
    renderBanner();
    expect(await screen.findByText("New: Fence calculator")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find out more" })).toHaveAttribute("href", "/fence-calculator");
    expect(state.prefsFor).toContain("member-1");
  });

  it("does not link off the site", async () => {
    state.rows = [row({ href: "https://evil.example" })];
    renderBanner();
    expect(await screen.findByText("New: Fence calculator")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("skips a notice the admin kept out of the banner", async () => {
    state.rows = [
      row({ id: "bell-only", title: "Bell only", show_banner: false, published_at: hours(-0.5) }),
      row({ id: "both", title: "Both places" }),
    ];
    renderBanner();
    expect(await screen.findByText("Both places")).toBeInTheDocument();
    expect(screen.queryByText("Bell only")).not.toBeInTheDocument();
  });

  it("respects a visitor who turned price notices off", async () => {
    state.prefs = { price_update_notify: false, feature_release_notify: true };
    state.rows = [
      row({ id: "p", title: "3 prices changed today", category: "price", published_at: hours(-0.2) }),
      row({ id: "a", title: "Maintenance tonight", category: "announcement" }),
    ];
    renderBanner();
    expect(await screen.findByText("Maintenance tonight")).toBeInTheDocument();
    expect(screen.queryByText("3 prices changed today")).not.toBeInTheDocument();
  });

  it("stays dismissed", async () => {
    state.rows = [row({})];
    const { unmount } = renderBanner();
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss this notice" }));
    expect(screen.queryByText("New: Fence calculator")).not.toBeInTheDocument();
    unmount();
    renderBanner();
    await act(async () => {});
    expect(screen.queryByText("New: Fence calculator")).not.toBeInTheDocument();
  });

  it("shows a notice an admin publishes in this browser without a reload", async () => {
    renderBanner();
    await act(async () => {});
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    state.rows = [row({ title: "Just published" })];
    act(() => announceSiteNoticesChanged());
    expect(await screen.findByText("Just published")).toBeInTheDocument();
    state.rows = [];
    act(() => announceSiteNoticesChanged());
    await waitFor(() => expect(screen.queryByText("Just published")).not.toBeInTheDocument());
  });
});
