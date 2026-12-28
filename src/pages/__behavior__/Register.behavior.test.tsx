/**
 * Behavioural tests for the /register sign-up form: what a visitor sees when
 * they leave questions blank, type something invalid, or the account service
 * refuses them. The happy paths live in src/pages/Register.test.tsx; these
 * cover the guard rails around them.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const signUp = vi.fn();
const authState = { configured: true };
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ signUp, configured: authState.configured }),
}));
let turnstileCallbacks: {
  onToken?: (token: string) => void;
  onUnavailable?: (
    reason: "load-failed" | "challenge-error" | "timeout",
  ) => void;
} = {};
vi.mock("@/components/security/TurnstileWidget", () => ({
  TurnstileWidget: (props: typeof turnstileCallbacks) => {
    turnstileCallbacks = props;
    return null;
  },
}));
const gate = vi.fn();
const turnstileState = {
  required: false,
  token: null as string | null,
  attempt: 0,
};
const resetGate = vi.fn();
const setToken = vi.fn((token: string | null) => {
  turnstileState.token = token;
});
vi.mock("@/components/security/useTurnstileGate", () => ({
  useTurnstileGate: () => ({
    gate,
    setToken,
    reset: resetGate,
    token: turnstileState.token,
    attempt: turnstileState.attempt,
    required: turnstileState.required,
    errorMessage: () => "Security check failed. Please try again.",
  }),
}));

import Register from "@/pages/Register";

const field = (id: string) => document.getElementById(id) as HTMLInputElement;
const set = (id: string, value: string) =>
  fireEvent.change(field(id), { target: { value } });
const agree = () => {
  const box = screen.getByRole("checkbox", {
    name: /agree to the FRELUX/i,
  }) as HTMLInputElement;
  if (!box.checked) fireEvent.click(box);
};
const submit = () => {
  agree();
  fireEvent.click(screen.getByRole("button", { name: /Submit Registration/i }));
};

function fillValidNigerian() {
  set("register-fullname", "Emeka Okafor");
  set("register-email", "  Emeka@Example.com ");
  set("register-location", "Ikeja, Lagos");
  set("register-phone", "08023456789");
  set("register-nin", "123 4567 8901");
  set("register-password", "secret123");
  set("register-confirm-password", "secret123");
}

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<p>Login destination</p>} />
        <Route path="/dashboard" element={<p>Dashboard destination</p>} />
        <Route
          path="/pro-connect/register"
          element={<p>Pro Connect destination</p>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.configured = true;
  turnstileState.required = false;
  turnstileState.token = null;
  turnstileState.attempt = 0;
  turnstileCallbacks = {};
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  gate.mockResolvedValue({ ok: true });
  signUp.mockResolvedValue({ error: null, needsConfirmation: false });
  renderRegister();
});

describe("Register form: required questions", () => {
  it("won't register until the Terms and Privacy Policy are accepted", () => {
    const view = renderRegister();
    fireEvent.click(
      view.getAllByRole("button", { name: /Submit Registration/i })[0],
    );
    expect(
      view.getAllByText(/agree to the Terms of Service and Privacy Policy/i)
        .length,
    ).toBeGreaterThan(0);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("lists every missing answer and does not create an account", async () => {
    submit();
    expect(
      await screen.findByText(/fix the highlighted required questions/),
    ).toBeTruthy();
    expect(screen.getByText("Full legal name is required.")).toBeTruthy();
    expect(screen.getByText("Email address is required.")).toBeTruthy();
    expect(
      screen.getByText(/Location \(City, State \/ Region\) is a mandatory/),
    ).toBeTruthy();
    expect(
      screen.getByText(/A valid mobile phone number is required/),
    ).toBeTruthy();
    // A client account carries an identity from the start; a pro worker may
    // register without one and add it later for the badge.
    expect(
      screen.getByText(/A client account needs your 11-digit NIN/),
    ).toBeTruthy();
    expect(screen.getByText("Password is required.")).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
    expect(gate).not.toHaveBeenCalled();
  });

  it("clears a field's error as soon as the visitor fixes it", async () => {
    submit();
    await screen.findByText("Full legal name is required.");
    set("register-fullname", "Emeka Okafor");
    expect(screen.queryByText("Full legal name is required.")).toBeNull();
  });
});

describe("Register form: invalid answers", () => {
  it("rejects a malformed email", async () => {
    fillValidNigerian();
    set("register-email", "emeka@example");
    submit();
    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("counts NIN digits and says how many were typed", async () => {
    fillValidNigerian();
    set("register-nin", "12345");
    submit();
    expect(
      await screen.findByText(/exactly 11 digits \(currently 5 digits\)/),
    ).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("rejects a password shorter than 6 characters", async () => {
    fillValidNigerian();
    set("register-password", "abc");
    set("register-confirm-password", "abc");
    submit();
    expect(
      await screen.findByText("Password must be at least 6 characters."),
    ).toBeTruthy();
  });

  it("rejects passwords that do not match", async () => {
    fillValidNigerian();
    set("register-confirm-password", "secret124");
    submit();
    expect(await screen.findByText("Passwords do not match.")).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("asks for a government ID instead of a NIN outside Nigeria", async () => {
    fillValidNigerian();
    set("register-country", "US");
    expect(field("register-nin")).toBeNull();
    set("register-phone", "+1 415 555 2671");
    submit();
    expect(
      await screen.findByText(
        /A client account needs a government-issued ID number/,
      ),
    ).toBeTruthy();
    set("register-id-number", "P1");
    submit();
    expect(
      await screen.findByText("Enter a valid government ID number."),
    ).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
  });
});

describe("Register form: submitting", () => {
  it("normalises the email and strips spaces from the NIN", async () => {
    fillValidNigerian();
    submit();
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    const [email, password, type, meta] = signUp.mock.calls[0];
    expect(email).toBe("emeka@example.com");
    expect(password).toBe("secret123");
    expect(type).toBe("client");
    expect(meta).toMatchObject({
      phone: "+2348023456789",
      nin_number: "12345678901",
      location: "Ikeja, Lagos",
    });
    // A client is never sent pro-only fields.
    expect(meta).not.toHaveProperty("trade_category");
  });

  it("stops when the bot check fails", async () => {
    gate.mockResolvedValue({ ok: false, reason: "invalid" });
    fillValidNigerian();
    submit();
    expect(
      await screen.findByText("Security check failed. Please try again."),
    ).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("shows the account service's error and keeps the answers", async () => {
    signUp.mockResolvedValue({ error: "User already registered" });
    fillValidNigerian();
    submit();
    expect(await screen.findByText("User already registered")).toBeTruthy();
    expect(field("register-fullname").value).toBe("Emeka Okafor");
    expect(screen.queryByText(/Response Recorded/i)).toBeNull();
  });

  it("shows an unexpected failure instead of hanging", async () => {
    signUp.mockRejectedValue(new Error("Network down"));
    fillValidNigerian();
    submit();
    expect(await screen.findByText("Network down")).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: /Submit Registration/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });
});

describe("Register form: clearing", () => {
  it("erases the answers only after the visitor confirms", () => {
    fillValidNigerian();
    const confirm = vi.fn().mockReturnValue(false);
    window.confirm = confirm;
    fireEvent.click(screen.getByRole("button", { name: /Clear form/i }));
    expect(field("register-fullname").value).toBe("Emeka Okafor");
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: /Clear form/i }));
    expect(field("register-fullname").value).toBe("");
    expect(field("register-email").value).toBe("");
    expect(field("register-password").value).toBe("");
  });
});

describe("Register form: configuration, verification & post-submit routing", () => {
  it("warns and disables submission when authentication is not configured", () => {
    authState.configured = false;
    const view = renderRegister();
    expect(view.getByText(/Authentication is not configured/i)).toBeTruthy();
    const btns = view.getAllByRole("button", { name: /Submit Registration/i });
    expect((btns[btns.length - 1] as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows email confirmation instructions and routes to /login when confirmation is required", async () => {
    signUp.mockResolvedValue({ error: null, needsConfirmation: true });
    fillValidNigerian();
    submit();

    expect(
      await screen.findByText(
        /Check your email \(emeka@example\.com\) to confirm/i,
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Go to Dashboard/i }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Go to Sign In/i }));
    expect(await screen.findByText("Login destination")).toBeTruthy();
  });

  it("sends pro-only fields for workers and routes to /pro-connect/register", async () => {
    fireEvent.click(screen.getByRole("button", { name: /Pro Worker/i }));
    fillValidNigerian();
    set("register-business", "Okafor Build Ltd");
    submit();

    await screen.findByText(/FRELUX Registration Completed/i);
    expect(signUp.mock.calls[0][2]).toBe("pro_worker");
    expect(signUp.mock.calls[0][3]).toMatchObject({
      business_name: "Okafor Build Ltd",
    });
    expect(signUp.mock.calls[0][3]).toHaveProperty("trade_category");

    fireEvent.click(screen.getByRole("button", { name: /Go to Dashboard/i }));
    expect(await screen.findByText("Pro Connect destination")).toBeTruthy();
  });

  it("routes verified client accounts to /dashboard", async () => {
    fillValidNigerian();
    submit();
    await screen.findByText(/FRELUX Registration Completed/i);
    fireEvent.click(screen.getByRole("button", { name: /Go to Dashboard/i }));
    expect(await screen.findByText("Dashboard destination")).toBeTruthy();
  });

  it("shows a Turnstile unavailable alert and clears it once verified", async () => {
    turnstileCallbacks.onUnavailable?.("timeout");
    expect(
      await screen.findByText(/The verification check timed out\./i),
    ).toBeTruthy();
    turnstileCallbacks.onToken?.("solved-token");
    await waitFor(() =>
      expect(
        screen.queryByText(/The verification check timed out\./i),
      ).toBeNull(),
    );
    expect(setToken).toHaveBeenCalledWith("solved-token");
  });

  it("offers Try again, which clears the alert and asks for a fresh challenge", async () => {
    turnstileCallbacks.onUnavailable?.("load-failed");
    fireEvent.click(await screen.findByRole("button", { name: /try again/i }));
    expect(resetGate).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByText(/Verification couldn't load\./i)).toBeNull(),
    );
  });

  it("disables submit when Turnstile is required without a token", () => {
    turnstileState.required = true;
    turnstileState.token = null;
    const view = renderRegister();
    const btns = view.getAllByRole("button", { name: /Submit Registration/i });
    expect((btns[btns.length - 1] as HTMLButtonElement).disabled).toBe(true);
  });

  it("toggles password visibility for both password inputs with aria-pressed", () => {
    const pw = field("register-password");
    const confirm = field("register-confirm-password");
    expect(pw.type).toBe("password");
    expect(confirm.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(pw.type).toBe("text");
    expect(confirm.type).toBe("text");
    expect(
      screen
        .getByRole("button", { name: "Hide password" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
