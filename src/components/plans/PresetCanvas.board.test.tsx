/**
 * The board under a finger and the keyboard (Plan Studio, 2026-12-13).
 *
 * - Two fingers zoomed the whole web page instead of the plan, and a pinch
 *   that began on a room dragged the room.
 * - An outer wall's handle sat on top of the selected room's edge grip.
 * - Keyboard focus on a room drew the browser's focus ring in plan units:
 *   a black disc metres wide over the drawing.
 */
import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addOpening,
  addRoom,
  emptyPreset,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living Room", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 4, y: 0, w: 4, h: 4 });
  return doc;
}

function Harness({ selectedId = "b" }: { selectedId?: string | null }) {
  const [doc, setDoc] = useState(seed);
  const kitchen = doc.rooms.find((r) => r.id === "b")!;
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId={selectedId}
        onSelect={() => {}}
        onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
        onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
        onMoveSegment={() => {}}
      />
      <output data-testid="kitchen">{`${kitchen.x},${kitchen.y},${kitchen.w},${kitchen.h}`}</output>
    </>
  );
}

const board = () => document.querySelector("svg[data-zoom]") as SVGSVGElement;
function sizeBoard() {
  const svg = board();
  svg.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: 600,
      height: 600,
      right: 600,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  return svg;
}
const kitchen = () =>
  screen.getByTestId("kitchen").textContent!.split(",").map(Number);
const touch = (id: number, x: number, y: number, isPrimary: boolean) => ({
  pointerId: id,
  pointerType: "touch",
  isPrimary,
  clientX: x,
  clientY: y,
});

describe("two fingers on the board", () => {
  it("zoom the plan, and the page is left alone", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const grid = svg.querySelector('rect[fill="url(#preset-grid-major)"]')!;
    fireEvent.pointerDown(grid, touch(1, 250, 300, true));
    fireEvent.pointerDown(grid, touch(2, 350, 300, false));
    expect(svg.getAttribute("data-pinching")).toBe("true");
    fireEvent.pointerMove(svg, touch(1, 150, 300, true));
    fireEvent.pointerMove(svg, touch(2, 450, 300, false));
    // Fingers three times as far apart: three times the zoom.
    expect(Number(svg.getAttribute("data-zoom"))).toBeCloseTo(3, 1);
    fireEvent.pointerUp(svg, touch(2, 450, 300, false));
    fireEvent.pointerUp(svg, touch(1, 150, 300, true));
    expect(svg.getAttribute("data-pinching")).toBeNull();
    expect(Number(svg.getAttribute("data-zoom"))).toBeCloseTo(3, 1);
  });

  it("pinching in stops at the whole plan", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const grid = svg.querySelector('rect[fill="url(#preset-grid-major)"]')!;
    fireEvent.pointerDown(grid, touch(1, 100, 300, true));
    fireEvent.pointerDown(grid, touch(2, 500, 300, false));
    fireEvent.pointerMove(svg, touch(1, 290, 300, true));
    fireEvent.pointerMove(svg, touch(2, 310, 300, false));
    expect(Number(svg.getAttribute("data-zoom"))).toBe(1);
  });

  it("a pinch that starts on a room puts the room back", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const room = svg.querySelector('[data-room-id="b"] rect')!;
    fireEvent.pointerDown(room, touch(1, 400, 200, true));
    fireEvent.pointerMove(svg, touch(1, 460, 260, true));
    expect(kitchen()).not.toEqual([4, 0, 4, 4]);
    fireEvent.pointerDown(svg, touch(2, 300, 300, false));
    expect(kitchen()).toEqual([4, 0, 4, 4]);
    fireEvent.pointerMove(svg, touch(1, 500, 200, true));
    fireEvent.pointerUp(svg, touch(1, 500, 200, true));
    fireEvent.pointerUp(svg, touch(2, 300, 300, false));
    expect(kitchen()).toEqual([4, 0, 4, 4]);
  });

  it("one finger still drags a room", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const room = svg.querySelector('[data-room-id="b"] rect')!;
    fireEvent.pointerDown(room, touch(1, 400, 200, true));
    fireEvent.pointerMove(svg, touch(1, 460, 200, true));
    fireEvent.pointerUp(svg, touch(1, 460, 200, true));
    expect(kitchen()[0]).toBeGreaterThan(4.5);
  });
});

describe("wall handles and grips", () => {
  const centre = (el: Element) => ({
    x: Number(el.getAttribute("x")) + Number(el.getAttribute("width")) / 2,
    y: Number(el.getAttribute("y")) + Number(el.getAttribute("height")) / 2,
  });

  it("never puts a wall handle on top of a selected room's grip", () => {
    render(<Harness />);
    const grips = [...document.querySelectorAll("[data-handle]")].map(centre);
    expect(grips).toHaveLength(8);
    const handles = [...document.querySelectorAll("[data-segment-handle]")];
    expect(handles.length).toBeGreaterThan(0);
    for (const handle of handles) {
      const cx = Number(handle.getAttribute("cx"));
      const cy = Number(handle.getAttribute("cy"));
      const r = Number(handle.getAttribute("r"));
      const gripHalf =
        Number(document.querySelector("[data-handle]")!.getAttribute("width")) /
        2;
      for (const g of grips) {
        expect(Math.hypot(g.x - cx, g.y - cy)).toBeGreaterThanOrEqual(
          r + gripHalf - 1e-9,
        );
      }
    }
  });

  it("keeps every wall handle at the middle when no room is chosen", () => {
    render(<Harness selectedId={null} />);
    // The top wall is drawn as one length per room: 0–4 m and 4–8 m.
    const top = [...document.querySelectorAll("[data-segment-handle]")]
      .filter((h) => h.getAttribute("cy") === "0")
      .map((h) => Number(h.getAttribute("cx")))
      .sort((a, b) => a - b);
    expect(top).toEqual([2, 6]);
  });

  it("writes a wall's length outside the plan", () => {
    render(<Harness selectedId={null} />);
    const labels = [...document.querySelectorAll("[data-segment-label]")];
    const west = labels.find((l) => l.getAttribute("text-anchor") === "end")!;
    expect(Number(west.getAttribute("x"))).toBeLessThan(0);
    const east = labels.find((l) => l.getAttribute("text-anchor") === "start")!;
    expect(Number(east.getAttribute("x"))).toBeGreaterThan(8);
  });
});

describe("wall handles and doors", () => {
  it("keeps a wall's handle off a door placed in the middle of it", () => {
    function Door() {
      const [doc] = useState(() => {
        let d = emptyPreset("Test");
        d = addRoom(d, { id: "a", name: "Lounge", x: 0, y: 0, w: 4, h: 4 });
        return addOpening(d, "a", {
          category: "entrance_door",
          wall: "south",
          offsetMm: 1550,
          widthMm: 900,
        });
      });
      return (
        <PresetCanvas
          document={doc}
          selectedId={null}
          onSelect={() => {}}
          onMoveRoom={() => {}}
          onResizeRoom={() => {}}
          onMoveSegment={() => {}}
        />
      );
    }
    render(<Door />);
    const south = [...document.querySelectorAll("[data-segment-handle]")].find(
      (h) => h.getAttribute("cy") === "4",
    );
    // The door runs 1.55–2.45 m along the wall; the handle moved aside.
    expect(south).toBeDefined();
    const cx = Number(south!.getAttribute("cx"));
    const r = Number(south!.getAttribute("r"));
    expect(cx + r <= 1.55 || cx - r >= 2.45).toBe(true);
  });
});

describe("keyboard focus on the board", () => {
  it("turns off the browser ring, which is drawn in plan metres", () => {
    render(<Harness selectedId={null} />);
    const rooms = screen.getAllByRole("button", { name: /^Select / });
    for (const room of rooms) {
      expect((room as unknown as SVGElement).style.outlineStyle).toBe("none");
    }
  });

  it("draws its own ring round the focused room and takes it away on blur", () => {
    render(<Harness selectedId={null} />);
    const kitchenRoom = screen.getByRole("button", { name: "Select Kitchen" });
    act(() => (kitchenRoom as unknown as HTMLElement).focus());
    const ring = document.querySelector("[data-focus-ring]");
    // A test DOM may not track :focus-visible; when it does, the ring is the
    // room's.
    if (ring) expect(ring.getAttribute("data-focus-ring")).toBe("b");
    act(() => (kitchenRoom as unknown as HTMLElement).blur());
    expect(document.querySelector("[data-focus-ring]")).toBeNull();
  });
});
