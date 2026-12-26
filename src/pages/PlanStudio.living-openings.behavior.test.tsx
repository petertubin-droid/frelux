/**
 * Plan Studio: counted openings on a living room are editable directly on the
 * board and in the inspector (2026-12-26).
 *
 * Previously, adding a Living room (1 door, 2 windows) drew dashed openings
 * with `pointerEvents="none"`: clicking, dragging, or pressing keys on them
 * did nothing, and the inspector offered no way to edit them without adding
 * an extra unwanted opening.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import {
  addRoom,
  countedOpenings,
  emptyPreset,
  promoteCountedOpening,
  roomOpenings,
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

const board = () => document.querySelector("svg[data-zoom]") as SVGSVGElement;

const addLivingRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: "Add a living room" }));

const countedOnBoard = () =>
  [...document.querySelectorAll("[data-counted-opening]")] as SVGGElement[];

const placedOnBoard = () =>
  [...document.querySelectorAll("[data-opening-id]")] as SVGGElement[];

const field = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement;

const selectField = (label: string) =>
  screen.getByLabelText(label) as HTMLSelectElement;

describe("promoteCountedOpening", () => {
  it("promotes counted living room openings at their exact drawn positions and maps the clicked id", () => {
    const base = addRoom(emptyPreset("Test", "NG"), {
      id: "living-1",
      name: "Living room",
      spaceType: "living_room",
      w: 4.8,
      h: 4.2,
      doors: 1,
      windows: 2,
    });
    const drawn = countedOpenings(base.rooms[0], "NG");
    expect(drawn).toHaveLength(3);

    const secondWindow = drawn[2];
    const result = promoteCountedOpening(
      base,
      "living-1",
      secondWindow.id,
      "NG",
    );
    expect(result.promoted).toBe(true);
    expect(result.opening).not.toBeNull();
    expect(result.opening!.category).toBe(secondWindow.category);
    expect(result.opening!.wall).toBe(secondWindow.wall);
    expect(result.opening!.offsetMm).toBe(secondWindow.offsetMm);
    expect(result.opening!.widthMm).toBe(secondWindow.widthMm);

    const placed = roomOpenings(result.document.rooms[0]);
    expect(placed).toHaveLength(3);
    expect(
      placed.map((o) => [o.category, o.wall, o.offsetMm, o.widthMm]),
    ).toEqual(drawn.map((o) => [o.category, o.wall, o.offsetMm, o.widthMm]));
    expect(countedOpenings(result.document.rooms[0], "NG")).toEqual([]);
  });

  it("is idempotent once openings are already placed and handles empty or missing rooms", () => {
    const base = addRoom(emptyPreset("Test", "NG"), {
      id: "living-1",
      name: "Living room",
      spaceType: "living_room",
      w: 4.8,
      h: 4.2,
      doors: 1,
      windows: 2,
    });
    const first = promoteCountedOpening(base, "living-1", null, "NG");
    const second = promoteCountedOpening(
      first.document,
      "living-1",
      first.opening!.id,
      "NG",
    );
    expect(second.promoted).toBe(false);
    expect(second.document).toBe(first.document);
    expect(second.opening?.id).toBe(first.opening?.id);

    const missing = promoteCountedOpening(base, "does-not-exist", null, "NG");
    expect(missing.promoted).toBe(false);
    expect(missing.opening).toBeNull();

    const empty = addRoom(emptyPreset("Empty", "NG"), {
      id: "corridor-1",
      name: "Corridor",
      spaceType: "corridor",
      doors: 0,
      windows: 0,
    });
    const none = promoteCountedOpening(empty, "corridor-1", null, "NG");
    expect(none.promoted).toBe(false);
    expect(none.opening).toBeNull();
  });
});

describe("Plan Studio: living room openings are directly editable", () => {
  beforeEach(() => window.localStorage.clear());

  it("renders a new living room's counted door and windows as interactive buttons, not pointer-events: none", () => {
    renderStudio();
    addLivingRoom();

    const counted = countedOnBoard();
    expect(counted).toHaveLength(3);
    for (const el of counted) {
      expect(el.getAttribute("pointer-events")).not.toBe("none");
      expect(el.getAttribute("role")).toBe("button");
      expect(el.getAttribute("tabindex")).toBe("0");
      expect(el.querySelector("[data-opening-grip]")).not.toBeNull();
    }
    expect(
      screen.getByRole("button", {
        name: "Edit counted door on the south wall of Living room",
      }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", {
        name: "Edit counted window on the north wall of Living room",
      }),
    ).toHaveLength(2);
  });

  it("clicking the living room door promotes and selects it for editing, and Undo restores the counted state", () => {
    renderStudio();
    addLivingRoom();

    const door = screen.getByRole("button", {
      name: "Edit counted door on the south wall of Living room",
    });
    fireEvent.click(door);

    expect(countedOnBoard()).toHaveLength(0);
    const placed = placedOnBoard();
    expect(placed).toHaveLength(3);

    const doorEl = placed.find(
      (el) => el.getAttribute("data-category") === "internal_door",
    )!;
    const doorId = doorEl.getAttribute("data-opening-id")!;
    expect(doorEl.getAttribute("aria-pressed")).toBe("true");

    // Edit category, wall, and offset directly.
    fireEvent.change(selectField(`Type of ${doorId}`), {
      target: { value: "entrance_door" },
    });
    expect(doorEl.getAttribute("data-category")).toBe("entrance_door");

    fireEvent.change(selectField(`Wall of ${doorId}`), {
      target: { value: "west" },
    });
    expect(selectField(`Wall of ${doorId}`).value).toBe("west");

    const widthInput = field(`W mm of ${doorId}`);
    fireEvent.change(widthInput, { target: { value: "1000" } });
    fireEvent.blur(widthInput);
    expect(Number(field(`W mm of ${doorId}`).value)).toBe(1000);

    // Undo reverts the width, wall, type, and promotion step by step.
    const undo = () =>
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    undo(); // width
    undo(); // wall
    undo(); // type
    undo(); // promotion
    expect(placedOnBoard()).toHaveLength(0);
    expect(countedOnBoard()).toHaveLength(3);
  });

  it("clicking the second living room window selects that exact window and lets it be edited", () => {
    renderStudio();
    addLivingRoom();

    const windows = screen.getAllByRole("button", {
      name: "Edit counted window on the north wall of Living room",
    });
    fireEvent.click(windows[1]);

    const selected = placedOnBoard().find(
      (el) => el.getAttribute("aria-pressed") === "true",
    )!;
    const id = selected.getAttribute("data-opening-id")!;
    expect(selected.getAttribute("data-category")).toBe("window");
    // The second window sits at 1200 mm on the north wall.
    expect(Number(field(`At mm of ${id}`).value)).toBe(1200);

    fireEvent.change(selectField(`Wall of ${id}`), {
      target: { value: "east" },
    });
    expect(selectField(`Wall of ${id}`).value).toBe("east");
    expect(
      screen.getByText(/3 placed openings: 2 windows, 1 doors/),
    ).toBeTruthy();
  });

  it("dragging a counted living room opening promotes and moves it in one undo step", () => {
    renderStudio();
    addLivingRoom();

    const svg = board();
    // Give the svg a deterministic box in jsdom so pointer math works.
    Object.defineProperty(svg, "getBoundingClientRect", {
      configurable: true,
      value: () => ({
        left: 0,
        top: 0,
        width: 800,
        height: 600,
        right: 800,
        bottom: 600,
        x: 0,
        y: 0,
        toJSON: () => {},
      }),
    });

    const door = screen.getByRole("button", {
      name: "Edit counted door on the south wall of Living room",
    });
    fireEvent.pointerDown(door, {
      pointerId: 7,
      clientX: 150,
      clientY: 400,
      button: 0,
    });
    // Promoted immediately on pointerDown so the drag carries on seamlessly.
    expect(countedOnBoard()).toHaveLength(0);
    const doorEl = placedOnBoard().find(
      (el) => el.getAttribute("data-category") === "internal_door",
    )!;
    const doorId = doorEl.getAttribute("data-opening-id")!;
    expect(Number(field(`At mm of ${doorId}`).value)).toBe(0);

    fireEvent.pointerMove(svg, {
      pointerId: 7,
      clientX: 300,
      clientY: 400,
    });
    fireEvent.pointerUp(svg, {
      pointerId: 7,
      clientX: 300,
      clientY: 400,
    });
    expect(Number(field(`At mm of ${doorId}`).value)).toBeGreaterThan(0);

    // One undo puts the living room back to its counted state before the drag.
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(placedOnBoard()).toHaveLength(0);
    expect(countedOnBoard()).toHaveLength(3);
  });

  it("supports keyboard activation and arrow-key nudging on a counted living room door", () => {
    renderStudio();
    addLivingRoom();

    const door = screen.getByRole("button", {
      name: "Edit counted door on the south wall of Living room",
    });
    fireEvent.keyDown(door, { key: "ArrowRight", shiftKey: true });

    expect(countedOnBoard()).toHaveLength(0);
    const doorEl = placedOnBoard().find(
      (el) => el.getAttribute("data-category") === "internal_door",
    )!;
    const doorId = doorEl.getAttribute("data-opening-id")!;
    expect(Number(field(`At mm of ${doorId}`).value)).toBe(500);
  });

  it("promotes counted openings from the inspector via Edit these on walls without adding an extra opening", () => {
    renderStudio();
    addLivingRoom();

    fireEvent.click(
      screen.getByRole("button", { name: "Edit these on walls" }),
    );

    expect(countedOnBoard()).toHaveLength(0);
    expect(placedOnBoard()).toHaveLength(3);
    expect(
      screen.getByText(/3 placed openings: 2 windows, 1 doors/),
    ).toBeTruthy();
  });
});
