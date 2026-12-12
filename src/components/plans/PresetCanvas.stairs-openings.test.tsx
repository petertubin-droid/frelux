/**
 * The board draws what a builder needs to set out (2026-12-12): door leaves on
 * the jamb they hang from and swinging the way they open, stair treads, the
 * floor below traced under an upper floor, and openings that slide along their
 * wall under the pointer.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import { doorGeometry, stairTreads } from "@/lib/plans/preset-marks";
import {
  addOpening,
  addRoom,
  emptyPreset,
  updateOpening,
  type PresetDocument,
  type PresetOpening,
  type PresetRoom,
} from "@/lib/plans/preset-document";

const room: PresetRoom = {
  id: "r",
  name: "Room",
  spaceType: "bedroom",
  x: 0,
  y: 0,
  w: 4,
  h: 3,
  ceilingM: 3,
  doors: 1,
  windows: 0,
};
const door = (patch: Partial<PresetOpening> = {}): PresetOpening => ({
  id: "d",
  category: "internal_door",
  label: "Door",
  widthMm: 900,
  heightMm: 2100,
  count: 1,
  wall: "south",
  offsetMm: 1000,
  ...patch,
});

describe("doorGeometry", () => {
  it("stands the leaf open into the room from the near jamb by default", () => {
    const g = doorGeometry(room, door());
    // South wall at y = 3; into the room is up the drawing.
    expect(g.leaf).toEqual({ x1: 1, y1: 3, x2: 1, y2: 2.1 });
    expect(g.arc.startsWith("M 1.9 3 A 0.9 0.9")).toBe(true);
    expect(g.arc.endsWith("1 2.1")).toBe(true);
  });

  it("moves the leaf to the far jamb and out of the room when flipped", () => {
    const g = doorGeometry(room, door({ hinge: "end", swing: "out" }));
    expect(g.leaf).toEqual({ x1: 1.9, y1: 3, x2: 1.9, y2: 3.9 });
  });

  it("opens a west-wall door to the east, into the room", () => {
    const g = doorGeometry(room, door({ wall: "west", offsetMm: 500 }));
    expect(g.leaf).toEqual({ x1: 0, y1: 0.5, x2: 0.9, y2: 0.5 });
  });

  it("sweeps the arc in the opposite sense when the swing flips", () => {
    const inward = doorGeometry(room, door()).arc.split(" ")[8];
    const outward = doorGeometry(room, door({ swing: "out" })).arc.split(
      " ",
    )[8];
    expect(inward).not.toBe(outward);
  });
});

describe("stairTreads", () => {
  it("draws a tread line every 250 mm along the long side, and a divider for two flights", () => {
    const stair = { ...room, spaceType: "staircase" as const, w: 2.1, h: 3.25 };
    const treads = stairTreads(stair);
    expect(treads.lines).toHaveLength(12);
    expect(treads.lines[0]).toEqual({ x1: 0, y1: 0.25, x2: 2.1, y2: 0.25 });
    expect(treads.divider).not.toBeNull();
  });
});

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, {
    id: "s",
    name: "Staircase",
    spaceType: "staircase",
    x: 4,
    y: 0,
    w: 2.1,
    h: 3.25,
  });
  doc = addRoom(doc, {
    id: "up",
    name: "Upstairs",
    floor: 1,
    x: 0,
    y: 0,
    w: 4,
    h: 4,
  });
  doc = addOpening(
    doc,
    "a",
    { category: "internal_door", wall: "south" },
    "NG",
  );
  const opening = doc.rooms.find((r) => r.id === "a")!.openings![0];
  return updateOpening(doc, "a", opening.id, { offsetMm: 500 });
}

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

function Harness({
  floor = 0,
  onDragStart,
  onDragEnd,
}: {
  floor?: number;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}) {
  const [doc, setDoc] = useState(seed);
  const opening = doc.rooms.find((r) => r.id === "a")!.openings![0];
  return (
    <>
      <PresetCanvas
        document={doc}
        floor={floor}
        selectedId={null}
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
        onMoveOpening={(roomId, openingId, offsetMm) =>
          setDoc((d) => updateOpening(d, roomId, openingId, { offsetMm }))
        }
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <output data-testid="offset">{opening.offsetMm}</output>
      <output data-testid="width">{opening.widthMm}</output>
    </>
  );
}

describe("PresetCanvas: openings, stairs and the floor below", () => {
  it("slides a door along its wall and back, as one drag", () => {
    const start = vi.fn();
    const end = vi.fn();
    render(<Harness onDragStart={start} onDragEnd={end} />);
    sizeBoard();
    const mark = document.querySelector("[data-opening-id]")!;
    const offset = () => Number(screen.getByTestId("offset").textContent);
    expect(offset()).toBe(500);
    fireEvent.pointerDown(mark, { clientX: 100, clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(mark, { clientX: 200, clientY: 300, pointerId: 1 });
    const moved = offset();
    expect(moved).toBeGreaterThan(500);
    // Vertical movement does not slide a door on a horizontal wall.
    fireEvent.pointerMove(mark, { clientX: 200, clientY: 100, pointerId: 1 });
    expect(offset()).toBe(moved);
    fireEvent.pointerMove(mark, { clientX: 100, clientY: 300, pointerId: 1 });
    expect(offset()).toBe(500);
    fireEvent.pointerUp(mark, { clientX: 100, clientY: 300, pointerId: 1 });
    expect(start).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it("keeps the door inside its wall when dragged past the end", () => {
    render(<Harness />);
    sizeBoard();
    const mark = document.querySelector("[data-opening-id]")!;
    fireEvent.pointerDown(mark, { clientX: 100, clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(mark, { clientX: 590, clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(mark, { clientX: 590, clientY: 300, pointerId: 1 });
    const offset = Number(screen.getByTestId("offset").textContent);
    const width = Number(screen.getByTestId("width").textContent);
    // Stopped at the far corner of the 4 m wall, not past it.
    expect(offset + width).toBe(4000);
  });

  it("gives every opening a wide grip on its wall line", () => {
    render(<Harness />);
    const grip = document.querySelector(
      "[data-opening-id] [data-opening-grip]",
    )!;
    expect(grip.getAttribute("pointer-events")).toBe("stroke");
    expect(Number(grip.getAttribute("stroke-width"))).toBeGreaterThanOrEqual(
      0.3,
    );
  });

  it("draws a door leaf and its swing", () => {
    render(<Harness />);
    expect(document.querySelector("[data-door-leaf]")).not.toBeNull();
    expect(document.querySelector("[data-door-swing='in']")).not.toBeNull();
  });

  it("draws treads in a staircase", () => {
    render(<Harness />);
    const treads = document.querySelector("[data-stair-treads]");
    expect(Number(treads?.getAttribute("data-stair-treads"))).toBeGreaterThan(
      5,
    );
  });

  it("traces the floor below under an upper floor, and not under the ground floor", () => {
    const { unmount } = render(<Harness />);
    expect(document.querySelector("[data-floor-below]")).toBeNull();
    unmount();
    render(<Harness floor={1} />);
    const ghosts = document.querySelectorAll("[data-ghost-room]");
    expect(ghosts).toHaveLength(2);
    // The trace is not clickable: only floor 2's room is.
    expect(screen.getAllByRole("button", { name: /^Select / })).toHaveLength(1);
  });
});
