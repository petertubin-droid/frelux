/**
 * Typing a room name in Plan Studio (2026-12-25).
 *
 * The name box now shows each letter from its own copy and hands the plan the
 * change as a transition, so the studio redraws behind the keyboard instead of
 * in front of it. These cases drive the box letter by letter and read back the
 * box, the board and undo, the way a person would.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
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
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
const nameBox = () => screen.getByLabelText("Room name") as HTMLInputElement;
const onBoard = (name: string) =>
  screen.queryByRole("button", { name: `Select ${name}` });

beforeEach(() => window.localStorage.clear());

describe("typing a room name", () => {
  it("shows every letter, names the room on the board, and undoes in one step", () => {
    // Letters join one undo step when they land within COMMIT_COALESCE_MS of
    // each other on the clock. Hold the clock still while typing, so a busy
    // machine drawing slowly between letters does not split "Study" in two.
    const clock = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    renderStudio();
    addRoom();
    let typed = "";
    for (const letter of "Study") {
      typed += letter;
      fireEvent.change(nameBox(), { target: { value: typed } });
      expect(nameBox().value).toBe(typed);
    }
    expect(onBoard("Study")).not.toBeNull();
    clock.mockRestore();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(nameBox().value).toBe("Room 1");
    expect(onBoard("Room 1")).not.toBeNull();
    expect(onBoard("Study")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(nameBox().value).toBe("Study");
  });

  it("gives each room its own name box", () => {
    renderStudio();
    addRoom();
    fireEvent.change(nameBox(), { target: { value: "Kitchen" } });
    addRoom();
    expect(nameBox().value).toBe("Room 2");
    fireEvent.change(nameBox(), { target: { value: "Store" } });
    fireEvent.click(onBoard("Kitchen")!);
    expect(nameBox().value).toBe("Kitchen");
    expect(onBoard("Store")).not.toBeNull();
  });
});

describe("adding and undoing rooms quickly", () => {
  const roomsOnBoard = () =>
    screen.queryAllByRole("button", { name: /^Select Room \d+$/ }).length;

  it("adds two rooms for two presses made before the first is drawn", () => {
    renderStudio();
    const button = screen.getByRole("button", { name: /^Add room$/ });
    // Both presses land in one batch, before the studio draws again.
    act(() => {
      button.click();
      button.click();
    });
    expect(roomsOnBoard()).toBe(2);
    // The second room is the one chosen, and each press is its own undo.
    expect(nameBox().value).toBe("Room 2");
    fireEvent.click(screen.getByRole("button", { name: "Undo add room" }));
    expect(roomsOnBoard()).toBe(1);
  });

  it("steps back once per Undo press, even when pressed together", () => {
    renderStudio();
    addRoom();
    addRoom();
    addRoom();
    const history = screen.getByRole("group", { name: "History" });
    const undo = within(history).getByRole("button", { name: /^Undo/ });
    act(() => {
      undo.click();
      undo.click();
    });
    expect(roomsOnBoard()).toBe(1);
    fireEvent.click(within(history).getByRole("button", { name: /^Redo/ }));
    expect(roomsOnBoard()).toBe(2);
  });
});
