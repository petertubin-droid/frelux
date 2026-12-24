/**
 * A drag redraws only what it moves (Plan Studio, 2026-12-24).
 *
 * Every pointer step of a room drag used to draw every room on the floor again,
 * which on a large plan and a low-end phone left the room trailing the finger.
 * The rooms the drag leaves alone now keep the drawing they had when it began.
 * These count how often the board writes each room's floor area: on a clean
 * board every room but the chosen one writes it once, in its own drawing, and
 * nothing else on the board writes those sizes (the chosen kitchen is the
 * only 9 m² room and the plan total is 69 m²). They also check the drawing is
 * still right: the moved room follows the pointer, the others stay put, and a
 * room changed by something else mid-drag is drawn as it now is.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { useState } from "react";

import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";

/** Room id by its floor area; 16 and 4 m² are each two rooms. */
const AREA_ROOMS: Record<number, string[]> = {
  20: ["a"],
  9: ["b"],
  16: ["c", "d"],
  4: ["e", "f"],
};
const drawn = { areas: [] as number[] };
const formatArea = (squareMetres: number) => {
  drawn.areas.push(Math.round(squareMetres * 100) / 100);
  return `${squareMetres.toFixed(1)} m²`;
};
/** The rooms whose drawing was worked out, as far as their areas tell. */
const drawnRooms = () =>
  new Set(drawn.areas.flatMap((area) => AREA_ROOMS[area] ?? []));

function seed(): PresetDocument {
  let doc = emptyPreset("Drag");
  const rooms = [
    ["a", "Living Room", 0, 0, 5, 4],
    ["b", "Kitchen", 9, 6, 3, 3],
    ["c", "Bedroom 1", 5, 0, 4, 4],
    ["d", "Bedroom 2", 0, 4, 4, 4],
    ["e", "Bath", 4, 4, 2, 2],
    ["f", "Store", 6, 4, 2, 2],
  ] as const;
  for (const [id, name, x, y, w, h] of rooms) {
    doc = addRoom(doc, { id, name, x, y, w, h });
  }
  return doc;
}

let api: { set: (next: (doc: PresetDocument) => PresetDocument) => void };
function Harness() {
  const [doc, setDoc] = useState(seed);
  api = { set: (next) => act(() => setDoc(next)) };
  return (
    <PresetCanvas
      document={doc}
      selectedId="b"
      measurements="clean"
      formatArea={formatArea}
      onSelect={() => {}}
      onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
      onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
      onMoveSegment={() => {}}
    />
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

function toClient(planX: number, planY: number) {
  const svg = document.querySelector("svg[data-zoom]") as SVGSVGElement;
  const [x, y, w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  const scale = Math.max(w / 600, h / 600);
  return {
    clientX: (planX - x) / scale + (600 - w / scale) / 2,
    clientY: (planY - y) / scale + (600 - h / scale) / 2,
  };
}

const rectOf = (id: string) => {
  const rect = document.querySelector(`[data-room-id="${id}"] rect`)!;
  return ["x", "y", "width", "height"].map((name) =>
    Number(rect.getAttribute(name)),
  );
};

/** Press the kitchen and move it right in whole-metre steps. */
function startDrag() {
  const svg = sizeBoard();
  const kitchen = document.querySelector('[data-room-id="b"] rect')!;
  fireEvent.pointerDown(kitchen, { ...toClient(10, 7), pointerId: 1 });
  return {
    svg,
    step: (planX: number) =>
      fireEvent.pointerMove(svg, { ...toClient(planX, 7), pointerId: 1 }),
    end: () => fireEvent.pointerUp(svg, { pointerId: 1 }),
  };
}

beforeEach(() => {
  drawn.areas = [];
});

describe("a room drag redraws only the room it moves", () => {
  it("moves the kitchen four times without drawing any other room again", () => {
    render(<Harness />);
    const others = ["a", "c", "d", "e", "f"].map((id) => [id, rectOf(id)]);
    const drag = startDrag();
    drag.step(10.5); // the first step: the drag is now under way
    drawn.areas = [];
    for (const x of [11, 12, 13, 14]) drag.step(x);
    expect(rectOf("b")[0]).toBe(13);
    const redrawn = drawnRooms();
    redrawn.delete("b"); // the size readout beside the moving kitchen
    expect([...redrawn]).toEqual([]);
    for (const [id, rect] of others) expect(rectOf(id as string)).toEqual(rect);
    drag.end();
  });

  it("a change made with no drag under way draws every room, as before", () => {
    // The count catches the old behaviour: without the drag's hold, moving
    // the kitchen works out all five other rooms' drawings again.
    render(<Harness />);
    drawn.areas = [];
    api.set((d) => setRoomRect(d, "b", { x: 11 }));
    expect(drawnRooms()).toEqual(new Set(["a", "c", "d", "e", "f"]));
  });

  it("draws a room changed by something else mid-drag as it now is", () => {
    render(<Harness />);
    const drag = startDrag();
    drag.step(11);
    api.set((d) => setRoomRect(d, "a", { w: 4 }));
    drag.step(12);
    expect(rectOf("a")[2]).toBe(4);
    expect(rectOf("b")[0]).toBe(11);
    drag.end();
  });

  it("draws every room fresh once the drag is let go", () => {
    render(<Harness />);
    const drag = startDrag();
    drag.step(11);
    drag.end();
    drawn.areas = [];
    api.set((d) => ({ ...d, name: "Renamed" }));
    expect(drawnRooms()).toEqual(new Set(["a", "c", "d", "e", "f"]));
  });

  it("a second drag starts from the plan as it is, not as the first one left it", () => {
    render(<Harness />);
    let drag = startDrag();
    drag.step(11);
    drag.end();
    api.set((d) => setRoomRect(d, "c", { h: 3 }));
    drag = startDrag();
    drag.step(11.5);
    drag.step(12.5);
    expect(rectOf("c")[3]).toBe(3);
    drag.end();
  });
});
