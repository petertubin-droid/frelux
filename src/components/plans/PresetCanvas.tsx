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
 */

import { useCallback, useMemo, useRef, useState } from "react";
import {
  floorOf,
  measuresOfFloor,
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
}

interface BoardFrame {
  width: number;
  depth: number;
  /** The board's box on screen, captured at the start of the drag. */
  rect: { left: number; top: number; width: number; height: number };
}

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
   * A drag begins and ends. The page records the whole drag as one edit, so a
   * single undo puts the room back where it was picked up.
   */
  onDragStart?: () => void;
  onDragEnd?: () => void;
  /** The floor on the board. Rooms on other floors are not drawn. */
  floor?: number;
  /** Called when an opening mark is clicked. */
  onSelectOpening?: (roomId: string, openingId: string) => void;
  selectedOpeningId?: string | null;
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
}: PresetCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  // The board draws one floor. A duplex is two drawings, not one drawing with a
  // storey count, so the rooms on other floors are left off the canvas and out
  // of the dimension lines.
  const rooms = useMemo(
    () => preset.rooms.filter((room) => floorOf(room) === floor),
    [preset.rooms, floor],
  );
  const measures = useMemo(
    () => measuresOfFloor(preset, floor),
    [preset, floor],
  );
  const outline = useMemo(() => outlineOf(rooms), [rooms]);

  // A margin wide enough for the dimension lines on every side.
  const margin = 2.4;
  const liveWidth = Math.max(measures.widthM, 6);
  const liveDepth = Math.max(measures.depthM, 6);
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
        ? {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }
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
  const toPlan = useCallback(
    (clientX: number, clientY: number, frame: BoardFrame) => {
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
    },
    [],
  );

  const beginRoomDrag = (
    event: React.PointerEvent,
    room: PresetRoom,
    corner?: DragState["corner"],
  ) => {
    event.stopPropagation();
    onSelect(room.id);
    (event.target as Element).setPointerCapture?.(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: corner ? "resize" : "room",
      roomId: room.id,
      corner,
      originX: point.x,
      originY: point.y,
      start: { x: room.x, y: room.y, w: room.w, h: room.h },
      frame,
    });
  };

  const beginSegmentDrag = (
    event: React.PointerEvent,
    segment: OutlineSegment,
  ) => {
    event.stopPropagation();
    (event.target as Element).setPointerCapture?.(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: "segment",
      segment,
      originX: point.x,
      originY: point.y,
      start: { x: 0, y: 0, w: 0, h: 0 },
      frame,
    });
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag) return;
    const point = toPlan(event.clientX, event.clientY, drag.frame);

    if (drag.kind === "room" && drag.roomId) {
      // Always measured from where the room was picked up, never from the
      // last step, so bringing the pointer back brings the room back exactly.
      const dx = snapDelta(point.x - drag.originX);
      const dy = snapDelta(point.y - drag.originY);
      onMoveRoom(
        drag.roomId,
        snapToGrid(Math.max(0, drag.start.x + dx)),
        snapToGrid(Math.max(0, drag.start.y + dy)),
      );
      return;
    }

    if (drag.kind === "resize" && drag.roomId && drag.corner) {
      const dx = snapDelta(point.x - drag.originX);
      const dy = snapDelta(point.y - drag.originY);
      const start = drag.start;
      if (drag.corner === "se") {
        onResizeRoom(drag.roomId, { w: start.w + dx, h: start.h + dy });
      } else if (drag.corner === "ne") {
        onResizeRoom(drag.roomId, {
          w: start.w + dx,
          y: start.y + dy,
          h: start.h - dy,
        });
      } else if (drag.corner === "sw") {
        onResizeRoom(drag.roomId, {
          x: start.x + dx,
          w: start.w - dx,
          h: start.h + dy,
        });
      } else {
        onResizeRoom(drag.roomId, {
          x: start.x + dx,
          y: start.y + dy,
          w: start.w - dx,
          h: start.h - dy,
        });
      }
      return;
    }

    if (drag.kind === "segment" && drag.segment) {
      const delta =
        drag.segment.axis === "vertical"
          ? point.x - drag.originX
          : point.y - drag.originY;
      const snapped = snapDelta(delta);
      if (Math.abs(snapped) >= 0.05) {
        onMoveSegment(drag.segment, snapped);
        // Continue from here, so a long drag accumulates in grid steps.
        setDrag({
          ...drag,
          originX: drag.originX + snapped,
          originY: drag.originY + snapped,
        });
      }
    }
  };

  // A release and the lost capture that follows it are one drag ending.
  const dragging = useRef(false);
  dragging.current = drag !== null;
  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    setDrag(null);
    onDragEnd?.();
  };

  const gridLines = (extent: number) => {
    const lines: number[] = [];
    for (let value = 0; value <= Math.ceil(extent); value += 0.5)
      lines.push(value);
    return lines;
  };

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      role="img"
      aria-label={`Draft of ${preset.name}, ${measures.rooms} rooms, ${measures.floorAreaM2} square metres`}
      className="h-full w-full touch-none select-none"
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      // Only the empty board clears the selection. A click that landed on a
      // room or an opening bubbles up to here after it has selected something,
      // and clearing on every click meant a room could never stay chosen: the
      // drawer closed the moment it opened.
      onClick={(event) => {
        if (event.target === event.currentTarget) onSelect(null);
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
        // Clicking the empty grid is how a draughtsman deselects.
        onClick={(event) => {
          event.stopPropagation();
          onSelect(null);
        }}
      />

      {/* Rooms. Filled by use, outlined as walls. */}
      {rooms.map((room) => {
        const selected = room.id === selectedId;
        return (
          <g key={room.id}>
            <rect
              x={room.x}
              y={room.y}
              width={room.w}
              height={room.h}
              fill={FILL[room.spaceType] ?? FILL.other}
              stroke={selected ? "#0f766e" : "#1f2937"}
              strokeWidth={selected ? 0.08 : 0.05}
              className="cursor-move dark:stroke-slate-200"
              onPointerDown={(event) => beginRoomDrag(event, room)}
              // A drawing is still an interface: a room can be reached and
              // chosen from the keyboard, not only by pointing at it.
              role="button"
              tabIndex={0}
              aria-label={`Select ${room.name.trim() || "unnamed room"}`}
              aria-pressed={selected}
              onClick={(event) => {
                // The pointerdown already selected it; this keeps the click
                // from reaching the board and undoing that.
                event.stopPropagation();
                onSelect(room.id);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                onSelect(room.id);
              }}
            />
            <text
              x={room.x + room.w / 2}
              y={room.y + room.h / 2 - 0.15}
              textAnchor="middle"
              fontSize={Math.min(
                0.34,
                Math.max(0.2, Math.min(room.w, room.h) / 6),
              )}
              className="pointer-events-none fill-slate-800 dark:fill-slate-100"
              style={{ fontWeight: 600 }}
            >
              {room.name}
            </text>
            <text
              x={room.x + room.w / 2}
              y={room.y + room.h / 2 + 0.45}
              textAnchor="middle"
              fontSize={Math.min(
                0.28,
                Math.max(0.16, Math.min(room.w, room.h) / 7),
              )}
              className="pointer-events-none fill-slate-500 dark:fill-slate-400"
            >
              {room.w.toFixed(2)} × {room.h.toFixed(2)} ·{" "}
              {roomArea(room).toFixed(1)} m²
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
                    onSelectOpening?.(room.id, opening.id);
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelect(room.id);
                    onSelectOpening?.(room.id, opening.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    onSelectOpening?.(room.id, opening.id);
                  }}
                >
                  {/* The wall is opened: paint over it, then draw the joinery. */}
                  <line
                    {...line}
                    stroke="white"
                    strokeWidth={0.14}
                    className="dark:stroke-slate-950"
                  />
                  {isWindow ? (
                    <>
                      <line
                        {...line}
                        stroke={chosen ? "#b45309" : "#0284c7"}
                        strokeWidth={0.05}
                      />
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
            {selected && (
              <>
                {(
                  [
                    ["nw", room.x, room.y],
                    ["ne", room.x + room.w, room.y],
                    ["sw", room.x, room.y + room.h],
                    ["se", room.x + room.w, room.y + room.h],
                  ] as const
                ).map(([corner, cx, cy]) => (
                  <rect
                    key={corner}
                    x={cx - 0.13}
                    y={cy - 0.13}
                    width={0.26}
                    height={0.26}
                    fill="#ffffff"
                    stroke="#0f766e"
                    strokeWidth={0.05}
                    className="cursor-nwse-resize"
                    onPointerDown={(event) =>
                      beginRoomDrag(event, room, corner)
                    }
                  />
                ))}
              </>
            )}
          </g>
        );
      })}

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
              className={
                segment.axis === "vertical"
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
              {segment.lengthM.toFixed(2)}
            </text>
          </g>
        );
      })}

      {/* Overall dimensions. */}
      <g className="fill-slate-700 dark:fill-slate-200" fontSize={0.34}>
        <line
          x1={0}
          y1={-1.1}
          x2={measures.widthM}
          y2={-1.1}
          stroke="currentColor"
          strokeWidth={0.03}
          className="text-slate-500"
          markerStart="url(#dim-tick)"
          markerEnd="url(#dim-tick)"
        />
        <text x={measures.widthM / 2} y={-1.4} textAnchor="middle">
          {measures.widthM.toFixed(2)} m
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
          {measures.depthM.toFixed(2)} m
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

export default PresetCanvas;
