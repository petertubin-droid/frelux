/**
 * A room stays chosen after it is pressed or dragged (Plan Studio, 2026-12-29).
 *
 * Every drag captures the pointer on the board's <svg> so that redrawing a
 * room's grips or joinery mid-drag never drops it. In a real browser that
 * also moves the click that follows the release onto the <svg> itself (the
 * click goes to the common ancestor of the press and the release), and the
 * board read it as a click on the empty board: the room just let go was
 * deselected and its inspector, with its Left/Top fields, closed. CI's real
 * browser run caught it (drag a room, then its Top field was gone). jsdom
 * does not retarget clicks, so these dispatch the click on the <svg> exactly
 * as Chrome does.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { useState } from "react";

import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(): PresetDocument {
  let doc = emptyPreset("Click");
  doc = addRoom(doc, { id: "a", name: "Living Room", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 6, y: 0, w: 3, h: 3 });
  return doc;
}

const selections: (string | null)[] = [];
function Harness() {
  const [doc, setDoc] = useState(seed);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return (
    <>
      <output data-testid="chosen">{selectedId ?? "none"}</output>
      <PresetCanvas
        document={doc}
        selectedId={selectedId}
        measurements="clean"
        onSelect={(id) => {
          selections.push(id);
          setSelectedId(id);
        }}
        onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
        onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
        onMoveSegment={() => {}}
      />
    </>
  );
}

function board() {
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

function toClient(planX: number, planY: number) {
  const svg = document.querySelector("svg[data-zoom]") as SVGSVGElement;
  const [x, y, w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  const scale = Math.max(w / 600, h / 600);
  return {
    clientX: (planX - x) / scale + (600 - w / scale) / 2,
    clientY: (planY - y) / scale + (600 - h / scale) / 2,
  };
}

const chosen = () => document.querySelector('[data-testid="chosen"]')!.textContent;
const kitchenRect = () => document.querySelector('[data-room-id="b"] rect')!;

describe("the click that follows a press on the board", () => {
  it("keeps a dragged room chosen when the click lands on the board", () => {
    render(<Harness />);
    const svg = board();
    fireEvent.pointerDown(kitchenRect(), {
      ...toClient(7.5, 1.5),
      pointerId: 1,
      pointerType: "mouse",
    });
    fireEvent.pointerMove(svg, { ...toClient(7.5, 2.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(7.5, 3.5), pointerId: 1 });
    fireEvent.pointerUp(svg, { ...toClient(7.5, 3.5), pointerId: 1 });
    // Chrome sends the click to the <svg> that held the capture.
    fireEvent.click(svg, toClient(7.5, 3.5));
    expect(chosen()).toBe("b");
    expect(selections[selections.length - 1]).toBe("b");
    expect(Number(kitchenRect().getAttribute("y"))).toBeGreaterThan(0.5);
  });

  it("keeps a room chosen after a plain click on it", () => {
    render(<Harness />);
    const svg = board();
    fireEvent.pointerDown(kitchenRect(), {
      ...toClient(7.5, 1.5),
      pointerId: 2,
      pointerType: "mouse",
    });
    fireEvent.pointerUp(svg, { ...toClient(7.5, 1.5), pointerId: 2 });
    fireEvent.click(svg, toClient(7.5, 1.5));
    expect(chosen()).toBe("b");
  });

  it("still clears the choice on a real click on the empty board", () => {
    render(<Harness />);
    const svg = board();
    fireEvent.pointerDown(kitchenRect(), { ...toClient(7.5, 1.5), pointerId: 3 });
    fireEvent.pointerUp(svg, { pointerId: 3 });
    fireEvent.click(svg);
    expect(chosen()).toBe("b");
    // A fresh press on the empty grid, then its click: that deselects.
    const grid = document.querySelector('rect[data-board-graph="full"]')!;
    fireEvent.pointerDown(grid, { ...toClient(14, 10), pointerId: 4 });
    fireEvent.pointerUp(grid, { pointerId: 4 });
    fireEvent.click(grid);
    expect(chosen()).toBe("none");
  });

  it("a click on the bare board with no press before it deselects", () => {
    render(<Harness />);
    const svg = board();
    fireEvent.pointerDown(kitchenRect(), { ...toClient(7.5, 1.5), pointerId: 5 });
    fireEvent.pointerUp(svg, { pointerId: 5 });
    fireEvent.click(svg);
    expect(chosen()).toBe("b");
    fireEvent.pointerDown(svg, { pointerId: 6 });
    fireEvent.click(svg);
    expect(chosen()).toBe("none");
  });
});
