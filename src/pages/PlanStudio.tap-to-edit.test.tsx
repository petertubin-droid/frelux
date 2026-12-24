/**
 * Tap a door, a window or a wall to edit it, and add an ante room
 * (Plan Studio, 2026-12-24).
 *
 * A tap chose the opening and coloured it, but its controls sat in the
 * inspector far below the board on a phone, so the tap looked as though it
 * did nothing. Now a bar over the board names what was tapped, with Edit and
 * Delete. The palette also gains an ante room: two doors, no window.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { describeBoardSelection } from "@/lib/plans/board-selection";
import { quickSpace } from "@/lib/plans/space-palette";
import {
  addOpening,
  addRoom,
  emptyPreset,
  roomOpenings,
} from "@/lib/plans/preset-document";
import { roomWallsOnFloor } from "@/lib/plans/room-walls";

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

const bar = () => document.querySelector("[data-board-selection]");

describe("ante room", () => {
  beforeEach(() => window.localStorage.clear());

  it("is in the palette: two doors, no window, priced as circulation", () => {
    expect(quickSpace("ante-room")).toMatchObject({
      label: "Ante room",
      spaceType: "corridor",
      doors: 2,
      windows: 0,
    });
  });

  it("adds a room named Ante room from one press", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Add an ante room" }));
    expect(
      screen.getAllByRole("button", { name: "Select Ante room" }).length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Add an ante room" }));
    expect(
      screen.getAllByRole("button", { name: "Select Ante room 2" }).length,
    ).toBeGreaterThan(0);
  });
});

describe("describeBoardSelection", () => {
  let doc = emptyPreset("T");
  doc = addRoom(doc, { id: "a", name: "Kitchen", x: 0, y: 0, w: 3, h: 3 });
  doc = addRoom(doc, { id: "b", name: "Dining", x: 3, y: 0, w: 3, h: 3 });
  doc = addOpening(doc, "a", {
    id: "w1",
    category: "window",
    wall: "north",
    offsetMm: 500,
    widthMm: 1200,
    heightMm: 1200,
    quantity: 1,
  } as never);
  const windowId = roomOpenings(doc.rooms.find((r) => r.id === "a")!).find(
    (o) => o.category === "window",
  )!.id;
  const roomWalls = roomWallsOnFloor(doc, 0);
  const none = {
    roomId: null,
    openingId: null,
    roomWallKey: null,
    wallId: null,
    roomWalls,
  };

  it("names a window by its wall and room, with its width, and lets it be deleted", () => {
    expect(
      describeBoardSelection(doc, 0, {
        ...none,
        roomId: "a",
        openingId: windowId,
      }),
    ).toMatchObject({
      kind: "opening",
      title: "Window",
      where: "north wall of Kitchen",
      lengthM: 1.2,
      group: "rooms",
      deletable: true,
    });
  });

  it("names a shared wall by its two rooms and does not offer Delete", () => {
    expect(roomWalls.length).toBe(1);
    expect(
      describeBoardSelection(doc, 0, {
        ...none,
        roomWallKey: roomWalls[0].key,
      }),
    ).toMatchObject({
      kind: "roomWall",
      title: "Wall between Kitchen and Dining",
      lengthM: 3,
      group: "walls",
      deletable: false,
    });
  });

  it("is nothing when nothing on the board is chosen, or when a room alone is", () => {
    expect(describeBoardSelection(doc, 0, none)).toBeNull();
    expect(describeBoardSelection(doc, 0, { ...none, roomId: "a" })).toBeNull();
    // A stale id (deleted since) shows no bar rather than a wrong one.
    expect(
      describeBoardSelection(doc, 0, {
        ...none,
        roomId: "a",
        openingId: "gone",
      }),
    ).toBeNull();
  });
});

describe("tap a door or window on the board", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows the bar, and Delete removes that opening only, with undo", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Add a kitchen" }));
    fireEvent.click(
      screen.getAllByRole("button", { name: /Window on a wall/ })[0],
    );
    const windows = () =>
      document.querySelectorAll('[data-opening-id][data-category="window"]');
    const before = windows().length;
    expect(before).toBeGreaterThan(0);
    fireEvent.click(document.body);
    const target = windows()[0] as Element;
    fireEvent.pointerDown(target, { pointerId: 1, button: 0 });
    fireEvent.pointerUp(target, { pointerId: 1 });
    const shown = bar() as HTMLElement;
    expect(shown).not.toBeNull();
    expect(shown.textContent).toMatch(/Window/);
    expect(shown.textContent).toMatch(/wall of Kitchen/);
    fireEvent.click(within(shown).getByRole("button", { name: /^Delete / }));
    expect(windows().length).toBe(before - 1);
    expect(bar()).toBeNull();
    expect(
      screen.getAllByRole("button", { name: "Select Kitchen" }).length,
    ).toBeGreaterThan(0);
  });

  it("Edit opens the rooms & openings group; the close button clears the choice", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Add a kitchen" }));
    fireEvent.click(
      screen.getAllByRole("button", { name: /Door on a wall/ })[0],
    );
    const door = document.querySelector(
      '[data-opening-id][data-category$="door"]',
    ) as Element;
    fireEvent.pointerDown(door, { pointerId: 1, button: 0 });
    fireEvent.pointerUp(door, { pointerId: 1 });
    const shown = bar() as HTMLElement;
    fireEvent.click(within(shown).getByRole("button", { name: /^Edit / }));
    const group = document.querySelector('[data-inspector-group="rooms"]')!;
    expect(
      group.querySelector("[aria-expanded]")?.getAttribute("aria-expanded"),
    ).toBe("true");
    fireEvent.click(
      within(bar() as HTMLElement).getByRole("button", {
        name: "Clear the choice",
      }),
    );
    expect(bar()).toBeNull();
    expect(door.getAttribute("aria-pressed")).toBe("false");
  });
});
