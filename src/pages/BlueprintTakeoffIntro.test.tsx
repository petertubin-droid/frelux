import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Signed out: the intro is what a visitor without a session sees.
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

import BlueprintTakeoffIntro from "@/pages/BlueprintTakeoffIntro";

function renderIntro() {
  return render(
    <MemoryRouter initialEntries={["/blueprint-takeoff"]}>
      <BlueprintTakeoffIntro />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // The SEO hook reads window.location, so pin it to the page under test.
  window.history.pushState({}, "", "/blueprint-takeoff/");
});

describe("BlueprintTakeoffIntro (signed-out /blueprint-takeoff)", () => {
  it("keeps the tool's search title instead of the login page's", async () => {
    renderIntro();
    await waitFor(() =>
      expect(document.title).toMatch(/Quantity Takeoff Software/),
    );
    expect(document.title).not.toMatch(/Sign In/);
  });

  it("offers sign-in that returns to the takeoff page, and registration", () => {
    renderIntro();
    expect(
      screen.getByRole("link", { name: "Sign in" }).getAttribute("href"),
    ).toBe("/login?redirect=%2Fblueprint-takeoff%2F");
    expect(
      screen
        .getByRole("link", { name: "Create a free account" })
        .getAttribute("href"),
    ).toBe("/register");
  });

  it("describes the four steps of a takeoff", () => {
    renderIntro();
    for (const step of [
      "Open a plan",
      "Calibrate the scale",
      "Measure and count",
      "Export and compare",
    ]) {
      expect(screen.getByRole("heading", { name: step })).toBeTruthy();
    }
  });
});
