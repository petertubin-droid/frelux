/**
 * The board's magnet (Plan Studio, 2026-12-12).
 *
 * A room could be put on the grid and still be a step away from the room beside
 * it, so lining two walls up meant reading the numbers and typing them back. The
 * magnet holds an edge or a centre when one comes within reach and draws the
 * line it is holding, and it can be switched off for a drawing that has to be
 * nudged freehand. These drive it the way a pointer does and read back both the
 * room the document holds and the guide the board draws.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addOpening,
  addRoom,
  emptyPreset,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";

/** Two rooms, and a third the test drags. */
function seed(): PresetDocument {
  let doc = emptyPreset("Magnet");
  doc = addRoom(doc, { id: "a", name: "Living Room", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 5, y: 5, w: 2, h: 3 });
  return doc;
}

function Harness({ magnet }: { magnet?: boolean }) {
  const [doc, setDoc] = useState(seed);
  const kitchen = doc.rooms.find((room) => room.id === "b")!;
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId="b"
        magnet={magnet}
        onSelect={() => {}}
        // The page takes a move to the millimetre, so an alignment the board
        // held survives the trip to the document.
        onMoveRoom={(id, x, y) =>
          setDoc((d) => setRoomRect(d, id, { x, y }, 0.001))
        }
        onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
        onMoveSegment={() => {}}
        onMoveOpening={(id, openingId, offsetMm) =>
          setDoc((d) => ({
            ...d,
            rooms: d.rooms.map((room) =>
              room.id === id
                ? {
                    ...room,
                    openings: (room.openings ?? []).map((opening) =>
                      opening.id === openingId
                        ? { ...opening, offsetMm }
                        : opening,
                    ),
                  }
                : room,
            ),
          }))
        }
      />
      <output data-testid="kitchen">{`${kitchen.x},${kitchen.y}`}</output>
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

/** Where a plan coordinate lands on the board, from the board's own viewBox. */
function toClient(planX: number, planY: number) {
  const svg = document.querySelector("svg[data-zoom]") as SVGSVGElement;
  const [x, y, w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  const scale = Math.max(w / 600, h / 600);
  const offsetX = (600 - w / scale) / 2;
  const offsetY = (600 - h / scale) / 2;
  return {
    clientX: (planX - x) / scale + offsetX,
    clientY: (planY - y) / scale + offsetY,
  };
}

const kitchen = () =>
  screen.getByTestId("kitchen").textContent!.split(",").map(Number);

/** Drag a room by its body from one plan point to another. */
function dragRoom(fromX: number, fromY: number, toX: number, toY: number) {
  const svg = sizeBoard();
  const room = document.querySelector('[data-room-id="b"] rect') as Element;
  const from = toClient(fromX, fromY);
  const to = toClient(toX, toY);
  fireEvent.pointerDown(room, { ...from, pointerId: 1 });
  fireEvent.pointerMove(svg, { ...to, pointerId: 1 });
  return svg;
}

describe("room magnet", () => {
  it("butts a room against its neighbour when it comes near", () => {
    render(<Harness />);
    // The kitchen's top edge is at y = 5; the living room's bottom edge is at
    // 4. Dropping it just above 4 snaps it flush.
    const svg = dragRoom(6, 6, 6, 5.05);
    const [, y] = kitchen();
    expect(y).toBe(4);
    const guides = document.querySelector("[data-magnet-guides]");
    expect(guides).not.toBeNull();
    expect(guides!.querySelectorAll("line").length).toBeGreaterThan(0);
    fireEvent.pointerUp(svg, { pointerId: 1 });
    // The guide is a drag-time mark, not part of the drawing.
    expect(document.querySelector("[data-magnet-guides]")).toBeNull();
  });

  it("lines a centre up with the neighbour's centre", () => {
    render(<Harness />);
    // The living room is 4 wide, so its centre is x = 2; a 2 m room centred on
    // it starts at 1.
    dragRoom(6, 6, 2.05, 6);
    const [x] = kitchen();
    expect(x).toBe(1);
  });

  it("leaves the room alone when it is out of reach", () => {
    render(<Harness />);
    dragRoom(6, 6, 6.6, 6.6);
    const [x, y] = kitchen();
    expect(x).toBe(5.6);
    expect(y).toBe(5.6);
    expect(document.querySelector("[data-magnet-guides]")).toBeNull();
  });

  it("holds a centre that sits half a grid step off the 50 mm grid", () => {
    // 3.55 and 2 m are both on the grid, but their centres are 1.775 and 1.0:
    // a centre-aligned pair starts at 0.775, which is not a grid step at all.
    function OddHarness() {
      const [doc, setDoc] = useState(() => {
        let next = emptyPreset("Odd");
        next = addRoom(next, {
          id: "a",
          name: "Living",
          x: 0,
          y: 0,
          w: 3.55,
          h: 4,
        });
        next = addRoom(next, {
          id: "b",
          name: "Kitchen",
          x: 5,
          y: 5,
          w: 2,
          h: 3,
        });
        return next;
      });
      const kitchenRoom = doc.rooms.find((room) => room.id === "b")!;
      return (
        <>
          <PresetCanvas
            document={doc}
            selectedId="b"
            onSelect={() => {}}
            onMoveRoom={(id, x, y) =>
              setDoc((d) => setRoomRect(d, id, { x, y }, 0.001))
            }
            onResizeRoom={() => {}}
            onMoveSegment={() => {}}
          />
          <output data-testid="kitchen">{`${kitchenRoom.x},${kitchenRoom.y}`}</output>
        </>
      );
    }
    render(<OddHarness />);
    // From x = 5 towards 0.78: a 4.22 m pull, which the grid makes 4.2, so the
    // room lands at 0.8 and the magnet carries it to 0.775.
    dragRoom(6, 6, 1.78, 6);
    const [x] = kitchen();
    expect(x).toBe(0.775);
  });

  it("ignores rooms on another floor", () => {
    // A duplex is two drawings. The room above must not pull the room below.
    function TwoFloors() {
      const [doc, setDoc] = useState(() => {
        let next = emptyPreset("Duplex");
        next = addRoom(next, {
          id: "a",
          name: "Living",
          x: 0,
          y: 0,
          w: 4,
          h: 4,
        });
        next = addRoom(next, {
          id: "b",
          name: "Kitchen",
          x: 5,
          y: 5,
          w: 2,
          h: 3,
          floor: 1,
        });
        return next;
      });
      const kitchenRoom = doc.rooms.find((room) => room.id === "b")!;
      return (
        <>
          <PresetCanvas
            document={doc}
            selectedId="b"
            floor={1}
            onSelect={() => {}}
            onMoveRoom={(id, x, y) =>
              setDoc((d) => setRoomRect(d, id, { x, y }, 0.001))
            }
            onResizeRoom={() => {}}
            onMoveSegment={() => {}}
          />
          <output data-testid="kitchen">{`${kitchenRoom.x},${kitchenRoom.y}`}</output>
        </>
      );
    }
    render(<TwoFloors />);
    // Only the upstairs room is drawn, so the downstairs living room's edges are
    // not candidates: the kitchen keeps the grid position it was dragged to.
    dragRoom(6, 6, 5.05, 5.05);
    const [x, y] = kitchen();
    expect(x).toBe(4.05);
    expect(y).toBe(4.05);
    expect(document.querySelector("[data-magnet-guides]")).toBeNull();
  });

  it("moves freehand when the magnet is switched off", () => {
    render(<Harness magnet={false} />);
    dragRoom(6, 6, 6, 5.05);
    const [, y] = kitchen();
    // Moved 0.95 m up from y = 5: on the 50 mm grid, and only there.
    expect(y).toBe(4.05);
    expect(document.querySelector("[data-magnet-guides]")).toBeNull();
  });
});

describe("opening magnet", () => {
  function withDoor(): PresetDocument {
    let doc = emptyPreset("Doors");
    // No counted openings: the door added below is the only one on the board,
    // so the test drags the opening it means to drag.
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
    return addOpening(doc, "a", {
      category: "internal_door",
      wall: "south",
      widthMm: 900,
      heightMm: 2100,
      offsetMm: 0,
    });
  }

  function DoorHarness() {
    const [doc, setDoc] = useState(withDoor);
    const opening = doc.rooms[0].openings![0];
    return (
      <>
        <PresetCanvas
          document={doc}
          selectedId="a"
          onSelect={() => {}}
          onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
          onResizeRoom={() => {}}
          onMoveSegment={() => {}}
          onMoveOpening={(roomId, openingId, offsetMm) =>
            setDoc((d) => ({
              ...d,
              rooms: d.rooms.map((room) =>
                room.id === roomId
                  ? {
                      ...room,
                      openings: (room.openings ?? []).map((entry) =>
                        entry.id === openingId ? { ...entry, offsetMm } : entry,
                      ),
                    }
                  : room,
              ),
            }))
          }
        />
        <output data-testid="door">{opening.offsetMm}</output>
      </>
    );
  }

  it("holds a door on the middle of a vertical wall too", () => {
    function EastHarness() {
      const [doc, setDoc] = useState(() => {
        let next = emptyPreset("East");
        next = addRoom(next, {
          id: "a",
          name: "Living Room",
          x: 0,
          y: 0,
          w: 4,
          h: 4,
          doors: 0,
          windows: 0,
        });
        return addOpening(next, "a", {
          category: "internal_door",
          wall: "east",
          widthMm: 900,
          heightMm: 2100,
          offsetMm: 0,
        });
      });
      const door = doc.rooms[0].openings![0];
      return (
        <>
          <PresetCanvas
            document={doc}
            selectedId="a"
            onSelect={() => {}}
            onMoveRoom={() => {}}
            onResizeRoom={() => {}}
            onMoveSegment={() => {}}
            onMoveOpening={(roomId, openingId, offsetMm) =>
              setDoc((d) => ({
                ...d,
                rooms: d.rooms.map((room) =>
                  room.id === roomId
                    ? {
                        ...room,
                        openings: (room.openings ?? []).map((entry) =>
                          entry.id === openingId
                            ? { ...entry, offsetMm }
                            : entry,
                        ),
                      }
                    : room,
                ),
              }))
            }
          />
          <output data-testid="door">{door.offsetMm}</output>
        </>
      );
    }
    render(<EastHarness />);
    const svg = sizeBoard();
    const door = document.querySelector(
      "[data-opening-id] [data-opening-grip]",
    ) as Element;
    // The east wall runs top to bottom and is 4 m: a 900 mm door is centred at
    // 1550 mm from the north corner.
    fireEvent.pointerDown(door, { ...toClient(4, 0.45), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(4, 1.9), pointerId: 1 });
    expect(Number(screen.getByTestId("door").textContent)).toBe(1550);
    // The tick runs across the room, because the wall is vertical.
    const tick = document.querySelector("[data-opening-hold]")!;
    expect(Number(tick.getAttribute("x1"))).toBe(0);
    expect(Number(tick.getAttribute("x2"))).toBe(4);
    expect(Number(tick.getAttribute("y1"))).toBeCloseTo(2, 2);
  });

  it("holds a dragged door on the middle of its wall", () => {
    render(<DoorHarness />);
    const svg = sizeBoard();
    const door = document.querySelector(
      "[data-opening-id] [data-opening-grip]",
    ) as Element;
    // The door starts at the west corner; drag it to roughly the middle of a
    // 4 m wall, where a 900 mm door is centred at 1550 mm.
    const from = toClient(0.45, 4);
    const to = toClient(1.9, 4);
    fireEvent.pointerDown(door, { ...from, pointerId: 1 });
    fireEvent.pointerMove(svg, { ...to, pointerId: 1 });
    expect(Number(screen.getByTestId("door").textContent)).toBe(1550);
    expect(document.querySelector("[data-opening-hold]")).not.toBeNull();
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(document.querySelector("[data-opening-hold]")).toBeNull();
  });
});
