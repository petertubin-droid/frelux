/**
 * The size and position readout during a phone-sized drag (Plan Studio,
 * 2027-01-02).
 *
 * On a touch screen the board's toolbar (measure, doors, snap, undo, zoom)
 * takes its own row at the top of the board. The readout that tells you a
 * held room's size and where it is sat in that same row, underneath the
 * toolbar, which was drawn later and covered it for the whole drag. So the
 * number you were dragging towards could not be read.
 *
 * The readout is now drawn above the toolbar's row, and while a room is held
 * the toolbar steps aside: hidden on a touch screen (kept in place, so the
 * drawing does not jump), out of the accessibility tree and inert, then back
 * the moment the room is let go.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(): PresetDocument {
  let doc = emptyPreset("Readout");
  doc = addRoom(doc, { id: "a", name: "Living Room", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 4, y: 0, w: 3, h: 4 });
  return doc;
}

function Harness({ onUndo = () => {} }: { onUndo?: () => void }) {
  const [doc, setDoc] = useState(seed);
  const [selected, setSelected] = useState<string | null>("b");
  return (
    <PresetCanvas
      document={doc}
      selectedId={selected}
      onSelect={setSelected}
      onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
      onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
      onRotateRoom={() => {}}
      onMoveSegment={() => {}}
      // The studio puts its own buttons in the toolbar; one stands in here.
      overlay={
        <button type="button" onClick={onUndo}>
          Undo
        </button>
      }
    />
  );
}

const board = () => document.querySelector("svg[data-zoom]") as SVGSVGElement;
const room = (id: string) =>
  document.querySelector(`[data-room-id="${id}"] > rect`) as SVGRectElement;
const toolbar = () =>
  document.querySelector("[data-board-toolbar]") as HTMLDivElement;
const readout = () => screen.queryByTestId("drag-readout");

function sizeBoard() {
  board().getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: 400,
      height: 400,
      right: 400,
      bottom: 400,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
}
const touch = (x: number, y: number) => ({
  pointerId: 3,
  pointerType: "touch",
  isPrimary: true,
  clientX: x,
  clientY: y,
});

afterEach(() => vi.restoreAllMocks());

/** Every class on the element, so a variant can be checked exactly. */
const classes = (el: Element) => (el.getAttribute("class") ?? "").split(/\s+/);

describe("the size readout while a room is dragged on a phone", () => {
  it("is drawn above the toolbar's row, and the toolbar steps aside", () => {
    render(<Harness />);
    sizeBoard();
    expect(readout()).toBeNull();
    expect(toolbar().hasAttribute("data-stepped-aside")).toBe(false);

    fireEvent.pointerDown(room("b"), touch(300, 200));
    fireEvent.pointerMove(board(), touch(320, 210));

    const shown = readout()!;
    expect(shown).not.toBeNull();
    // Drawn over the toolbar: a higher layer, and it cannot catch the finger.
    expect(classes(shown)).toContain("z-30");
    expect(classes(shown)).toContain("pointer-events-none");
    // Sized to its text but never wider than the board, so it is not cut off
    // or squeezed into a narrow column on a small phone.
    expect(classes(shown)).toContain("w-max");
    expect(classes(shown)).toContain("max-w-[calc(100%-1rem)]");
    // The toolbar is hidden on a touch screen (kept in its row, so the
    // drawing below does not move), and cannot be reached or pressed.
    const bar = toolbar();
    expect(bar.hasAttribute("data-stepped-aside")).toBe(true);
    expect(classes(bar)).toContain(
      "data-[stepped-aside]:[@media(pointer:coarse)]:invisible",
    );
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect(bar.hasAttribute("inert")).toBe(true);
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Zoom in" })).toBeNull();
  });

  it("reads out the held room's size and where it is, updating as it moves", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.pointerDown(room("b"), touch(300, 200));
    fireEvent.pointerMove(board(), touch(300, 200));
    const size = () =>
      readout()!.querySelector("[data-readout-size]")!.textContent!;
    const place = () =>
      readout()!.querySelector("[data-readout-position]")!.textContent!;
    expect(size()).toMatch(/^Kitchen: 3(\.0+)? m × 4(\.0+)? m · 12/);
    expect(place()).toMatch(/^at /);
    const before = place();
    fireEvent.pointerMove(board(), touch(360, 260));
    // The position part follows the room; the size part does not change.
    expect(place()).not.toBe(before);
    expect(size()).toMatch(/^Kitchen: 3(\.0+)? m × 4(\.0+)? m/);
    // The two parts wrap as whole pieces, never mid-number.
    for (const part of ["[data-readout-size]", "[data-readout-position]"]) {
      expect(classes(readout()!.querySelector(part)!)).toContain(
        "whitespace-nowrap",
      );
    }
  });

  it("brings the toolbar back, usable, the moment the room is let go", () => {
    const onUndo = vi.fn();
    render(<Harness onUndo={onUndo} />);
    sizeBoard();
    fireEvent.pointerDown(room("b"), touch(300, 200));
    fireEvent.pointerMove(board(), touch(330, 220));
    expect(toolbar().hasAttribute("inert")).toBe(true);
    fireEvent.pointerUp(board(), touch(330, 220));

    expect(readout()).toBeNull();
    const bar = toolbar();
    expect(bar.hasAttribute("data-stepped-aside")).toBe(false);
    expect(bar.hasAttribute("aria-hidden")).toBe(false);
    expect(bar.hasAttribute("inert")).toBe(false);
    fireEvent.click(within(bar).getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(within(bar).getByRole("button", { name: "Zoom in" })).toBeTruthy();
  });

  it("does the same while a room is resized by a grip", () => {
    render(<Harness />);
    sizeBoard();
    const grip = document.querySelector('[data-handle="e"]') as Element;
    fireEvent.pointerDown(grip, touch(350, 200));
    fireEvent.pointerMove(board(), touch(370, 200));
    expect(readout()).not.toBeNull();
    expect(readout()!.textContent).toMatch(/^Kitchen: /);
    expect(toolbar().hasAttribute("data-stepped-aside")).toBe(true);
    fireEvent.pointerUp(board(), touch(370, 200));
    expect(toolbar().hasAttribute("data-stepped-aside")).toBe(false);
  });

  it("leaves the toolbar alone when nothing is held", () => {
    render(<Harness />);
    sizeBoard();
    // Picking a room with a tap, without dragging, holds nothing afterwards.
    fireEvent.pointerDown(room("a"), touch(100, 100));
    fireEvent.pointerUp(board(), touch(100, 100));
    expect(readout()).toBeNull();
    expect(toolbar().hasAttribute("data-stepped-aside")).toBe(false);
    expect(toolbar().hasAttribute("inert")).toBe(false);
    expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
  });
});
