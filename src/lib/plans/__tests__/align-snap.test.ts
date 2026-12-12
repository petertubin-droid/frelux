import { describe, expect, it } from "vitest";

import {
  snapOpeningOffset,
  snapToNeighbours,
  type SnapRect,
} from "@/lib/plans/align-snap";

const rect = (x: number, y: number, w: number, h: number): SnapRect => ({
  x,
  y,
  w,
  h,
});

describe("room alignment magnet", () => {
  it("lines a left edge up with the neighbour above it", () => {
    const moving = rect(3.06, 6, 3, 4);
    const aligned = snapToNeighbours(moving, [rect(3, 0, 4, 4)], 0.15);
    expect(aligned.x).toBe(3);
    expect(aligned.snappedX).toBe(true);
    expect(aligned.guides).toContainEqual({
      axis: "x",
      at: 3,
      from: 0,
      to: 10,
    });
    // Nothing close on the other axis, so y is left where the pointer put it.
    expect(aligned.y).toBe(6);
    expect(aligned.snappedY).toBe(false);
  });

  it("lines right edges up when that is the nearer edge", () => {
    // Moving room is 3 wide, the neighbour 4 wide at x = 0, so its right edge
    // is at 4: right-to-right puts the moving room's x at 1.
    const aligned = snapToNeighbours(
      rect(1.04, 8, 3, 3),
      [rect(0, 0, 4, 4)],
      0.15,
    );
    expect(aligned.x).toBe(1);
    expect(aligned.guides[0]).toMatchObject({ axis: "x", at: 4 });
  });

  it("lines centres up", () => {
    // Neighbour centre is 2; a 2 m room centred on it starts at 1.
    const aligned = snapToNeighbours(
      rect(1.02, 8, 2, 3),
      [rect(0, 0, 4, 4)],
      0.15,
    );
    expect(aligned.x).toBe(1);
    expect(aligned.guides[0]).toMatchObject({ axis: "x", at: 2 });
  });

  it("butts a room against its neighbour with no gap", () => {
    // Neighbour ends at x = 4; the moving room should start there.
    const aligned = snapToNeighbours(
      rect(4.03, 0, 3, 4),
      [rect(1, 0, 3, 4)],
      0.15,
    );
    expect(aligned.x).toBe(4);
    expect(aligned.guides[0]).toMatchObject({ axis: "x", at: 4 });
  });

  it("butts a room onto the near side of its neighbour", () => {
    const aligned = snapToNeighbours(
      rect(1.97, 0, 2, 4),
      [rect(4, 0, 3, 4)],
      0.15,
    );
    expect(aligned.x).toBe(2);
    expect(aligned.guides[0]).toMatchObject({ axis: "x", at: 4 });
  });

  it("leaves a room alone when nothing is within reach", () => {
    const aligned = snapToNeighbours(
      rect(6.5, 6.5, 3, 3),
      [rect(0, 0, 4, 4)],
      0.15,
    );
    expect(aligned).toEqual({
      x: 6.5,
      y: 6.5,
      guides: [],
      snappedX: false,
      snappedY: false,
    });
  });

  it("snaps both axes at once, to different neighbours", () => {
    const aligned = snapToNeighbours(
      rect(3.05, 3.95, 3, 3),
      [rect(3, 0, 3, 4), rect(0, 4, 4, 3)],
      0.15,
    );
    expect(aligned.x).toBe(3);
    expect(aligned.y).toBe(4);
    expect(aligned.guides.map((guide) => guide.axis).sort()).toEqual([
      "x",
      "y",
    ]);
  });

  it("takes the nearer of two candidates on the same axis", () => {
    // Left-to-left would be 3, butt-after would be 4; the pointer is at 3.9.
    const aligned = snapToNeighbours(
      rect(3.9, 0, 1, 4),
      [rect(3, 0, 1, 4)],
      0.15,
    );
    expect(aligned.x).toBe(4);
    expect(aligned.snappedX).toBe(true);
  });

  it("does nothing when the threshold is zero", () => {
    const aligned = snapToNeighbours(
      rect(3.01, 0, 3, 4),
      [rect(3, 0, 3, 4)],
      0,
    );
    expect(aligned.snappedX).toBe(false);
    expect(aligned.x).toBe(3.01);
  });

  it("keeps the guide spanning both rectangles", () => {
    const aligned = snapToNeighbours(
      rect(3, 8, 2, 2),
      [rect(3, 1, 2, 2)],
      0.15,
    );
    expect(aligned.guides[0]).toEqual({ axis: "x", at: 3, from: 1, to: 10 });
  });
});

describe("opening magnet", () => {
  const wall = { wallMm: 4000, widthMm: 900 };

  it("holds a nearly centred opening exactly on centre", () => {
    expect(snapOpeningOffset(1560, wall, 60)).toEqual({
      offsetMm: 1550,
      atMm: 2000,
    });
  });

  it("holds a nearly cornered opening on the corner", () => {
    expect(snapOpeningOffset(40, wall, 60)).toEqual({
      offsetMm: 0,
      atMm: 450,
    });
    expect(snapOpeningOffset(3140, wall, 60)).toEqual({
      offsetMm: 3100,
      atMm: 3550,
    });
  });

  it("lets go once the pointer is past the reach", () => {
    expect(snapOpeningOffset(1300, wall, 60)).toEqual({
      offsetMm: 1300,
      atMm: null,
    });
  });

  it("centres an opening wider than its wall without going negative", () => {
    expect(snapOpeningOffset(0, { wallMm: 800, widthMm: 900 }, 60)).toEqual({
      offsetMm: 0,
      atMm: 450,
    });
  });
});
