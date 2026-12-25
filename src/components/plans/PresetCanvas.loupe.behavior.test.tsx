/**
 * Placing rooms by finger (Plan Studio, 2026-12-25).
 *
 * - A finger on a room hid the spot it was being placed on. While a finger or
 *   pen drags, a magnified copy of the plan round the fingertip shows in a
 *   corner away from the finger, with a cross on the exact point.
 * - A round turning knob came out above every chosen room and a finger
 *   reaching for the top edge caught it. It now comes out only on a double
 *   tap of the chosen room, and never during a move or resize.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import {
  LOUPE_COPY_MS,
  LOUPE_PX,
  LOUPE_ZOOM,
  PresetCanvas,
} from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  setRoomRect,
  setRoomRotation,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(): PresetDocument {
  let doc = emptyPreset("Loupe");
  doc = addRoom(doc, { id: "a", name: "Living Room", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 4, y: 0, w: 4, h: 4 });
  return doc;
}

function Harness() {
  const [doc, setDoc] = useState(seed);
  const [selected, setSelected] = useState<string | null>("b");
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId={selected}
        onSelect={setSelected}
        onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
        onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
        onRotateRoom={(id, deg) => setDoc((d) => setRoomRotation(d, id, deg))}
        onMoveSegment={() => {}}
      />
      <button type="button" onClick={() => setSelected(null)}>
        let go
      </button>
    </>
  );
}

const board = () => document.querySelector("svg[data-zoom]") as SVGSVGElement;
/** The room's body, which a finger takes hold of. */
const room = (id: string) =>
  document.querySelector(`[data-room-id="${id}"] > rect`) as SVGRectElement;
const loupe = () =>
  document.querySelector("[data-position-loupe]") as HTMLDivElement;
const grip = () => document.querySelector('[data-rotate-handle="b"]');

function sizeBoard() {
  board().getBoundingClientRect = () =>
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
}
/** Client pixel to plan metres, the board's own "xMidYMid meet" rule. */
function planAt(clientX: number, clientY: number) {
  const [x, y, w, h] = board().getAttribute("viewBox")!.split(" ").map(Number);
  const scale = Math.max(w / 600, h / 600);
  const offX = (600 - w / scale) / 2;
  const offY = (600 - h / scale) / 2;
  return {
    x: x + (clientX - offX) * scale,
    y: y + (clientY - offY) * scale,
    scale,
  };
}
const press = (pointerType: string, x: number, y: number) => ({
  pointerId: 7,
  pointerType,
  isPrimary: true,
  clientX: x,
  clientY: y,
});

/** Presses happen at the given clock time, in milliseconds. */
const clockAt = (ms: number) =>
  vi.spyOn(performance, "now").mockReturnValue(ms);
afterEach(() => vi.restoreAllMocks());

describe("the position loupe", () => {
  it("is hidden until something is dragged", () => {
    render(<Harness />);
    expect(loupe().hidden).toBe(true);
    expect(loupe().dataset.positionLoupe).toBe("off");
  });

  it("shows the plan magnified round the fingertip while a finger drags a room", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.pointerDown(room("b"), press("touch", 450, 300));
    fireEvent.pointerMove(board(), press("touch", 460, 310));
    expect(loupe().hidden).toBe(false);
    const view = loupe()
      .querySelector("svg")!
      .getAttribute("viewBox")!
      .split(" ")
      .map(Number);
    const at = planAt(460, 310);
    const span = (LOUPE_PX * at.scale) / LOUPE_ZOOM;
    expect(view[2]).toBeCloseTo(span, 6);
    expect(view[3]).toBeCloseTo(span, 6);
    // Centred on the fingertip.
    expect(view[0] + view[2] / 2).toBeCloseTo(at.x, 6);
    expect(view[1] + view[3] / 2).toBeCloseTo(at.y, 6);
    // The chosen room in it is the board's own drawing, not one drawn again.
    const use = loupe().querySelector("use")!;
    const target = use.getAttribute("href")!.slice(1);
    expect(board().querySelector(`[id="${target}"]`)).not.toBeNull();
  });

  it("stays out from under the finger", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.pointerDown(room("b"), press("touch", 450, 300));
    fireEvent.pointerMove(board(), press("touch", 460, 420));
    expect(loupe().dataset.side).toBe("left");
    // Finger now in the top-left quarter: the loupe moves to the right.
    fireEvent.pointerMove(board(), press("touch", 100, 80));
    expect(loupe().dataset.side).toBe("right");
  });

  it("goes away when the finger lifts", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.pointerDown(room("b"), press("touch", 450, 300));
    fireEvent.pointerMove(board(), press("touch", 470, 300));
    fireEvent.pointerUp(board(), press("touch", 470, 300));
    expect(loupe().hidden).toBe(true);
  });

  it("stays away for a mouse, which hides nothing", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.pointerDown(room("b"), press("mouse", 450, 300));
    fireEvent.pointerMove(board(), press("mouse", 470, 300));
    expect(loupe().hidden).toBe(true);
  });

  // 2026-12-25: the loupe showed the board through one <use> of the whole
  // drawing, which the browser rebuilds on every change to what it points at,
  // so every pointer step of a drag built a second full copy of the plan.
  it("never mirrors the whole board through <use>", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.pointerDown(room("b"), press("touch", 450, 300));
    fireEvent.pointerMove(board(), press("touch", 460, 310));
    const uses = [...loupe().querySelectorAll("use")];
    expect(uses.length).toBeGreaterThan(0);
    for (const use of uses) {
      const target = document.getElementById(
        use.getAttribute("href")!.slice(1),
      );
      if (!target) continue;
      // What a <use> shows is a part of the chosen room, never a part
      // holding another room.
      expect(target.querySelector('[data-room-id="a"]')).toBeNull();
      expect(
        target.closest(
          "[data-room-id], [data-room-openings], [data-room-handles]",
        ),
      ).not.toBeNull();
    }
  });

  it("holds a copy of the rest of the plan, with the chosen room shown live over it", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.pointerDown(room("b"), press("touch", 450, 300));
    fireEvent.pointerMove(board(), press("touch", 460, 310));
    const copy = loupe().querySelector("[data-loupe-copy]")!;
    expect(copy.querySelector('[data-room-id="a"]')).not.toBeNull();
    // The chosen room is not in the copy (it is shown live), and the copy
    // repeats no id from the board.
    expect(copy.querySelector('[data-room-id="b"]')).toBeNull();
    expect(copy.querySelector("[id]")).toBeNull();
    const live = loupe().querySelector("use")!.getAttribute("href")!.slice(1);
    expect(document.getElementById(live)?.getAttribute("data-room-id")).toBe(
      "b",
    );
  });

  it("refreshes its copy a few times a second, not on every step", () => {
    vi.useFakeTimers();
    try {
      render(<Harness />);
      sizeBoard();
      fireEvent.pointerDown(room("b"), press("touch", 450, 300));
      fireEvent.pointerMove(board(), press("touch", 455, 300));
      const copy = loupe().querySelector("[data-loupe-copy]")!;
      const first = copy.firstElementChild;
      expect(first).not.toBeNull();
      for (let i = 1; i <= 10; i++) {
        fireEvent.pointerMove(board(), press("touch", 455 + i * 3, 300));
      }
      expect(copy.firstElementChild).toBe(first);
      vi.advanceTimersByTime(LOUPE_COPY_MS + 1);
      expect(copy.firstElementChild).not.toBe(first);
      expect(copy.childElementCount).toBe(1);
      fireEvent.pointerUp(board(), press("touch", 485, 300));
      // Let go, the copy is dropped.
      vi.advanceTimersByTime(LOUPE_COPY_MS + 1);
      expect(copy.childElementCount).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("follows a resize grip too", () => {
    render(<Harness />);
    sizeBoard();
    const handle = document.querySelector('[data-handle="e"]') as Element;
    fireEvent.pointerDown(handle, press("pen", 500, 300));
    fireEvent.pointerMove(board(), press("pen", 520, 300));
    expect(loupe().hidden).toBe(false);
  });
});

describe("the turning knob", () => {
  const tap = (at: number) => {
    clockAt(at);
    fireEvent.pointerDown(room("b"), press("touch", 450, 300));
    fireEvent.pointerUp(board(), press("touch", 450, 300));
  };

  it("is not on a chosen room until asked for", () => {
    render(<Harness />);
    expect(grip()).toBeNull();
    tap(1000);
    expect(grip()).toBeNull();
  });

  it("comes out on a double tap and goes back on another", () => {
    render(<Harness />);
    tap(1000);
    tap(1200);
    expect(grip()).not.toBeNull();
    tap(3000);
    tap(3200);
    expect(grip()).toBeNull();
  });

  it("does not take two slow taps for a double tap", () => {
    render(<Harness />);
    tap(1000);
    tap(1600);
    expect(grip()).toBeNull();
  });

  it("is put away while the room is moved, and when the room is let go", () => {
    render(<Harness />);
    sizeBoard();
    tap(1000);
    tap(1200);
    clockAt(5000);
    fireEvent.pointerDown(room("b"), press("touch", 450, 300));
    fireEvent.pointerMove(board(), press("touch", 480, 300));
    expect(grip()).toBeNull();
    fireEvent.pointerUp(board(), press("touch", 480, 300));
    expect(grip()).not.toBeNull();
    fireEvent.click(screen.getByText("let go"));
    expect(grip()).toBeNull();
  });
});
