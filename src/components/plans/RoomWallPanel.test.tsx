/**
 * The wall panel places a turned wall by room depth (2026-12-16).
 *
 * A turned wall's line is a coordinate in its tilted frame, which can be
 * negative. The panel shows the depth of the room before the wall instead, and
 * a typed depth moves the wall to that depth.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { RoomWallPanel } from "@/components/plans/RoomWallPanel";
import {
  emptyPreset,
  type PresetDocument,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import { roomWallsOnFloor } from "@/lib/plans/room-walls";

const box = (id: string, name: string, x: number, w: number): PresetRoom => ({
  id,
  name,
  spaceType: "bedroom",
  x,
  y: 0,
  w,
  h: 8,
  ceilingM: 3,
  doors: 0,
  windows: 0,
  floor: 0,
  rotationDeg: 0,
});

const pair = (deg: number): PresetDocument => {
  const rad = (deg * Math.PI) / 180;
  const turn = (room: PresetRoom): PresetRoom => {
    const cx = room.x + room.w / 2;
    const cy = room.y + room.h / 2;
    return {
      ...room,
      x: cx * Math.cos(rad) - cy * Math.sin(rad) - room.w / 2,
      y: cx * Math.sin(rad) + cy * Math.cos(rad) - room.h / 2,
      rotationDeg: deg,
    };
  };
  return {
    ...emptyPreset("Pair"),
    rooms: [turn(box("a", "Living", 0, 4)), turn(box("b", "Bed", 4, 6))],
  };
};

const renderPanel = (document: PresetDocument) => {
  const [wall] = roomWallsOnFloor(document, 0);
  const commit = vi.fn();
  render(
    <RoomWallPanel
      document={document}
      floor={0}
      selectedKey={wall.key}
      onSelectKey={() => {}}
      selectedRoomId={null}
      onSelectRoom={() => {}}
      commit={commit}
    />,
  );
  return { commit, wall };
};

describe("RoomWallPanel position", () => {
  it("shows a turned wall as the depth of the room before it", () => {
    renderPanel(pair(135));
    expect(screen.getByText(/Depth of Living, to this wall/)).toBeTruthy();
    const field = screen.getByLabelText(
      "Room wall position",
    ) as HTMLInputElement;
    expect(Number(field.value)).toBeCloseTo(4, 2);
  });

  it("moves a turned wall to the depth typed", () => {
    const document = pair(135);
    const { commit } = renderPanel(document);
    const field = screen.getByLabelText("Room wall position");
    fireEvent.change(field, { target: { value: "5" } });
    fireEvent.keyDown(field, { key: "Enter" });
    fireEvent.blur(field);
    expect(commit).toHaveBeenCalled();
    const update = commit.mock.calls[0][0] as (
      d: PresetDocument,
    ) => PresetDocument;
    const next = typeof update === "function" ? update(document) : update;
    const living = next.rooms.find((room) => room.id === "a")!;
    expect(living.w).toBeCloseTo(5, 3);
  });

  it("keeps the plan line for a square wall", () => {
    renderPanel(pair(0));
    expect(screen.getByText(/Line, from the left/)).toBeTruthy();
    const field = screen.getByLabelText(
      "Room wall position",
    ) as HTMLInputElement;
    expect(Number(field.value)).toBeCloseTo(4, 2);
  });
});
