/**
 * The frame a rotated room is edited in (2026-12-14).
 *
 * A room's stored x, y, w and h are its box before it was turned; the turn is
 * applied about the box's centre. So a room's own frame is its stored
 * coordinates, and any operation that works on an axis-aligned rectangle works
 * on a turned room once it is expressed in that frame.
 *
 * This module is that change of basis. Rooms whose turn is a whole number of
 * quarter turns become plain rectangles in the frame (with their sides swapped
 * where the turn is a quarter), and every room comes back exactly as it went
 * in: same centre, same size, same angle. Nothing here guesses an angle.
 */
import {
  floorOf,
  roomRotationDeg,
  type PresetDocument,
  type PresetRoom,
} from "./preset-document";

const EPS = 1e-6;
const r3 = (value: number) => Math.round(value * 1000) / 1000;
/**
 * Inside a frame, coordinates are only cleaned of float noise. Rounding them to
 * the millimetre on the way in and again on the way out moved a turned room's
 * sides by up to a millimetre independently of each other, which was enough to
 * lose the wall two turned rooms share.
 */
const clean = (value: number) => Math.round(value * 1e9) / 1e9;
/**
 * A turned room goes back to the drawing to a tenth of a millimetre: fine
 * enough that rooms sharing a wall still meet, coarse enough to stay readable.
 */
export const TURNED_ROOM_PRECISION_M = 0.0001;
const r4 = (value: number) => Math.round(value * 10000) / 10000;

/** What a room looked like before it was expressed in a frame. */
interface FrameRecord {
  /** The room's own angle, degrees. */
  rotationDeg: number;
  /** True when the frame sees the room's sides the other way round. */
  swapped: boolean;
}

export interface RoomFrame {
  /** The same drawing, with this floor's rooms expressed in the frame. */
  document: PresetDocument;
  /** The frame's angle, degrees. */
  frameDeg: number;
  /** Put the drawing back in world space after editing the frame. */
  restore: (next: PresetDocument) => PresetDocument;
}

const wrap360 = (deg: number) => ((deg % 360) + 360) % 360;

/**
 * The orientation class a room belongs to: its angle modulo a quarter turn.
 * Two rooms can only share a straight wall when their classes match, because a
 * rectangle's sides only run in two directions.
 */
export function rotationClass(room: Pick<PresetRoom, "rotationDeg">): number {
  const quarter = wrap360(roomRotationDeg(room)) % 90;
  return quarter < EPS || 90 - quarter < EPS ? 0 : r3(quarter);
}

/** A point in world space, moved into a frame turned by `frameDeg`. */
export function toFramePoint(
  point: { x: number; y: number },
  frameDeg: number,
): { x: number; y: number } {
  const rad = (-frameDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: clean(point.x * cos - point.y * sin),
    y: clean(point.x * sin + point.y * cos),
  };
}

/** A point in a frame, moved back into world space. */
export function fromFramePoint(
  point: { x: number; y: number },
  frameDeg: number,
): { x: number; y: number } {
  const rad = (frameDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: clean(point.x * cos - point.y * sin),
    y: clean(point.x * sin + point.y * cos),
  };
}

/**
 * Express one floor of a drawing in a frame. Rooms outside the floor are left
 * alone; rooms whose turn is a quarter turn become rectangles with their sides
 * swapped; a room at some other angle keeps that angle, relative to the frame,
 * so an overlap test still sees it where it really is.
 */
export function inRoomFrame(
  document: PresetDocument,
  floor: number,
  frameDeg: number,
): RoomFrame {
  const records = new Map<string, FrameRecord>();
  const rooms = document.rooms.map((room) => {
    if (floorOf(room) !== floor) return room;
    const phi = roomRotationDeg(room);
    const delta = wrap360(phi - frameDeg);
    const quarter = delta % 90;
    const aligned = quarter < EPS || 90 - quarter < EPS;
    const swapped = aligned && Math.abs((delta % 180) - 90) < EPS;
    const centre = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
    const framed = toFramePoint(centre, frameDeg);
    records.set(room.id, { rotationDeg: phi, swapped });
    if (!aligned) {
      return {
        ...room,
        x: clean(framed.x - room.w / 2),
        y: clean(framed.y - room.h / 2),
        rotationDeg: r3(delta),
      };
    }
    const w = swapped ? room.h : room.w;
    const h = swapped ? room.w : room.h;
    return {
      ...room,
      x: clean(framed.x - w / 2),
      y: clean(framed.y - h / 2),
      w: clean(w),
      h: clean(h),
      rotationDeg: 0,
    };
  });

  const restore = (next: PresetDocument): PresetDocument => ({
    ...next,
    rooms: next.rooms.map((room) => {
      if (floorOf(room) !== floor) return room;
      const record = records.get(room.id);
      const swapped = record?.swapped ?? false;
      // A room the edit created inherits the frame's own angle, which is the
      // angle of the room it was cut from.
      const rotationDeg = record?.rotationDeg ?? wrap360(frameDeg);
      const centre = fromFramePoint(
        { x: room.x + room.w / 2, y: room.y + room.h / 2 },
        frameDeg,
      );
      const w = swapped ? room.h : room.w;
      const h = swapped ? room.w : room.h;
      return {
        ...room,
        x: r4(centre.x - w / 2),
        y: r4(centre.y - h / 2),
        w: r4(w),
        h: r4(h),
        rotationDeg,
      };
    }),
  });

  return { document: { ...document, rooms }, frameDeg, restore };
}
