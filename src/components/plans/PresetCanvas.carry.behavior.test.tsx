/**
 * Picking a room up and carrying it on a laptop (2026-12-26).
 *
 * Double click/tap edits walls, openings or the room's turn grip and never
 * anchors the room. Triple click/tap (or M on the keyboard) picks the chosen
 * room up; its centre follows the pointer on the grid, a click puts it down
 * as one edit and Escape puts it back.
 */
import { afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Bedroom", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Store", x: 6, y: 0, w: 2, h: 2 });
  return doc;
}

interface Spies {
  onDragStart: Mock<() => void>;
  onDragEnd: Mock<() => void>;
  onDragCancel: Mock<() => void>;
  onCarryChange: Mock<(roomId: string | null) => void>;
}

let latest: PresetDocument = seed();

function Board({
  spies,
  carryRequest,
}: {
  spies: Spies;
  carryRequest?: { roomId: string; nonce: number } | null;
}) {
  const [doc, setDoc] = useState(seed);
  latest = doc;
  return (
    <PresetCanvas
      document={doc}
      selectedId="a"
      magnet={false}
      onSelect={() => {}}
      onMoveRoom={(id, x, y) =>
        setDoc((current) => ({
          ...current,
          rooms: current.rooms.map((room) =>
            room.id === id ? { ...room, x, y } : room,
          ),
        }))
      }
      onResizeRoom={() => {}}
      onMoveSegment={() => {}}
      onRotateRoom={() => {}}
      carryRequest={carryRequest}
      onDragStart={spies.onDragStart}
      onDragEnd={spies.onDragEnd}
      onDragCancel={spies.onDragCancel}
      onCarryChange={spies.onCarryChange}
    />
  );
}

const spies = (): Spies => ({
  onDragStart: vi.fn<() => void>(),
  onDragEnd: vi.fn<() => void>(),
  onDragCancel: vi.fn<() => void>(),
  onCarryChange: vi.fn<(roomId: string | null) => void>(),
});

/** Give the board a size so pointer positions map onto the plan. */
function sizeBoard() {
  const svg = document.querySelector('svg[role="group"]') as SVGSVGElement;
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
  const [vx, vy, vw, vh] = svg
    .getAttribute("viewBox")!
    .split(/\s+/)
    .map(Number);
  const scale = Math.max(vw / 600, vh / 600);
  const offsetX = (600 - vw / scale) / 2;
  const offsetY = (600 - vh / scale) / 2;
  return {
    svg,
    client: (x: number, y: number) => ({
      clientX: offsetX + (x - vx) / scale,
      clientY: offsetY + (y - vy) / scale,
    }),
  };
}

const roomRect = (id: string) =>
  document.querySelector(`[data-room-id="${id}"] > rect`) as SVGRectElement;
const roomA = () => latest.rooms.find((room) => room.id === "a")!;
const carrying = () =>
  document.querySelector('svg[role="group"]')?.getAttribute("data-carrying");
const key = (name: string) => {
  const event = new KeyboardEvent("keydown", {
    key: name,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    document.body.dispatchEvent(event);
  });
  return event;
};

afterEach(() => vi.restoreAllMocks());

/** A mouse double click on the room, with no movement between the presses. */
function doubleClick(target: Element, at: { clientX: number; clientY: number }) {
  for (let press = 0; press < 2; press += 1) {
    fireEvent.pointerDown(target, { pointerId: 1, pointerType: "mouse", ...at });
    fireEvent.pointerUp(target, { pointerId: 1, pointerType: "mouse", ...at });
  }
  fireEvent.doubleClick(target, at);
}

/** A triple click/tap on the room to anchor-hold and carry it. */
function tripleClick(
  target: Element,
  at: { clientX: number; clientY: number },
  pointerType: "mouse" | "touch" = "mouse",
) {
  for (let press = 0; press < 3; press += 1) {
    fireEvent.pointerDown(target, { pointerId: 1, pointerType, isPrimary: true, ...at });
    fireEvent.pointerUp(target, { pointerId: 1, pointerType, isPrimary: true, ...at });
  }
}

const mouse = (at: { clientX: number; clientY: number }) => ({
  pointerId: 1,
  pointerType: "mouse",
  ...at,
});

describe("carrying a room with the mouse", () => {
  it("picks the room up on a triple click, follows the pointer and puts it down on a click", () => {
    const s = spies();
    render(<Board spies={s} />);
    const { svg, client } = sizeBoard();
    tripleClick(roomRect("a"), client(2, 2));
    expect(carrying()).toBe("a");
    expect(s.onCarryChange).toHaveBeenLastCalledWith("a");
    // The room's centre goes where the pointer is, on the grid.
    fireEvent.pointerMove(svg, mouse(client(10, 6)));
    expect(roomA().x).toBeCloseTo(8);
    expect(roomA().y).toBeCloseTo(4);
    // No button is held while it moves; a click puts it down. The board has
    // grown round the moved room, so the pointer is mapped afresh.
    fireEvent.pointerDown(svg, mouse(sizeBoard().client(12, 7)));
    expect(carrying()).toBeNull();
    expect(roomA().x).toBeCloseTo(10);
    expect(roomA().y).toBeCloseTo(5);
    expect(s.onDragEnd).toHaveBeenCalled();
    expect(s.onDragCancel).not.toHaveBeenCalled();
    expect(s.onCarryChange).toHaveBeenLastCalledWith(null);
    // Once put down, moving the pointer leaves it alone.
    fireEvent.pointerMove(svg, mouse(sizeBoard().client(2, 2)));
    expect(roomA().x).toBeCloseTo(10);
  });

  it("puts the room back where it was on Escape", () => {
    const s = spies();
    render(<Board spies={s} />);
    const { svg, client } = sizeBoard();
    tripleClick(roomRect("a"), client(2, 2));
    fireEvent.pointerMove(svg, mouse(client(9, 9)));
    expect(roomA().x).not.toBeCloseTo(0);
    const escape = key("Escape");
    // Escape was spent putting it back, not passed on to leave the workspace.
    expect(escape.defaultPrevented).toBe(true);
    expect(carrying()).toBeNull();
    expect(roomA().x).toBe(0);
    expect(roomA().y).toBe(0);
    expect(s.onDragCancel).toHaveBeenCalledTimes(1);
  });

  it("puts the room down where it is on Enter", () => {
    const s = spies();
    render(<Board spies={s} />);
    const { svg, client } = sizeBoard();
    tripleClick(roomRect("a"), client(2, 2));
    fireEvent.pointerMove(svg, mouse(client(4, 4)));
    key("Enter");
    expect(carrying()).toBeNull();
    expect(roomA().x).toBeCloseTo(2);
    expect(s.onDragEnd).toHaveBeenCalled();
  });

  it("keeps a trackpad tap-and-drag a drag: the double click after it picks nothing up", () => {
    render(<Board spies={spies()} />);
    const { svg, client } = sizeBoard();
    const rect = roomRect("a");
    const at = client(2, 2);
    fireEvent.pointerDown(rect, mouse(at));
    fireEvent.pointerUp(rect, mouse(at));
    fireEvent.pointerDown(rect, mouse(at));
    fireEvent.pointerMove(svg, mouse(client(3, 2)));
    fireEvent.pointerUp(svg, mouse(client(3, 2)));
    fireEvent.doubleClick(rect, client(3, 2));
    expect(roomA().x).toBeCloseTo(1);
    expect(carrying()).toBeNull();
  });

  it("never carries on a mouse double click and shows the turn grip instead", () => {
    render(<Board spies={spies()} />);
    const { client } = sizeBoard();
    doubleClick(roomRect("a"), client(2, 2));
    expect(carrying()).toBeNull();
    expect(document.querySelector('[data-rotate-handle="a"]')).not.toBeNull();
  });

  it("picks the room up on a finger triple tap", () => {
    const s = spies();
    render(<Board spies={s} />);
    const { svg, client } = sizeBoard();
    tripleClick(roomRect("a"), client(2, 2), "touch");
    expect(carrying()).toBe("a");
    fireEvent.pointerMove(svg, { pointerId: 1, pointerType: "touch", isPrimary: true, ...client(8, 6) });
    expect(roomA().x).toBeCloseTo(6);
  });

  it("still brings out the turn grip on a finger's double tap, and does not carry", () => {
    const now = vi.spyOn(performance, "now");
    render(<Board spies={spies()} />);
    const { client } = sizeBoard();
    const rect = roomRect("a");
    const finger = {
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
      ...client(2, 2),
    };
    now.mockReturnValue(1000);
    fireEvent.pointerDown(rect, finger);
    fireEvent.pointerUp(rect, finger);
    now.mockReturnValue(1200);
    fireEvent.pointerDown(rect, finger);
    fireEvent.pointerUp(rect, finger);
    fireEvent.doubleClick(rect, client(2, 2));
    expect(document.querySelector('[data-rotate-handle="a"]')).not.toBeNull();
    expect(carrying()).toBeNull();
  });
});

describe("carrying a room from the keyboard", () => {
  it("picks the focused room up on M", () => {
    render(<Board spies={spies()} />);
    const { svg, client } = sizeBoard();
    fireEvent.keyDown(roomRect("a"), { key: "m" });
    expect(carrying()).toBe("a");
    fireEvent.pointerMove(svg, mouse(client(5, 5)));
    expect(roomA().x).toBeCloseTo(3);
  });

  it("picks the room up when the page asks, once per request", () => {
    const s = spies();
    const { rerender } = render(<Board spies={s} carryRequest={null} />);
    sizeBoard();
    rerender(<Board spies={s} carryRequest={{ roomId: "a", nonce: 1 }} />);
    expect(carrying()).toBe("a");
    expect(s.onDragStart).toHaveBeenCalledTimes(1);
    key("Escape");
    expect(carrying()).toBeNull();
    // The same request drawn again does not pick it up a second time.
    rerender(<Board spies={s} carryRequest={{ roomId: "a", nonce: 1 }} />);
    expect(carrying()).toBeNull();
  });
});
