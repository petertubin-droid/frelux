/**
 * Drawing on the board, the way a visitor does it.
 *
 * A room is clicked and stays chosen; it is named and sized from the bar on top
 * of the board; a door or window tool is picked and a wall is clicked to place
 * it; a drag is one undo step. In the test browser the board has no on-screen
 * size, so a pointer's client position is read as plan metres directly.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const board = () => screen.getByRole("img", { name: /^Draft of/ });
const roomButton = (name: string) =>
  screen.getByRole("button", { name: `Select ${name}` });

/** A click on a room as a browser sends it: press, release, click. */
function clickRoom(name: string, x = 1, y = 1) {
  const room = roomButton(name);
  fireEvent.pointerDown(room, { clientX: x, clientY: y, pointerId: 1 });
  fireEvent.pointerUp(board(), { clientX: x, clientY: y, pointerId: 1 });
  fireEvent.click(room, { clientX: x, clientY: y });
}

function addBareRoom() {
  fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
  // Counts off, so every opening on the room is one this test placed.
  fireEvent.change(screen.getByLabelText("Doors"), { target: { value: "0" } });
  fireEvent.change(screen.getByLabelText("Windows"), {
    target: { value: "0" },
  });
}

describe("Plan Studio board", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps a clicked room chosen, with its name and size on the bar", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    // Clear the selection, then choose the room by clicking it.
    fireEvent.click(document.querySelector('[data-board-background="true"]')!);
    expect(screen.queryByLabelText("Selected room name")).toBeNull();
    clickRoom("Room 1");
    expect(screen.getByLabelText("Selected room name")).toHaveProperty(
      "value",
      "Room 1",
    );
    expect(screen.getByLabelText("Selected room width (m)")).toHaveProperty(
      "value",
      "3.6",
    );
    expect(roomButton("Room 1")).toHaveAttribute("aria-pressed", "true");
  });

  it("names a room from the bar and the drawing follows", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.change(screen.getByLabelText("Selected room name"), {
      target: { value: "Master bedroom" },
    });
    expect(roomButton("Master bedroom")).toBeDefined();
    expect(screen.getByLabelText("Room name")).toHaveProperty(
      "value",
      "Master bedroom",
    );
  });

  it("focuses the name field on a double click on the room", async () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.doubleClick(roomButton("Room 1"));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByLabelText("Selected room name"),
      ),
    );
  });

  it("sizes a room from the bar", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    const width = screen.getByLabelText("Selected room width (m)");
    fireEvent.focus(width);
    fireEvent.change(width, { target: { value: "4.2" } });
    fireEvent.blur(width);
    expect(screen.getByLabelText("Width (m)")).toHaveProperty("value", "4.2");
    expect(screen.getByText(/4\.20 × 3\.00/)).toBeDefined();
  });

  it("places a door with the door tool and a click on a wall", () => {
    renderStudio();
    addBareRoom();
    const doorTool = screen.getByRole("button", { name: "Door" });
    fireEvent.click(doorTool);
    expect(doorTool).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Click a wall to place the door/)).toBeDefined();
    // The south wall of the 3.6 x 3.0 m room, near its middle.
    fireEvent.pointerDown(board(), {
      clientX: 1.8,
      clientY: 2.95,
      pointerId: 1,
    });
    expect(screen.getByText(/0 windows, 1 doors/)).toBeDefined();
    expect(
      screen.getByRole("button", { name: /on the south wall of Room 1$/ }),
    ).toBeDefined();
    // One door per pick, so the next click selects rather than places.
    expect(screen.getByRole("button", { name: "Door" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("places a window where pointed, and a second one beside it rather than over it", () => {
    renderStudio();
    addBareRoom();
    for (let index = 0; index < 2; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Window" }));
      fireEvent.pointerDown(board(), {
        clientX: 1.8,
        clientY: 0.05,
        pointerId: 1,
      });
    }
    expect(screen.getByText(/2 windows, 0 doors/)).toBeDefined();
    const windows = screen.getAllByRole("button", {
      name: /on the north wall of Room 1$/,
    });
    expect(windows).toHaveLength(2);
  });

  it("says so when a wall is full, and keeps the tool in the hand", () => {
    renderStudio();
    addBareRoom();
    // The 3.0 m east wall fills up long before six standard windows.
    for (let index = 0; index < 6; index += 1) {
      const tool = screen.getByRole("button", { name: "Window" });
      if (tool.getAttribute("aria-pressed") !== "true") fireEvent.click(tool);
      fireEvent.pointerDown(board(), {
        clientX: 3.55,
        clientY: 1.5,
        pointerId: 1,
      });
    }
    expect(screen.getByText(/has no free space/)).toBeDefined();
    expect(screen.getByRole("button", { name: "Window" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const placed = screen.getAllByRole("button", {
      name: /on the east wall of Room 1$/,
    });
    expect(placed.length).toBeGreaterThanOrEqual(1);
    expect(placed.length).toBeLessThan(6);
  });

  it("puts the tool down on Escape without placing anything", () => {
    renderStudio();
    addBareRoom();
    fireEvent.click(screen.getByRole("button", { name: "Window" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Window" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    fireEvent.pointerDown(roomButton("Room 1"), {
      clientX: 1,
      clientY: 1,
      pointerId: 1,
    });
    fireEvent.pointerUp(board(), { pointerId: 1 });
    expect(screen.queryByText(/windows, 1 doors|1 windows/)).toBeNull();
  });

  it("records a drag as one edit that one undo takes back", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    const room = roomButton("Room 1");
    fireEvent.pointerDown(room, { clientX: 1, clientY: 1, pointerId: 1 });
    for (let step = 1; step <= 10; step += 1) {
      fireEvent.pointerMove(board(), {
        clientX: 1 + step * 0.1,
        clientY: 1,
        pointerId: 1,
      });
    }
    fireEvent.pointerUp(board(), { clientX: 2, clientY: 1, pointerId: 1 });
    expect(screen.getByLabelText("Left (m)")).toHaveProperty("value", "1");
    fireEvent.click(screen.getByRole("button", { name: /Undo/ }));
    expect(screen.getByLabelText("Left (m)")).toHaveProperty("value", "0");
  });

  it("duplicates and deletes a room from the bar", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.click(screen.getByRole("button", { name: "Duplicate Room 1" }));
    expect(screen.getByLabelText("Selected room name")).toHaveProperty(
      "value",
      "Room 1 copy",
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete Room 1 copy" }));
    expect(
      screen.queryByRole("button", { name: "Select Room 1 copy" }),
    ).toBeNull();
    expect(roomButton("Room 1")).toBeDefined();
  });
});
