/**
 * The gate that holds an unfinished registration on the completion page.
 *
 * An OAuth account exists before it can be asked for a phone number and a
 * country, so the profile is written with registration_completed = false. These
 * tests are what keeps that flag meaning something: every route is replaced by
 * the completion page, and the ways out of a wrong account stay open.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const navigate = vi.fn();
const authState: {
  user: { id: string } | null;
  profile: Record<string, unknown> | null;
  loading: boolean;
} = { user: null, profile: null, loading: false };

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    user: authState.user,
    profile: authState.profile,
    loading: authState.loading,
  }),
}));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => navigate };
});

import RegistrationGate from "./RegistrationGate";
import { shouldHoldForCompletion } from "@/lib/registration/completion";

const unfinished = { registration_completed: false };
const finished = { registration_completed: true };

describe("shouldHoldForCompletion", () => {
  it("holds an unfinished account on every page that is not the way out", () => {
    expect(shouldHoldForCompletion("/dashboard", unfinished)).toBe(true);
    expect(shouldHoldForCompletion("/plan-studio", unfinished)).toBe(true);
    expect(shouldHoldForCompletion("/pricing?plan=pro", unfinished)).toBe(true);
  });

  it("leaves the completion page and the auth pages reachable", () => {
    for (const path of [
      "/complete-registration",
      "/login",
      "/register",
      "/logout",
      "/forgot-password",
      "/reset-password",
      "/admin-login",
    ]) {
      expect(shouldHoldForCompletion(path, unfinished), path).toBe(false);
    }
  });

  it("never holds a finished account, a missing profile, or an old row", () => {
    expect(shouldHoldForCompletion("/dashboard", finished)).toBe(false);
    expect(shouldHoldForCompletion("/dashboard", null)).toBe(false);
    expect(shouldHoldForCompletion("/dashboard", {})).toBe(false);
  });
});

describe("RegistrationGate", () => {
  beforeEach(() => {
    navigate.mockReset();
    authState.user = { id: "u1" };
    authState.profile = unfinished;
    authState.loading = false;
  });

  it("sends an unfinished account to the completion page, remembering where it was going", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard?tab=projects"]}>
        <RegistrationGate />
      </MemoryRouter>,
    );
    expect(navigate).toHaveBeenCalledWith(
      "/complete-registration?next=%2Fdashboard%3Ftab%3Dprojects",
      { replace: true },
    );
  });

  it("stays out of the way of a finished account", () => {
    authState.profile = finished;
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <RegistrationGate />
      </MemoryRouter>,
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it("does nothing for a visitor who is not signed in", () => {
    authState.user = null;
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <RegistrationGate />
      </MemoryRouter>,
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it("does nothing while the profile is still loading", () => {
    authState.loading = true;
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <RegistrationGate />
      </MemoryRouter>,
    );
    expect(navigate).not.toHaveBeenCalled();
  });
});
