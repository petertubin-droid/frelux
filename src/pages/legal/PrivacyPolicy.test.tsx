import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({ useAuth: vi.fn(() => ({ user: null, loading: false })) }));
vi.mock("@/lib/credits", () => ({ getCreditWallet: vi.fn().mockResolvedValue(null), getActivityStreak: vi.fn().mockResolvedValue(null), recordActivity: vi.fn().mockResolvedValue(true), REWARD_EVENTS: {} }));
vi.mock("@/lib/queries", () => ({ fetchLegalPage: vi.fn().mockResolvedValue({ data: null, error: null }) }));

beforeEach(() => { vi.clearAllMocks(); });

async function renderPage() {
  const Comp = (await import("@/pages/legal/PrivacyPolicy")).default;
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Comp />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("PrivacyPolicy", () => {
  it("renders without crashing", async () => {
    const { container } = await renderPage();
    expect(container.innerHTML).not.toBe("");
  });

  it("explains the details a new account must give, and why", async () => {
    const { container } = await renderPage();
    // The layout shows a spinner until the published-content lookup answers.
    await waitFor(() =>
      expect(container.textContent ?? "").toContain(
        "Details we ask for when you create an account",
      ),
    );
    const text = container.textContent ?? "";
    expect(text).toMatch(/Mobile number\./);
    expect(text).toMatch(/Country\./);
    expect(text).toMatch(/Government identity document\./);
    // The Google gap is stated plainly: Google shares neither of the two.
    expect(text).toMatch(/Google does not share a\s+phone number or a country/i);
  });

  it("tells people they can delete their account", async () => {
    const { container } = await renderPage();
    await waitFor(() =>
      expect(container.textContent ?? "").toContain("Deleting your account"),
    );
    const text = container.textContent ?? "";
    expect(text).toMatch(/delete your FRELUX account yourself, at any time/i);
    expect(text).toMatch(/removed immediately/i);
    // A person who cannot sign in still has a route.
    expect(text).toMatch(/account deletion page/i);
  });
});

describe("PrivacyPolicy: Pro Connect profile photo", () => {
  it("explains the required photo, where it is shown and how it is stored", async () => {
    const { container } = await renderPage();
    await waitFor(() => expect(container.textContent ?? "").toContain("Pro Connect profile photos"));
    const text = container.textContent ?? "";
    expect(text).toMatch(/profile photo is required to register as a professional/i);
    expect(text).toMatch(/Your profile photo is public/);
    expect(text).toMatch(/not listed in our\s+sitemap/);
    expect(text).toMatch(/up to 10 MB/);
  });
});
