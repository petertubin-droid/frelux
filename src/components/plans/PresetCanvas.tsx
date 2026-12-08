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
  measuresOf,
  outlineOf,
  roomArea,
  snapToGrid,
  type OutlineSegment,
  type PresetDocument,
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

interface DragState {
  kind: "room" | "resize" | "segment";
  roomId?: string;
  segment?: OutlineSegment;
  originX: number;
  originY: number;
  start: { x: number; y: number; w: number; h: number };
  /** Which corner is being dragged, for a resize. */
  corner?: "nw" | "ne" | "sw" | "se";
}

export interface PresetCanvasProps {
  document: PresetDocument;
  selectedId: string | null;
  onSelect: (roomId: string | null) => void;
  onMoveRoom: (roomId: string, x: number, y: number) => void;
  onResizeRoom: (roomId: string, rect: Partial<Pick<PresetRoom, "x" | "y" | "w" | "h">>) => void;
  onMoveSegment: (segment: OutlineSegment, deltaM: number) => void;
}

export function PresetCanvas({
  document: preset,
  selectedId,
  onSelect,
  onMoveRoom,
  onResizeRoom,
  onMoveSegment,
}: PresetCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const measures = useMemo(() => measuresOf(preset), [preset]);
  const outline = useMemo(() => outlineOf(preset.rooms), [preset.rooms]);

  // A margin wide enough for the dimension lines on every side.
  const margin = 2.4;
  const width = Math.max(measures.widthM, 6);
  const depth = Math.max(measures.depthM, 6);
  const viewBox = `${-margin} ${-margin} ${width + margin * 2} ${depth + margin * 2}`;

  /** Client pixels to plan metres, through the SVG's own transform. */
  const toPlan = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = (width + margin * 2) / rect.width;
    const scaleY = (depth + margin * 2) / rect.height;
    return {
      x: -margin + (clientX - rect.left) * scaleX,
      y: -margin + (clientY - rect.top) * scaleY,
    };
  }, [width, depth]);

  const beginRoomDrag = (
    event: React.PointerEvent,
    room: PresetRoom,
    corner?: DragState["corner"],
  ) => {
    event.stopPropagation();
    onSelect(room.id);
    (event.target as Element).setPointerCapture?.(event.pointerId);
    const point = toPlan(event.clientX, event.clientY);
    setDrag({
      kind: corner ? "resize" : "room",
      roomId: room.id,
      corner,
      originX: point.x,
      originY: point.y,
      start: { x: room.x, y: room.y, w: room.w, h: room.h },
    });
  };

  const beginSegmentDrag = (event: React.PointerEvent, segment: OutlineSegment) => {
    event.stopPropagation();
    const point = toPlan(event.clientX, event.clientY);
    setDrag({
      kind: "segment",
      segment,
      originX: point.x,
      originY: point.y,
      start: { x: 0, y: 0, w: 0, h: 0 },
    });
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag) return;
    const point = toPlan(event.clientX, event.clientY);

    if (drag.kind === "room" && drag.roomId) {
      const dx = snapToGrid(point.x - drag.originX);
      const dy = snapToGrid(point.y - drag.originY);
      onMoveRoom(
        drag.roomId,
        snapToGrid(Math.max(0, drag.start.x + dx)),
        snapToGrid(Math.max(0, drag.start.y + dy)),
      );
      return;
    }

    if (drag.kind === "resize" && drag.roomId && drag.corner) {
      const dx = snapToGrid(point.x - drag.originX);
      const dy = snapToGrid(point.y - drag.originY);
      const start = drag.start;
      if (drag.corner === "se") {
        onResizeRoom(drag.roomId, { w: start.w + dx, h: start.h + dy });
      } else if (drag.corner === "ne") {
        onResizeRoom(drag.roomId, { w: start.w + dx, y: start.y + dy, h: start.h - dy });
      } else if (drag.corner === "sw") {
        onResizeRoom(drag.roomId, { x: start.x + dx, w: start.w - dx, h: start.h + dy });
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
      const snapped = snapToGrid(delta);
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

  const endDrag = () => setDrag(null);

  const gridLines = (extent: number) => {
    const lines: number[] = [];
    for (let value = 0; value <= Math.ceil(extent); value += 0.5) lines.push(value);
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
      onPointerLeave={endDrag}
      onClick={() => onSelect(null)}
    >
      <defs>
        <pattern id="preset-grid" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
          <path d="M 0.5 0 L 0.5 0.5 L 0 0.5" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="0.012" />
        </pattern>
        <pattern id="preset-grid-major" width="2" height="2" patternUnits="userSpaceOnUse">
          <rect width="2" height="2" fill="url(#preset-grid)" />
          <path d="M 2 0 L 2 2 L 0 2" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="0.02" />
        </pattern>
      </defs>

      <rect
        x={-margin}
        y={-margin}
        width={width + margin * 2}
        height={depth + margin * 2}
        fill="url(#preset-grid-major)"
        className="text-slate-500"
      />

      {/* Rooms. Filled by use, outlined as walls. */}
      {preset.rooms.map((room) => {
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
              aria-label={`Select ${room.name}`}
              aria-pressed={selected}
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
              fontSize={Math.min(0.34, Math.max(0.2, Math.min(room.w, room.h) / 6))}
              className="pointer-events-none fill-slate-800 dark:fill-slate-100"
              style={{ fontWeight: 600 }}
            >
              {room.name}
            </text>
            <text
              x={room.x + room.w / 2}
              y={room.y + room.h / 2 + 0.45}
              textAnchor="middle"
              fontSize={Math.min(0.28, Math.max(0.16, Math.min(room.w, room.h) / 7))}
              className="pointer-events-none fill-slate-500 dark:fill-slate-400"
            >
              {room.w.toFixed(2)} × {room.h.toFixed(2)} · {roomArea(room).toFixed(1)} m²
            </text>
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
                    onPointerDown={(event) => beginRoomDrag(event, room, corner)}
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
          points={outline.outer.map((point) => `${point.x},${point.y}`).join(" ")}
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
              className={segment.axis === "vertical" ? "cursor-ew-resize" : "cursor-ns-resize"}
              onPointerDown={(event) => beginSegmentDrag(event, segment)}
            />
            <text
              x={segment.axis === "vertical" ? midX + (segment.at === 0 ? -0.5 : 0.5) : midX}
              y={segment.axis === "vertical" ? midY : midY + (segment.at === 0 ? -0.4 : 0.9)}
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
        <text x={0} y={measures.depthM + 1.2} fontSize={0.3} className="fill-slate-500">
          {measures.floorAreaM2.toFixed(2)} m² floor · {measures.externalWallM.toFixed(2)} m external wall ·{" "}
          {measures.internalWallM.toFixed(2)} m partitions
        </text>
      </g>
    </svg>
  );
}

export default PresetCanvas;
