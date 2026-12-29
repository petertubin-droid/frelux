import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import { RoomWallPanel } from "@/components/plans/RoomWallPanel";
import { WallShapeTool } from "@/components/plans/WallShapeTool";
import {
  addRoom,
  emptyPreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { addWall } from "@/lib/plans/partition-walls";
import { addRoomInside, roomWallsOnFloor } from "@/lib/plans/room-walls";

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

describe("nested room layering and separated tap gestures", () => {
  it("keeps a nested inner room drawn on top even when the outer room is selected", () => {
    let doc = emptyPreset("Nested");
    doc = addRoom(doc, {
      id: "outer",
      name: "Master",
      spaceType: "bedroom",
      x: 0,
      y: 0,
      w: 6,
      h: 5,
    });
    doc = addRoomInside(doc, "outer", {
      id: "inner",
      spaceType: "bathroom",
    }).document;

    render(
      <PresetCanvas
        document={doc}
        selectedId="outer"
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
      />,
    );

    const nodes = [...document.querySelectorAll("[data-room-id]")].map((el) =>
      el.getAttribute("data-room-id"),
    );
    expect(nodes.indexOf("outer")).toBeLessThan(nodes.indexOf("inner"));
  });

  it("double-clicking a shared room wall edits that wall and never carries the room", () => {
    let doc = emptyPreset("Shared");
    doc = addRoom(doc, {
      id: "a",
      name: "Living",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 4,
      h: 4,
    });
    doc = addRoom(doc, {
      id: "b",
      name: "Dining",
      spaceType: "dining",
      x: 4,
      y: 0,
      w: 4,
      h: 4,
    });
    const shared = roomWallsOnFloor(doc, 0)[0];
    const onSelectRoomWall = vi.fn();

    render(
      <PresetCanvas
        document={doc}
        selectedId={null}
        roomWalls={[shared]}
        onSelect={() => {}}
        onSelectRoomWall={onSelectRoomWall}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
      />,
    );
    sizeBoard();

    const hit = document.querySelector("[data-room-wall-hit]")!;
    fireEvent.doubleClick(hit);
    expect(onSelectRoomWall).toHaveBeenCalledWith(shared.key);
    expect(
      document
        .querySelector('svg[role="group"]')
        ?.getAttribute("data-carrying"),
    ).toBeNull();
  });

  it("double-clicking a partition wall selects it for editing and never carries any room", () => {
    let doc = emptyPreset("Partition");
    doc = addRoom(doc, {
      id: "a",
      name: "Room",
      spaceType: "bedroom",
      x: 0,
      y: 0,
      w: 5,
      h: 4,
    });
    doc = addWall(doc, { x: 1, y: 2 }, { x: 4, y: 2 });
    const wall = doc.partitions![0];
    const onSelectWall = vi.fn();

    render(
      <PresetCanvas
        document={doc}
        selectedId="a"
        walls={[wall]}
        onSelect={() => {}}
        onSelectWall={onSelectWall}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
      />,
    );
    sizeBoard();

    const hit = document.querySelector(`[data-wall-id="${wall.id}"] line`)!;
    fireEvent.doubleClick(hit);
    expect(onSelectWall).toHaveBeenCalledWith(wall.id);
    expect(
      document
        .querySelector('svg[role="group"]')
        ?.getAttribute("data-carrying"),
    ).toBeNull();
  });
});

describe("RoomWallPanel add-inside & mark-span controls", () => {
  it("adds a room inside the selected room and opens span marking on a shared wall", () => {
    const onMarkWallSpan = vi.fn();
    function Harness() {
      const [doc, setDoc] = useState<PresetDocument>(() =>
        addRoom(emptyPreset("Test"), {
          id: "master",
          name: "Master",
          spaceType: "bedroom",
          x: 0,
          y: 0,
          w: 5,
          h: 4.5,
        }),
      );
      const [roomId, setRoomId] = useState<string>("master");
      const [wallKey, setWallKey] = useState<string | null>(null);
      return (
        <RoomWallPanel
          document={doc}
          floor={0}
          selectedKey={wallKey}
          onSelectKey={setWallKey}
          selectedRoomId={roomId}
          onSelectRoom={setRoomId}
          onMarkWallSpan={onMarkWallSpan}
          commit={(next) =>
            setDoc((cur) => (typeof next === "function" ? next(cur) : next))
          }
        />
      );
    }

    render(<Harness />);
    fireEvent.click(screen.getByTestId("add-room-inside"));

    // Shared wall buttons appear immediately after adding a nested room.
    const wallButtons = document.querySelectorAll(
      'ul[aria-label="Room walls"] button',
    );
    expect(wallButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(wallButtons[0]);

    const markBtn = screen.getByTestId("room-wall-mark-span");
    fireEvent.click(markBtn);
    expect(onMarkWallSpan).toHaveBeenCalledTimes(1);
    expect(onMarkWallSpan.mock.calls[0][0]).toMatch(/^w\d+$/);
  });
});

describe("WallShapeTool marked-span actions (delete, door, window, opening)", () => {
  it("shows delete and opening actions once points A and B are marked", () => {
    const wall = {
      id: "w1",
      x1: 0,
      y1: 0,
      x2: 6,
      y2: 0,
      thicknessMm: 150,
      heightMm: 2700,
      openings: [],
    };
    const onDeleteSpan = vi.fn();
    const onAddOpeningInSpan = vi.fn();
    const draft = {
      wallId: "w1",
      kind: "shift" as const,
      fromMm: 1000,
      toMm: 2500,
      depthMm: 600,
      picking: false,
    };

    render(
      <WallShapeTool
        wall={wall}
        draft={draft}
        onDraftChange={() => {}}
        onApply={() => {}}
        onDeleteSpan={onDeleteSpan}
        onAddOpeningInSpan={onAddOpeningInSpan}
      />,
    );

    expect(document.querySelector("[data-wall-span-actions]")).not.toBeNull();
    fireEvent.click(screen.getByTestId("delete-wall-span"));
    expect(onDeleteSpan).toHaveBeenCalledWith(draft);

    fireEvent.click(screen.getByTestId("span-add-door"));
    expect(onAddOpeningInSpan).toHaveBeenCalledWith(draft, "door");

    fireEvent.click(screen.getByTestId("span-add-window"));
    expect(onAddOpeningInSpan).toHaveBeenCalledWith(draft, "window");

    fireEvent.click(screen.getByTestId("span-add-opening"));
    expect(onAddOpeningInSpan).toHaveBeenCalledWith(draft, "opening");
  });
});
