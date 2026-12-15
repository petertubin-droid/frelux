import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";
import type { DbProProfile } from "@/types/pro-connect";

/**
 * What a visitor sees when they move between professionals.
 *
 * The page used to keep the previous professional on screen while the next one
 * loaded, and a read that resolved late could paint the person the visitor had
 * already left. Both are visible bugs, so they are tested through the page
 * rather than by inspecting the effect.
 */

const profile = (slug: string, name: string) =>
  ({
    id: `pro-${slug}`,
    user_id: `user-${slug}`,
    category_id: "cat-1",
    business_name: null,
    display_name: name,
    slug,
    country: "NG",
    service_area_text: "Ikeja, Lagos",
    bio: null,
    profile_image_url: null,
    cover_image_url: null,
    years_experience: 5,
    availability: "available",
    verification_status: "verified",
    is_profile_complete: true,
    is_listed: true,
    contact_email_public: false,
    contact_phone_public: false,
    contact_phone: null,
    website_url: null,
    rating_avg: 0,
    rating_count: 0,
    project_count: 0,
    sort_order: 1,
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
  }) as unknown as DbProProfile;

const getProProfileBySlug = vi.fn();

vi.mock("@/lib/pro-connect", async () => {
  const actual = await vi.importActual<Record<string, unknown>>(
    "@/lib/pro-connect",
  );
  return {
    ...actual,
    getProProfileBySlug: (...args: unknown[]) => getProProfileBySlug(...args),
    getProProfileServices: vi.fn(async () => []),
    getProProfileLocations: vi.fn(async () => []),
    getProPortfolio: vi.fn(async () => []),
    getProReviews: vi.fn(async () => []),
    getProPublicEmail: vi.fn(async () => null),
    getPublicCredentials: vi.fn(async () => []),
    fetchProSettings: vi.fn(async () => null),
  };
});

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { getSession: vi.fn(async () => ({ data: { session: null } })) },
    rpc: vi.fn(async () => ({ data: null, error: null })),
    functions: { invoke: vi.fn(async () => ({ data: null, error: null })) },
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
  },
  isSupabaseConfigured: true,
}));

vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

function Navigator() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/pro-connect/bob")}>
      go to bob
    </button>
  );
}

async function renderAt(path: string) {
  const { default: ProConnectProfile } = await import("./ProConnectProfile");
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <Navigator />
        <Routes>
          <Route path="/pro-connect/:slug" element={<ProConnectProfile />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  getProProfileBySlug.mockReset();
});

describe("ProConnectProfile when the visitor switches professional", () => {
  it("never leaves the previous professional on screen", async () => {
    getProProfileBySlug.mockResolvedValueOnce(profile("alice", "Alice Builder"));
    getProProfileBySlug.mockResolvedValueOnce(null);

    await renderAt("/pro-connect/alice");
    await waitFor(() =>
      expect(screen.getByText(/Alice Builder/)).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: /go to bob/i }));

    await waitFor(() =>
      expect(screen.getByText(/Professional not found/i)).toBeInTheDocument(),
    );
    expect(screen.queryByText(/Alice Builder/)).toBeNull();
  });

  it("drops a slow read for a professional the visitor has already left", async () => {
    let resolveAlice: (value: DbProProfile) => void = () => {};
    getProProfileBySlug.mockImplementationOnce(
      () => new Promise<DbProProfile>((resolve) => (resolveAlice = resolve)),
    );
    getProProfileBySlug.mockResolvedValueOnce(profile("bob", "Bob Interiors"));

    await renderAt("/pro-connect/alice");
    fireEvent.click(screen.getByRole("button", { name: /go to bob/i }));

    await waitFor(() =>
      expect(screen.getByText(/Bob Interiors/)).toBeInTheDocument(),
    );

    // Alice's read lands after Bob is already on screen. It must be ignored.
    resolveAlice(profile("alice", "Alice Builder"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByText(/Alice Builder/)).toBeNull();
    expect(screen.getByText(/Bob Interiors/)).toBeInTheDocument();
  });
});
