import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";

// Admin sign-in page, both at /admin/login and rendered in place by
// RequireAdmin on a deep admin link. Auth is an in-memory stand-in whose
// state changes re-render the page the way the real provider does.

const h = vi.hoisted(() => ({
  state: { user: null as null | { id: string; email: string }, isAdmin: false, configured: true, loading: false },
  listeners: new Set<() => void>(),
  signIn: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
}));

function setAuth(patch: Partial<typeof h.state>) {
  Object.assign(h.state, patch);
  h.listeners.forEach((l) => l());
}

vi.mock("@/lib/auth", () => ({
  useAuth: () => {
    const [, force] = useState(0);
    useEffect(() => {
      const l = () => force((n) => n + 1);
      h.listeners.add(l);
      return () => {
        h.listeners.delete(l);
      };
    }, []);
    return { ...h.state, signIn: h.signIn, signInWithGoogle: h.signInWithGoogle, signOut: h.signOut };
  },
}));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { signUp: h.signUp } } }));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));
vi.mock("@/components/brand/Logo", () => ({ default: () => <div>FRELUX</div> }));

import AdminLogin from "@/pages/admin/AdminLogin";

function Where() {
  const loc = useLocation();
  return <div data-testid="where">{loc.pathname}</div>;
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/users" element={h.state.user && h.state.isAdmin ? <Where /> : <AdminLogin />} />
        <Route path="/admin/*" element={<Where />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");
const submit = () => screen.getByRole("button", { name: /^(Sign in|Create account|Please wait\.\.\.)$/ });

beforeEach(() => {
  h.state.user = null;
  h.state.isAdmin = false;
  h.state.configured = true;
  h.state.loading = false;
  h.listeners.clear();
  h.signIn.mockReset();
  h.signInWithGoogle.mockReset().mockResolvedValue({ error: null });
  h.signOut.mockReset();
  h.signUp.mockReset();
  h.signIn.mockImplementation(async () => {
    setAuth({ user: { id: "u1", email: "ada@frelux.com" }, isAdmin: true });
    return { error: null, isAdmin: true };
  });
});

describe("Admin sign in", () => {
  it("names empty and malformed fields, focuses the first, and sends nothing", async () => {
    const user = userEvent.setup();
    renderAt("/admin/login");
    await user.click(submit());
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(email()).toHaveAttribute("aria-invalid", "true");
    expect(email()).toHaveFocus();

    await user.type(email(), "ada@frelux");
    expect(screen.queryByText("Enter your email address.")).not.toBeInTheDocument();
    await user.click(submit());
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(h.signIn).not.toHaveBeenCalled();
  });

  it("signs an admin in once with the trimmed email and opens the console", async () => {
    let finish: (v: unknown) => void = () => {};
    h.signIn.mockImplementation(
      () =>
        new Promise((r) => {
          finish = () => {
            setAuth({ user: { id: "u1", email: "ada@frelux.com" }, isAdmin: true });
            r({ error: null, isAdmin: true });
          };
        }),
    );
    const user = userEvent.setup();
    renderAt("/admin/login");
    await user.type(email(), "  ada@frelux.com ");
    await user.type(password(), "secret123");
    await user.click(submit());
    await user.click(submit());
    expect(h.signIn).toHaveBeenCalledTimes(1);
    expect(h.signIn).toHaveBeenCalledWith("ada@frelux.com", "secret123");
    finish(null);
    expect(await screen.findByTestId("where")).toHaveTextContent("/admin/");
  });

  it("honours a safe ?redirect inside the console and refuses one outside it", async () => {
    const user = userEvent.setup();
    renderAt("/admin/login?redirect=%2Fadmin%2Fmarketplace");
    await user.type(email(), "ada@frelux.com");
    await user.type(password(), "secret123");
    await user.click(submit());
    expect(await screen.findByTestId("where")).toHaveTextContent("/admin/marketplace");
  });

  it("does not follow a redirect that leaves the console", async () => {
    const user = userEvent.setup();
    renderAt("/admin/login?redirect=%2F%2Fevil.example%2Fadmin");
    await user.type(email(), "ada@frelux.com");
    await user.type(password(), "secret123");
    await user.click(submit());
    expect(await screen.findByTestId("where")).toHaveTextContent(/^\/admin\/$/);
  });

  it("sends Google sign-in back to the admin page the admin asked for, not /dashboard", async () => {
    const user = userEvent.setup();
    renderAt("/admin/users");
    await user.click(screen.getByRole("button", { name: /Continue with Google/ }));
    expect(h.signInWithGoogle).toHaveBeenCalledWith(undefined, "/admin/users");
  });

  it("says a non-admin account has no access and clears the password", async () => {
    h.signIn.mockImplementation(async () => {
      setAuth({ user: { id: "u2", email: "bob@example.com" }, isAdmin: false });
      return { error: null, isAdmin: false };
    });
    const user = userEvent.setup();
    renderAt("/admin/login");
    await user.type(email(), "bob@example.com");
    await user.type(password(), "secret123");
    await user.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent("doesn't have admin access");
    expect(password()).toHaveValue("");
  });

  it("tells someone already signed in without admin access, and lets them sign out", async () => {
    h.state.user = { id: "u2", email: "bob@example.com" };
    const user = userEvent.setup();
    renderAt("/admin/login");
    expect(screen.getByRole("status")).toHaveTextContent("You are signed in as bob@example.com");
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(h.signOut).toHaveBeenCalledTimes(1);
  });

  it("recovers when the sign-in service cannot be reached", async () => {
    h.signIn.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    renderAt("/admin/login");
    await user.type(email(), "ada@frelux.com");
    await user.type(password(), "secret123");
    await user.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent("could not reach the sign-in service");
    expect(submit()).toHaveTextContent("Sign in");
    expect(submit()).toBeEnabled();
    await user.click(submit());
    expect(await screen.findByTestId("where")).toHaveTextContent("/admin/");
  });

  it("shows the service's error for a wrong password", async () => {
    h.signIn.mockResolvedValueOnce({ error: "Invalid login credentials", isAdmin: false });
    const user = userEvent.setup();
    renderAt("/admin/login");
    await user.type(email(), "ada@frelux.com");
    await user.type(password(), "wrong-pass");
    await user.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid login credentials");
  });
});

describe("Admin sign up", () => {
  async function openSignUp() {
    const user = userEvent.setup();
    renderAt("/admin/login");
    await user.click(screen.getByRole("button", { name: /Need an account/ }));
    return user;
  }

  it("refuses a password under 6 characters without calling the service", async () => {
    const user = await openSignUp();
    await user.type(email(), "new@frelux.com");
    await user.type(password(), "abc");
    await user.click(submit());
    expect(screen.getByText("Use at least 6 characters.")).toBeInTheDocument();
    expect(h.signUp).not.toHaveBeenCalled();
  });

  it("asks a new account to confirm its email when no session comes back", async () => {
    h.signUp.mockResolvedValue({ data: { user: { id: "n1", identities: [{ id: "i" }] }, session: null }, error: null });
    const user = await openSignUp();
    await user.type(email(), " new@frelux.com ");
    await user.type(password(), "secret123");
    await user.click(submit());
    expect(h.signUp).toHaveBeenCalledWith({ email: "new@frelux.com", password: "secret123" });
    expect(await screen.findByText("Account created")).toBeInTheDocument();
    expect(screen.getByText(/confirm your email before signing in/)).toBeInTheDocument();
  });

  it("says the email is already registered instead of claiming a new account", async () => {
    h.signUp.mockResolvedValue({ data: { user: { id: "x", identities: [] }, session: null }, error: null });
    const user = await openSignUp();
    await user.type(email(), "ada@frelux.com");
    await user.type(password(), "secret123");
    await user.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent("already exists");
    expect(screen.queryByText("Account created")).not.toBeInTheDocument();
  });

  it("recovers when sign-up throws", async () => {
    h.signUp.mockRejectedValue(new TypeError("Failed to fetch"));
    const user = await openSignUp();
    await user.type(email(), "new@frelux.com");
    await user.type(password(), "secret123");
    await user.click(submit());
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("could not reach"));
    expect(submit()).toHaveTextContent("Create account");
  });
});
