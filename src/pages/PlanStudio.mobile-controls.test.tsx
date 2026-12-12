/**
 * The studio with a thumb: choosing a room and adding a window to it.
 *
 * The complaint was that the drawer could not be used on a phone. Two causes
 * were real: a full-screen cookie scrim that ate every tap (fixed and pinned in
 * CookieBanner.test.tsx), and a board so short that a room in a 14 room plan is a
 * few millimetres of glass, so a room could not be chosen at all. These tests
 * cover the second: a room can be chosen by name, and its openings reached.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  }),
}));

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const addRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
const roomChips = () =>
  screen.getByRole("group", { name: "Rooms on this floor" });

describe("plan studio with a thumb", () => {
  beforeEach(() => window.localStorage.clear());

  it("lists every room on the floor as a chip that can be tapped", () => {
    renderStudio();
    addRoom();
    addRoom();
    const chips = within(roomChips()).getAllByRole("button");
    expect(chips.length).toBe(2);
    // Every chip is a real button with a pressed state, not a decorative label.
    for (const chip of chips)
      expect(chip.getAttribute("aria-pressed")).toMatch(/true|false/);
  });

  it("chooses the room whose chip is tapped, and shows its panel", () => {
    renderStudio();
    addRoom();
    addRoom();
    const older = within(roomChips()).getAllByRole("button")[0];
    fireEvent.click(older);
    expect(older.getAttribute("aria-pressed")).toBe("true");
    // The panel for a chosen room is where size and openings live.
    expect(screen.getByLabelText(/Width \(/)).toBeDefined();
    expect(screen.getByText(/Standard sizes on the .* wall/i)).toBeDefined();
  });

  it("adds a door to the chosen room with one tap", () => {
    renderStudio();
    addRoom();
    fireEvent.click(within(roomChips()).getAllByRole("button")[0]);
    expect(
      screen.queryAllByLabelText(/^Remove .* on the .* wall$/).length,
    ).toBe(0);

    const palette = screen.getByText(/Standard sizes on the .* wall/i)
      .parentElement as HTMLElement;
    const countBefore = screen.queryAllByLabelText(
      /^Remove .* on the .* wall$/,
    ).length;
    fireEvent.click(within(palette).getAllByRole("button")[0]);

    // The room may already carry openings seeded from its use (a bedroom gets a
    // door and a window), so the assertion is that one more was placed.
    const countAfter = screen.queryAllByLabelText(
      /^Remove .* on the .* wall$/,
    ).length;
    // A room with no placed openings is seeded from its use when the first one
    // is added, so the jump can be more than one. What matters is that the tap
    // placed an opening and the panel lists it.
    expect(countAfter).toBeGreaterThan(countBefore);
    expect(screen.getByText(/placed openings/i)).toBeDefined();
  });
});
