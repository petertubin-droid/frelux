/**
 * The two places the arrow pad did not reach:
 * - a door or window in a turned room can be dragged onto another wall, and
 *   the arrow keys follow the screen;
 * - a door or window in a freestanding partition can be tapped, dragged along
 *   its wall, moved with the arrow pad (held to repeat) and the arrow keys.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addOpening,
  addRoom,
  emptyPreset,
  updateOpening,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import {
  addWall,
  addWallOpening,
  moveWallOpening,
  wallsOnFloor,
} from "@/lib/plans/partition-walls";

function sizeBoard() {
  const svg = document.querySelector("svg")!;
  svg.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 600, height: 600, right: 600, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
}

function toClient(p: { x: number; y: number }) {
  const [vx, vy, vw, vh] = document
    .querySelector("svg")!
    .getAttribute("viewBox")!
    .split(/\s+/)
    .map(Number);
  const scale = Math.max(vw / 600, vh / 600);
  const ox = (600 - vw / scale) / 2;
  const oy = (600 - vh / scale) / 2;
  return { clientX: (p.x - vx) / scale + ox, clientY: (p.y - vy) / scale + oy };
}

/* ── Turned room ─────────────────────────────────────────────────────────── */

/** A 4 × 3 m room turned 90°, one window on its south wall at 1000 mm. */
function turnedSeed(): PresetDocument {
  let doc = emptyPreset("Turned");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 3 });
  doc = addOpening(doc, "a", { category: "window", wall: "south" }, "NG");
  const opening = doc.rooms[0].openings![doc.rooms[0].openings!.length - 1];
  doc = { ...doc, rooms: [{ ...doc.rooms[0], rotationDeg: 90, openings: [opening] }] };
  return updateOpening(doc, "a", opening.id, { offsetMm: 1000, widthMm: 1200 });
}

/** A point in the room's own frame, as drawn on the turned board. */
function inTurnedRoom(p: { x: number; y: number }) {
  const cx = 2;
  const cy = 1.5;
  const dx = p.x - cx;
  const dy = p.y - cy;
  // rotate(90): (dx, dy) → (−dy, dx)
  return toClient({ x: cx - dy, y: cy + dx });
}

function TurnedHarness() {
  const [doc, setDoc] = useState(turnedSeed);
  const [chosen, setChosen] = useState<string | null>(null);
  const opening = doc.rooms[0].openings![0];
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId="a"
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
        selectedOpeningId={chosen}
        onSelectOpening={(_r, id) => setChosen(id)}
        onMoveOpening={(r, id, offsetMm) => setDoc((d) => updateOpening(d, r, id, { offsetMm }))}
        onMoveOpeningToWall={(r, id, place) => setDoc((d) => updateOpening(d, r, id, place))}
        onPlaceOpening={(r, id, place) => setDoc((d) => updateOpening(d, r, id, place))}
      />
      <output data-testid="wall">{opening.wall}</output>
      <output data-testid="offset">{opening.offsetMm}</output>
    </>
  );
}

const roomWall = () => screen.getByTestId("wall").textContent;
const roomOffset = () => Number(screen.getByTestId("offset").textContent);
const roomMark = () => document.querySelector("[data-opening-id]") as SVGGElement;

describe("a door or window in a turned room", () => {
  it("slides along its wall in the room's own frame", () => {
    render(<TurnedHarness />);
    sizeBoard();
    fireEvent.pointerDown(roomMark(), { ...inTurnedRoom({ x: 1.6, y: 3 }), pointerId: 1 });
    fireEvent.pointerMove(roomMark(), { ...inTurnedRoom({ x: 2.6, y: 3 }), pointerId: 1 });
    expect(roomWall()).toBe("south");
    expect(roomOffset()).toBe(2000);
    fireEvent.pointerUp(roomMark(), { ...inTurnedRoom({ x: 2.6, y: 3 }), pointerId: 1 });
  });

  it("is carried across the room onto the opposite wall", () => {
    render(<TurnedHarness />);
    sizeBoard();
    fireEvent.pointerDown(roomMark(), { ...inTurnedRoom({ x: 1.6, y: 3 }), pointerId: 1 });
    fireEvent.pointerMove(roomMark(), { ...inTurnedRoom({ x: 2.6, y: 0.1 }), pointerId: 1 });
    expect(roomWall()).toBe("north");
    expect(roomOffset()).toBe(2000);
    fireEvent.pointerUp(roomMark(), { ...inTurnedRoom({ x: 2.6, y: 0.1 }), pointerId: 1 });
  });

  it("is carried round the corner onto a side wall", () => {
    render(<TurnedHarness />);
    sizeBoard();
    fireEvent.pointerDown(roomMark(), { ...inTurnedRoom({ x: 1.6, y: 3 }), pointerId: 1 });
    fireEvent.pointerMove(roomMark(), { ...inTurnedRoom({ x: 4.3, y: 1.5 }), pointerId: 1 });
    expect(roomWall()).toBe("east");
    expect(roomOffset()).toBe(900);
    fireEvent.pointerUp(roomMark(), { ...inTurnedRoom({ x: 4.3, y: 1.5 }), pointerId: 1 });
  });

  it("arrow keys follow the screen: in a room turned 90°, the south wall faces left, so Up and Down slide along it", () => {
    render(<TurnedHarness />);
    sizeBoard();
    fireEvent.keyDown(roomMark(), { key: "ArrowUp" });
    expect(roomWall()).toBe("south");
    expect(roomOffset()).toBe(950);
    fireEvent.keyDown(roomMark(), { key: "ArrowDown" });
    fireEvent.keyDown(roomMark(), { key: "ArrowDown" });
    expect(roomOffset()).toBe(1050);
    // On screen, Left points out of the room through the south wall: nothing.
    fireEvent.keyDown(roomMark(), { key: "ArrowLeft" });
    expect(roomWall()).toBe("south");
    expect(roomOffset()).toBe(1050);
    // Right points across the room, to the north wall.
    fireEvent.keyDown(roomMark(), { key: "ArrowRight" });
    expect(roomWall()).toBe("north");
  });
});

/* ── Freestanding partition ──────────────────────────────────────────────── */

/** A 5 m partition across the board with a 900 mm door at 1000 mm. */
function partitionSeed(): PresetDocument {
  let doc = emptyPreset("Partition");
  doc = addRoom(doc, { id: "a", name: "Hall", x: 0, y: 0, w: 6, h: 4 });
  doc = { ...doc, rooms: [{ ...doc.rooms[0], openings: [] }] };
  doc = addWall(doc, { x: 0.5, y: 2 }, { x: 5.5, y: 2 });
  const id = doc.partitions![0].id;
  return addWallOpening(doc, id, { category: "door", widthMm: 900, offsetMm: 1000 });
}

const counts = { live: 0, placed: 0, selected: 0 };

function PartitionHarness({ withPad = true }: { withPad?: boolean }) {
  const [doc, setDoc] = useState(partitionSeed);
  const [wallId, setWallId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const opening = doc.partitions![0].openings![0];
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId={null}
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
        walls={wallsOnFloor(doc, 0)}
        selectedWallId={wallId}
        onSelectWall={(id) => {
          setWallId(id);
          setOpeningId(null);
        }}
        onMoveWallTo={() => {}}
        selectedWallOpeningId={openingId}
        onSelectWallOpening={(w, o) => {
          counts.selected += 1;
          setWallId(w);
          setOpeningId(o);
        }}
        onMoveWallOpening={(w, o, offsetMm) => {
          counts.live += 1;
          setDoc((d) => moveWallOpening(d, w, o, offsetMm));
        }}
        {...(withPad
          ? {
              onPlaceWallOpening: (w: string, o: string, offsetMm: number) => {
                counts.placed += 1;
                setDoc((d) => moveWallOpening(d, w, o, offsetMm));
              },
            }
          : {})}
      />
      <output data-testid="offset">{opening.offsetMm}</output>
    </>
  );
}

const offset = () => Number(screen.getByTestId("offset").textContent);
const doorMark = () => document.querySelector("[data-wall-opening-id]") as SVGGElement;
const pad = () => document.querySelector("[data-wall-opening-pad]");
const press = (name: string) => {
  const button = screen.getByRole("button", { name });
  fireEvent.pointerDown(button, { pointerId: 2 });
  fireEvent.pointerUp(button, { pointerId: 2 });
  return button;
};
const tap = () => {
  fireEvent.pointerDown(doorMark(), { ...toClient({ x: 1.95, y: 2 }), pointerId: 1 });
  fireEvent.pointerUp(doorMark(), { ...toClient({ x: 1.95, y: 2 }), pointerId: 1 });
};

afterEach(() => {
  counts.live = 0;
  counts.placed = 0;
  counts.selected = 0;
  vi.useRealTimers();
});

describe("a door in a freestanding partition", () => {
  it("can be tapped on the board, which chooses it and shows two arrows along the wall", () => {
    render(<PartitionHarness />);
    sizeBoard();
    expect(pad()).toBeNull();
    tap();
    expect(counts.selected).toBe(1);
    expect(doorMark().getAttribute("data-wall-opening-selected")).toBe("true");
    expect(pad()).not.toBeNull();
    const arrows = pad()!.querySelectorAll("[data-pad-direction]");
    expect(arrows).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Move door left" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Move door right" })).toBeTruthy();
  });

  it("moves 50 mm a press each way", () => {
    render(<PartitionHarness />);
    sizeBoard();
    tap();
    press("Move door right");
    expect(offset()).toBe(1050);
    press("Move door left");
    press("Move door left");
    expect(offset()).toBe(950);
    expect(counts.placed).toBe(3);
  });

  it("held down, keeps moving and stops at the wall's end nib (5000 − 900 − 50 = 4050)", () => {
    vi.useFakeTimers();
    render(<PartitionHarness />);
    sizeBoard();
    tap();
    const right = screen.getByRole("button", { name: "Move door right" });
    fireEvent.pointerDown(right, { pointerId: 2 });
    act(() => {
      vi.advanceTimersByTime(400 + 70 * 120);
    });
    fireEvent.pointerUp(right, { pointerId: 2 });
    expect(offset()).toBe(4050);
    expect(
      screen.getByRole("button", { name: "Move door right" }).getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("letting go stops a held arrow", () => {
    vi.useFakeTimers();
    render(<PartitionHarness />);
    sizeBoard();
    tap();
    const right = screen.getByRole("button", { name: "Move door right" });
    fireEvent.pointerDown(right, { pointerId: 2 });
    act(() => {
      vi.advanceTimersByTime(400 + 70 * 2);
    });
    fireEvent.pointerUp(right, { pointerId: 2 });
    const stopped = offset();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(offset()).toBe(stopped);
    expect(stopped).toBe(1150);
  });

  it("arrow keys move it along the wall; Up and Down, across a level wall, do nothing; Shift moves 500 mm", () => {
    render(<PartitionHarness />);
    sizeBoard();
    fireEvent.keyDown(doorMark(), { key: "ArrowRight" });
    expect(offset()).toBe(1050);
    fireEvent.keyDown(doorMark(), { key: "ArrowUp" });
    fireEvent.keyDown(doorMark(), { key: "ArrowDown" });
    expect(offset()).toBe(1050);
    fireEvent.keyDown(doorMark(), { key: "ArrowRight", shiftKey: true });
    expect(offset()).toBe(1500);
    fireEvent.keyDown(doorMark(), { key: "ArrowLeft" });
    expect(offset()).toBe(1450);
  });

  it("a pad arrow works from the keyboard too (Enter)", () => {
    render(<PartitionHarness />);
    sizeBoard();
    tap();
    fireEvent.keyDown(screen.getByRole("button", { name: "Move door right" }), { key: "Enter" });
    expect(offset()).toBe(1050);
  });

  it("dragged, slides along the wall only, on the 50 mm grid", () => {
    render(<PartitionHarness />);
    sizeBoard();
    fireEvent.pointerDown(doorMark(), { ...toClient({ x: 1.95, y: 2 }), pointerId: 1 });
    // 1.02 m right and 0.8 m off the wall: only the along-wall part counts.
    fireEvent.pointerMove(doorMark(), { ...toClient({ x: 2.97, y: 2.8 }), pointerId: 1 });
    expect(offset()).toBe(2000);
    fireEvent.pointerUp(doorMark(), { ...toClient({ x: 2.97, y: 2.8 }), pointerId: 1 });
    expect(counts.live).toBeGreaterThan(0);
  });

  it("without a place handler there is no pad (read-only boards)", () => {
    render(<PartitionHarness withPad={false} />);
    sizeBoard();
    tap();
    expect(pad()).toBeNull();
  });
});
