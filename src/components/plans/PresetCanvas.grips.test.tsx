/**
 * The board's grips and zoom (Plan Studio upgrade, 2026-12-12).
 *
 * A room had grips on its corners only, and every corner showed the same
 * diagonal cursor. Pulling the left or top edge past the room's minimum slid the
 * whole room instead of stopping. These drive the grips the way a pointer does
 * and read back the room the document holds.
 */
import { describe, expect, it } from "vitest";
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living Room", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 4, y: 0, w: 3, h: 4 });
  return doc;
}

function Harness({ errors }: { errors?: Set<string> }) {
  const [doc, setDoc] = useState(seed);
  const kitchen = doc.rooms.find((r) => r.id === "b")!;
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId="b"
        onSelect={() => {}}
        onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
        onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
        onMoveSegment={() => {}}
        errorRoomIds={errors}
      />
      <output data-testid="kitchen">{`${kitchen.x},${kitchen.y},${kitchen.w},${kitchen.h}`}</output>
    </>
  );
}

function sizeBoard() {
  const svg = document.querySelector("svg[data-zoom]") as SVGSVGElement;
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
const grip = (name: string) =>
  document.querySelector(`[data-handle="${name}"]`) as SVGRectElement;

describe("PresetCanvas grips", () => {
  it("offers eight grips, each with a cursor for its direction", () => {
    render(<Harness />);
    for (const [handle, cursor] of [
      ["n", "ns-resize"],
      ["s", "ns-resize"],
      ["e", "ew-resize"],
      ["w", "ew-resize"],
      ["ne", "nesw-resize"],
      ["sw", "nesw-resize"],
      ["nw", "nwse-resize"],
      ["se", "nwse-resize"],
    ]) {
      expect(grip(handle)).not.toBeNull();
      expect(grip(handle).style.cursor).toBe(cursor);
    }
    expect(
      screen.getByLabelText("Resize Kitchen from the left edge"),
    ).toBeDefined();
  });

  it("widens a room from its right edge and leaves the left edge", () => {
    render(<Harness />);
    const svg = sizeBoard();
    fireEvent.pointerDown(grip("e"), {
      clientX: 400,
      clientY: 300,
      pointerId: 1,
    });
    fireEvent.pointerMove(svg, { clientX: 451, clientY: 340, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const [x, y, w, h] = kitchen();
    expect(x).toBe(4);
    expect(y).toBe(0);
    expect(w).toBeGreaterThan(3.9);
    expect(h).toBe(4);
  });

  it("stops the left edge at the minimum instead of sliding the room", () => {
    render(<Harness />);
    const svg = sizeBoard();
    fireEvent.pointerDown(grip("w"), {
      clientX: 300,
      clientY: 300,
      pointerId: 1,
    });
    fireEvent.pointerMove(svg, { clientX: 590, clientY: 300, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const [x, , w] = kitchen();
    expect(w).toBeCloseTo(1.5);
    expect(x + w).toBeCloseTo(7);
  });

  it("raises the top edge from the north grip and keeps the bottom", () => {
    render(<Harness />);
    const svg = sizeBoard();
    fireEvent.pointerDown(grip("n"), {
      clientX: 300,
      clientY: 200,
      pointerId: 1,
    });
    fireEvent.pointerMove(svg, { clientX: 300, clientY: 260, pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const [, y, , h] = kitchen();
    expect(y).toBeGreaterThan(1);
    expect(y + h).toBeCloseTo(4);
  });

  it("outlines a room an error names", () => {
    render(<Harness errors={new Set(["a"])} />);
    expect(
      document.querySelector('[data-room-id="a"]')?.getAttribute("data-faulty"),
    ).toBe("true");
    expect(
      document.querySelector('[data-room-id="b"]')?.getAttribute("data-faulty"),
    ).toBeNull();
  });
});

describe("PresetCanvas zoom", () => {
  const viewBox = () =>
    (document.querySelector("svg[data-zoom]") as SVGSVGElement)
      .getAttribute("viewBox")!
      .split(" ")
      .map(Number);

  it("zooms in and back out to the whole plan", () => {
    render(<Harness />);
    const [, , fullW] = viewBox();
    expect(screen.getByRole("button", { name: "Zoom out" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    const [, , zoomedW] = viewBox();
    expect(zoomedW).toBeLessThan(fullW * 0.7);
    expect(screen.getByLabelText("Zoom level").textContent).toBe("156%");
    fireEvent.click(screen.getByRole("button", { name: "Fit the plan" }));
    expect(viewBox()[2]).toBeCloseTo(fullW);
  });

  it("zooms on Ctrl + wheel, and a plain wheel leaves it alone", () => {
    render(<Harness />);
    const svg = sizeBoard();
    const [, , fullW] = viewBox();
    fireEvent.wheel(svg, { deltaY: -100 });
    expect(viewBox()[2]).toBeCloseTo(fullW);
    // The test DOM drops modifier keys from a WheelEvent's init, so the key is
    // set on the event itself.
    const pinch = createEvent.wheel(svg, { deltaY: -100 });
    Object.defineProperty(pinch, "ctrlKey", { value: true });
    fireEvent(svg, pinch);
    expect(viewBox()[2]).toBeLessThan(fullW);
  });

  it("pans a zoomed board by dragging the empty grid", () => {
    render(<Harness />);
    const svg = sizeBoard();
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    const [x0] = viewBox();
    const grid = svg.querySelector('rect[fill="url(#preset-grid-major)"]')!;
    fireEvent.pointerDown(grid, { clientX: 300, clientY: 300, pointerId: 2 });
    fireEvent.pointerMove(svg, { clientX: 250, clientY: 300, pointerId: 2 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    expect(viewBox()[0]).toBeGreaterThan(x0);
    // The rooms did not move: a pan is a view change, not an edit.
    expect(kitchen()).toEqual([4, 0, 3, 4]);
  });

  it("gives the grips a finger's target on a touch screen", () => {
    // 14 px is a mouse target. The grips are clamped in plan metres, so the
    // comparison is made on the same plan: only the pointer changes.
    const original = window.matchMedia;
    const coarse = (() => ({
      matches: true,
      media: "(pointer: coarse)",
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;

    const fine = render(<Harness />);
    const fineWidth = Number(
      fine.container.querySelector('[data-handle="e"]')?.getAttribute("width"),
    );
    fine.unmount();

    window.matchMedia = coarse;
    const touch = render(<Harness />);
    const touchWidth = Number(
      touch.container.querySelector('[data-handle="e"]')?.getAttribute("width"),
    );
    window.matchMedia = original;

    expect(fineWidth).toBeGreaterThan(0);
    expect(touchWidth).toBeGreaterThan(fineWidth * 1.5);
  });
});
