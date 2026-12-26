/**
 * Tapping a wall on the board: a door or window point on any wall, or the
 * A and B of a stretch to reshape on a hand-drawn wall. The pick is made when
 * the finger lifts, so sliding along the wall moves the point first.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import { addRoom, emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { addWall } from "@/lib/plans/partition-walls";
import type { WallPointPick } from "@/lib/plans/wall-pick";

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 3 });
  doc = { ...doc, rooms: [{ ...doc.rooms[0], doors: 0, windows: 0, openings: [] }] };
  return addWall(doc, { x: 0, y: 5 }, { x: 6, y: 5 });
}

function sizeBoard() {
  const svg = document.querySelector("svg")!;
  svg.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 600, height: 600, right: 600, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
}
function toClient(p: { x: number; y: number }) {
  const [vx, vy, vw, vh] = document.querySelector("svg")!.getAttribute("viewBox")!.split(/\s+/).map(Number);
  const scale = Math.max(vw / 600, vh / 600);
  const ox = (600 - vw / scale) / 2;
  const oy = (600 - vh / scale) / 2;
  return { clientX: (p.x - vx) / scale + ox, clientY: (p.y - vy) / scale + oy };
}

function Harness({
  mode,
  section = null,
}: {
  mode: "opening" | "section" | null;
  section?: { wallId: string; fromMm: number | null; toMm: number | null; preview?: Array<{ x1: number; y1: number; x2: number; y2: number }> | null } | null;
}) {
  const [doc] = useState(seed);
  const [picks, setPicks] = useState<WallPointPick[]>([]);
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
        wallPick={mode}
        onPickWallPoint={(pick) => setPicks((all) => [...all, pick])}
        wallSection={section}
        openingTarget={picks[picks.length - 1]?.point ?? null}
      />
      <output data-testid="picks">{JSON.stringify(picks.map((p) => [p.kind, "wall" in p ? p.wall : p.wallId, p.offsetMm]))}</output>
    </>
  );
}
const picks = () => JSON.parse(screen.getByTestId("picks").textContent!);
const surface = () => screen.getAllByTestId("wall-pick-surface")[0];

describe("wall point picking on the board", () => {
  it("is off unless asked for", () => {
    render(<Harness mode={null} />);
    expect(screen.queryByTestId("wall-pick-surface")).toBeNull();
  });

  it("a mouse click on a room wall picks that wall and point", () => {
    render(<Harness mode="opening" />);
    sizeBoard();
    const at = toClient({ x: 2.03, y: 0.02 });
    fireEvent.pointerDown(surface(), { pointerId: 1, pointerType: "mouse", ...at });
    fireEvent.pointerUp(surface(), { pointerId: 1, pointerType: "mouse", ...at });
    expect(picks()).toEqual([["room", "north", 2050]]);
    expect(document.querySelector("[data-opening-target]")).not.toBeNull();
  });

  it("a finger slid along the wall picks where it lifts, with the loupe up meanwhile", () => {
    render(<Harness mode="opening" />);
    sizeBoard();
    fireEvent.pointerDown(surface(), { pointerId: 3, pointerType: "touch", ...toClient({ x: 1, y: 5.05 }) });
    expect((document.querySelector("[data-position-loupe]") as HTMLElement).hidden).toBe(false);
    fireEvent.pointerMove(surface(), { pointerId: 3, pointerType: "touch", ...toClient({ x: 3.52, y: 5.05 }) });
    expect(picks()).toEqual([]);
    fireEvent.pointerUp(surface(), { pointerId: 3, pointerType: "touch", ...toClient({ x: 3.52, y: 5.05 }) });
    expect(picks()).toEqual([["partition", "wall-1", 3500]]);
    expect((document.querySelector("[data-position-loupe]") as HTMLElement).hidden).toBe(true);
  });

  it("a tap away from every wall picks nothing", () => {
    render(<Harness mode="opening" />);
    sizeBoard();
    const at = toClient({ x: 2, y: 4 });
    fireEvent.pointerDown(surface(), { pointerId: 1, pointerType: "mouse", ...at });
    fireEvent.pointerUp(surface(), { pointerId: 1, pointerType: "mouse", ...at });
    expect(picks()).toEqual([]);
  });

  it("section mode picks only the wall being reshaped and shows A, B and the dashed result", () => {
    render(
      <Harness
        mode="section"
        section={{
          wallId: "wall-1",
          fromMm: 1000,
          toMm: 3000,
          preview: [
            { x1: 0, y1: 5, x2: 1, y2: 5 },
            { x1: 1, y1: 5, x2: 1, y2: 4.4 },
            { x1: 1, y1: 4.4, x2: 3, y2: 4.4 },
          ],
        }}
      />,
    );
    sizeBoard();
    const room = toClient({ x: 2, y: 0.02 });
    fireEvent.pointerDown(surface(), { pointerId: 1, pointerType: "mouse", ...room });
    fireEvent.pointerUp(surface(), { pointerId: 1, pointerType: "mouse", ...room });
    expect(picks()).toEqual([]);
    const wall = toClient({ x: 4.5, y: 5 });
    fireEvent.pointerDown(surface(), { pointerId: 1, pointerType: "mouse", ...wall });
    fireEvent.pointerUp(surface(), { pointerId: 1, pointerType: "mouse", ...wall });
    expect(picks()).toEqual([["partition", "wall-1", 4500]]);
    expect(document.querySelectorAll("line[data-wall-section-preview]")).toHaveLength(3);
    expect(document.querySelectorAll("[data-wall-section-cut]")).toHaveLength(2);
  });
});
