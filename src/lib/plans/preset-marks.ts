/**
 * Geometry of the marks Plan Studio draws on the board: where an opening sits
 * on its wall, a door's leaf and swing, and a staircase's treads. Kept apart
 * from the canvas component so it can be tested and reused without rendering.
 */
import type { PresetOpening, PresetRoom } from "@/lib/plans/preset-document";

/** Where an opening sits on the drawing: a line along its wall, in metres. */
export function openingLine(room: PresetRoom, opening: PresetOpening) {
  const start = opening.offsetMm / 1000;
  const width = opening.widthMm / 1000;
  if (opening.wall === "north" || opening.wall === "south") {
    const y = opening.wall === "north" ? room.y : room.y + room.h;
    return { x1: room.x + start, y1: y, x2: room.x + start + width, y2: y };
  }
  const x = opening.wall === "west" ? room.x : room.x + room.w;
  return { x1: x, y1: room.y + start, x2: x, y2: room.y + start + width };
}

/**
 * A door drawn as an architect draws it: the leaf standing open at 90 degrees
 * from its hinge jamb, and the quarter circle its free edge sweeps. The hinge
 * jamb and the side it opens to are the opening's own, so flipping either on
 * the inspector flips the drawing.
 */
export function doorGeometry(room: PresetRoom, opening: PresetOpening) {
  const line = openingLine(room, opening);
  const width = opening.widthMm / 1000;
  const horizontal = opening.wall === "north" || opening.wall === "south";
  const hingeAtStart = opening.hinge !== "end";
  const hinge = hingeAtStart
    ? { x: line.x1, y: line.y1 }
    : { x: line.x2, y: line.y2 };
  const free = hingeAtStart
    ? { x: line.x2, y: line.y2 }
    : { x: line.x1, y: line.y1 };
  // Into the room is +y from a north wall, -y from a south wall, +x from a
  // west wall and -x from an east wall; a door that swings out goes the other way.
  const inward = opening.wall === "north" || opening.wall === "west" ? 1 : -1;
  const side = opening.swing === "out" ? -inward : inward;
  const leafEnd = horizontal
    ? { x: hinge.x, y: hinge.y + side * width }
    : { x: hinge.x + side * width, y: hinge.y };
  const cross =
    (free.x - hinge.x) * (leafEnd.y - hinge.y) -
    (free.y - hinge.y) * (leafEnd.x - hinge.x);
  const sweep = cross > 0 ? 1 : 0;
  const r = (value: number) => Math.round(value * 10000) / 10000;
  return {
    line,
    hinge,
    leaf: {
      x1: r(hinge.x),
      y1: r(hinge.y),
      x2: r(leafEnd.x),
      y2: r(leafEnd.y),
    },
    arc: `M ${r(free.x)} ${r(free.y)} A ${r(width)} ${r(width)} 0 0 ${sweep} ${r(leafEnd.x)} ${r(leafEnd.y)}`,
  };
}

/**
 * Tread lines for a staircase room, across its long side at the going, with a
 * divider down the middle when it is wide enough for two flights side by side.
 */
export function stairTreads(room: PresetRoom, goingM = 0.25) {
  const alongX = room.w >= room.h;
  const length = alongX ? room.w : room.h;
  const across = alongX ? room.h : room.w;
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const count = Math.floor(length / goingM - 1e-9);
  for (let index = 1; index <= count; index += 1) {
    const at = index * goingM;
    if (at >= length - 1e-6) break;
    lines.push(
      alongX
        ? { x1: room.x + at, y1: room.y, x2: room.x + at, y2: room.y + room.h }
        : { x1: room.x, y1: room.y + at, x2: room.x + room.w, y2: room.y + at },
    );
  }
  const divider =
    across >= 2
      ? alongX
        ? {
            x1: room.x,
            y1: room.y + room.h / 2,
            x2: room.x + room.w,
            y2: room.y + room.h / 2,
          }
        : {
            x1: room.x + room.w / 2,
            y1: room.y,
            x2: room.x + room.w / 2,
            y2: room.y + room.h,
          }
      : null;
  return { lines, divider };
}
