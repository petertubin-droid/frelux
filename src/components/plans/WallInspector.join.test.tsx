/**
 * The join, where a draughtsman meets it: the wall inspector.
 *
 * The rule lives in partition-walls.ts and is tested there; this checks that the
 * inspector offers the join only when there is a wall in line, and that pressing
 * it leaves one wall where there were two.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WallInspector } from "./WallInspector";
import { wallLengthMm, type PresetWall } from "@/lib/plans/partition-walls";
import {
  emptyPreset,
  type PresetDocument,
  type PresetRoom,
} from "@/lib/plans/preset-document";

const room = (over: Partial<PresetRoom> = {}): PresetRoom => ({
  id: "room-1",
  name: "Lounge",
  spaceType: "parlour",
  x: 0,
  y: 0,
  w: 6,
  h: 5,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  ...over,
});

const wall = (over: Partial<PresetWall> = {}): PresetWall => ({
  id: "wall-1",
  x1: 0,
  y1: 2,
  x2: 2,
  y2: 2,
  ...over,
});

const plan = (partitions: PresetWall[]): PresetDocument => ({
  ...emptyPreset(),
  rooms: [room()],
  partitions,
});

function renderInspector(document: PresetDocument, selectedWallId: string) {
  const commit = vi.fn();
  render(
    <WallInspector
      document={document}
      floor={0}
      selectedWallId={selectedWallId}
      onSelectWall={() => {}}
      commit={commit}
    />,
  );
  return commit;
}

describe("WallInspector join", () => {
  it("offers the join when another wall sits in line", () => {
    renderInspector(
      plan([wall(), wall({ id: "wall-2", x1: 2, x2: 4 })]),
      "wall-1",
    );
    expect(
      screen.getByRole("button", { name: /join the walls that sit in line/i }),
    ).toBeInTheDocument();
  });

  it("does not offer a join when no wall sits in line", () => {
    renderInspector(plan([wall()]), "wall-1");
    expect(
      screen.queryByRole("button", { name: /join the walls that sit in line/i }),
    ).toBeNull();
  });

  it("joins only the selected wall's run, not every pair on the floor", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2, y1: 2, y2: 2 }),
      wall({ id: "wall-2", x1: 2, x2: 4, y1: 2, y2: 2 }),
      wall({ id: "wall-3", x1: 0, x2: 2, y1: 4, y2: 4 }),
      wall({ id: "wall-4", x1: 2, x2: 4, y1: 4, y2: 4 }),
    ]);
    const commit = renderInspector(document, "wall-1");

    fireEvent.click(
      screen.getByRole("button", { name: /join the walls that sit in line/i }),
    );

    const update = commit.mock.calls[0][0] as (
      current: PresetDocument,
    ) => PresetDocument;
    const next = update(document);
    expect(next.partitions).toHaveLength(3);
    expect(wallLengthMm(next.partitions!.find((w) => w.id === "wall-1")!)).toBe(
      4000,
    );
    // The unrelated pair on the other line is still two walls.
    expect(next.partitions!.some((w) => w.id === "wall-3")).toBe(true);
    expect(next.partitions!.some((w) => w.id === "wall-4")).toBe(true);
  });

  it("leaves one wall where there were two when it is pressed", () => {
    const document = plan([wall(), wall({ id: "wall-2", x1: 2, x2: 4 })]);
    const commit = renderInspector(document, "wall-1");

    fireEvent.click(
      screen.getByRole("button", { name: /join the walls that sit in line/i }),
    );

    expect(commit).toHaveBeenCalledTimes(1);
    const update = commit.mock.calls[0][0] as (
      current: PresetDocument,
    ) => PresetDocument;
    const next = update(document);
    expect(next.partitions).toHaveLength(1);
    expect(wallLengthMm(next.partitions![0])).toBe(4000);
  });

  it("says how many walls it joined", () => {
    renderInspector(
      plan([wall(), wall({ id: "wall-2", x1: 2, x2: 4 })]),
      "wall-1",
    );
    fireEvent.click(
      screen.getByRole("button", { name: /join the walls that sit in line/i }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/joined 2 walls/i);
  });

  it("says so when an opening does not fit on the joined wall", () => {
    // Two 1.5 m walls make a 3 m run; a 2.95 m door cannot keep a nib at each
    // end, so it is dropped and the draughtsman is told.
    renderInspector(
      plan([
        wall({ id: "wall-1", x1: 0, x2: 1.5 }),
        wall({
          id: "wall-2",
          x1: 1.5,
          x2: 3,
          openings: [
            { id: "op-1", category: "door", widthMm: 2950, offsetMm: 0 },
          ],
        }),
      ]),
      "wall-1",
    );
    fireEvent.click(
      screen.getByRole("button", { name: /join the walls that sit in line/i }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/dropped/i);
  });
});
