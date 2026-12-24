/**
 * Behavioural tests for the login page: a visitor signs in, asks for a
 * password reset, or switches to sign-up and creates an account. The auth
 * layer is mocked, so each test checks what the visitor sees and what the
 * page asks the auth layer to do.
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const auth = {
  user: null as null | { id: string },
  loading: false,
  configured: true,
  signIn: vi.fn(),
  signUp: vi.fn(),
  resetPassword: vi.fn(),
  signInWithGoogle: vi.fn(),
};

const turnstileGate = vi.fn().mockResolvedValue({ ok: true });

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/components/security/TurnstileWidget", () => ({
  TurnstileWidget: () => null,
}));
vi.mock("@/components/security/useTurnstileGate", () => ({
  useTurnstileGate: () => ({
    token: null,
    setToken: vi.fn(),
    gate: (...args: unknown[]) => turnstileGate(...args),
    reset: vi.fn(),
    attempt: 0,
    required: false,
    errorMessage: () => "Verification failed",
  }),
}));

import Login from "@/pages/Login";

function renderAt(path = "/login") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<p>Dashboard page</p>} />
        <Route path="/onboarding" element={<p>Onboarding page</p>} />
        <Route path="/pro-connect/register" element={<p>Pro Connect register page</p>} />
        <Route path="/" element={<p>Home page</p>} />
        <Route path="*" element={<p>Other page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const email = () => screen.getByPlaceholderText("you@example.com");
const password = () => screen.getByPlaceholderText("Enter your password");
const submit = (name: RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  auth.user = null;
  auth.configured = true;
  auth.signIn.mockResolvedValue({ error: null });
  auth.signUp.mockResolvedValue({ error: null, needsConfirmation: true });
  auth.resetPassword.mockResolvedValue({ error: null });
  auth.signInWithGoogle.mockResolvedValue({ error: null });
  turnstileGate.mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Login page: signing in", () => {
  it("signs in with a trimmed email and goes to the redirect target", async () => {
    renderAt("/login?redirect=/dashboard");
    fireEvent.change(email(), { target: { value: "  ada@example.com " } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    submit(/^Sign in$/);
    await screen.findByText("Dashboard page");
    expect(auth.signIn).toHaveBeenCalledWith("ada@example.com", "secret123");
  });

  it("shows the auth error and stays on the page when sign-in fails", async () => {
    auth.signIn.mockResolvedValue({ error: "Invalid login credentials" });
    renderAt();
    fireEvent.change(email(), { target: { value: "ada@example.com" } });
    fireEvent.change(password(), { target: { value: "wrong" } });
    submit(/^Sign in$/);
    expect(await screen.findByText("Invalid login credentials")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
  });

  it("remembers the email after a successful sign-in when asked", async () => {
    renderAt("/login?redirect=/dashboard");
    fireEvent.change(email(), { target: { value: "ada@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /remember me/i }));
    submit(/^Sign in$/);
    await screen.findByText("Dashboard page");
    expect(localStorage.getItem("frelux_remember_email")).toBe(
      "ada@example.com",
    );
  });

  it("prefills a remembered email for a returning visitor", async () => {
    localStorage.setItem("frelux_remember_email", "back@example.com");
    renderAt();
    await waitFor(() =>
      expect((email() as HTMLInputElement).value).toBe("back@example.com"),
    );
    expect(
      screen
        .getByRole("checkbox", { name: /remember me/i })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("ignores an off-site redirect and falls back to a safe page", async () => {
    renderAt("/login?redirect=https://evil.example.com");
    fireEvent.change(email(), { target: { value: "ada@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    submit(/^Sign in$/);
    await waitFor(() => expect(auth.signIn).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Sign in" })).toBeNull(),
    );
    expect(window.location.href).not.toContain("evil.example.com");
  });

  it("sends an already signed-in visitor straight on", async () => {
    auth.user = { id: "u1" };
    renderAt("/login?redirect=/dashboard");
    expect(await screen.findByText("Dashboard page")).toBeTruthy();
  });

  it("blocks sign-in and warns when auth is not configured", async () => {
    auth.configured = false;
    renderAt();
    expect(
      screen.getByText(/Authentication is not configured/),
    ).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: /^Sign in$/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: /Continue with Google/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("starts Google sign-in without an account type", async () => {
    renderAt("/login?redirect=/dashboard");
    fireEvent.click(screen.getByRole("button", { name: /Continue with Google/ }));
    await waitFor(() =>
      expect(auth.signInWithGoogle).toHaveBeenCalledWith(undefined, "/dashboard"),
    );
  });

  it("shows a Google sign-in error", async () => {
    auth.signInWithGoogle.mockResolvedValue({ error: "Popup closed" });
    renderAt();
    fireEvent.click(screen.getByRole("button", { name: /Continue with Google/ }));
    expect(await screen.findByText("Popup closed")).toBeTruthy();
  });
});

describe("Login page: resetting a password", () => {
  it("sends reset instructions and confirms without revealing the account", async () => {
    renderAt();
    fireEvent.click(screen.getByRole("button", { name: /Forgot password\?/ }));
    expect(screen.getByRole("heading", { name: "Reset password" })).toBeTruthy();
    expect(screen.queryByPlaceholderText("Enter your password")).toBeNull();
    fireEvent.change(email(), { target: { value: " ada@example.com " } });
    submit(/Send reset link/);
    expect(
      await screen.findByText(/if an account exists for it/),
    ).toBeTruthy();
    expect(auth.resetPassword).toHaveBeenCalledWith("ada@example.com");
  });

  it("shows a reset error", async () => {
    auth.resetPassword.mockResolvedValue({ error: "Rate limit exceeded" });
    renderAt("/login?mode=reset");
    fireEvent.change(email(), { target: { value: "ada@example.com" } });
    submit(/Send reset link/);
    expect(await screen.findByText("Rate limit exceeded")).toBeTruthy();
  });

  it("goes back to sign in", () => {
    renderAt("/login?mode=reset");
    fireEvent.click(screen.getByRole("button", { name: /Back to sign in/ }));
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
  });
});

describe("Login page: signing up", () => {
  function fillSignup(country: string, phone: string) {
    fireEvent.change(email(), { target: { value: "new@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    if (country)
      fireEvent.change(
        screen.getByRole("combobox", { name: /country or region/i }),
        { target: { value: country } },
      );
    fireEvent.change(screen.getByRole("textbox", { name: /mobile number/i }), {
      target: { value: phone },
    });
  }

  it("opens straight into sign-up from ?mode=signup", () => {
    renderAt("/login?mode=signup");
    expect(screen.getByRole("heading", { name: "Create account" })).toBeTruthy();
    expect(screen.getByText("Account type")).toBeTruthy();
  });

  it("refuses to sign up without a country", async () => {
    renderAt("/login?mode=signup");
    fillSignup("", "08031234567");
    submit(/^Create account$/);
    expect(
      await screen.findByText("Select your country or region."),
    ).toBeTruthy();
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("refuses an invalid mobile number", async () => {
    renderAt("/login?mode=signup");
    fillSignup("NG", "123");
    submit(/^Create account$/);
    expect(
      await screen.findByText(/Enter a valid mobile number/),
    ).toBeTruthy();
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("creates a client account with the number in international form", async () => {
    renderAt("/login?mode=signup");
    fillSignup("NG", "08031234567");
    submit(/^Create account$/);
    await waitFor(() => expect(auth.signUp).toHaveBeenCalled());
    expect(auth.signUp).toHaveBeenCalledWith(
      "new@example.com",
      "secret123",
      "client",
      { phone: "+2348031234567", country_code: "NG" },
    );
    // Email confirmation needed: back to sign in with a note, password cleared.
    expect(await screen.findByText(/Check your email to confirm/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
    expect((password() as HTMLInputElement).value).toBe("");
  });

  it("creates a worker account and shows the success screen", async () => {
    auth.signUp.mockResolvedValue({ error: null, needsConfirmation: false });
    renderAt("/login?mode=signup");
    fireEvent.click(screen.getByRole("button", { name: /Worker/ }));
    fillSignup("NG", "08031234567");
    submit(/^Create account$/);
    expect(
      await screen.findByText("Account Created Successfully!"),
    ).toBeTruthy();
    expect(auth.signUp.mock.calls[0][2]).toBe("pro_worker");
    expect(screen.getByText("Worker")).toBeTruthy();
  });

  it("shows a sign-up error from the auth layer", async () => {
    auth.signUp.mockResolvedValue({ error: "User already registered" });
    renderAt("/login?mode=signup");
    fillSignup("NG", "08031234567");
    submit(/^Create account$/);
    expect(await screen.findByText("User already registered")).toBeTruthy();
  });

  it("keeps the phone for a Google sign-up and passes the account type", async () => {
    renderAt("/login?mode=signup&redirect=/dashboard");
    fireEvent.click(screen.getByRole("button", { name: /Worker/ }));
    fillSignup("NG", "08031234567");
    fireEvent.click(screen.getByRole("button", { name: /Continue with Google/ }));
    await waitFor(() =>
      expect(auth.signInWithGoogle).toHaveBeenCalledWith(
        "pro_worker",
        "/dashboard",
      ),
    );
    expect(sessionStorage.getItem("frelux_pending_signup_phone")).toBe(
      "+2348031234567",
    );
    expect(sessionStorage.getItem("frelux_pending_signup_country")).toBe("NG");
  });

  it("switches between sign-up and sign-in", () => {
    renderAt();
    fireEvent.click(screen.getByRole("button", { name: /Need an account\?/ }));
    expect(screen.getByRole("heading", { name: "Create account" })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /Already have an account\?/ }),
    );
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
  });
});


describe("Login page: reliability & regression guard rails", () => {
  it("routes a newly created worker directly to /pro-connect/register without a competing home redirect", async () => {
    auth.signUp.mockResolvedValue({ error: null, needsConfirmation: false });
    renderAt("/login?mode=signup");
    fireEvent.click(screen.getByRole("button", { name: /Worker/ }));
    fireEvent.change(email(), { target: { value: "pro@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    fireEvent.change(
      screen.getByRole("combobox", { name: /country or region/i }),
      { target: { value: "NG" } },
    );
    fireEvent.change(screen.getByRole("textbox", { name: /mobile number/i }), {
      target: { value: "08031234567" },
    });
    submit(/^Create account$/);

    await screen.findByText("Account Created Successfully!");
    expect(
      screen.getByRole("link", { name: /Click here if not redirected/i }),
    ).toHaveAttribute("href", "/pro-connect/register");

    expect(
      await screen.findByText("Pro Connect register page", {}, { timeout: 3500 }),
    ).toBeTruthy();
  });

  it("routes a newly created client directly to /onboarding", async () => {
    auth.signUp.mockResolvedValue({ error: null, needsConfirmation: false });
    renderAt("/login?mode=signup");
    fireEvent.change(email(), { target: { value: "client@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    fireEvent.change(
      screen.getByRole("combobox", { name: /country or region/i }),
      { target: { value: "NG" } },
    );
    fireEvent.change(screen.getByRole("textbox", { name: /mobile number/i }), {
      target: { value: "08031234567" },
    });
    submit(/^Create account$/);

    await screen.findByText("Account Created Successfully!");
    expect(
      screen.getByRole("link", { name: /Click here if not redirected/i }),
    ).toHaveAttribute("href", "/onboarding");

    expect(
      await screen.findByText("Onboarding page", {}, { timeout: 3500 }),
    ).toBeTruthy();
  });

  it("a new client who signed up from a marketplace form is sent back to it after onboarding", async () => {
    auth.signUp.mockResolvedValue({ error: null, needsConfirmation: false });
    renderAt("/login?mode=signup&redirect=%2Fmarketplace%2Fpost%2F");
    fireEvent.change(email(), { target: { value: "client@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    fireEvent.change(
      screen.getByRole("combobox", { name: /country or region/i }),
      { target: { value: "NG" } },
    );
    fireEvent.change(screen.getByRole("textbox", { name: /mobile number/i }), {
      target: { value: "08031234567" },
    });
    submit(/^Create account$/);

    await screen.findByText("Account Created Successfully!");
    expect(
      screen.getByRole("link", { name: /Click here if not redirected/i }),
    ).toHaveAttribute(
      "href",
      "/onboarding?next=" + encodeURIComponent("/marketplace/post/"),
    );
  });

  it("validates country and phone before calling Turnstile on signup", async () => {
    renderAt("/login?mode=signup");
    fireEvent.change(email(), { target: { value: "new@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    submit(/^Create account$/);
    expect(
      await screen.findByText("Select your country or region."),
    ).toBeTruthy();
    expect(turnstileGate).not.toHaveBeenCalled();

    fireEvent.change(
      screen.getByRole("combobox", { name: /country or region/i }),
      { target: { value: "NG" } },
    );
    fireEvent.change(screen.getByRole("textbox", { name: /mobile number/i }), {
      target: { value: "123" },
    });
    submit(/^Create account$/);
    expect(
      await screen.findByText(/Enter a valid mobile number/),
    ).toBeTruthy();
    expect(turnstileGate).not.toHaveBeenCalled();
  });

  it("recovers loading state and shows an error when sign-in, sign-up, reset, or Google rejects", async () => {
    auth.signIn.mockRejectedValueOnce(new Error("Sign-in network error"));
    const first = renderAt();
    fireEvent.change(email(), { target: { value: "ada@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    submit(/^Sign in$/);
    expect(await screen.findByText("Sign-in network error")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: /^Sign in$/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);

    auth.signInWithGoogle.mockRejectedValueOnce(new Error("OAuth down"));
    fireEvent.click(
      screen.getByRole("button", { name: /Continue with Google/ }),
    );
    expect(await screen.findByText("OAuth down")).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: /Continue with Google/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    first.unmount();

    auth.signUp.mockRejectedValueOnce(new Error("Sign-up offline"));
    const second = renderAt("/login?mode=signup");
    fireEvent.change(email(), { target: { value: "new@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    fireEvent.change(
      screen.getByRole("combobox", { name: /country or region/i }),
      { target: { value: "NG" } },
    );
    fireEvent.change(screen.getByRole("textbox", { name: /mobile number/i }), {
      target: { value: "08031234567" },
    });
    submit(/^Create account$/);
    expect(await screen.findByText("Sign-up offline")).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: /^Create account$/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    second.unmount();

    auth.resetPassword.mockRejectedValueOnce(new Error("Reset timeout"));
    renderAt("/login?mode=reset");
    fireEvent.change(email(), { target: { value: "ada@example.com" } });
    submit(/Send reset link/);
    expect(await screen.findByText("Reset timeout")).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: /Send reset link/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("handles blocked localStorage and sessionStorage without crashing", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });

    renderAt("/login?mode=signup&redirect=/dashboard");
    fireEvent.change(
      screen.getByRole("combobox", { name: /country or region/i }),
      { target: { value: "NG" } },
    );
    fireEvent.change(screen.getByRole("textbox", { name: /mobile number/i }), {
      target: { value: "08031234567" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Continue with Google/ }),
    );
    await waitFor(() =>
      expect(auth.signInWithGoogle).toHaveBeenCalledWith(
        "client",
        "/dashboard",
      ),
    );
  });

  it("does not trap a signed-in user on stale pending phone storage without a pending account type", async () => {
    sessionStorage.setItem("frelux_pending_signup_phone", "+2348031234567");
    auth.user = { id: "u1" };
    renderAt("/login?redirect=/dashboard");
    expect(await screen.findByText("Dashboard page")).toBeTruthy();
  });

  it("clears verification error when switching modes", async () => {
    turnstileGate.mockResolvedValueOnce({ ok: false, reason: "invalid" });
    renderAt();
    fireEvent.change(email(), { target: { value: "ada@example.com" } });
    fireEvent.change(password(), { target: { value: "secret123" } });
    submit(/^Sign in$/);
    expect(await screen.findByText("Verification failed")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Need an account\?/ }));
    expect(screen.queryByText("Verification failed")).toBeNull();
  });

  it("toggles password visibility and clears remembered email when Remember me is unchecked", async () => {
    localStorage.setItem("frelux_remember_email", "old@example.com");
    renderAt("/login?redirect=/dashboard");
    const pw = password() as HTMLInputElement;
    expect(pw.type).toBe("password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    fireEvent.click(toggle);
    expect(pw.type).toBe("text");
    expect(
      screen
        .getByRole("button", { name: "Hide password" })
        .getAttribute("aria-pressed"),
    ).toBe("true");

    await waitFor(() =>
      expect((email() as HTMLInputElement).value).toBe("old@example.com"),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /remember me/i }));
    fireEvent.change(password(), { target: { value: "secret123" } });
    submit(/^Sign in$/);
    await screen.findByText("Dashboard page");
    expect(localStorage.getItem("frelux_remember_email")).toBeNull();
  });
});
