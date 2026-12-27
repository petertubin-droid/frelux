import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const save = vi.fn();
vi.mock("@/lib/useCookieConsent", () => ({
  useCookieConsent: () => ({
    consent: null,
    showBanner: true,
    accept: vi.fn(),
    reject: vi.fn(),
    save,
    withdraw: vi.fn(),
    dismiss: vi.fn(),
  }),
}));

import { CookieBanner } from "@/components/ui/CookieBanner";
import { resetAppModeForTests } from "@/lib/app-mode";

function renderAt(url: string) {
  window.history.replaceState(null, "", url);
  resetAppModeForTests();
  return render(
    <MemoryRouter>
      <CookieBanner />
    </MemoryRouter>,
  );
}

describe("CookieBanner in the installed app", () => {
  beforeEach(() => {
    save.mockClear();
    sessionStorage.clear();
  });
  afterEach(() => {
    window.history.replaceState(null, "", "/");
    sessionStorage.clear();
    resetAppModeForTests();
  });

  it("says the app shows no ads and offers no advertising toggle", () => {
    renderAt("/?source=app");
    expect(screen.getByText(/The app shows no ads/)).toBeInTheDocument();
    expect(screen.queryByText(/relevant ads/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /customize/i }));
    expect(screen.queryByText("Advertising")).not.toBeInTheDocument();
    expect(screen.getByText("Analytics")).toBeInTheDocument();
  });

  it("never saves advertising consent from the app", () => {
    renderAt("/?source=app");
    fireEvent.click(screen.getByRole("button", { name: /customize/i }));
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ advertising: false }));
  });

  it("keeps the advertising choice on the website", () => {
    renderAt("/");
    expect(screen.getByText(/relevant ads/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /customize/i }));
    expect(screen.getByText("Advertising")).toBeInTheDocument();
  });
});
