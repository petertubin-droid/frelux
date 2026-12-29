/**
 * Double and triple clicks reach the thing pressed (Plan Studio, 2026-12-29).
 *
 * The board captures the pointer on its <svg> for every press, so a real
 * browser sends the click, double click and triple click after the release
 * to the <svg>, not to the room or wall under the mouse. The room's own
 * double-click (open the wall nearest the mouse) and triple-click (pick the
 * room up to carry it) then never ran. jsdom does not retarget clicks, so
 * these send them to the <svg> exactly as Chrome does.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";

import { PresetCanvas } from "@/components/plans/PresetCanvas";
import { addRoom, emptyPreset } from "@/lib/plans/preset-document";
import { roomWallsOnFloor } from "@/lib/plans/room-walls";

function seed() {
  let doc = emptyPreset("Twice");
  doc = addRoom(doc, { id: "a", name: "Living", spaceType: "living_room", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Dining", spaceType: "dining", x: 4, y: 0, w: 4, h: 4 });
  return doc;
}

function sizeBoard() {
  const svg = document.querySelector('svg[role="group"]') as SVGSVGElement;
  svg.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 600, height: 600, right: 600, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  const [vx, vy, vw, vh] = svg.getAttribute("viewBox")!.split(/\s+/).map(Number);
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

/** One press and release on `target`, with the click Chrome sends to the board. */
function pressAndClick(
  target: Element,
  svg: SVGSVGElement,
  at: { clientX: number; clientY: number },
  detail: number,
) {
  fireEvent.pointerDown(target, { ...at, pointerId: 1, pointerType: "mouse", button: 0 });
  fireEvent.pointerUp(svg, { ...at, pointerId: 1, pointerType: "mouse" });
  fireEvent.click(svg, { ...at, detail });
}

function renderBoard(onSelectRoomWall = vi.fn(), onSelect = vi.fn()) {
  const doc = seed();
  const shared = roomWallsOnFloor(doc, 0)[0];
  render(
    <PresetCanvas
      document={doc}
      selectedId={null}
      roomWalls={[shared]}
      onSelect={onSelect}
      onSelectRoomWall={onSelectRoomWall}
      onMoveRoom={() => {}}
      onResizeRoom={() => {}}
      onMoveSegment={() => {}}
    />,
  );
  return { shared, onSelectRoomWall, onSelect, ...sizeBoard() };
}

const carrying = () =>
  document.querySelector('svg[role="group"]')?.getAttribute("data-carrying") ?? null;

describe("double and triple clicks after the board captured the pointer", () => {
  it("double-clicking a room near its shared wall opens that wall", () => {
    const { shared, onSelectRoomWall, svg, client } = renderBoard();
    const room = document.querySelector('[data-room-id="a"] rect')!;
    const at = client(3.85, 2);
    pressAndClick(room, svg, at, 1);
    pressAndClick(room, svg, at, 2);
    fireEvent.doubleClick(svg, { ...at, detail: 2 });
    expect(onSelectRoomWall).toHaveBeenCalledWith(shared.key);
    expect(carrying()).toBeNull();
  });

  it("double-clicking the shared wall line opens that wall", () => {
    const { shared, onSelectRoomWall, svg, client } = renderBoard();
    const hit = document.querySelector("[data-room-wall-hit]")!;
    const at = client(4, 2);
    pressAndClick(hit, svg, at, 1);
    pressAndClick(hit, svg, at, 2);
    fireEvent.doubleClick(svg, { ...at, detail: 2 });
    expect(onSelectRoomWall).toHaveBeenCalledWith(shared.key);
  });

  it("triple-clicking a room picks it up to carry it", () => {
    const { svg, client } = renderBoard();
    const room = document.querySelector('[data-room-id="a"] rect')!;
    const at = client(2, 2);
    pressAndClick(room, svg, at, 1);
    pressAndClick(room, svg, at, 2);
    fireEvent.doubleClick(svg, { ...at, detail: 2 });
    pressAndClick(room, svg, at, 3);
    expect(carrying()).toBe("a");
  });

  it("a double click on the empty board opens nothing", () => {
    const { onSelectRoomWall, onSelect, svg, client } = renderBoard();
    const at = client(12, 12);
    pressAndClick(svg, svg, at, 1);
    pressAndClick(svg, svg, at, 2);
    fireEvent.doubleClick(svg, { ...at, detail: 2 });
    expect(onSelectRoomWall).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalledWith("a");
    expect(carrying()).toBeNull();
  });
});
