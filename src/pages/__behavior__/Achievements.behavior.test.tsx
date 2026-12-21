import { beforeEach, describe, expect, it } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S4: the Achievements page as a visitor opens it. Nothing is
// mocked: the page reads the real @/lib/achievements store in localStorage.

import Achievements from "@/pages/Achievements";
import { trackCalculation, trackVisit } from "@/lib/achievements";

const USAGE = "frelux_usage_stats";
const UNLOCKED = "frelux_achievements";

function open() {
  return render(
    <MemoryRouter>
      <Achievements />
    </MemoryRouter>,
  );
}

function card(title: string) {
  return screen.getByText(title).closest("div.rounded-xl") as HTMLElement;
}

describe("Achievements page (behaviour)", () => {
  beforeEach(() => localStorage.clear());

  it("a new visitor sees 0 of 5, every badge locked, and a link to Rewards", () => {
    open();
    expect(screen.getByText("0 / 5 unlocked")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", {
      name: "Achievements unlocked",
    });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "5");
    expect(
      within(card("First Calculation")).getByText("Locked"),
    ).toBeInTheDocument();
    expect(screen.queryByText("DONE")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /View FRELUX Rewards/ }),
    ).toHaveAttribute("href", "/rewards/");
  });

  it("after 5 calculations (one with an AI assistant) three badges are done: 3 / 5 = 60%", () => {
    trackCalculation("paint");
    trackCalculation("tile");
    trackCalculation("cost");
    trackCalculation("pop");
    trackCalculation("ai");
    open();
    expect(screen.getByText("3 / 5 unlocked")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
    for (const t of ["First Calculation", "Getting Started", "AI Pioneer"]) {
      expect(within(card(t)).getByText("DONE")).toBeInTheDocument();
      expect(within(card(t)).getByText("Unlocked")).toBeInTheDocument();
    }
    expect(
      within(card("Project Saver")).getByText("Locked"),
    ).toBeInTheDocument();
    // Stats grid shows the real counts.
    const calcs = screen
      .getAllByText("Calculations")
      .find((el) => el.tagName === "P")!;
    expect(calcs.previousElementSibling).toHaveTextContent("5");
  });

  it("today's visit recorded after the page read the store (layout effect) updates the streak and unlocks On a Roll", () => {
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    localStorage.setItem(
      USAGE,
      JSON.stringify({ lastVisit: yesterday, visitStreak: 2, totalVisits: 2 }),
    );
    open();
    const streak = screen.getByText("Visit Streak").previousElementSibling!;
    expect(streak).toHaveTextContent("2");
    // The layout's effect runs trackVisit() after the page has mounted.
    act(() => {
      trackVisit();
    });
    expect(streak).toHaveTextContent("3");
    expect(within(card("On a Roll")).getByText("DONE")).toBeInTheDocument();
    expect(screen.getByText("1 / 5 unlocked")).toBeInTheDocument();
  });

  it("a badge retired from the list is not counted (no '6 / 5', no 120%)", () => {
    const at = "2026-01-01T00:00:00.000Z";
    localStorage.setItem(
      UNLOCKED,
      JSON.stringify([
        { id: "first_calc", unlockedAt: at },
        { id: "all_rounder", unlockedAt: at },
      ]),
    );
    open();
    expect(screen.getByText("1 / 5 unlocked")).toBeInTheDocument();
    expect(screen.getByText("20%")).toBeInTheDocument();
  });

  it("a damaged saved badge list does not blank the page or break visit tracking", () => {
    localStorage.setItem(UNLOCKED, JSON.stringify({ first_calc: true }));
    expect(() => trackVisit()).not.toThrow();
    open();
    expect(screen.getByText(/\/ 5 unlocked/)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Calculations" }),
    ).toBeInTheDocument();
  });

  it("a change made in another tab is picked up", () => {
    open();
    expect(screen.getByText("0 / 5 unlocked")).toBeInTheDocument();
    localStorage.setItem(
      UNLOCKED,
      JSON.stringify([
        { id: "first_calc", unlockedAt: "2026-01-01T00:00:00Z" },
      ]),
    );
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: UNLOCKED }));
    });
    expect(screen.getByText("1 / 5 unlocked")).toBeInTheDocument();
  });
});
