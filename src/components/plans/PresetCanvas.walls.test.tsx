/**
 * Hand-drawn walls on the board, driven with the pointer.
 *
 * The first wall release measured a wall drag from the pointer's screen pixels
 * but moved it in plan metres, so the first pixel of a drag threw the wall
 * hundreds of metres. These cases drag a wall and its end the way a finger
 * does, and draw a new wall with a press, drag and release.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addWall,
  moveWallEnd,
  placeWallCentre,
  type PresetWall,
} from "@/lib/plans/partition-walls";
import {
  addRoom,
  emptyPreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(): PresetDocument {
  let doc = emptyPreset("Walls");
  doc = addRoom(doc, { id: "a", name: "Lounge", x: 0, y: 0, w: 8, h: 6 });
  return addWall(doc, { x: 4, y: 1 }, { x: 4, y: 4 });
}

function Harness({
  drawing = false,
  onDraw,
}: {
  drawing?: boolean;
  onDraw?: (a: { x: number; y: number }, b: { x: number; y: number }) => void;
}) {
  const [doc, setDoc] = useState(seed);
  const [selected, setSelected] = useState<string | null>(null);
  const wall = doc.partitions?.[0] as PresetWall;
  return (
    <>
      <PresetCanvas
        document={doc}
        selectedId={null}
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
        walls={doc.partitions ?? []}
        selectedWallId={selected}
        onSelectWall={setSelected}
        onMoveWallTo={(id, centre) =>
          setDoc((d) => placeWallCentre(d, id, centre))
        }
        onMoveWallEndTo={(id, end, point) =>
          setDoc((d) => moveWallEnd(d, id, end, point))
        }
        drawingWall={drawing}
        onDrawWall={onDraw}
      />
      <output data-testid="wall">{`${wall.x1},${wall.y1},${wall.x2},${wall.y2}`}</output>
      <output data-testid="selected">{selected ?? ""}</output>
    </>
  );
}

/** A 600 x 600 px board, and the screen point of a plan point on it. */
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
  const [vx, vy, vw, vh] = svg
    .getAttribute("viewBox")!
    .split(/\s+/)
    .map(Number);
  const scale = Math.max(vw / 600, vh / 600);
  const offsetX = (600 - vw / scale) / 2;
  const offsetY = (600 - vh / scale) / 2;
  return {
    svg,
    perMetre: 1 / scale,
    client: (x: number, y: number) => ({
      clientX: offsetX + (x - vx) / scale,
      clientY: offsetY + (y - vy) / scale,
    }),
  };
}

const wallAt = () =>
  screen.getByTestId("wall").textContent!.split(",").map(Number);

const hitLine = () =>
  document.querySelector('[data-wall-id] line[stroke="transparent"]')!;

describe("dragging a hand-drawn wall", () => {
  it("moves the wall by the distance the pointer moved, not by its pixels", () => {
    render(<Harness />);
    const { svg, client, perMetre } = sizeBoard();
    const start = client(4, 2.5);
    fireEvent.pointerDown(hitLine(), { ...start, pointerId: 1 });
    expect(screen.getByTestId("selected").textContent).not.toBe("");
    fireEvent.pointerMove(svg, {
      clientX: start.clientX + 1.5 * perMetre,
      clientY: start.clientY,
      pointerId: 1,
    });
    const [x1, y1, x2, y2] = wallAt();
    expect(x1).toBeCloseTo(5.5, 2);
    expect(x2).toBeCloseTo(5.5, 2);
    expect(y1).toBeCloseTo(1, 2);
    expect(y2).toBeCloseTo(4, 2);
    // Coming back puts it back exactly.
    fireEvent.pointerMove(svg, { ...start, pointerId: 1 });
    expect(wallAt()).toEqual([4, 1, 4, 4]);
    fireEvent.pointerUp(svg, { pointerId: 1 });
  });

  it("stops at the outside wall when dragged far past it", () => {
    render(<Harness />);
    const { svg, client, perMetre } = sizeBoard();
    const start = client(4, 2.5);
    fireEvent.pointerDown(hitLine(), { ...start, pointerId: 1 });
    fireEvent.pointerMove(svg, {
      clientX: start.clientX + 20 * perMetre,
      clientY: start.clientY,
      pointerId: 1,
    });
    const [x1, , x2] = wallAt();
    expect(x1).toBe(8);
    expect(x2).toBe(8);
    fireEvent.pointerUp(svg, { pointerId: 1 });
  });
});

describe("drawing a wall with the pointer", () => {
  it("draws from press to release, squared to the grid", () => {
    const onDraw = vi.fn();
    render(<Harness drawing onDraw={onDraw} />);
    const { svg, client } = sizeBoard();
    const surface = screen.getByTestId("wall-draw-surface");
    fireEvent.pointerDown(surface, { ...client(1, 2), pointerId: 1 });
    // A hand a little off straight still draws a straight wall.
    fireEvent.pointerMove(svg, { ...client(4.02, 2.2), pointerId: 1 });
    expect(document.querySelector("[data-wall-draft]")).not.toBeNull();
    fireEvent.pointerUp(svg, { ...client(4.02, 2.2), pointerId: 1 });
    expect(onDraw).toHaveBeenCalledTimes(1);
    const [a, b] = onDraw.mock.calls[0];
    expect(a).toEqual({ x: 1, y: 2 });
    expect(b).toEqual({ x: 4, y: 2 });
    expect(document.querySelector("[data-wall-draft]")).toBeNull();
  });

  it("frees the angle with Shift", () => {
    const onDraw = vi.fn();
    render(<Harness drawing onDraw={onDraw} />);
    const { svg, client } = sizeBoard();
    const surface = screen.getByTestId("wall-draw-surface");
    fireEvent.pointerDown(surface, { ...client(1, 1), pointerId: 1 });
    fireEvent.pointerMove(svg, {
      ...client(3, 3),
      pointerId: 1,
      shiftKey: true,
    });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const [a, b] = onDraw.mock.calls[0];
    expect(a).toEqual({ x: 1, y: 1 });
    expect(b.x).toBeCloseTo(3, 1);
    expect(b.y).toBeCloseTo(3, 1);
  });

  it("treats a tap as a tap, not a wall", () => {
    const onDraw = vi.fn();
    render(<Harness drawing onDraw={onDraw} />);
    const { svg, client } = sizeBoard();
    const surface = screen.getByTestId("wall-draw-surface");
    fireEvent.pointerDown(surface, { ...client(2, 2), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...client(2.1, 2), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(onDraw).not.toHaveBeenCalled();
  });

  it("has no draw surface unless draw mode is on", () => {
    render(<Harness onDraw={() => {}} />);
    expect(screen.queryByTestId("wall-draw-surface")).toBeNull();
  });
});
