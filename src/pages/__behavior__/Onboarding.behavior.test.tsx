/**
 * Behavioural tests for onboarding (/onboarding): a newly signed-up person
 * chooses client or pro worker, picks goals and a state, and is saved and
 * routed on. Auth, the profile update and the locations list are mocked; each
 * test checks what the person sees, what is saved and where they land.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const auth: { user: { id: string } | null; loading: boolean } = {
  user: { id: "u1" },
  loading: false,
};
const update = vi.fn();
const eq = vi.fn();
const from = vi.fn();
const fetchLocations = vi.fn();

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/supabase", () => ({
  supabase: { from: (...a: unknown[]) => from(...a) },
}));
vi.mock("@/lib/pro-connect", () => ({
  fetchLocations: (...a: unknown[]) => fetchLocations(...a),
}));

import Onboarding from "@/pages/Onboarding";

function Where() {
  const l = useLocation();
  return <div data-testid="where">{l.pathname + l.search}</div>;
}

function start(entry = "/onboarding") {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const landed = () => screen.findByTestId("where");

describe("Onboarding: what a new user sees", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { id: "u1" };
    auth.loading = false;
    eq.mockResolvedValue({ error: null });
    update.mockReturnValue({ eq });
    from.mockReturnValue({ update });
    fetchLocations.mockResolvedValue([
      { state: "Lagos" },
      { state: "Abuja" },
      { state: "Lagos" },
    ]);
  });

  it("sends a signed-out visitor to log in and come back", async () => {
    auth.user = null;
    start();
    expect((await landed()).textContent).toBe("/login?redirect=/onboarding");
  });

  it("shows nothing while sign-in is still being checked", () => {
    auth.loading = true;
    start();
    expect(screen.queryByText("Welcome to FRELUX")).toBeNull();
  });

  it("starts by asking how the person will use FRELUX", () => {
    start();
    expect(screen.getByRole("heading", { name: "Welcome to FRELUX" })).toBeTruthy();
    expect(screen.getByText("How will you use FRELUX?")).toBeTruthy();
    expect(screen.getByRole("button", { name: /I'm a Client/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /I'm a Pro Worker/ })).toBeTruthy();
  });

  it("a client goes through planning and location, saves and lands home", async () => {
    start();
    click(/I'm a Client/);
    expect(screen.getByText("What are you planning?")).toBeTruthy();
    click(/Cost Estimating/);
    click(/Hiring Professionals/);
    click(/Continue/);
    expect(screen.getByText("Your Location")).toBeTruthy();
    await screen.findByRole("option", { name: "Lagos" });
    fireEvent.change(screen.getByLabelText("State"), { target: { value: "Lagos" } });
    click(/Done/);
    expect((await landed()).textContent).toBe("/");
    expect(from).toHaveBeenCalledWith("profiles");
    expect(update).toHaveBeenCalledWith({
      onboarding_completed: true,
      onboarding_goals: ["estimating", "hiring"],
      onboarding_state: "Lagos",
    });
    expect(eq).toHaveBeenCalledWith("id", "u1");
  });

  it("lists each state once, sorted", async () => {
    start();
    click(/I'm a Client/);
    click(/Continue/);
    await screen.findByRole("option", { name: "Lagos" });
    const names = screen.getAllByRole("option").map((o) => o.textContent);
    expect(names).toEqual(["Select your state", "Abuja", "Lagos"]);
  });

  it("toggling a goal twice leaves it unselected", async () => {
    start();
    click(/I'm a Client/);
    click(/Painting & Finishing/);
    click(/Painting & Finishing/);
    click(/Continue/);
    click(/Skip for now/);
    await landed();
    expect(update.mock.calls[0][0].onboarding_goals).toEqual([]);
  });

  it("Skip for now still marks onboarding done with no state", async () => {
    start();
    click(/I'm a Client/);
    click(/Continue/);
    click(/Skip for now/);
    expect((await landed()).textContent).toBe("/");
    expect(update.mock.calls[0][0]).toMatchObject({
      onboarding_completed: true,
      onboarding_state: null,
    });
  });

  it("Back returns to the earlier step with choices kept", () => {
    start();
    click(/I'm a Client/);
    click(/Building & Construction/);
    click(/Continue/);
    click("Back");
    expect(screen.getByText("What are you planning?")).toBeTruthy();
    click("Back");
    expect(screen.getByText("How will you use FRELUX?")).toBeTruthy();
  });

  it("a pro worker sees service wording, the verification steps, and goes to registration", async () => {
    start();
    click(/I'm a Pro Worker/);
    expect(screen.getByText("What services do you offer?")).toBeTruthy();
    click(/Painting & Finishing/);
    click(/Continue/);
    expect(screen.getByText(/Where do you operate/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Skip for now/ })).toBeNull();
    click(/Continue/);
    expect(screen.getByText("Verification Process")).toBeTruthy();
    expect(screen.getByText("Contact Verification")).toBeTruthy();
    expect(screen.getByText("Identity Verification")).toBeTruthy();
    expect(screen.getByText("FRELUX Pro Level")).toBeTruthy();
    click(/Continue to Profile Setup/);
    expect((await landed()).textContent).toBe("/pro-connect/register");
    expect(update.mock.calls[0][0]).toMatchObject({
      account_type: "pro_worker",
      onboarding_goals: ["painting"],
    });
  });

  it("a client is never saved as a pro worker", async () => {
    start();
    click(/I'm a Client/);
    click(/Continue/);
    click(/Done/);
    await landed();
    expect(update.mock.calls[0][0]).not.toHaveProperty("account_type");
  });

  it("still lets the person finish when the state list fails to load", async () => {
    fetchLocations.mockRejectedValue(new Error("offline"));
    start();
    click(/I'm a Client/);
    click(/Continue/);
    await waitFor(() => expect(fetchLocations).toHaveBeenCalled());
    expect(screen.getAllByRole("option")).toHaveLength(1);
    click(/Done/);
    expect((await landed()).textContent).toBe("/");
  });

  it("tells the person when their choices could not be saved, and lets them retry", async () => {
    eq.mockResolvedValueOnce({ error: { message: "permission denied" } });
    start();
    click(/I'm a Client/);
    click(/Continue/);
    click(/Done/);
    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't save your choices/);
    expect(screen.queryByTestId("where")).toBeNull();
    expect((screen.getByRole("button", { name: /Done/ }) as HTMLButtonElement).disabled).toBe(false);
    click(/Done/);
    expect((await landed()).textContent).toBe("/");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("treats a save that throws as a failure too", async () => {
    eq.mockRejectedValueOnce(new Error("offline"));
    start();
    click(/I'm a Pro Worker/);
    click(/Continue/);
    click(/Continue/);
    click(/Continue to Profile Setup/);
    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't save your choices/);
    expect(screen.queryByTestId("where")).toBeNull();
  });
  it("returns a new client to the marketplace form they clicked, not the homepage", async () => {
    start("/onboarding?next=%2Fmarketplace%2Fpost%2F");
    click(/I'm a Client/);
    click(/Continue/);
    click(/Skip for now/);
    expect((await landed()).textContent).toBe("/marketplace/post/");
  });

  it("keeps the query string of the place they were going", async () => {
    start("/onboarding?next=" + encodeURIComponent("/marketplace/products/new?kind=shop"));
    click(/I'm a Client/);
    click(/Continue/);
    await screen.findByRole("option", { name: "Lagos" });
    click(/Done/);
    expect((await landed()).textContent).toBe("/marketplace/products/new?kind=shop");
  });

  it.each([
    ["an outside site", "https://evil.example/phish"],
    ["a protocol-relative link", "//evil.example"],
    ["onboarding itself", "/onboarding"],
    ["a non-path value", "javascript:alert(1)"],
  ])("refuses %s as a destination and lands home", async (_label, next) => {
    start("/onboarding?next=" + encodeURIComponent(next));
    click(/I'm a Client/);
    click(/Continue/);
    click(/Skip for now/);
    expect((await landed()).textContent).toBe("/");
  });

  it("a signed-out visitor keeps the destination through sign-in", async () => {
    auth.user = null;
    start("/onboarding?next=%2Fmarketplace%2Fpost%2F");
    expect((await landed()).textContent).toBe(
      "/login?redirect=" + encodeURIComponent("/onboarding?next=" + encodeURIComponent("/marketplace/post/")),
    );
  });

  it("a pro worker still goes to registration even with a destination", async () => {
    start("/onboarding?next=%2Fmarketplace%2Fpost%2F");
    click(/I'm a Pro Worker/);
    click(/^Continue/);
    click(/^Continue/);
    click(/Continue to Profile Setup/);
    expect((await landed()).textContent).toBe("/pro-connect/register");
  });
});
