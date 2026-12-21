/**
 * Plan Studio: adding windows to a room, as a visitor does it (2026-12-21).
 *
 * Owner report: "it doesn't add windows to rooms". Two causes, both seen on
 * the real page: the room's counted windows (a new room's 1, or "Windows 3"
 * typed in) were priced but never drawn, and a window placed on a full wall
 * went in at 0 mm on top of the one already there, so nothing new showed.
 * NG market; a new room is 3.6 m × 3.0 m, the NG window 1200 mm wide.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "../PlanStudio";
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

const typeCount = (label: "Doors" | "Windows", value: string) => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

/** Counted (not yet placed) openings drawn on the board, by category. */
const countedOnBoard = (category: string) =>
  document.querySelectorAll(
    `[data-counted-opening][data-category="${category}"]`,
  ).length;

/** Placed windows on the board, by wall. */
const placedWindowsOn = (wall: string) =>
  screen.queryAllByRole("button", {
    name: new RegExp(`^Windows on the ${wall} wall of`),
  }).length;

/** The At mm field of every placed opening, in list order. */
const offsets = () =>
  screen
    .queryAllByLabelText(/^At mm of /)
    .map((input) => Number((input as HTMLInputElement).value));

const chooseNew = (category: string, wall: string) => {
  fireEvent.change(screen.getByLabelText("New opening type"), {
    target: { value: category },
  });
  fireEvent.change(screen.getByLabelText("New opening wall"), {
    target: { value: wall },
  });
};
const place = () =>
  fireEvent.click(screen.getByRole("button", { name: "Place opening" }));

beforeEach(() => window.localStorage.clear());

describe("Plan Studio: windows on a room", () => {
  it("a new room draws the 1 door and 1 window it is priced on", () => {
    renderStudio();
    addRoom();
    expect((screen.getByLabelText("Windows") as HTMLInputElement).value).toBe(
      "1",
    );
    // Regression: the board drew nothing until an opening was placed.
    expect(countedOnBoard("window")).toBe(1);
    expect(countedOnBoard("internal_door")).toBe(1);
  });

  it("typing Windows 3 draws three windows; typing 0 takes them off", () => {
    renderStudio();
    addRoom();
    typeCount("Windows", "3");
    expect(countedOnBoard("window")).toBe(3);
    typeCount("Windows", "0");
    expect(countedOnBoard("window")).toBe(0);
    expect(countedOnBoard("internal_door")).toBe(1);
  });

  it("placing a window carries the counted ones onto the walls where they were drawn", () => {
    renderStudio();
    addRoom();
    typeCount("Windows", "2");
    chooseNew("window", "east");
    place();
    // Counted window 1 and 2 at 0 and 1200 mm on the north wall, then the
    // new one on the east wall; nothing is drawn as counted any more.
    expect(placedWindowsOn("north")).toBe(2);
    expect(placedWindowsOn("east")).toBe(1);
    expect(countedOnBoard("window")).toBe(0);
    expect(
      screen.getByText(/4 placed openings: 3 windows, 1 doors/),
    ).toBeTruthy();
  });

  it("a fourth window on a full north wall goes on the east wall and says so", () => {
    renderStudio();
    addRoom();
    typeCount("Doors", "0");
    typeCount("Windows", "0");
    chooseNew("window", "north");
    place();
    place();
    place();
    // 3 × 1200 mm fills the 3600 mm north wall: 0, 1200, 2400.
    expect(offsets()).toEqual([0, 1200, 2400]);
    place();
    // Regression: the fourth went in at 0 mm on the north wall, under the first.
    expect(placedWindowsOn("north")).toBe(3);
    expect(placedWindowsOn("east")).toBe(1);
    expect(screen.getByRole("status").textContent).toMatch(
      /north wall of .* is full, so the window went on the east wall/,
    );
  });

  it("when every wall is full the window is refused with a message, not stacked", () => {
    renderStudio();
    addRoom();
    typeCount("Doors", "0");
    typeCount("Windows", "0");
    chooseNew("window", "north");
    // 3 + 2 + 3 + 2 = 10 windows of 1200 mm fit round a 3.6 × 3.0 m room.
    for (let i = 0; i < 10; i += 1) place();
    expect(offsets()).toHaveLength(10);
    place();
    expect(offsets()).toHaveLength(10);
    expect(screen.getByRole("status").textContent).toMatch(
      /No wall of .* has a 1200 mm gap left for another window/,
    );
  });

  it("'north centre' twice puts the second window beside the first, not on it", () => {
    renderStudio();
    addRoom();
    typeCount("Doors", "0");
    typeCount("Windows", "0");
    fireEvent.change(screen.getByLabelText("New opening type"), {
      target: { value: "window" },
    });
    fireEvent.click(screen.getByRole("button", { name: "north centre" }));
    // Centred: (3600 − 1200) / 2 = 1200.
    expect(offsets()).toEqual([1200]);
    fireEvent.click(screen.getByRole("button", { name: "north centre" }));
    expect(offsets()).toEqual([1200, 0]);
    expect(screen.getByRole("status").textContent).toMatch(
      /spot on the north wall is taken, so the window went in the first gap, at 0 mm/,
    );
  });

  it("a standard-size chip adds a visible window too", () => {
    renderStudio();
    addRoom();
    typeCount("Doors", "0");
    typeCount("Windows", "0");
    fireEvent.change(screen.getByLabelText("New opening wall"), {
      target: { value: "west" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /^Toilet window 600 × 600/ }),
    );
    expect(placedWindowsOn("west")).toBe(1);
    expect(
      Number((screen.getByLabelText(/^W mm of /) as HTMLInputElement).value),
    ).toBe(600);
  });
});
