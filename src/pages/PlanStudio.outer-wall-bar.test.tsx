/**
 * Tapping an outer wall shows the bar over the board (Plan Studio, 2026-12-24).
 *
 * A tap on an outer wall's handle used to show the handle and nothing else:
 * the bar that names a tapped door, window or inside wall never came up, so a
 * visitor had no way to tell which wall they had, how long it was, or to move
 * it without dragging. The bar now names the side it faces and its length,
 * and moves it out or in one step at a time, each step one undo.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { outerWallFacing } from "@/lib/plans/board-selection";
import {
  addRoom,
  emptyPreset,
  nudgeOutlineSegment,
  outlineOf,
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

const bar = () =>
  document.querySelector("[data-board-selection]") as HTMLElement | null;
const handles = () =>
  [...document.querySelectorAll("[data-segment-handle]")] as Element[];
const field = (label: RegExp) =>
  screen.getByLabelText(label) as HTMLInputElement;
const tap = (el: Element) => {
  fireEvent.pointerDown(el, { clientX: 10, clientY: 10, pointerId: 1 });
  fireEvent.pointerUp(el, { clientX: 10, clientY: 10, pointerId: 1 });
};
const addOneRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
const roomSize = () => {
  fireEvent.click(screen.getAllByRole("button", { name: "Select Room 1" })[0]);
  return {
    w: Number(field(/^Width \(/).value),
    h: Number(field(/^Depth \(/).value),
  };
};
const tapSide = (side: string) => {
  for (const handle of handles()) {
    tap(handle);
    if (bar()?.getAttribute("aria-label")?.includes(`${side} side`)) return;
  }
  throw new Error(`no ${side} wall`);
};

beforeEach(() => window.localStorage.clear());

describe("outerWallFacing", () => {
  it("names the four sides of a room, north up the drawing", () => {
    const doc = addRoom(emptyPreset("T"), {
      id: "a",
      name: "A",
      x: 0,
      y: 0,
      w: 4,
      h: 3,
    });
    const sides = outlineOf(doc.rooms).segments.map((segment) => ({
      ...outerWallFacing(segment, doc.rooms),
      length: segment.lengthM,
      at: segment.at,
      axis: segment.axis,
    }));
    expect(sides).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          side: "north",
          outward: -1,
          length: 4,
          at: 0,
        }),
        expect.objectContaining({
          side: "south",
          outward: 1,
          length: 4,
          at: 3,
        }),
        expect.objectContaining({
          side: "west",
          outward: -1,
          length: 3,
          at: 0,
        }),
        expect.objectContaining({ side: "east", outward: 1, length: 3, at: 4 }),
      ]),
    );
  });
});

describe("nudgeOutlineSegment", () => {
  let doc = addRoom(emptyPreset("T"), {
    id: "a",
    name: "A",
    x: 0,
    y: 0,
    w: 4,
    h: 3,
  });
  doc = addRoom(doc, { id: "b", name: "B", x: 4, y: 0, w: 2, h: 3 });
  const north = () =>
    outlineOf(doc.rooms).segments.find(
      (segment) => outerWallFacing(segment, doc.rooms).side === "north",
    )!;

  it("moves a north wall on the plan's edge out, and the plan with it", () => {
    const next = nudgeOutlineSegment(doc, north(), -0.1, 0);
    const a = next.rooms.find((room) => room.id === "a")!;
    const b = next.rooms.find((room) => room.id === "b")!;
    expect(a.y).toBe(0);
    expect(a.h).toBeCloseTo(3.1, 5);
    // The north wall is A's alone (B's is the next one along), so B keeps its
    // size and steps down with the plan: A now pushes out past it, and the
    // south side, which is not the wall moved, stays one straight line.
    expect(b.y).toBeCloseTo(0.1, 5);
    expect(b.h).toBe(3);
    expect(a.y + a.h).toBeCloseTo(b.y + b.h, 5);
  });

  it("moves it in without stepping the plan", () => {
    const next = nudgeOutlineSegment(doc, north(), 0.1, 0);
    const a = next.rooms.find((room) => room.id === "a")!;
    expect(a.y).toBeCloseTo(0.1, 5);
    expect(a.h).toBeCloseTo(2.9, 5);
  });
});

describe("a tapped outer wall", () => {
  it("brings up the bar, naming the side and the length", () => {
    renderStudio();
    addOneRoom();
    const { w, h } = roomSize();
    expect(handles().length).toBe(4);
    const seen = new Map<string, string>();
    for (const handle of handles()) {
      tap(handle);
      const region = bar();
      expect(region).not.toBeNull();
      expect(region!.getAttribute("data-board-selection")).toBe("outerWall");
      const name = region!.getAttribute("aria-label")!;
      const side = /(north|east|south|west) side/.exec(name)![1];
      seen.set(side, region!.textContent ?? "");
    }
    expect([...seen.keys()].sort()).toEqual(["east", "north", "south", "west"]);
    const metres = (m: number) => m.toFixed(2);
    expect(seen.get("north")).toContain(metres(w));
    expect(seen.get("east")).toContain(metres(h));
  });

  it("is outlined on the board while it is chosen, and only it", () => {
    renderStudio();
    addOneRoom();
    tap(handles()[1]);
    const marked = document.querySelectorAll("[data-segment-selected]");
    expect(marked).toHaveLength(1);
    expect(marked[0].getAttribute("data-segment-selected")).toBe(
      handles()[1].getAttribute("data-segment-handle"),
    );
  });

  it("moves out and in from the bar, one undo each, without a drag", () => {
    renderStudio();
    addOneRoom();
    const start = roomSize();
    tapSide("north");
    fireEvent.click(
      within(bar()!).getByRole("button", {
        name: /^Move Outer wall, north side out/,
      }),
    );
    const grown = roomSize();
    expect(grown.h).toBeCloseTo(start.h + 0.1, 5);
    expect(grown.w).toBe(start.w);

    tapSide("east");
    fireEvent.click(
      within(bar()!).getByRole("button", {
        name: /^Move Outer wall, east side in/,
      }),
    );
    const narrowed = roomSize();
    expect(narrowed.w).toBeCloseTo(start.w - 0.1, 5);

    const history = screen.getByRole("group", { name: "History" });
    fireEvent.click(
      within(history).getByRole("button", { name: /^Undo move outer wall in/ }),
    );
    expect(roomSize().w).toBe(start.w);
    fireEvent.click(
      within(history).getByRole("button", {
        name: /^Undo move outer wall out/,
      }),
    );
    expect(roomSize()).toEqual(start);
  });

  it("has no Edit or Delete: it is the edge of the rooms, not a thing on its own", () => {
    renderStudio();
    addOneRoom();
    tap(handles()[0]);
    const region = bar()!;
    expect(within(region).queryByRole("button", { name: /^Edit / })).toBeNull();
    expect(
      within(region).queryByRole("button", { name: /^Delete / }),
    ).toBeNull();
  });

  it("a tap alone changes nothing and adds no undo", () => {
    renderStudio();
    addOneRoom();
    const start = roomSize();
    const history = screen.getByRole("group", { name: "History" });
    const undoLabel = () =>
      within(history).getAllByRole("button")[0].getAttribute("aria-label") ??
      within(history).getAllByRole("button")[0].textContent;
    const before = undoLabel();
    tap(handles()[0]);
    expect(undoLabel()).toBe(before);
    expect(roomSize()).toEqual(start);
  });

  it("lets go when a room is chosen, or the choice is cleared", () => {
    renderStudio();
    addOneRoom();
    tap(handles()[0]);
    expect(bar()).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear the choice" }));
    expect(bar()).toBeNull();
    expect(document.querySelectorAll("[data-segment-selected]")).toHaveLength(
      0,
    );

    tap(handles()[0]);
    expect(bar()).not.toBeNull();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Select Room 1" })[0],
    );
    expect(bar()?.getAttribute("data-board-selection") ?? null).not.toBe(
      "outerWall",
    );
  });

  it("renders the selection bar outside the drawing board container so it never collides with dragged rooms", () => {
    renderStudio();
    addOneRoom();
    tap(handles()[0]);
    const board = document.querySelector("[data-tutorial=\"board\"]");
    const region = bar();
    const slot = document.querySelector("[data-board-selection-slot=\"below\"]");
    expect(board).not.toBeNull();
    expect(region).not.toBeNull();
    expect(slot).not.toBeNull();
    expect(board!.contains(region)).toBe(false);
    expect(slot!.contains(region)).toBe(true);
  });
});
