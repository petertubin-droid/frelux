/**
 * The drafting board for a preset.
 *
 * Everything drawn here comes from the preset document: the grid is the drafting
 * grid, the room rectangles are the rooms, the dimension lines are measured off
 * the outline, and the outline is the union of the rooms. Nothing is positioned
 * by eye, so a figure printed beside the drawing and the drawing itself cannot
 * disagree.
 *
 * Three things can be dragged, and each one is a real edit rather than a visual
 * nudge: a room (moves it), a room's corner (resizes it), and a segment of the
 * outer wall (moves that edge, taking the rooms behind it with it).
 *
 * A drag is drawn on the board alone and handed to the page once, on release.
 * Every pointer step used to rewrite the page's document, which re-ran the
 * takeoff, the costing and the checks for a room that was still moving, so a
 * resize trailed the pointer. The board now previews the drag itself and the
 * page records one edit when the pointer is let go.
 *
 * With a door or window tool chosen, the board shows where the opening would
 * land on the nearest wall under the pointer, and a click places it there, or
 * on the closest free stretch of the same wall, never over another opening.
 */

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import {
  floorOf,
  freeOffsetOnWall,
  measuresOfFloor,
  minSideForRoom,
  moveOutlineSegment,
  PRESET_MAX_ROOM_M,
  setRoomRect,
  outlineOf,
  PRESET_GRID_M,
  roomArea,
  roomOpenings,
  snapToGrid,
  type OutlineSegment,
  type PresetDocument,
  type PresetOpening,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import type { SpaceType } from "@/lib/measurement/types";
import type {
  OpeningCategory,
  OpeningWall,
} from "@/lib/estimation/openings";

const FILL: Partial<Record<SpaceType, string>> = {
  bedroom: "rgba(59,130,246,0.12)",
  living_room: "rgba(16,185,129,0.14)",
  parlour: "rgba(16,185,129,0.14)",
  dining: "rgba(245,158,11,0.14)",
  kitchen: "rgba(239,68,68,0.12)",
  bathroom: "rgba(14,165,233,0.18)",
  toilet: "rgba(14,165,233,0.14)",
  corridor: "rgba(148,163,184,0.16)",
  staircase: "rgba(148,163,184,0.22)",
  store: "rgba(168,85,247,0.12)",
  office: "rgba(99,102,241,0.12)",
  balcony: "rgba(34,197,94,0.10)",
  veranda: "rgba(34,197,94,0.10)",
  other: "rgba(148,163,184,0.12)",
};

/** Where an opening sits on the drawing: a line along its wall, in metres. */
function openingLine(room: PresetRoom, opening: PresetOpening) {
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
 * A pointer movement on the drafting grid, keeping its sign. snapToGrid is for
 * positions and never returns less than zero, so using it on a movement turned
 * every drag up or to the left into no movement at all: a room could be moved
 * right or down but never back to where it came from.
 */
function snapDelta(value: number, grid = PRESET_GRID_M): number {
  if (!Number.isFinite(value)) return 0;
  const snapped = Math.round(Math.abs(value) / grid) * grid;
  return Math.sign(value) * (Math.round(snapped * 1000) / 1000);
}

interface DragState {
  kind: "room" | "resize" | "segment";
  roomId?: string;
  segment?: OutlineSegment;
  originX: number;
  originY: number;
  start: { x: number; y: number; w: number; h: number };
  /** Which corner is being dragged, for a resize. */
  corner?: "nw" | "ne" | "sw" | "se";
  /**
   * The board as it stood when the drag began. The drawing keeps this frame
   * until the pointer is released, so the pointer and the room stay locked
   * together: a room dragged past the edge used to grow the board and rescale
   * it under the pointer.
   */
  frame: BoardFrame;
  /** The document the drag started from; the preview is always taken off it. */
  base: PresetDocument;
}

interface BoardFrame {
  width: number;
  depth: number;
  /** The board's box on screen, captured at the start of the drag. */
  rect: { left: number; top: number; width: number; height: number };
}

/** The drag drawn on the board, and the one edit it becomes on release. */
interface LivePreview {
  document: PresetDocument;
  /** A key for the step, so a pointer move that lands on the same grid step redraws nothing. */
  key: string;
  apply: () => void;
}

/** A door or window tool in the hand: what a click on a wall will place. */
export interface PlacingOpening {
  category: OpeningCategory;
  widthMm: number;
  /** How the opening is named on the board while it is being placed. */
  label: string;
}

/** Where the opening in the hand would land, worked out from the pointer. */
interface Placement {
  roomId: string;
  roomName: string;
  wall: OpeningWall;
  /** Null when the wall has no free stretch wide enough. */
  offsetMm: number | null;
  /** Where the pointer is along the wall, for the blocked marker. */
  alongM: number;
}

/** How far outside a room a click still counts as on its wall, metres. */
const WALL_REACH_M = 0.6;

function wallStartAndAxis(room: PresetRoom, wall: OpeningWall) {
  if (wall === "north") return { x: room.x, y: room.y, horizontal: true };
  if (wall === "south") return { x: room.x, y: room.y + room.h, horizontal: true };
  if (wall === "west") return { x: room.x, y: room.y, horizontal: false };
  return { x: room.x + room.w, y: room.y, horizontal: false };
}

/**
 * The wall nearest to a point among the rooms on the board, and where along it
 * the point falls. A point inside a room picks that room's nearest wall; a point
 * just outside picks the wall it is beside. On a wall two rooms share, the room
 * the pointer is in wins, then the selected room.
 */
export function nearestWall(
  rooms: readonly PresetRoom[],
  point: { x: number; y: number },
  selectedId: string | null = null,
): { room: PresetRoom; wall: OpeningWall; alongM: number } | null {
  let best: {
    room: PresetRoom;
    wall: OpeningWall;
    alongM: number;
    distance: number;
    rank: number;
  } | null = null;
  for (const room of rooms) {
    const inside =
      point.x >= room.x &&
      point.x <= room.x + room.w &&
      point.y >= room.y &&
      point.y <= room.y + room.h;
    const near =
      point.x >= room.x - WALL_REACH_M &&
      point.x <= room.x + room.w + WALL_REACH_M &&
      point.y >= room.y - WALL_REACH_M &&
      point.y <= room.y + room.h + WALL_REACH_M;
    if (!near) continue;
    const rank = (inside ? 2 : 0) + (room.id === selectedId ? 1 : 0);
    for (const wall of ["north", "east", "south", "west"] as const) {
      const start = wallStartAndAxis(room, wall);
      const length = start.horizontal ? room.w : room.h;
      const along = start.horizontal ? point.x - start.x : point.y - start.y;
      if (along < 0 || along > length) continue;
      const distance = Math.abs(
        start.horizontal ? point.y - start.y : point.x - start.x,
      );
      if (distance > WALL_REACH_M) continue;
      const better =
        !best ||
        distance < best.distance - 0.001 ||
        (Math.abs(distance - best.distance) <= 0.001 && rank > best.rank);
      if (better) best = { room, wall, alongM: along, distance, rank };
    }
  }
  return best
    ? { room: best.room, wall: best.wall, alongM: best.alongM }
    : null;
}

/** A corner drag as a rectangle: each moved edge held to the room's limits. */
export function resizeFromCorner(
  room: Pick<PresetRoom, "spaceType">,
  start: { x: number; y: number; w: number; h: number },
  corner: "nw" | "ne" | "sw" | "se",
  dx: number,
  dy: number,
): { x: number; y: number; w: number; h: number } {
  const min = minSideForRoom(room);
  const max = PRESET_MAX_ROOM_M;
  let left = start.x;
  let right = start.x + start.w;
  let top = start.y;
  let bottom = start.y + start.h;
  const clamp = (value: number, low: number, high: number) =>
    Math.min(Math.max(value, low), high);
  if (corner === "nw" || corner === "sw") {
    left = snapToGrid(clamp(start.x + dx, Math.max(0, right - max), right - min));
  } else {
    right = snapToGrid(clamp(right + dx, left + min, left + max));
  }
  if (corner === "nw" || corner === "ne") {
    top = snapToGrid(clamp(start.y + dy, Math.max(0, bottom - max), bottom - min));
  } else {
    bottom = snapToGrid(clamp(bottom + dy, top + min, top + max));
  }
  return {
    x: left,
    y: top,
    w: snapToGrid(right - left),
    h: snapToGrid(bottom - top),
  };
}

const defaultSize = (w: number, h: number, area: number) =>
  `${w.toFixed(2)} × ${h.toFixed(2)} · ${area.toFixed(1)} m²`;
const defaultLength = (metres: number) => `${metres.toFixed(2)} m`;

export interface PresetCanvasProps {
  document: PresetDocument;
  selectedId: string | null;
  onSelect: (roomId: string | null) => void;
  onMoveRoom: (roomId: string, x: number, y: number) => void;
  onResizeRoom: (
    roomId: string,
    rect: Partial<Pick<PresetRoom, "x" | "y" | "w" | "h">>,
  ) => void;
  onMoveSegment: (segment: OutlineSegment, deltaM: number) => void;
  /**
   * A drag begins and ends. The board hands the page the finished edit just
   * before the end, so the page can record the whole drag as one undo step.
   */
  onDragStart?: () => void;
  onDragEnd?: () => void;
  /** The floor on the board. Rooms on other floors are not drawn. */
  floor?: number;
  /** Called when an opening mark is clicked. */
  onSelectOpening?: (roomId: string, openingId: string) => void;
  selectedOpeningId?: string | null;
  /** A door or window tool in the hand; a click on a wall places it. */
  placing?: PlacingOpening | null;
  /** The market whose standard sizes fill a room's counted openings. */
  marketCode?: string | null;
  onPlaceOpening?: (roomId: string, wall: OpeningWall, offsetMm: number) => void;
  /** A click on a wall that has no free stretch wide enough. */
  onPlacementBlocked?: (roomName: string, wall: OpeningWall) => void;
  /** Escape, with a tool in the hand. */
  onCancelPlacing?: () => void;
  /** A double click (or F2) on a room: the page focuses its name. */
  onRequestRename?: (roomId: string) => void;
  /** A room's size as printed inside it, in the visitor's units. */
  formatSize?: (widthM: number, depthM: number, areaM2: number) => string;
  /** A length printed on a dimension line, in the visitor's units. */
  formatLength?: (metres: number) => string;
}

/** What the drawn rooms call back into, kept in a ref so they can be memoised. */
interface BoardApi {
  beginRoomDrag: (
    event: React.PointerEvent,
    room: PresetRoom,
    corner?: DragState["corner"],
  ) => void;
  select: (roomId: string) => void;
  selectOpening: (roomId: string, openingId: string) => void;
  rename: (roomId: string) => void;
  nudge: (room: PresetRoom, dx: number, dy: number) => void;
  formatSize: (widthM: number, depthM: number, areaM2: number) => string;
}

export function PresetCanvas({
  document: preset,
  selectedId,
  onSelect,
  onMoveRoom,
  onResizeRoom,
  onMoveSegment,
  onDragStart,
  onDragEnd,
  floor = 0,
  onSelectOpening,
  selectedOpeningId = null,
  placing = null,
  marketCode = null,
  onPlaceOpening,
  onPlacementBlocked,
  onCancelPlacing,
  onRequestRename,
  formatSize = defaultSize,
  formatLength = defaultLength,
}: PresetCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const [live, setLive] = useState<LivePreview | null>(null);
  const liveRef = useRef<LivePreview | null>(null);
  const [hover, setHover] = useState<Placement | null>(null);
  /** A click that follows a drag or a placement is not a click on the board. */
  const swallowClick = useRef(false);

  const shown = live?.document ?? preset;

  // The board draws one floor. A duplex is two drawings, not one drawing with a
  // storey count, so the rooms on other floors are left off the canvas and out
  // of the dimension lines.
  const rooms = useMemo(
    () => shown.rooms.filter((room) => floorOf(room) === floor),
    [shown.rooms, floor],
  );
  const measures = useMemo(
    () => measuresOfFloor(shown, floor),
    [shown, floor],
  );
  const outline = useMemo(() => outlineOf(rooms), [rooms]);

  // A margin wide enough for the dimension lines on every side.
  const margin = 2.4;
  // The board is sized from the committed drawing, not the drag preview.
  const committed = useMemo(
    () => (live ? measuresOfFloor(preset, floor) : measures),
    [live, preset, floor, measures],
  );
  const liveWidth = Math.max(committed.widthM, 6);
  const liveDepth = Math.max(committed.depthM, 6);
  // While a drag is under way the board keeps the size it had when the drag
  // began; it settles to the new drawing when the pointer is released.
  const width = drag ? drag.frame.width : liveWidth;
  const depth = drag ? drag.frame.depth : liveDepth;
  const viewBox = `${-margin} ${-margin} ${width + margin * 2} ${depth + margin * 2}`;

  /** The board's current size and place on screen. */
  const captureFrame = useCallback((): BoardFrame => {
    const rect = svgRef.current?.getBoundingClientRect();
    return {
      width: liveWidth,
      depth: liveDepth,
      rect: rect
        ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
        : { left: 0, top: 0, width: 0, height: 0 },
    };
  }, [liveWidth, liveDepth]);

  /**
   * Client pixels to plan metres, in the frame captured when the drag began.
   * The board is drawn "xMidYMid meet": one scale on both axes, centred in its
   * box, so a board whose shape differs from its box is letterboxed and the
   * offset is taken off before scaling. Stretching each axis separately, as
   * before, put the room off the pointer on any board that was not square.
   */
  const toPlan = useCallback((clientX: number, clientY: number, frame: BoardFrame) => {
    const { rect } = frame;
    if (!rect.width || !rect.height) return { x: clientX, y: clientY };
    const scale = Math.max(
      (frame.width + margin * 2) / rect.width,
      (frame.depth + margin * 2) / rect.height,
    );
    const offsetX = (rect.width - (frame.width + margin * 2) / scale) / 2;
    const offsetY = (rect.height - (frame.depth + margin * 2) / scale) / 2;
    return {
      x: -margin + (clientX - rect.left - offsetX) * scale,
      y: -margin + (clientY - rect.top - offsetY) * scale,
    };
  }, []);

  const startDrag = (state: DragState) => {
    dragRef.current = state;
    setDrag(state);
    onDragStart?.();
  };

  const showLive = (next: LivePreview | null) => {
    if (liveRef.current?.key === next?.key) return;
    liveRef.current = next;
    setLive(next);
  };

  /** Where the opening in the hand would go for a point on the board. */
  const placementAt = (point: { x: number; y: number }): Placement | null => {
    if (!placing) return null;
    const found = nearestWall(rooms, point, selectedId);
    if (!found) return null;
    const wanted = found.alongM * 1000 - placing.widthMm / 2;
    return {
      roomId: found.room.id,
      roomName: found.room.name,
      wall: found.wall,
      alongM: found.alongM,
      offsetMm: freeOffsetOnWall(
        found.room,
        found.wall,
        placing.widthMm,
        wanted,
        marketCode,
      ),
    };
  };

  const api: MutableRefObject<BoardApi> = useRef<BoardApi>(null as never);
  api.current = {
    beginRoomDrag: (event, room, corner) => {
      if (placing) return; // the board's own handler places the opening
      event.stopPropagation();
      onSelect(room.id);
      (event.target as Element).setPointerCapture?.(event.pointerId);
      const frame = captureFrame();
      const point = toPlan(event.clientX, event.clientY, frame);
      startDrag({
        kind: corner ? "resize" : "room",
        roomId: room.id,
        corner,
        originX: point.x,
        originY: point.y,
        start: { x: room.x, y: room.y, w: room.w, h: room.h },
        frame,
        base: preset,
      });
    },
    select: (roomId) => onSelect(roomId),
    selectOpening: (roomId, openingId) => onSelectOpening?.(roomId, openingId),
    rename: (roomId) => onRequestRename?.(roomId),
    nudge: (room, dx, dy) =>
      onMoveRoom(
        room.id,
        snapToGrid(Math.max(0, room.x + dx)),
        snapToGrid(Math.max(0, room.y + dy)),
      ),
    formatSize,
  };

  const beginSegmentDrag = (
    event: React.PointerEvent,
    segment: OutlineSegment,
  ) => {
    if (placing) return;
    event.stopPropagation();
    (event.target as Element).setPointerCapture?.(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    startDrag({
      kind: "segment",
      segment,
      originX: point.x,
      originY: point.y,
      start: { x: 0, y: 0, w: 0, h: 0 },
      frame,
      base: preset,
    });
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const current = dragRef.current;
    if (!current) {
      if (placing) {
        const point = toPlan(event.clientX, event.clientY, captureFrame());
        const next = placementAt(point);
        setHover((previous) =>
          previous &&
          next &&
          previous.roomId === next.roomId &&
          previous.wall === next.wall &&
          previous.offsetMm === next.offsetMm &&
          (next.offsetMm !== null ||
            Math.abs(previous.alongM - next.alongM) < 0.05)
            ? previous
            : next,
        );
      }
      return;
    }
    const point = toPlan(event.clientX, event.clientY, current.frame);
    // Always measured from where the drag began, never from the last step, so
    // bringing the pointer back brings the room back exactly.
    const dx = snapDelta(point.x - current.originX);
    const dy = snapDelta(point.y - current.originY);

    if (current.kind === "room" && current.roomId) {
      const roomId = current.roomId;
      const x = snapToGrid(Math.max(0, current.start.x + dx));
      const y = snapToGrid(Math.max(0, current.start.y + dy));
      if (x === current.start.x && y === current.start.y) {
        showLive(null);
        return;
      }
      showLive({
        key: `room:${x}:${y}`,
        document: setRoomRect(current.base, roomId, { x, y }),
        apply: () => onMoveRoom(roomId, x, y),
      });
      return;
    }

    if (current.kind === "resize" && current.roomId && current.corner) {
      const roomId = current.roomId;
      const room = current.base.rooms.find((entry) => entry.id === roomId);
      if (!room) return;
      const rect = resizeFromCorner(room, current.start, current.corner, dx, dy);
      const same =
        rect.x === current.start.x &&
        rect.y === current.start.y &&
        rect.w === current.start.w &&
        rect.h === current.start.h;
      if (same) {
        showLive(null);
        return;
      }
      showLive({
        key: `resize:${rect.x}:${rect.y}:${rect.w}:${rect.h}`,
        document: setRoomRect(current.base, roomId, rect),
        apply: () => onResizeRoom(roomId, rect),
      });
      return;
    }

    if (current.kind === "segment" && current.segment) {
      const segment = current.segment;
      const delta = segment.axis === "vertical" ? dx : dy;
      if (Math.abs(delta) < 0.05) {
        showLive(null);
        return;
      }
      showLive({
        key: `segment:${delta}`,
        document: moveOutlineSegment(current.base, segment, delta),
        apply: () => onMoveSegment(segment, delta),
      });
    }
  };

  // A release and the lost capture that follows it are one drag ending.
  const endDrag = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    const finished = liveRef.current;
    liveRef.current = null;
    setDrag(null);
    setLive(null);
    if (finished) {
      swallowClick.current = true;
      finished.apply();
    }
    onDragEnd?.();
  };

  /** With a tool in the hand, a press on the board places the opening. */
  const onPointerDownCapture = (event: React.PointerEvent) => {
    if (!placing) return;
    event.stopPropagation();
    event.preventDefault();
    swallowClick.current = true;
    const point = toPlan(event.clientX, event.clientY, captureFrame());
    const target = placementAt(point);
    setHover(target);
    if (!target) return;
    if (target.offsetMm === null) {
      onPlacementBlocked?.(target.roomName, target.wall);
      return;
    }
    onPlaceOpening?.(target.roomId, target.wall, target.offsetMm);
  };

  // A tool put down leaves no ghost behind; Escape puts it down.
  useEffect(() => {
    if (!placing) {
      setHover(null);
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancelPlacing?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placing, onCancelPlacing]);

  const hoverRoom = hover
    ? rooms.find((room) => room.id === hover.roomId) ?? null
    : null;

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      role="img"
      aria-label={`Draft of ${preset.name}, ${measures.rooms} rooms, ${measures.floorAreaM2} square metres`}
      className={`h-full w-full touch-none select-none ${placing ? "cursor-crosshair" : ""}`}
      data-placing={placing ? placing.category : undefined}
      onPointerDownCapture={onPointerDownCapture}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onPointerLeave={() => {
        if (!dragRef.current) setHover(null);
      }}
      onClick={(event) => {
        // Only a click on the empty board clears the selection. A click on a
        // room bubbles up here too, and used to deselect the room the moment it
        // was chosen, so its name and door tools never stayed open.
        if (swallowClick.current) {
          swallowClick.current = false;
          return;
        }
        const target = event.target as Element;
        if (
          target === event.currentTarget ||
          target.getAttribute?.("data-board-background") === "true"
        ) {
          onSelect(null);
        }
      }}
    >
      <defs>
        <pattern
          id="preset-grid"
          width="0.5"
          height="0.5"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 0.5 0 L 0.5 0.5 L 0 0.5"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="0.012"
          />
        </pattern>
        <pattern
          id="preset-grid-major"
          width="2"
          height="2"
          patternUnits="userSpaceOnUse"
        >
          <rect width="2" height="2" fill="url(#preset-grid)" />
          <path
            d="M 2 0 L 2 2 L 0 2"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="0.02"
          />
        </pattern>
      </defs>

      <rect
        x={-margin}
        y={-margin}
        width={width + margin * 2}
        height={depth + margin * 2}
        fill="url(#preset-grid-major)"
        className="text-slate-500"
        data-board-background="true"
      />

      {/* Rooms. Filled by use, outlined as walls. */}
      {rooms.map((room) => (
        <RoomShape
          key={room.id}
          room={room}
          selected={room.id === selectedId}
          selectedOpeningId={
            room.id === selectedId ? selectedOpeningId : null
          }
          api={api}
          formatSize={formatSize}
        />
      ))}

      {/* The outline, drawn over the rooms, with a grab handle per segment. */}
      {outline.outer.length > 0 && (
        <polygon
          points={outline.outer
            .map((point) => `${point.x},${point.y}`)
            .join(" ")}
          fill="none"
          stroke="#0f172a"
          strokeWidth={0.14}
          strokeLinejoin="miter"
          className="pointer-events-none dark:stroke-slate-50"
        />
      )}
      {outline.segments.map((segment) => {
        const midX = (segment.from.x + segment.to.x) / 2;
        const midY = (segment.from.y + segment.to.y) / 2;
        return (
          <g key={`${segment.index}-${segment.at}-${segment.start}`}>
            <circle
              cx={midX}
              cy={midY}
              r={0.22}
              fill="#0f766e"
              fillOpacity={0.9}
              aria-hidden
              className={
                placing
                  ? "pointer-events-none opacity-30"
                  : segment.axis === "vertical"
                    ? "cursor-ew-resize"
                    : "cursor-ns-resize"
              }
              onPointerDown={(event) => beginSegmentDrag(event, segment)}
            />
            <text
              x={
                segment.axis === "vertical"
                  ? midX + (segment.at === 0 ? -0.5 : 0.5)
                  : midX
              }
              y={
                segment.axis === "vertical"
                  ? midY
                  : midY + (segment.at === 0 ? -0.4 : 0.9)
              }
              textAnchor="middle"
              fontSize={0.3}
              className="pointer-events-none fill-slate-600 dark:fill-slate-300"
            >
              {formatLength === defaultLength
                ? segment.lengthM.toFixed(2)
                : formatLength(segment.lengthM)}
            </text>
          </g>
        );
      })}

      {/* Where the opening in the hand would land. */}
      {placing && hover && hoverRoom && (
        <PlacementGhost
          room={hoverRoom}
          placement={hover}
          placing={placing}
        />
      )}

      {/* Overall dimensions. */}
      <g className="pointer-events-none fill-slate-700 dark:fill-slate-200" fontSize={0.34}>
        <line
          x1={0}
          y1={-1.1}
          x2={measures.widthM}
          y2={-1.1}
          stroke="currentColor"
          strokeWidth={0.03}
          className="text-slate-500"
        />
        <text x={measures.widthM / 2} y={-1.4} textAnchor="middle">
          {formatLength(measures.widthM)}
        </text>
        <line
          x1={-1.1}
          y1={0}
          x2={-1.1}
          y2={measures.depthM}
          stroke="currentColor"
          strokeWidth={0.03}
          className="text-slate-500"
        />
        <text
          x={-1.5}
          y={measures.depthM / 2}
          textAnchor="middle"
          transform={`rotate(-90 -1.5 ${measures.depthM / 2})`}
        >
          {formatLength(measures.depthM)}
        </text>
        <text
          x={0}
          y={measures.depthM + 1.2}
          fontSize={0.3}
          className="fill-slate-500"
        >
          {measures.floorAreaM2.toFixed(2)} m² floor ·{" "}
          {measures.externalWallM.toFixed(2)} m external wall ·{" "}
          {measures.internalWallM.toFixed(2)} m partitions
        </text>
      </g>
    </svg>
  );
}

/** The opening in the hand, drawn where a click would put it. */
function PlacementGhost({
  room,
  placement,
  placing,
}: {
  room: PresetRoom;
  placement: Placement;
  placing: PlacingOpening;
}) {
  const start = wallStartAndAxis(room, placement.wall);
  const blocked = placement.offsetMm === null;
  const from = blocked
    ? Math.max(0, placement.alongM - 0.3)
    : (placement.offsetMm as number) / 1000;
  const length = blocked ? 0.6 : placing.widthMm / 1000;
  const line = start.horizontal
    ? { x1: start.x + from, y1: start.y, x2: start.x + from + length, y2: start.y }
    : { x1: start.x, y1: start.y + from, x2: start.x, y2: start.y + from + length };
  const colour = blocked ? "#dc2626" : "#d97706";
  const labelX = (line.x1 + line.x2) / 2 + (start.horizontal ? 0 : 0.35);
  const labelY = (line.y1 + line.y2) / 2 + (start.horizontal ? -0.3 : 0);
  return (
    <g className="pointer-events-none" data-testid="placement-ghost" data-blocked={blocked}>
      <line {...line} stroke="white" strokeWidth={0.2} className="dark:stroke-slate-950" />
      <line
        {...line}
        stroke={colour}
        strokeWidth={0.12}
        strokeLinecap="round"
        strokeDasharray={blocked ? "0.08 0.08" : undefined}
      />
      <text
        x={labelX}
        y={labelY}
        textAnchor={start.horizontal ? "middle" : "start"}
        fontSize={0.26}
        fill={colour}
        style={{ fontWeight: 700 }}
      >
        {blocked
          ? `No room for a ${placing.label.toLowerCase()} on this wall`
          : `${placing.label} ${placing.widthMm} mm`}
      </text>
    </g>
  );
}

/**
 * One room on the board. Memoised on the room itself: dragging one room hands
 * every other room back unchanged, so only the room under the pointer redraws.
 */
const RoomShape = memo(function RoomShape({
  room,
  selected,
  selectedOpeningId,
  api,
  formatSize,
}: {
  room: PresetRoom;
  selected: boolean;
  selectedOpeningId: string | null;
  api: MutableRefObject<BoardApi>;
  formatSize: (widthM: number, depthM: number, areaM2: number) => string;
}) {
  return (
    <g>
      <rect
        x={room.x}
        y={room.y}
        width={room.w}
        height={room.h}
        fill={FILL[room.spaceType] ?? FILL.other}
        stroke={selected ? "#0f766e" : "#1f2937"}
        strokeWidth={selected ? 0.08 : 0.05}
        className="cursor-move outline-none focus-visible:stroke-sky-500 dark:stroke-slate-200"
        onPointerDown={(event) => api.current.beginRoomDrag(event, room)}
        onDoubleClick={() => api.current.rename(room.id)}
        // A drawing is still an interface: a room can be reached, chosen,
        // renamed and nudged from the keyboard, not only by pointing at it.
        role="button"
        tabIndex={0}
        aria-label={`Select ${room.name}`}
        aria-pressed={selected}
        data-room-id={room.id}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            api.current.select(room.id);
            return;
          }
          if (event.key === "F2") {
            event.preventDefault();
            api.current.select(room.id);
            api.current.rename(room.id);
            return;
          }
          const step = event.shiftKey ? 0.5 : 0.1;
          const moves: Record<string, [number, number]> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          };
          const move = moves[event.key];
          if (!move) return;
          event.preventDefault();
          api.current.select(room.id);
          api.current.nudge(room, move[0], move[1]);
        }}
      />
      <text
        x={room.x + room.w / 2}
        y={room.y + room.h / 2 - 0.15}
        textAnchor="middle"
        fontSize={Math.min(0.34, Math.max(0.2, Math.min(room.w, room.h) / 6))}
        className="pointer-events-none fill-slate-800 dark:fill-slate-100"
        style={{ fontWeight: 600 }}
      >
        {room.name || "Unnamed room"}
      </text>
      <text
        x={room.x + room.w / 2}
        y={room.y + room.h / 2 + 0.45}
        textAnchor="middle"
        fontSize={Math.min(0.28, Math.max(0.16, Math.min(room.w, room.h) / 7))}
        className="pointer-events-none fill-slate-500 dark:fill-slate-400"
      >
        {formatSize(room.w, room.h, roomArea(room))}
      </text>
      {/* Openings sit on the wall they are placed on: a window as a pair
          of lines across the wall, a door as a gap with its swing. */}
      {roomOpenings(room).map((opening) => {
        const line = openingLine(room, opening);
        const chosen = opening.id === selectedOpeningId;
        const isWindow = opening.category === "window";
        return (
          <g
            key={opening.id}
            role="button"
            tabIndex={0}
            aria-label={`${opening.label ?? opening.category} on the ${opening.wall} wall of ${room.name}`}
            aria-pressed={chosen}
            className="cursor-pointer"
            onPointerDown={(event) => {
              event.stopPropagation();
              api.current.selectOpening(room.id, opening.id);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              api.current.selectOpening(room.id, opening.id);
            }}
          >
            {/* The wall is opened: paint over it, then draw the joinery. */}
            <line {...line} stroke="white" strokeWidth={0.14} className="dark:stroke-slate-950" />
            {isWindow ? (
              <>
                <line {...line} stroke={chosen ? "#b45309" : "#0284c7"} strokeWidth={0.05} />
                <line
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  stroke={chosen ? "#b45309" : "#0284c7"}
                  strokeWidth={0.05}
                  transform={
                    opening.wall === "north" || opening.wall === "south"
                      ? "translate(0 -0.06)"
                      : "translate(-0.06 0)"
                  }
                />
              </>
            ) : (
              <>
                <line
                  {...line}
                  stroke={chosen ? "#b45309" : "#7c3aed"}
                  strokeWidth={0.05}
                  strokeDasharray="0.12 0.08"
                />
                <path
                  d={
                    opening.wall === "north" || opening.wall === "south"
                      ? `M ${line.x1} ${line.y1} A ${line.x2 - line.x1} ${line.x2 - line.x1} 0 0 1 ${line.x1} ${line.y1 + (opening.wall === "north" ? line.x2 - line.x1 : -(line.x2 - line.x1))}`
                      : `M ${line.x1} ${line.y1} A ${line.y2 - line.y1} ${line.y2 - line.y1} 0 0 1 ${line.x1 + (opening.wall === "west" ? line.y2 - line.y1 : -(line.y2 - line.y1))} ${line.y1}`
                  }
                  fill="none"
                  stroke={chosen ? "#b45309" : "#7c3aed"}
                  strokeWidth={0.02}
                />
              </>
            )}
          </g>
        );
      })}
      {selected &&
        (
          [
            ["nw", room.x, room.y],
            ["ne", room.x + room.w, room.y],
            ["sw", room.x, room.y + room.h],
            ["se", room.x + room.w, room.y + room.h],
          ] as const
        ).map(([corner, cx, cy]) => (
          <rect
            key={corner}
            x={cx - 0.16}
            y={cy - 0.16}
            width={0.32}
            height={0.32}
            rx={0.04}
            fill="#ffffff"
            stroke="#0f766e"
            strokeWidth={0.05}
            data-corner={corner}
            aria-label={`Resize ${room.name} from the ${corner} corner`}
            className={
              corner === "nw" || corner === "se"
                ? "cursor-nwse-resize"
                : "cursor-nesw-resize"
            }
            onPointerDown={(event) => api.current.beginRoomDrag(event, room, corner)}
          />
        ))}
    </g>
  );
});

export default PresetCanvas;
