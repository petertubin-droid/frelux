import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/useCookieConsent", () => ({
  useCookieConsent: vi.fn(() => ({
    consent: null,
    showBanner: true,
    accept: vi.fn(),
    reject: vi.fn(),
    save: vi.fn(),
    withdraw: vi.fn(),
    dismiss: vi.fn(),
  })),
}));

vi.mock("@/lib/cookie-consent", () => ({
  COOKIE_CATEGORIES: ["essential", "analytics", "advertising"] as const,
}));

import { useCookieConsent } from "@/lib/useCookieConsent";
import { CookieBanner } from "@/components/ui/CookieBanner";

function renderBanner() {
  return render(
    <MemoryRouter>
      <CookieBanner />
    </MemoryRouter>,
  );
}

describe("CookieBanner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useCookieConsent).mockReturnValue({
      consent: null,
      showBanner: true,
      accept: vi.fn(),
      reject: vi.fn(),
      save: vi.fn(),
      withdraw: vi.fn(),
      dismiss: vi.fn(),
    });
  });

  it("returns null when showBanner is false", () => {
    vi.mocked(useCookieConsent).mockReturnValue({
      consent: null,
      showBanner: false,
      accept: vi.fn(),
      reject: vi.fn(),
      save: vi.fn(),
      withdraw: vi.fn(),
      dismiss: vi.fn(),
    });
    const { container } = renderBanner();
    expect(container.firstChild).toBeNull();
  });

  it("shows banner with title", () => {
    renderBanner();
    const title = document.getElementById("cookie-banner-title");
    expect(title).toBeTruthy();
  });

  it("has Accept All button", () => {
    renderBanner();
    expect(screen.getByText("Accept All")).toBeTruthy();
  });

  it("has Reject Non-Essential button", () => {
    renderBanner();
    expect(screen.getByText("Reject Non-Essential")).toBeTruthy();
  });

  it("calls accept when Accept All clicked", () => {
    const accept = vi.fn();
    vi.mocked(useCookieConsent).mockReturnValue({
      consent: null,
      showBanner: true,
      accept,
      reject: vi.fn(),
      save: vi.fn(),
      withdraw: vi.fn(),
      dismiss: vi.fn(),
    });
    renderBanner();
    fireEvent.click(screen.getByText("Accept All"));
    expect(accept).toHaveBeenCalled();
  });

  it("calls reject when Reject Non-Essential clicked", () => {
    const reject = vi.fn();
    vi.mocked(useCookieConsent).mockReturnValue({
      consent: null,
      showBanner: true,
      accept: vi.fn(),
      reject,
      save: vi.fn(),
      withdraw: vi.fn(),
      dismiss: vi.fn(),
    });
    renderBanner();
    fireEvent.click(screen.getByText("Reject Non-Essential"));
    expect(reject).toHaveBeenCalled();
  });

  it("has Customize button", () => {
    renderBanner();
    expect(screen.getByText("Customize")).toBeTruthy();
  });

  it("never lets its scrim intercept a tap", () => {
    // The scrim is a full-screen layer at z-90. With pointer-events: auto it
    // swallowed every tap aimed at the page underneath, so on a phone the Plan
    // Studio board and drawer could not be dragged, resized or selected until
    // the banner was dismissed, and the dimmed layer read as a black field over
    // the drawing.
    const { container } = renderBanner();
    const scrim = container.querySelector('[aria-hidden="true"].fixed.inset-0');
    expect(scrim).not.toBeNull();
    expect(scrim?.className).toContain("pointer-events-none");
  });
});
