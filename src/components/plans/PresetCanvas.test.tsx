import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";

/**
 * Moving a room on the board.
 *
 * A dragged room could only move right or down: the pointer movement went
 * through snapToGrid, which never returns less than zero, so once a room was
 * moved it could not be brought back to where it started. The board also
 * rescaled under the pointer when a room left the drawing. The movement now
 * keeps its sign and the board keeps its frame until the pointer is released.
 */
function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living Room", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 4, y: 0, w: 3, h: 4 });
  return doc;
}

function Harness({
  onDragStart,
  onDragEnd,
}: {
  onDragStart?: () => void;
  onDragEnd?: () => void;
}) {
  const [doc, setDoc] = useState(seed);
  const kitchen = doc.rooms.find((r) => r.id === "b")!;
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId={null}
        onSelect={() => {}}
        onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
        onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
        onMoveSegment={() => {}}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <output data-testid="kitchen">{`${kitchen.x},${kitchen.y}`}</output>
    </>
  );
}

/** A 600 x 600 px board, as a browser would lay it out. */
function sizeBoard() {
  const svg = document.querySelector("svg")!;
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

const at = () => screen.getByTestId("kitchen").textContent;

describe("PresetCanvas: moving a room", () => {
  it("brings a room back to where it started when the pointer returns", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen, { clientX: 300, clientY: 200, pointerId: 1 });
    // Far out to the right and down: the drawing grows under the drag.
    fireEvent.pointerMove(svg, { clientX: 520, clientY: 260, pointerId: 1 });
    expect(at()).not.toBe("4,0");
    fireEvent.pointerMove(svg, { clientX: 410, clientY: 230, pointerId: 1 });
    fireEvent.pointerMove(svg, { clientX: 300, clientY: 200, pointerId: 1 });
    expect(at()).toBe("4,0");
    fireEvent.pointerUp(svg, { pointerId: 1 });
  });

  it("moves a room up and to the left, not only right and down", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const kitchen = () => screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen(), { clientX: 300, clientY: 200, pointerId: 1 });
    fireEvent.pointerMove(svg, { clientX: 400, clientY: 320, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const [x1, y1] = at()!.split(",").map(Number);
    expect(x1).toBeGreaterThan(4);
    expect(y1).toBeGreaterThan(0);
    fireEvent.pointerDown(kitchen(), { clientX: 400, clientY: 320, pointerId: 2 });
    fireEvent.pointerMove(svg, { clientX: 350, clientY: 260, pointerId: 2 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    const [x2, y2] = at()!.split(",").map(Number);
    expect(x2).toBeLessThan(x1);
    expect(y2).toBeLessThan(y1);
  });

  it("keeps a room where it was dropped, and can take it back from there", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const kitchen = () => screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen(), { clientX: 300, clientY: 200, pointerId: 1 });
    fireEvent.pointerMove(svg, { clientX: 300, clientY: 320, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const dropped = at();
    expect(dropped).not.toBe("4,0");
    // Nothing moves it after release.
    fireEvent.pointerMove(svg, { clientX: 10, clientY: 10, pointerId: 1 });
    expect(at()).toBe(dropped);
    // A second drag starts from the dropped position and returns it to 4,0.
    fireEvent.pointerDown(kitchen(), { clientX: 300, clientY: 320, pointerId: 2 });
    fireEvent.pointerMove(svg, { clientX: 300, clientY: 200, pointerId: 2 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    expect(at()).toBe("4,0");
  });

  it("reports one drag as one start and one end", () => {
    const start = vi.fn();
    const end = vi.fn();
    render(<Harness onDragStart={start} onDragEnd={end} />);
    const svg = sizeBoard();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Select Kitchen" }), {
      clientX: 300,
      clientY: 200,
      pointerId: 1,
    });
    fireEvent.pointerMove(svg, { clientX: 350, clientY: 200, pointerId: 1 });
    fireEvent.pointerMove(svg, { clientX: 400, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    fireEvent.lostPointerCapture(svg, { pointerId: 1 });
    expect(start).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledTimes(1);
  });
});
