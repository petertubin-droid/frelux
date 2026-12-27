/**
 * The completion page, end to end through the real database call.
 *
 * The page is the only route an unfinished account can reach, so these are the
 * promises it makes: it asks for what the database demands, it does not let a
 * client account through without an identity, and it only leaves the page when
 * the database said the registration was saved.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const rpc = vi.fn();
const refreshProfile = vi.fn(async () => {});
const navigate = vi.fn();

const authState: {
  user: { id: string; email: string } | null;
  profile: Record<string, unknown> | null;
  loading: boolean;
} = { user: null, profile: null, loading: false };

vi.mock("@/lib/supabase-lazy", () => ({
  isSupabaseConfigured: true,
  getSupabase: async () => ({ rpc }),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    user: authState.user,
    profile: authState.profile,
    loading: authState.loading,
    refreshProfile,
  }),
}));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => navigate };
});

import CompleteRegistration from "./CompleteRegistration";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/complete-registration?next=%2Fdashboard"]}>
      <CompleteRegistration />
    </MemoryRouter>,
  );
}

describe("CompleteRegistration", () => {
  beforeEach(() => {
    rpc.mockReset();
    refreshProfile.mockReset();
    navigate.mockReset();
    authState.user = { id: "u1", email: "google@example.com" };
    authState.profile = {
      account_type: "client",
      country_code: null,
      phone: "",
      registration_completed: false,
    };
    authState.loading = false;
  });

  it("explains what the account is missing and asks for it", () => {
    renderPage();
    expect(
      screen.getByRole("heading", { name: /finish your registration/i }),
    ).toBeTruthy();
    expect(screen.getByText(/google@example.com/)).toBeTruthy();
    expect(screen.getByLabelText(/mobile number/i)).toBeTruthy();
    expect(screen.getByLabelText(/country/i)).toBeTruthy();
    expect(screen.getByText(/required for clients/i)).toBeTruthy();
  });

  it("says why each detail is asked for before asking for it", () => {
    renderPage();
    expect(
      screen.getByRole("heading", { name: /why FRELUX asks for these/i }),
    ).toBeTruthy();
    // The reason, not just the field: a Google account arrives with a name and
    // an email, so each of the three asks is explained on the page.
    expect(screen.getByText(/how we reach you about a quote/i)).toBeTruthy();
    expect(screen.getByText(/sets\s+your currency/i)).toBeTruthy();
    expect(
      screen.getByText(/payments between people who have not met/i),
    ).toBeTruthy();
    // The explanation and the agreement checkbox both link to the policy.
    for (const link of screen.getAllByRole("link", { name: /privacy policy/i }))
      expect(link).toHaveAttribute("href", "/privacy-policy");
  });

  it("offers to delete the account instead of sharing the details", () => {
    renderPage();
    expect(
      screen.getByText(/you can delete the account\s+instead/i),
    ).toBeTruthy();
    // The same section My Profile uses, so the promise is the working one and
    // not a second implementation that could drift.
    expect(
      screen.getByRole("heading", { name: /delete your account/i }),
    ).toBeTruthy();
  });

  it("refuses a client account with no NIN before touching the database", async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/mobile number/i), {
      target: { value: "8012345678" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /agree to the FRELUX/i }));
    fireEvent.click(screen.getByRole("button", { name: /finish registration/i }));

    expect(await screen.findByText(/client account needs your 11-digit NIN/i)).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("won't finish until the Terms and Privacy Policy are accepted", async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/mobile number/i), {
      target: { value: "8012345678" },
    });
    fireEvent.change(screen.getByLabelText(/identity document number/i), {
      target: { value: "12345678901" },
    });
    fireEvent.click(screen.getByRole("button", { name: /finish registration/i }));
    expect(
      await screen.findByText(/agree to the Terms of Service and Privacy Policy/i),
    ).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: /^terms of service$/i })).toHaveAttribute("href", "/terms");
  });

  it("saves a client account with its NIN and then leaves the page", async () => {
    rpc.mockResolvedValue({
      data: [{ success: true, message: "Registration complete" }],
      error: null,
    });
    renderPage();
    fireEvent.change(screen.getByLabelText(/mobile number/i), {
      target: { value: "8012345678" },
    });
    fireEvent.change(screen.getByLabelText(/identity document number/i), {
      target: { value: "12345678901" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /agree to the FRELUX/i }));
    fireEvent.click(screen.getByRole("button", { name: /finish registration/i }));

    await waitFor(() => expect(refreshProfile).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith("complete_registration", {
      p_phone: "+2348012345678",
      p_country_code: "NG",
      p_identity_type: "national_id",
      p_identity_number: "12345678901",
    });
    expect(navigate).toHaveBeenCalledWith("/dashboard", { replace: true });
  });

  it("lets a pro worker save without an identity document", async () => {
    authState.profile = {
      account_type: "pro_worker",
      country_code: "NG",
      phone: "",
      registration_completed: false,
    };
    rpc.mockResolvedValue({
      data: [{ success: true, message: "Registration complete" }],
      error: null,
    });
    renderPage();
    expect(screen.getByText(/optional for pro workers/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/mobile number/i), {
      target: { value: "8022222222" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /agree to the FRELUX/i }));
    fireEvent.click(screen.getByRole("button", { name: /finish registration/i }));

    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith("complete_registration", {
      p_phone: "+2348022222222",
      p_country_code: "NG",
      p_identity_type: null,
      p_identity_number: null,
    });
  });

  it("stays on the page and shows the database's reason when it refuses", async () => {
    rpc.mockResolvedValue({
      data: [{ success: false, message: "Select the country you are registering from." }],
      error: null,
    });
    renderPage();
    fireEvent.change(screen.getByLabelText(/mobile number/i), {
      target: { value: "8012345678" },
    });
    fireEvent.change(screen.getByLabelText(/identity document number/i), {
      target: { value: "12345678901" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /agree to the FRELUX/i }));
    fireEvent.click(screen.getByRole("button", { name: /finish registration/i }));

    expect(
      await screen.findByText(/select the country you are registering from/i),
    ).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
    expect(refreshProfile).not.toHaveBeenCalled();
  });
});
