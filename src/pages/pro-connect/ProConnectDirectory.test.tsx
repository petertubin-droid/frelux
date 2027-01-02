import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
});

async function renderPage() {
  const Comp = (await import("@/pages/pro-connect/ProConnectDirectory"))
    .default;
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Comp />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("ProConnectDirectory", () => {
  it("renders without crashing", async () => {
    const { container } = await renderPage();
    expect(container.innerHTML).not.toBe("");
  });

  // On phones the button shows only an icon; before 2027-01-02 its word was
  // display:none there, so screen readers heard an unnamed button.
  it("keeps the Filters button named on every screen size and says when it is open", async () => {
    await renderPage();
    const button = await screen.findByRole("button", { name: /^Filters/ });
    const word = Array.from(button.querySelectorAll("span")).find(
      (span) => span.textContent === "Filters",
    );
    expect(word?.className).toContain("sr-only");
    expect(word?.className).not.toMatch(/(^|\s)hidden(\s|$)/);
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
  });
});
