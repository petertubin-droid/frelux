/**
 * Stray dots and a board that stopped moving rooms (Plan Studio, 2026-12-24).
 *
 * A plan with a block standing apart from the main building (a sit-out, a
 * boys' quarter) traced two rings, and each ring numbered its outer-wall
 * handles from 0. The board keys each handle by that number, so React saw
 * the same key twice and left old handles behind as a room moved or was
 * deleted: teal dots on empty grid, each over a finger-wide invisible target.
 * A press on a room under one of them dragged an outer wall instead of the
 * room, which looked like the board moving rather than the room.
 */
import { describe, expect, it } from "vitest";
import { act, render } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  outlineOf,
  removeRoom,
  setRoomRect,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Kitchen", x: 0, y: 0, w: 4, h: 3 });
  doc = addRoom(doc, { id: "b", name: "Dining", x: 0, y: 3, w: 4, h: 3 });
  // Standing apart: its own ring of outer walls.
  doc = addRoom(doc, { id: "c", name: "Sit-out", x: 8, y: 0, w: 2, h: 5 });
  return doc;
}

let api: { set: (next: (doc: PresetDocument) => PresetDocument) => void };
function Harness() {
  const [doc, setDoc] = useState(seed);
  api = { set: (next) => act(() => setDoc(next)) };
  return (
    <PresetCanvas
      document={doc}
      selectedId={null}
      onSelect={() => {}}
      onMoveRoom={(id, x, y) => setDoc((d) => setRoomRect(d, id, { x, y }))}
      onResizeRoom={(id, rect) => setDoc((d) => setRoomRect(d, id, rect))}
      onMoveSegment={() => {}}
    />
  );
}

const handles = () =>
  [...document.querySelectorAll("[data-segment-handle]")].map((el) =>
    el.getAttribute("data-segment-handle"),
  );
const labels = () => document.querySelectorAll("[data-segment-label]").length;

describe("outer-wall handles on a plan with a detached block", () => {
  it("numbers every handle once across the main building and the block", () => {
    const outline = outlineOf(seed().rooms);
    expect(outline.islands?.length).toBe(1);
    const numbers = outline.segments.map((segment) => segment.index);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(numbers).toEqual(numbers.map((_, i) => i));
  });

  it("draws one handle per wall, with no duplicates", () => {
    render(<Harness />);
    const drawn = handles();
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(labels()).toBe(outlineOf(seed().rooms).segments.length);
  });

  it("leaves no handle behind when the block moves or a room is deleted", () => {
    render(<Harness />);
    for (const [x, y] of [
      [8.5, 1],
      [9, 2.5],
      [7, 4],
    ]) {
      api.set((d) => setRoomRect(d, "c", { x, y }));
    }
    api.set((d) => removeRoom(d, "b"));
    let expected = outlineOf(
      seed().rooms
        .filter((room) => room.id !== "b")
        .map((room) => (room.id === "c" ? { ...room, x: 7, y: 4 } : room)),
    ).segments.length;
    expect(labels()).toBe(expected);
    expect(new Set(handles()).size).toBe(handles().length);

    api.set((d) => removeRoom(d, "c"));
    expected = outlineOf(seed().rooms.filter((r) => r.id === "a")).segments
      .length;
    expect(expected).toBe(4);
    expect(labels()).toBe(4);
    // Every handle that is drawn sits on a wall of the room that is left.
    for (const el of document.querySelectorAll("[data-segment-handle]")) {
      const x = Number(el.getAttribute("cx"));
      const y = Number(el.getAttribute("cy"));
      const onWall =
        (Math.abs(x) < 1e-6 || Math.abs(x - 4) < 1e-6) ||
        (Math.abs(y) < 1e-6 || Math.abs(y - 3) < 1e-6);
      expect(onWall, `handle at ${x},${y}`).toBe(true);
    }
  });
});
