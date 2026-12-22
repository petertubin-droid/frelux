/**
 * Audit batch 2 on the board: gestures that are let go, dark mode, keyboard
 * grips and the focus ring on a turned room.
 *
 * - A pinch only put back rooms, openings and walls; a furniture, rotation or
 *   outline-edge drag in progress was kept as an edit (item 26).
 * - A gesture the system cancelled (an incoming call) was read as a lifted
 *   finger, so a half-drawn wall was drawn (item 27).
 * - The dark-mode outline class painted over the teal and red outlines (29).
 * - Resize grips were pointer-only; the focus ring ignored a room's turn (33).
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import { addFurniture, moveFurniture } from "@/lib/plans/furniture";
import {
  addRoom,
  emptyPreset,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { createHistory, historyReducer } from "@/lib/plans/studio-history";

function seed(): { doc: PresetDocument; bed: string } {
  let doc = emptyPreset("Batch 2");
  doc = addRoom(doc, { id: "a", name: "Bedroom", x: 0, y: 0, w: 5, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 5, y: 0, w: 4, h: 4 });
  const added = addFurniture(doc, "bed_double", {
    roomId: "a",
    at: { x: 2, y: 2 },
  });
  return { doc: added.document, bed: added.id };
}

function Harness({
  selectedId = null,
  drawing = false,
  faulty,
  onDraw,
  onDragEnd,
  onDragCancel,
}: {
  selectedId?: string | null;
  drawing?: boolean;
  faulty?: ReadonlySet<string>;
  onDraw?: () => void;
  onDragEnd?: () => void;
  onDragCancel?: () => void;
}) {
  const [{ doc, bed }, setState] = useState(seed);
  const set = (f: (d: PresetDocument) => PresetDocument) =>
    setState((s) => ({ ...s, doc: f(s.doc) }));
  const kitchen = doc.rooms.find((r) => r.id === "b")!;
  const item = doc.furniture?.find((f) => f.id === bed);
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId={selectedId}
        onSelect={() => {}}
        onMoveRoom={(id, x, y) => set((d) => setRoomRect(d, id, { x, y }))}
        onResizeRoom={(id, rect) => set((d) => setRoomRect(d, id, rect))}
        onMoveSegment={() => {}}
        onMoveFurniture={(id, x, y) => set((d) => moveFurniture(d, id, x, y))}
        onSelectFurniture={() => {}}
        drawingWall={drawing}
        onDrawWall={onDraw}
        errorRoomIds={faulty}
        onDragStart={() => {}}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      />
      <output data-testid="kitchen">{`${kitchen.x},${kitchen.y},${kitchen.w},${kitchen.h}`}</output>
      <output data-testid="bed">{`${item?.x},${item?.y}`}</output>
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
const touch = (id: number, x: number, y: number, isPrimary: boolean) => ({
  pointerId: id,
  pointerType: "touch",
  isPrimary,
  clientX: x,
  clientY: y,
});
const text = (id: string) => screen.getByTestId(id).textContent;

describe("a drag that is let go is not an edit", () => {
  it("history: cancelLive puts back the plan from before the drag", () => {
    let h = createHistory(1);
    h = historyReducer(h, { type: "beginLive" });
    h = historyReducer(h, { type: "live", value: 2 });
    h = historyReducer(h, { type: "live", value: 3 });
    h = historyReducer(h, { type: "cancelLive" });
    expect(h.present).toBe(1);
    expect(h.past).toHaveLength(0);
    expect(h.live).toBe(false);
  });

  it("a pinch puts back a piece of furniture being dragged", () => {
    const onDragCancel = vi.fn();
    const onDragEnd = vi.fn();
    render(<Harness onDragCancel={onDragCancel} onDragEnd={onDragEnd} />);
    const svg = sizeBoard();
    const before = text("bed");
    const piece = svg.querySelector("[data-furniture-id]")!;
    const box = piece.getBoundingClientRect();
    fireEvent.pointerDown(piece, touch(1, box.left + 100, 100, true));
    fireEvent.pointerMove(svg, touch(1, box.left + 160, 160, true));
    expect(text("bed")).not.toBe(before);
    fireEvent.pointerDown(svg, touch(2, 300, 300, false));
    expect(text("bed")).toBe(before);
    expect(onDragCancel).toHaveBeenCalledTimes(1);
    expect(onDragEnd).not.toHaveBeenCalled();
  });

  it("a cancelled touch draws no wall", () => {
    const onDraw = vi.fn();
    render(<Harness drawing onDraw={onDraw} />);
    const svg = sizeBoard();
    const surface = screen.getByTestId("wall-draw-surface");
    fireEvent.pointerDown(surface, touch(1, 100, 100, true));
    fireEvent.pointerMove(svg, touch(1, 300, 100, true));
    expect(document.querySelector("[data-wall-draft]")).not.toBeNull();
    fireEvent.pointerCancel(svg, touch(1, 300, 100, true));
    fireEvent.lostPointerCapture(svg, touch(1, 300, 100, true));
    expect(onDraw).not.toHaveBeenCalled();
    expect(document.querySelector("[data-wall-draft]")).toBeNull();
  });

  it("a cancelled touch puts a dragged room back", () => {
    const onDragCancel = vi.fn();
    const onDragEnd = vi.fn();
    render(<Harness onDragCancel={onDragCancel} onDragEnd={onDragEnd} />);
    const svg = sizeBoard();
    const room = svg.querySelector('[data-room-id="b"] rect')!;
    fireEvent.pointerDown(room, touch(1, 400, 200, true));
    fireEvent.pointerMove(svg, touch(1, 460, 260, true));
    expect(text("kitchen")).not.toBe("5,0,4,4");
    fireEvent.pointerCancel(svg, touch(1, 460, 260, true));
    fireEvent.lostPointerCapture(svg, touch(1, 460, 260, true));
    expect(text("kitchen")).toBe("5,0,4,4");
    expect(onDragCancel).toHaveBeenCalledTimes(1);
    expect(onDragEnd).not.toHaveBeenCalled();
  });

  it("a lifted finger still finishes the drag normally", () => {
    const onDragEnd = vi.fn();
    render(<Harness onDragEnd={onDragEnd} />);
    const svg = sizeBoard();
    const room = svg.querySelector('[data-room-id="b"] rect')!;
    fireEvent.pointerDown(room, touch(1, 400, 200, true));
    fireEvent.pointerMove(svg, touch(1, 460, 200, true));
    fireEvent.pointerUp(svg, touch(1, 460, 200, true));
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(text("kitchen")).not.toBe("5,0,4,4");
  });
});

describe("dark mode keeps the highlight outlines (item 29)", () => {
  it("drops the dark outline class from selected and faulty rooms only", () => {
    render(<Harness selectedId="a" faulty={new Set(["b"])} />);
    const rect = (id: string) =>
      document.querySelector(`[data-room-id="${id}"] > rect`)!;
    expect(rect("a").getAttribute("class")).not.toMatch(/dark:stroke/);
    expect(rect("a").getAttribute("stroke")).toBe("#0f766e");
    expect(rect("b").getAttribute("class")).not.toMatch(/dark:stroke/);
    expect(rect("b").getAttribute("stroke")).toBe("#dc2626");
  });

  it("keeps the dark outline on an ordinary room", () => {
    render(<Harness selectedId="a" />);
    const rect = document.querySelector('[data-room-id="b"] > rect')!;
    expect(rect.getAttribute("class")).toMatch(/dark:stroke-slate-200/);
  });
});

describe("keyboard and focus on the board (item 33)", () => {
  it("moves an edge with the arrow keys on a focused grip", () => {
    render(<Harness selectedId="b" />);
    const grip = document.querySelector(
      '[data-room-handles="b"] [data-handle="e"]',
    ) as SVGElement;
    expect(grip.getAttribute("tabindex")).toBe("0");
    expect(grip.getAttribute("role")).toBe("button");
    fireEvent.keyDown(grip, { key: "ArrowRight" });
    expect(text("kitchen")).toBe("5,0,4.05,4");
    fireEvent.keyDown(grip, { key: "ArrowLeft", shiftKey: true });
    expect(text("kitchen")).toBe("5,0,3.55,4");
  });
});

describe("the focus ring follows a turned room (item 33)", () => {
  it("draws the ring at the room's angle", () => {
    function Turned() {
      const doc = addRoom(emptyPreset("Turned"), {
        id: "t",
        name: "Study",
        x: 1,
        y: 1,
        w: 4,
        h: 2,
      });
      doc.rooms[0] = { ...doc.rooms[0], rotationDeg: 30 };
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
    render(<Turned />);
    const rect = document.querySelector('[data-room-id="t"] > rect')!;
    // jsdom has no keyboard modality; treat this focus as a keyboard one.
    vi.spyOn(rect, "matches").mockReturnValue(true);
    fireEvent.focus(rect);
    const ring = document.querySelector('[data-focus-ring="t"]')!;
    expect(ring.getAttribute("transform")).toBe("rotate(30 3 2)");
  });
});
