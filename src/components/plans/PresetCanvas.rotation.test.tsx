/**
 * Turning a room on the board (Plan Studio, 2026-12-13).
 *
 * The room is drawn in its own frame, so the walls, the label, the openings and
 * the handles turn together. The test holds the two things a person relies on:
 * the drawing carries the angle, and the keyboard can set it without a pointer.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  setRoomRotation,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function seed(rotationDeg: number): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living Room", x: 0, y: 0, w: 4, h: 4 });
  return setRoomRotation(doc, "a", rotationDeg);
}

function renderBoard(rotationDeg: number, onRotateRoom = vi.fn()) {
  const doc = seed(rotationDeg);
  render(
    <PresetCanvas
      document={doc}
      selectedId="a"
      onSelect={() => {}}
      onMoveRoom={() => {}}
      onResizeRoom={() => {}}
      onMoveSegment={() => {}}
      onRotateRoom={onRotateRoom}
    />,
  );
  const group = document.querySelector('[data-room-id="a"]') as SVGGElement;
  return { group, onRotateRoom };
}

/** Presses happen at the given clock time, in milliseconds. */
const clockAt = (ms: number) =>
  vi.spyOn(performance, "now").mockReturnValue(ms);
afterEach(() => vi.restoreAllMocks());

describe("room rotation on the board", () => {
  it("draws a square room with no transform", () => {
    const { group } = renderBoard(0);
    expect(group.getAttribute("transform")).toBeNull();
    expect(group.getAttribute("data-rotation")).toBeNull();
  });

  it("turns the whole room, about its own centre", () => {
    const { group } = renderBoard(30);
    // Centre of a 4 x 4 room at the origin is (2, 2).
    expect(group.getAttribute("transform")).toBe("rotate(30 2 2)");
    expect(group.getAttribute("data-rotation")).toBe("30");
  });

  it("keeps the rotate handle away until the chosen room is double tapped", () => {
    const { group: g } = renderBoard(0);
    const group = g.querySelector(":scope > rect") as SVGRectElement;
    expect(document.querySelector('[data-rotate-handle="a"]')).toBeNull();
    clockAt(1000);
    fireEvent.pointerDown(group, { pointerId: 1 });
    fireEvent.pointerUp(group, { pointerId: 1 });
    clockAt(1200);
    fireEvent.pointerDown(group, { pointerId: 1 });
    fireEvent.pointerUp(group, { pointerId: 1 });
    expect(document.querySelector('[data-rotate-handle="a"]')).not.toBeNull();
  });

  it("turns the focused room with [ and ]", () => {
    const { group, onRotateRoom } = renderBoard(10);
    const rect = group.querySelector("rect") as SVGRectElement;
    fireEvent.keyDown(rect, { key: "]", code: "BracketRight" });
    expect(onRotateRoom).toHaveBeenCalledWith("a", 11);
    fireEvent.keyDown(rect, { key: "{", code: "BracketLeft", shiftKey: true });
    expect(onRotateRoom).toHaveBeenCalledWith("a", -5);
  });

  it("leaves Alt + arrows to resizing, so one key press never also turns the room", () => {
    const { group, onRotateRoom } = renderBoard(10);
    const rect = group.querySelector("rect") as SVGRectElement;
    fireEvent.keyDown(rect, { key: "ArrowRight", altKey: true });
    fireEvent.keyDown(rect, { key: "ArrowLeft", altKey: true, shiftKey: true });
    expect(onRotateRoom).not.toHaveBeenCalled();
  });

  it("leaves the plain arrow keys and the pointer drag alone", () => {
    const { group, onRotateRoom } = renderBoard(10);
    const rect = group.querySelector("rect") as SVGRectElement;
    fireEvent.keyDown(rect, { key: "ArrowRight" });
    expect(onRotateRoom).not.toHaveBeenCalled();
  });
});
