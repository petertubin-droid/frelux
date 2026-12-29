/**
 * Outdoor spaces, the plan's size and the board's size (2026-12-13).
 *
 * A plan is not only rooms: a sit-out, a balcony, a veranda, a terrace and a
 * porch are what a house is entered through and sits outside of, so they are
 * added in one press and then edited like anything else. The board is the
 * window onto the plan, so it has sizes, and the plan itself can be scaled when
 * the plot or the brief changes. These tests drive the page the way a visitor
 * does and read the drawing, not the internals.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import {
  OUTDOOR_SPACE_SIZE_M,
  OUTDOOR_SPACE_TYPES,
} from "@/lib/plans/preset-document";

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

const field = (label: RegExp | string) =>
  screen.getByLabelText(label) as HTMLInputElement;
const addRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
const addOutdoor = (label: string) =>
  fireEvent.click(screen.getByRole("button", { name: `Add a ${label}` }));
const planSize = () => screen.getByTestId("plan-size").textContent ?? "";
const board = () => document.querySelector("[data-board-size]") as HTMLElement;
const rooms = () => Array.from(document.querySelectorAll("[data-room-id]"));
const roomIds = () =>
  rooms().map((element) => element.getAttribute("data-room-id") ?? "");
// Rooms are drawn largest first, so the room just added is found by the id it
// did not have a moment ago, not by where it lands in the drawing.
const rectOfNewRoom = (before: string[]) => {
  const added = rooms().find(
    (element) => !before.includes(element.getAttribute("data-room-id") ?? ""),
  );
  return (added as Element).querySelector("rect") as SVGRectElement;
};
const lastRoomRect = () => rooms()[0].querySelector("rect") as SVGRectElement;

beforeEach(() => window.localStorage.clear());

describe("adding the spaces outside the walls", () => {
  it("adds a sit-out in one press, open to the air", () => {
    renderStudio();
    addOutdoor("sit-out");

    // It is chosen, named for what it is, and sized for what it is.
    expect(field("Room name").value).toBe("Sit-out");
    expect((field("Room use") as unknown as HTMLSelectElement).value).toBe(
      "sitout",
    );
    const size = OUTDOOR_SPACE_SIZE_M.sitout;
    expect(screen.getByLabelText("Drawn size").textContent).toBe(
      `${size.w.toFixed(2)} m × ${size.h.toFixed(2)} m · ${(size.w * size.h).toFixed(2)} m²`,
    );

    // An open space starts with no doors and no windows to fill in.
    expect(screen.queryAllByLabelText(/^At mm of /)).toHaveLength(0);

    // It is in the drawer's list and on the drawing.
    const drawer = screen.getByRole("group", { name: "Rooms on this floor" });
    expect(
      within(drawer).getByRole("button", { name: "Sit-out" }),
    ).toBeTruthy();
    expect(rooms()).toHaveLength(1);
  });

  it("adds a balcony, veranda, terrace and porch at their own sizes", () => {
    renderStudio();
    for (const type of OUTDOOR_SPACE_TYPES) {
      const before = roomIds();
      const label = type === "sitout" ? "sit-out" : type;
      addOutdoor(label);
      expect(rooms()).toHaveLength(before.length + 1);
      const size = OUTDOOR_SPACE_SIZE_M[type];
      const rect = rectOfNewRoom(before);
      expect(Number(rect.getAttribute("width"))).toBe(size.w);
      expect(Number(rect.getAttribute("height"))).toBe(size.h);
      expect((field("Room use") as unknown as HTMLSelectElement).value).toBe(
        type,
      );
    }
  });

  it("edits an outdoor space like any other room", () => {
    renderStudio();
    addOutdoor("sit-out");

    fireEvent.change(field(/^Width \(/), { target: { value: "4.2" } });
    fireEvent.change(field(/^Depth \(/), { target: { value: "1.8" } });
    fireEvent.change(field("Room name"), { target: { value: "Side sit-out" } });

    const rect = lastRoomRect();
    expect(Number(rect.getAttribute("width"))).toBe(4.2);
    expect(Number(rect.getAttribute("height"))).toBe(1.8);
    expect(field("Room name").value).toBe("Side sit-out");

    // And it can take an opening, because a sit-out is entered from a room.
    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    expect(screen.getAllByLabelText(/^At mm of /).length).toBeGreaterThan(0);
  });
});

describe("the plan's size", () => {
  it("shows the footprint and resizes the whole floor from it", () => {
    renderStudio();
    addRoom();
    expect(planSize()).toBe("3.60 m × 3.00 m");

    fireEvent.click(
      screen.getByRole("button", { name: "Make the plan 10% larger" }),
    );
    // 3.6 × 1.1 = 3.96 m, drawn to the 50 mm grid.
    expect(planSize()).toBe("3.95 m × 3.30 m");
    expect(Number(field(/^Width \(/).value)).toBe(3.95);

    fireEvent.click(
      screen.getByRole("button", { name: "Make the plan 10% smaller" }),
    );
    expect(planSize()).toBe("3.55 m × 2.95 m");
  });

  it("resizes every room on the floor and nothing else, in one undo", () => {
    renderStudio();
    addRoom();
    addRoom();
    const before = planSize();

    fireEvent.click(
      screen.getByRole("button", { name: "Make the plan 10% larger" }),
    );
    expect(planSize()).not.toBe(before);
    expect(rooms()).toHaveLength(2);

    const history = screen.getByRole("group", { name: "History" });
    fireEvent.click(within(history).getByRole("button", { name: /^Undo/ }));
    expect(planSize()).toBe(before);
  });
});

describe("the board", () => {
  it("can be made taller and the choice is remembered", () => {
    renderStudio();
    expect(board().dataset.boardSize).toBe("standard");

    fireEvent.click(screen.getByRole("button", { name: "Tall board" }));
    expect(board().dataset.boardSize).toBe("tall");
    expect(window.localStorage.getItem("frelux.plan-board-size")).toBe("tall");

    fireEvent.click(screen.getByRole("button", { name: "Compact board" }));
    expect(board().dataset.boardSize).toBe("compact");
    expect(window.localStorage.getItem("frelux.plan-board-size")).toBe(
      "compact",
    );
  });

  it("opens at the size the visitor last chose", () => {
    window.localStorage.setItem("frelux.plan-board-size", "tall");
    renderStudio();
    expect(board().dataset.boardSize).toBe("tall");
  });
});
