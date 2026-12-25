/**
 * Tap a door or window: an arrow pad appears on the board round it. Arrows
 * along its wall slide it 50 mm a press (held, they keep going); arrows across
 * it send it to the opposite wall; arrow keys do the same, Shift by 500 mm.
 * Dragging it far enough towards another wall carries it onto that wall.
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

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 3 });
  doc = addOpening(doc, "a", { category: "window", wall: "south" }, "NG");
  // Only the window: the room's default door and windows are set aside.
  const opening = doc.rooms[0].openings![doc.rooms[0].openings!.length - 1];
  doc = { ...doc, rooms: [{ ...doc.rooms[0], openings: [opening] }] };
  return updateOpening(doc, "a", opening.id, { offsetMm: 1000, widthMm: 1200 });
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

/** The screen point of a plan point, by the board's own fit. */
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

const edits = { live: 0, placed: 0 };
function Harness({ withPad = true }: { withPad?: boolean }) {
  const [doc, setDoc] = useState(seed);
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
        onMoveOpening={(r, id, offsetMm) =>
          setDoc((d) => updateOpening(d, r, id, { offsetMm }))
        }
        onMoveOpeningToWall={(r, id, place) => {
          edits.live += 1;
          setDoc((d) => updateOpening(d, r, id, place));
        }}
        {...(withPad
          ? {
              onPlaceOpening: (
                r: string,
                id: string,
                place: {
                  wall: "north" | "south" | "east" | "west";
                  offsetMm: number;
                },
              ) => {
                edits.placed += 1;
                setDoc((d) => updateOpening(d, r, id, place));
              },
            }
          : {})}
      />
      <output data-testid="wall">{opening.wall}</output>
      <output data-testid="offset">{opening.offsetMm}</output>
    </>
  );
}

const wall = () => screen.getByTestId("wall").textContent;
const offset = () => Number(screen.getByTestId("offset").textContent);
const mark = () => document.querySelector("[data-opening-id]") as SVGGElement;
const pad = () => document.querySelector("[data-opening-pad]");
const press = (name: string) => {
  const button = screen.getByRole("button", { name });
  fireEvent.pointerDown(button, { pointerId: 2 });
  fireEvent.pointerUp(button, { pointerId: 2 });
  return button;
};

afterEach(() => {
  edits.live = 0;
  edits.placed = 0;
  vi.useRealTimers();
});

describe("arrow pad on a tapped door or window", () => {
  it("is not there until the window is tapped, then shows four arrows inside the room", () => {
    render(<Harness />);
    sizeBoard();
    expect(pad()).toBeNull();
    fireEvent.click(mark());
    expect(pad()).not.toBeNull();
    expect(pad()!.querySelectorAll("[data-pad-direction]")).toHaveLength(4);
    // On the south wall, pointing down (out of the room) can do nothing.
    expect(
      screen.getByRole("button", { name: "Move window left" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Move window right" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Move window to the north wall" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Move window to the south wall" }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("slides 50 mm a press, stops at the corner, and crosses to the north wall keeping its place", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.click(mark());
    press("Move window right");
    expect(offset()).toBe(1050);
    press("Move window left");
    press("Move window left");
    expect(offset()).toBe(950);
    press("Move window to the north wall");
    expect(wall()).toBe("north");
    expect(offset()).toBe(950);
    // Now the up arrow points out of the room, and down brings it back.
    expect(
      screen.getByRole("button", { name: "Move window to the north wall" }),
    ).toHaveAttribute("aria-disabled", "true");
    press("Move window to the south wall");
    expect(wall()).toBe("south");
    // A press on a disabled arrow changes nothing.
    const before = edits.placed;
    press("Move window to the south wall");
    expect(edits.placed).toBe(before);
  });

  it("held down, keeps sliding until it reaches the corner (4000 − 1200 = 2800 mm)", () => {
    vi.useFakeTimers();
    render(<Harness />);
    sizeBoard();
    fireEvent.click(mark());
    const right = screen.getByRole("button", { name: "Move window right" });
    fireEvent.pointerDown(right, { pointerId: 2 });
    expect(offset()).toBe(1050);
    act(() => vi.advanceTimersByTime(400 + 70 * 10));
    expect(offset()).toBe(1550);
    act(() => vi.advanceTimersByTime(70 * 100));
    expect(offset()).toBe(2800);
    fireEvent.pointerUp(right, { pointerId: 2 });
    const settled = edits.placed;
    act(() => vi.advanceTimersByTime(2000));
    expect(edits.placed).toBe(settled);
    expect(
      screen.getByRole("button", { name: "Move window right" }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("letting go stops a held arrow", () => {
    vi.useFakeTimers();
    render(<Harness />);
    sizeBoard();
    fireEvent.click(mark());
    const left = screen.getByRole("button", { name: "Move window left" });
    fireEvent.pointerDown(left, { pointerId: 2 });
    act(() => vi.advanceTimersByTime(400 + 70 * 3));
    fireEvent.pointerUp(left, { pointerId: 2 });
    const at = offset();
    expect(at).toBe(1000 - 50 * 4);
    act(() => vi.advanceTimersByTime(3000));
    expect(offset()).toBe(at);
  });

  it("arrow keys on the window move it the same way; Shift moves 500 mm", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.keyDown(mark(), { key: "ArrowRight" });
    expect(offset()).toBe(1050);
    fireEvent.keyDown(mark(), { key: "ArrowRight", shiftKey: true });
    expect(offset()).toBe(1500);
    fireEvent.keyDown(mark(), { key: "ArrowUp" });
    expect(wall()).toBe("north");
    fireEvent.keyDown(mark(), { key: "ArrowUp" });
    expect(wall()).toBe("north");
  });

  it("a pad arrow works from the keyboard too (Enter)", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.click(mark());
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Move window right" }),
      { key: "Enter" },
    );
    expect(offset()).toBe(1050);
  });

  it("without a place handler there is no pad (read-only boards)", () => {
    render(<Harness withPad={false} />);
    sizeBoard();
    fireEvent.click(mark());
    expect(pad()).toBeNull();
  });
});

describe("dragging a window to another wall", () => {
  it("slides along the south wall, then jumps to the north wall when dragged up to it", () => {
    render(<Harness />);
    sizeBoard();
    const start = toClient({ x: 1.6, y: 3 });
    fireEvent.pointerDown(mark(), { ...start, pointerId: 1 });
    fireEvent.pointerMove(mark(), {
      ...toClient({ x: 2.6, y: 3 }),
      pointerId: 1,
    });
    expect(wall()).toBe("south");
    expect(offset()).toBe(2000);
    fireEvent.pointerMove(mark(), {
      ...toClient({ x: 2.6, y: 0.1 }),
      pointerId: 1,
    });
    expect(wall()).toBe("north");
    // Centred under the pointer: 2600 − 600 = 2000.
    expect(offset()).toBe(2000);
    // And slides on along the north wall from there.
    fireEvent.pointerMove(mark(), {
      ...toClient({ x: 3.0, y: 0.1 }),
      pointerId: 1,
    });
    expect(wall()).toBe("north");
    expect(offset()).toBe(2400);
    fireEvent.pointerUp(mark(), {
      ...toClient({ x: 3.0, y: 0.1 }),
      pointerId: 1,
    });
  });

  it("round the corner onto the east wall", () => {
    render(<Harness />);
    sizeBoard();
    fireEvent.pointerDown(mark(), {
      ...toClient({ x: 1.6, y: 3 }),
      pointerId: 1,
    });
    fireEvent.pointerMove(mark(), {
      ...toClient({ x: 4.3, y: 1.5 }),
      pointerId: 1,
    });
    expect(wall()).toBe("east");
    // 1500 − 600 = 900 mm down the east wall.
    expect(offset()).toBe(900);
    fireEvent.pointerUp(mark(), {
      ...toClient({ x: 4.3, y: 1.5 }),
      pointerId: 1,
    });
  });
});
