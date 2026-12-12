import type React from "react";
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
    fireEvent.pointerDown(kitchen, {
      clientX: 300,
      clientY: 200,
      pointerId: 1,
    });
    // Far out to the right and down: the drawing grows under the drag.
    fireEvent.pointerMove(svg, { clientX: 520, clientY: 260, pointerId: 1 });
    // The board draws the room where the pointer has it; the page is only
    // told once the pointer is let go.
    expect(kitchen.getAttribute("x")).not.toBe("4");
    expect(at()).toBe("4,0");
    fireEvent.pointerMove(svg, { clientX: 410, clientY: 230, pointerId: 1 });
    fireEvent.pointerMove(svg, { clientX: 300, clientY: 200, pointerId: 1 });
    expect(at()).toBe("4,0");
    fireEvent.pointerUp(svg, { pointerId: 1 });
  });

  it("moves a room up and to the left, not only right and down", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const kitchen = () =>
      screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen(), {
      clientX: 300,
      clientY: 200,
      pointerId: 1,
    });
    fireEvent.pointerMove(svg, { clientX: 400, clientY: 320, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const [x1, y1] = at()!.split(",").map(Number);
    expect(x1).toBeGreaterThan(4);
    expect(y1).toBeGreaterThan(0);
    fireEvent.pointerDown(kitchen(), {
      clientX: 400,
      clientY: 320,
      pointerId: 2,
    });
    fireEvent.pointerMove(svg, { clientX: 350, clientY: 260, pointerId: 2 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    const [x2, y2] = at()!.split(",").map(Number);
    expect(x2).toBeLessThan(x1);
    expect(y2).toBeLessThan(y1);
  });

  it("keeps a room where it was dropped, and can take it back from there", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const kitchen = () =>
      screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen(), {
      clientX: 300,
      clientY: 200,
      pointerId: 1,
    });
    fireEvent.pointerMove(svg, { clientX: 300, clientY: 320, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const dropped = at();
    expect(dropped).not.toBe("4,0");
    // Nothing moves it after release.
    fireEvent.pointerMove(svg, { clientX: 10, clientY: 10, pointerId: 1 });
    expect(at()).toBe(dropped);
    // A second drag starts from the dropped position and returns it to 4,0.
    fireEvent.pointerDown(kitchen(), {
      clientX: 300,
      clientY: 320,
      pointerId: 2,
    });
    fireEvent.pointerMove(svg, { clientX: 300, clientY: 200, pointerId: 2 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    expect(at()).toBe("4,0");
  });

  it("reports one drag as one start and one end", () => {
    const start = vi.fn();
    const end = vi.fn();
    render(<Harness onDragStart={start} onDragEnd={end} />);
    const svg = sizeBoard();
    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Select Kitchen" }),
      {
        clientX: 300,
        clientY: 200,
        pointerId: 1,
      },
    );
    fireEvent.pointerMove(svg, { clientX: 350, clientY: 200, pointerId: 1 });
    fireEvent.pointerMove(svg, { clientX: 400, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    fireEvent.lostPointerCapture(svg, { pointerId: 1 });
    expect(start).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledTimes(1);
  });
});

/* ------------------------------------------------------------------ */
/* Selecting, editing in one step, and placing doors and windows.      */
/* ------------------------------------------------------------------ */

function seedEmpty(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, {
    id: "a",
    name: "Living Room",
    x: 0,
    y: 0,
    w: 4,
    h: 4,
    doors: 0,
    windows: 0,
  });
  doc = addRoom(doc, {
    id: "b",
    name: "Kitchen",
    x: 4,
    y: 0,
    w: 3,
    h: 4,
    doors: 0,
    windows: 0,
  });
  return doc;
}

/**
 * Plan metres to board pixels for the 600 x 600 px board and the two-room
 * seed: 7 m wide, drawn at least 6 m deep, with a 2.4 m margin all round.
 */
function toPx(x: number, y: number) {
  const scale = 11.8 / 600;
  const offsetY = (600 - 10.8 / scale) / 2;
  return { clientX: (x + 2.4) / scale, clientY: (y + 2.4) / scale + offsetY };
}

function Board(
  props: Partial<React.ComponentProps<typeof PresetCanvas>> & {
    onCommit?: (doc: PresetDocument) => void;
  },
) {
  const [doc, setDoc] = useState(seedEmpty);
  const [selected, setSelected] = useState<string | null>(null);
  const update = (next: (d: PresetDocument) => PresetDocument) =>
    setDoc((d) => {
      const out = next(d);
      props.onCommit?.(out);
      return out;
    });
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId={selected}
        onSelect={(id) => {
          setSelected(id);
          props.onSelect?.(id);
        }}
        onMoveRoom={(id, x, y) => update((d) => setRoomRect(d, id, { x, y }))}
        onResizeRoom={(id, rect) => update((d) => setRoomRect(d, id, rect))}
        onMoveSegment={() => {}}
        {...props}
      />
      <output data-testid="selected">{selected ?? "none"}</output>
      <output data-testid="kitchen-rect">
        {(() => {
          const k = doc.rooms.find((r) => r.id === "b")!;
          return `${k.x},${k.y},${k.w},${k.h}`;
        })()}
      </output>
    </>
  );
}

describe("PresetCanvas: choosing a room", () => {
  it("keeps a clicked room selected (the click no longer reaches the board and clears it)", () => {
    render(<Board />);
    sizeBoard();
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen, { ...toPx(5.5, 2), pointerId: 1 });
    fireEvent.pointerUp(kitchen, { pointerId: 1 });
    fireEvent.click(kitchen);
    expect(screen.getByTestId("selected").textContent).toBe("b");
    expect(
      screen.getByRole("button", { name: "Select Kitchen" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("clears the selection only on a click on the empty board", () => {
    render(<Board />);
    sizeBoard();
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen, { ...toPx(5.5, 2), pointerId: 1 });
    fireEvent.pointerUp(kitchen, { pointerId: 1 });
    fireEvent.click(kitchen);
    const background = document.querySelector(
      '[data-board-background="true"]',
    )!;
    fireEvent.click(background);
    expect(screen.getByTestId("selected").textContent).toBe("none");
  });

  it("does not treat the click at the end of a drag as a click on the board", () => {
    render(<Board />);
    const svg = sizeBoard();
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen, { ...toPx(5.5, 2), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toPx(6.5, 3), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    fireEvent.click(svg);
    expect(screen.getByTestId("selected").textContent).toBe("b");
  });

  it("asks the page to rename a room on a double click and on F2", () => {
    const rename = vi.fn();
    render(<Board onRequestRename={rename} />);
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.doubleClick(kitchen);
    fireEvent.keyDown(kitchen, { key: "F2" });
    expect(rename).toHaveBeenCalledTimes(2);
    expect(rename).toHaveBeenCalledWith("b");
  });

  it("nudges a focused room with the arrow keys", () => {
    render(<Board />);
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.keyDown(kitchen, { key: "ArrowDown" });
    fireEvent.keyDown(kitchen, { key: "ArrowRight", shiftKey: true });
    expect(screen.getByTestId("kitchen-rect").textContent).toBe("4.5,0.1,3,4");
  });
});

describe("PresetCanvas: a drag is one edit", () => {
  it("hands the page one move, on release, however many steps the drag took", () => {
    const commits = vi.fn();
    render(<Board onCommit={commits} />);
    const svg = sizeBoard();
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen, { ...toPx(5.5, 2), pointerId: 1 });
    for (let step = 1; step <= 20; step += 1) {
      fireEvent.pointerMove(svg, {
        ...toPx(5.5 + step * 0.1, 2),
        pointerId: 1,
      });
    }
    expect(commits).not.toHaveBeenCalled();
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(commits).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("kitchen-rect").textContent).toBe("6,0,3,4");
  });

  it("resizes from a corner in one edit and never below the room's minimum", () => {
    const commits = vi.fn();
    render(<Board onCommit={commits} />);
    const svg = sizeBoard();
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen, { ...toPx(5.5, 2), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const corner = document.querySelector('[data-corner="se"]')!;
    fireEvent.pointerDown(corner, { ...toPx(7, 4), pointerId: 2 });
    fireEvent.pointerMove(svg, { ...toPx(8, 5), pointerId: 2 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    expect(commits).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("kitchen-rect").textContent).toBe("4,0,4,5");
    // Dragged far past the opposite corner: held at 1.5 m, not flipped.
    const corner2 = document.querySelector('[data-corner="se"]')!;
    fireEvent.pointerDown(corner2, { ...toPx(8, 5), pointerId: 3 });
    fireEvent.pointerMove(svg, { ...toPx(1, 0), pointerId: 3 });
    fireEvent.pointerUp(svg, { pointerId: 3 });
    expect(screen.getByTestId("kitchen-rect").textContent).toBe("4,0,1.5,1.5");
  });

  it("records nothing for a click that does not move the room", () => {
    const commits = vi.fn();
    render(<Board onCommit={commits} />);
    const svg = sizeBoard();
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen, { ...toPx(5.5, 2), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toPx(5.51, 2.01), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(commits).not.toHaveBeenCalled();
  });
});

describe("PresetCanvas: placing doors and windows", () => {
  const door = {
    category: "internal_door" as const,
    widthMm: 900,
    label: "Door",
  };

  it("places the opening on the wall nearest the click, centred on it", () => {
    const place = vi.fn();
    render(<Board placing={door} onPlaceOpening={place} />);
    sizeBoard();
    const kitchen = screen.getByRole("button", { name: "Select Kitchen" });
    fireEvent.pointerDown(kitchen, { ...toPx(5.5, 3.9), pointerId: 1 });
    expect(place).toHaveBeenCalledTimes(1);
    expect(place).toHaveBeenCalledWith("b", "south", 1050);
    // Placing is not dragging: the room did not move.
    expect(screen.getByTestId("kitchen-rect").textContent).toBe("4,0,3,4");
  });

  it("takes a click just outside a room as its wall", () => {
    const place = vi.fn();
    render(<Board placing={door} onPlaceOpening={place} />);
    const svg = sizeBoard();
    fireEvent.pointerDown(svg, { ...toPx(1, -0.3), pointerId: 1 });
    expect(place).toHaveBeenCalledWith("a", "north", 550);
  });

  it("keeps the opening on its wall at the wall's ends", () => {
    const place = vi.fn();
    render(<Board placing={door} onPlaceOpening={place} />);
    sizeBoard();
    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Select Kitchen" }),
      {
        ...toPx(6.95, 3.95),
        pointerId: 1,
      },
    );
    // East wall or south wall, the door ends at the wall's end, not past it.
    const [, wall, offset] = place.mock.calls[0];
    expect(["east", "south"]).toContain(wall);
    expect(offset).toBe(wall === "east" ? 3100 : 2100);
  });

  it("says why when the wall is too short for the opening", () => {
    const place = vi.fn();
    const blocked = vi.fn();
    render(
      <Board
        placing={{ category: "window", widthMm: 3500, label: "Window" }}
        onPlaceOpening={place}
        onPlacementBlocked={blocked}
      />,
    );
    sizeBoard();
    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Select Kitchen" }),
      {
        ...toPx(5.5, 3.9),
        pointerId: 1,
      },
    );
    expect(place).not.toHaveBeenCalled();
    expect(blocked).toHaveBeenCalledWith("Kitchen", "south");
  });

  it("shows where the opening will land before it is placed", () => {
    render(<Board placing={door} onPlaceOpening={() => {}} />);
    const svg = sizeBoard();
    fireEvent.pointerMove(svg, { ...toPx(5.5, 3.9) });
    const ghost = screen.getByTestId("placement-ghost");
    expect(ghost).toHaveAttribute("data-blocked", "false");
    expect(ghost.textContent).toContain("Door 900 mm");
  });

  it("puts the tool down on Escape", () => {
    const cancel = vi.fn();
    render(<Board placing={door} onCancelPlacing={cancel} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
