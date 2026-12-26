/**
 * Which wall a press on the board means, and where along it.
 *
 * Two studio tools start from a point on a wall: reshaping a stretch (pick
 * where it starts, then where it ends) and placing a door or window (tap where
 * it goes). Both read the press the same way: the nearest wall within a
 * finger's reach, the distance along it on a 50 mm step, and the exact board
 * point that is, so the board can mark it and the loupe can show it.
 */

import type { OpeningCategory, OpeningWall } from "@/lib/estimation/openings";
import {
  placeOpening,
  type Point,
  type PresetDocument,
  type PresetRoom,
} from "./preset-document";
import {
  STYLE_MIN_WIDTH_MM,
  openingStyleNoun,
  styleFitsCategory,
  type OpeningStyle,
} from "./opening-styles";
import { pointInRoomFrame, nearestRoomWall } from "./opening-nudge";
import type { PresetWall } from "./partition-walls";
import {
  WALL_SECTION_STEP_MM,
  offsetOnWallMm,
  pointOnWall,
  snapSectionPointMm,
} from "./wall-shape";
import {
  addWallOpening,
  distanceToWall,
  findWall,
  wallLengthMm,
} from "./partition-walls";

export type WallPointPick =
  | {
      kind: "partition";
      wallId: string;
      /** Distance along the wall from its first point, millimetres. */
      offsetMm: number;
      wallLengthMm: number;
      point: Point;
    }
  | {
      kind: "room";
      roomId: string;
      wall: OpeningWall;
      /** Distance along the wall from its start corner, millimetres. */
      offsetMm: number;
      wallLengthMm: number;
      point: Point;
    };

export interface WallPickOptions {
  /** "section" picks cut points on hand-drawn walls only, snapped as cuts. */
  mode: "section" | "opening";
  rooms: readonly PresetRoom[];
  walls: readonly PresetWall[];
  /** How far from a wall's centre line a press still counts, metres. */
  toleranceM: number;
  /** Only this hand-drawn wall, when a section is under way on it. */
  onlyWallId?: string | null;
}

const step = (mm: number) =>
  Math.round(mm / WALL_SECTION_STEP_MM) * WALL_SECTION_STEP_MM;

function turn(room: PresetRoom, point: Point): Point {
  const raw = room.rotationDeg ?? 0;
  const angle = Number.isFinite(raw) ? raw : 0;
  if (!angle) return point;
  const cx = room.x + room.w / 2;
  const cy = room.y + room.h / 2;
  const rad = (angle * Math.PI) / 180;
  const dx = point.x - cx;
  const dy = point.y - cy;
  return {
    x: Math.round((cx + dx * Math.cos(rad) - dy * Math.sin(rad)) * 1000) / 1000,
    y: Math.round((cy + dx * Math.sin(rad) + dy * Math.cos(rad)) * 1000) / 1000,
  };
}

/** The point on a room wall a distance from its start corner, on the board. */
export function pointOnRoomWall(
  room: PresetRoom,
  wall: OpeningWall,
  offsetMm: number,
): Point {
  const at = offsetMm / 1000;
  const local =
    wall === "north"
      ? { x: room.x + at, y: room.y }
      : wall === "south"
        ? { x: room.x + at, y: room.y + room.h }
        : wall === "west"
          ? { x: room.x, y: room.y + at }
          : { x: room.x + room.w, y: room.y + at };
  return turn(room, local);
}

export function pickWallPoint(
  press: Point,
  options: WallPickOptions,
): WallPointPick | null {
  let best: { pick: WallPointPick; distance: number } | null = null;
  const offer = (pick: WallPointPick, distance: number) => {
    if (distance > options.toleranceM) return;
    if (!best || distance < best.distance - 1e-9) best = { pick, distance };
  };

  for (const wall of options.walls) {
    if (options.onlyWallId && wall.id !== options.onlyWallId) continue;
    const distance = distanceToWall(wall, press);
    const raw = offsetOnWallMm(wall, press);
    const offsetMm =
      options.mode === "section"
        ? snapSectionPointMm(wall, raw)
        : Math.min(wallLengthMm(wall), Math.max(0, step(raw)));
    offer(
      {
        kind: "partition",
        wallId: wall.id,
        offsetMm,
        wallLengthMm: wallLengthMm(wall),
        point: pointOnWall(wall, offsetMm),
      },
      // A hand-drawn wall wins a tie with the room edge it stands on.
      distance - 1e-6,
    );
  }

  if (options.mode === "opening" && !options.onlyWallId) {
    for (const room of options.rooms) {
      const local = pointInRoomFrame(room, press);
      const near = nearestRoomWall(room, local);
      const lengthMm = Math.round(
        (near.wall === "north" || near.wall === "south" ? room.w : room.h) *
          1000,
      );
      const offsetMm = Math.min(lengthMm, Math.max(0, step(near.alongM * 1000)));
      offer(
        {
          kind: "room",
          roomId: room.id,
          wall: near.wall,
          offsetMm,
          wallLengthMm: lengthMm,
          point: pointOnRoomWall(room, near.wall, offsetMm),
        },
        near.distM,
      );
    }
  }
  return (best as { pick: WallPointPick } | null)?.pick ?? null;
}

/* ── Placing a door or window where the wall was tapped ─────────────────── */

/** What the visitor chose in the placer. */
export interface OpeningChoice {
  /** Room walls take the three counted kinds; a hand-drawn wall any of them. */
  category: OpeningCategory;
  style?: OpeningStyle;
  widthMm: number;
  heightMm: number;
  /** Windows: height of the sill above the floor. */
  sillMm?: number;
}

export type OpeningAtPickResult =
  | {
      ok: true;
      document: PresetDocument;
      /** The near edge as placed, millimetres from the wall's start. */
      offsetMm: number;
      /** True when it was slid along to clear something already there. */
      slid: boolean;
      openingId: string;
    }
  | { ok: false; reason: string };

const isDoor = (category: OpeningCategory) => category !== "window";

/** Where the near edge goes so the opening is centred on the tap, mm. */
export function centredOffsetMm(
  tapMm: number,
  widthMm: number,
  wallLengthMm: number,
): number {
  const near = Math.round(tapMm - widthMm / 2);
  return Math.max(0, Math.min(Math.max(0, wallLengthMm - widthMm), near));
}

/**
 * Put the chosen door or window on the wall that was tapped, centred on the
 * tap. It stays on that wall: when the wall has no space for it there, the
 * plan is left as it was and the reason is given, rather than the opening
 * appearing somewhere the visitor did not tap.
 */
export function placeOpeningAtPick(
  document: PresetDocument,
  pick: WallPointPick,
  choice: OpeningChoice,
  marketCode?: string | null,
): OpeningAtPickResult {
  const widthMm = Math.round(choice.widthMm);
  const heightMm = Math.round(choice.heightMm);
  if (!Number.isFinite(widthMm) || widthMm < 300) {
    return { ok: false, reason: "Give a width of at least 300 mm." };
  }
  if (!Number.isFinite(heightMm) || heightMm < 300) {
    return { ok: false, reason: "Give a height of at least 300 mm." };
  }
  const noun = isDoor(choice.category) ? "door" : "window";
  if (widthMm > pick.wallLengthMm) {
    return {
      ok: false,
      reason: `A ${widthMm} mm ${noun} is wider than this ${pick.wallLengthMm} mm wall.`,
    };
  }
  if (choice.style && !styleFitsCategory(choice.style, choice.category)) {
    return { ok: false, reason: "That style is not a " + noun + " style." };
  }
  const minimum = choice.style
    ? STYLE_MIN_WIDTH_MM[`${isDoor(choice.category) ? "door" : "window"}:${choice.style}`]
    : undefined;
  if (minimum && widthMm < minimum) {
    return {
      ok: false,
      reason: `A ${choice.style} ${noun} needs at least ${minimum} mm.`,
    };
  }
  const wanted = centredOffsetMm(pick.offsetMm, widthMm, pick.wallLengthMm);
  const sillMm =
    choice.category === "window"
      ? Math.max(0, Math.round(choice.sillMm ?? 900))
      : 0;
  if (choice.category === "window" && sillMm + heightMm > 3000) {
    return {
      ok: false,
      reason: "The sill and window height run past a 3 m storey; lower one.",
    };
  }

  if (pick.kind === "room") {
    const placement = placeOpening(
      document,
      pick.roomId,
      {
        category: choice.category,
        wall: pick.wall,
        widthMm,
        heightMm,
        sillMm,
        offsetMm: wanted,
        ...(choice.style ? { style: choice.style } : {}),
      },
      marketCode,
    );
    if (!placement.placed || placement.movedWall) {
      return {
        ok: false,
        reason: `There is no space for a ${widthMm} mm ${noun} on this wall. Narrow it or move what is already there.`,
      };
    }
    return {
      ok: true,
      document: placement.document,
      offsetMm: placement.placed.offsetMm,
      slid: placement.slid || placement.placed.offsetMm !== wanted,
      openingId: placement.placed.id,
    };
  }

  const before = findWall(document, pick.wallId);
  if (!before) return { ok: false, reason: "That wall is no longer on the plan." };
  const next = addWallOpening(document, pick.wallId, {
    category:
      choice.style === "archway"
        ? "opening"
        : isDoor(choice.category)
          ? "door"
          : "window",
    widthMm,
    heightMm,
    offsetMm: wanted,
    ...(choice.category === "window" ? { sillMm } : {}),
    ...(choice.style ? { style: choice.style } : {}),
    label: openingStyleNoun({
      category: choice.category,
      widthMm,
      ...(choice.style ? { style: choice.style } : {}),
    }),
  });
  const after = findWall(next, pick.wallId);
  const added = (after?.openings ?? []).find(
    (opening) => !(before.openings ?? []).some((old) => old.id === opening.id),
  );
  if (!added || added.widthMm !== widthMm) {
    return {
      ok: false,
      reason: `There is no space for a ${widthMm} mm ${noun} on this wall. Narrow it or move what is already there.`,
    };
  }
  return {
    ok: true,
    document: next,
    offsetMm: added.offsetMm,
    slid: added.offsetMm !== wanted,
    openingId: added.id,
  };
}
