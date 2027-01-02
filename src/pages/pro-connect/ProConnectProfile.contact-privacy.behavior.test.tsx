/**
 * Behaviour: a Pro Connect profile never hands contact details to a signed-out
 * visitor (or a crawler). They see a "Sign in to see contact details" button
 * instead, which sends them to sign-in and back. Once signed in, the
 * published e-mail is fetched and offered as a mailto link.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";
import type { DbProProfile } from "@/types/pro-connect";

let mockUser: { id: string; email: string } | null = null;
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: mockUser, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue({ balance: 0 }),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const profile = {
  id: "pro-1",
  user_id: "owner-1",
  category_id: "cat-1",
  business_name: "Owerri POP Works",
  display_name: "Chidi Okafor",
  slug: "chidi-okafor",
  country: "NG",
  service_area_text: "Owerri, Imo",
  bio: "POP ceiling installer with ten years of work across Owerri.",
  profile_image_url: null,
  cover_image_url: null,
  years_experience: 10,
  availability: "available",
  verification_status: "verified",
  is_profile_complete: true,
  is_listed: true,
  contact_email_public: true,
  contact_phone_public: true,
  website_url: null,
  rating_avg: 0,
  rating_count: 0,
  project_count: 0,
  sort_order: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  contact_verified_at: null,
  identity_verified_at: null,
  pro_level: false,
  pro_level_awarded_at: null,
  phone_verified: false,
  nin_verified: false,
  mobile_otp_verified: false,
  seo_title: null,
  seo_description: null,
  seo_indexable: true,
} as unknown as DbProProfile;

const getProPublicEmail = vi.fn();
const getProProfileBySlug = vi.fn();
vi.mock("@/lib/pro-connect", async () => {
  const actual = await vi.importActual("@/lib/pro-connect");
  return {
    ...actual,
    getProProfileBySlug: (...a: unknown[]) => getProProfileBySlug(...a),
    getProProfileServices: vi.fn().mockResolvedValue([]),
    getProProfileLocations: vi.fn().mockResolvedValue([]),
    getProPortfolio: vi.fn().mockResolvedValue([]),
    getProReviews: vi.fn().mockResolvedValue([]),
    getPublicCredentials: vi.fn().mockResolvedValue([]),
    getProSettings: vi.fn().mockResolvedValue(null),
    getProPublicEmail: (...a: unknown[]) => getProPublicEmail(...a),
  };
});

const rpc = vi.fn();
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) },
    rpc: (...a: unknown[]) => rpc(...a),
    functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
  },
  isSupabaseConfigured: true,
}));

function LoginProbe() {
  const loc = useLocation();
  return <p>login page {loc.search}</p>;
}

async function renderPage() {
  const Comp = (await import("@/pages/pro-connect/ProConnectProfile")).default;
  return render(
    <MemoryRouter initialEntries={["/pro-connect/chidi-okafor"]}>
      <ToastProvider>
        <Routes>
          <Route path="/pro-connect/:slug" element={<Comp />} />
          <Route path="/login" element={<LoginProbe />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockUser = null;
  getProProfileBySlug.mockReset().mockResolvedValue(profile);
  getProPublicEmail.mockReset().mockResolvedValue("chidi@example.com");
  // The database returns no phone to signed-out callers.
  rpc.mockReset().mockResolvedValue({ data: null, error: null });
});

describe("Pro Connect profile contact privacy", () => {
  it("signed-out visitors get a sign-in button, never an email or phone link", async () => {
    await renderPage();
    const btn = await screen.findByRole("button", {
      name: "Sign in to see contact details",
    });
    expect(screen.queryByRole("link", { name: /^Email$/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Call$/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
    // The address is not even requested for a signed-out visitor.
    expect(getProPublicEmail).not.toHaveBeenCalled();
    expect(document.body.innerHTML).not.toContain("chidi@example.com");

    fireEvent.click(btn);
    expect(
      await screen.findByText(/login page \?redirect=%2Fpro-connect%2Fchidi-okafor/),
    ).toBeInTheDocument();
  });

  it("no sign-in button when the professional published no contact", async () => {
    getProProfileBySlug.mockResolvedValue({
      ...profile,
      contact_email_public: false,
      contact_phone_public: false,
    });
    await renderPage();
    await screen.findByRole("heading", { level: 1, name: /Chidi Okafor/ });
    expect(
      screen.queryByRole("button", { name: "Sign in to see contact details" }),
    ).toBeNull();
  });

  it("signed-in visitors get the published email as a mailto link", async () => {
    mockUser = { id: "client-1", email: "client@example.com" };
    await renderPage();
    const link = await screen.findByRole("link", { name: /^Email$/ });
    expect(link.getAttribute("href")).toContain("mailto:chidi@example.com");
    expect(getProPublicEmail).toHaveBeenCalledWith("chidi-okafor");
    expect(
      screen.queryByRole("button", { name: "Sign in to see contact details" }),
    ).toBeNull();
  });

  it("does not request the email when the professional keeps it private", async () => {
    mockUser = { id: "client-1", email: "client@example.com" };
    getProProfileBySlug.mockResolvedValue({ ...profile, contact_email_public: false });
    await renderPage();
    await screen.findByRole("heading", { level: 1, name: /Chidi Okafor/ });
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(getProPublicEmail).not.toHaveBeenCalled();
  });
});
