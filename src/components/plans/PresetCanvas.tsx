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
 * A selected room has eight grips, four corners and four edges, and the edge
 * opposite the grip never moves. The board zooms (buttons, or Ctrl + wheel and a
 * trackpad pinch) and, once zoomed, pans by dragging the empty grid. Grips and
 * wall handles keep the same size on screen at any zoom, so a large plan is not
 * edited through pin-head targets.
 */

import {
  NUDGE_DIRECTIONS,
  boardDirectionInRoom,
  nudgeLabel,
  nudgeOpening,
  nudgeWallOpening,
  pointInRoomFrame,
  wallOpeningDragOffset,
  wallSignForDirection,
  wallSlideDirections,
  wallSwitchForDrag,
  type NudgeDirection,
  type OpeningPlace,
} from "@/lib/plans/opening-nudge";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import {
  computeDrawingBounds,
  computePinnedView,
  computeVisibleWorldRect,
  graphGridForUnit,
  sameBoardViewport,
  type BoardViewportInfo,
  type RulerUnit,
} from "@/lib/plans/board-grid-ruler";
import {
  floorOf,
  wallsOf,
  minSideForRoom,
  measuresOfFloor,
  outlineOf,
  PRESET_GRID_M,
  roomArea,
  roomCentre,
  roomContains,
  roomCorners,
  roomRotationDeg,
  roomOpenings,
  countedOpenings,
  snapSigned,
  type OutlineSegment,
  type PresetDocument,
  type PresetOpening,
  type PresetRoom,
  partitionOwnSpans,
  partitionSharedSpans,
} from "@/lib/plans/preset-document";
import type { SpaceType } from "@/lib/measurement/types";
import {
  buildStretchPatch,
  hasCustomPolygon,
  polygonCentroid,
  snapStretchPoint,
  stretchDirectionLabel,
  type StretchMode,
} from "@/lib/plans/elastic-stretch";
import {
  HANDLE_CURSOR,
  RESIZE_HANDLES,
  resizeFromHandle,
  type ResizeHandle,
} from "@/lib/plans/room-edit";
import { deviceTakesTouch } from "@/lib/display-viewport";
import {
  gripCentres,
  outwardSide,
  placeSegmentHandle,
} from "@/lib/plans/board-handles";
import {
  openingLine,
  openingMarks,
  outdoorMarks,
  stairTreads,
  type OpeningMark,
} from "@/lib/plans/preset-marks";
import {
  furnitureName,
  furnitureOnFloor,
  furnitureRotation,
  furnitureSymbol,
  type PresetFurniture,
} from "@/lib/plans/furniture";
import {
  snapOpeningOffset,
  snapToNeighbours,
  type AlignmentGuide,
} from "@/lib/plans/align-snap";
import {
  distanceToWall,
  wallLengthM,
  wallArc,
  wallPathD,
  wallThicknessM,
  type PresetWall,
  type PresetWallOpening,
  type WallEnd,
} from "@/lib/plans/partition-walls";
import { roomWallFreeSpansWorld, type RoomWall } from "@/lib/plans/room-walls";
import { pickWallPoint, type WallPointPick } from "@/lib/plans/wall-pick";
import {
  chooseLoupeCorner,
  placementLoupeSize,
  placementView,
  roomFootprint,
} from "@/lib/plans/placement-loupe";
import { pointOnWall } from "@/lib/plans/wall-shape";
import type { Point } from "@/lib/plans/preset-document";
import {
  DOOR_INK,
  GLASS_BAND_SHARE,
  OPENING_INK,
  WALL_WINDOW_LINE_SHARE,
  WINDOW_GLASS,
  WINDOW_INK,
} from "@/lib/plans/opening-ink";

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
  // The outdoor spaces read as one family: green for the covered ones, amber
  // for a terrace and teal for a porch, all lighter than a room because they
  // are open to the air.
  sitout: "rgba(34,197,94,0.12)",
  terrace: "rgba(245,158,11,0.10)",
  porch: "rgba(20,184,166,0.12)",
  other: "rgba(148,163,184,0.12)",
};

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
  /** "page" scrolls the page: a finger on the empty board at full view. */
  kind:
    | "room"
    | "resize"
    | "segment"
    | "pan"
    | "opening"
    | "page"
    | "rotate"
    | "wall"
    | "wallEnd"
    | "drawWall"
    | "stretchRoom"
    | "pickWall"
    | "roomWall"
    | "wallOpening"
    | "furniture";
  /** A wall between rooms being slid: its key and the line it started on. */
  roomWallKey?: string;
  roomWallAxis?: "vertical" | "horizontal";
  /** The wall's own frame, so a turned wall slides square to itself. */
  roomWallFrameDeg?: number;
  startAt?: number;
  /** The wall being moved, and which end when only one end is held. */
  wallId?: string;
  wallEnd?: WallEnd;
  /** Where the wall's centre was when the drag began. */
  startCentre?: Point;
  roomId?: string;
  /** The piece of furniture being moved. */
  furnitureId?: string;
  /** The opening being slid along its wall. */
  openingId?: string;
  /** Its offset when picked up, mm. */
  startOffsetMm?: number;
  segment?: OutlineSegment;
  originX: number;
  originY: number;
  start: { x: number; y: number; w: number; h: number };
  /** Which grip is being dragged, for a resize. */
  handle?: ResizeHandle;
  /** The pan in force when a pan drag began. */
  panStart?: { x: number; y: number };
  /** A rotate drag: the angle at pickup, and where the pointer started. */
  startDeg?: number;
  startAngleDeg?: number;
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
  originX: number;
  originY: number;
  /** The visible part of the drawing, in plan metres. */
  view: { x: number; y: number; w: number; h: number };
  /** The board's box on screen, captured at the start of the drag. */
  rect: { left: number; top: number; width: number; height: number };
}

/** The roof plan as a layer over the drawing, in plan metres. */
export interface RoofOverlay {
  /** The eaves outline, drawn dashed: the overhang past the walls. */
  eaves: { x: number; y: number }[][];
  /** Ridges, hips and valleys, drawn bold. */
  creases: {
    kind: "ridge" | "hip" | "valley";
    a: { x: number; y: number };
    b: { x: number; y: number };
  }[];
  /** The fall of each face, from its high side to its gutter. */
  arrows?: {
    start: { x: number; y: number };
    tip: { x: number; y: number };
  }[];
}

export interface PresetCanvasProps {
  document: PresetDocument;
  /**
   * The generated roof as a layer over the plan. Off by default: the drawing is
   * the plan, and the roof is a reading of it the visitor asks for.
   */
  roofOverlay?: RoofOverlay | null;
  selectedId: string | null;
  onSelect: (roomId: string | null) => void;
  onMoveRoom: (roomId: string, x: number, y: number) => void;
  onResizeRoom: (
    roomId: string,
    rect: Partial<Pick<PresetRoom, "x" | "y" | "w" | "h">>,
  ) => void;
  onMoveSegment: (segment: OutlineSegment, deltaM: number) => void;
  /**
   * A room turned by its handle or by an arrow key. The angle is absolute and
   * in whole degrees, so a drag reports where it has reached rather than how
   * far it has come.
   */
  onRotateRoom?: (roomId: string, degrees: number) => void;
  /**
   * A drag begins and ends. The page records the whole drag as one edit, so a
   * single undo puts the room back where it was picked up.
   */
  onDragStart?: () => void;
  onDragEnd?: () => void;
  /**
   * A drag let go without an edit: a second finger turned it into a pinch, or
   * the system cancelled the gesture. The page puts the plan back as it was
   * when the drag began.
   */
  onDragCancel?: () => void;
  /**
   * Ask the board to pick a room up and carry it with the pointer (the M key
   * on a laptop). A new nonce is a new request.
   */
  carryRequest?: { roomId: string; nonce: number } | null;
  /**
   * Where the pointer is on the plan in metres, on every pointer step over
   * the board, and null when it leaves (the workspace's status bar).
   */
  onCursor?: (point: { x: number; y: number } | null) => void;
  /** A room was picked up (its id) or put down or put back (null). */
  onCarryChange?: (roomId: string | null) => void;
  /** The floor on the board. Rooms on other floors are not drawn. */
  floor?: number;
  /** Called when an opening mark is clicked. */
  onSelectOpening?: (roomId: string, openingId: string) => void;
  /**
   * An opening dragged along its wall. The offset is the near edge's distance
   * from the wall's start corner in millimetres, as the inspector shows it.
   */
  onMoveOpening?: (roomId: string, openingId: string, offsetMm: number) => void;
  /**
   * An opening dragged round onto another wall of its room, during the drag
   * (a live edit, like onMoveOpening).
   */
  onMoveOpeningToWall?: (
    roomId: string,
    openingId: string,
    place: OpeningPlace,
  ) => void;
  /**
   * One press of the arrow pad or an arrow key on a door or window: a finished
   * edit, undone on its own.
   */
  onPlaceOpening?: (
    roomId: string,
    openingId: string,
    place: OpeningPlace,
  ) => void;
  /**
   * Called when a counted (not yet placed) opening is selected, dragged, or
   * nudged from the board. Returning the promoted opening's real id lets a
   * drag carry on seamlessly on that same opening.
   */
  onEditCountedOpening?: (
    roomId: string,
    opening: PresetOpening,
    mode: "select" | "drag" | "place",
    place?: OpeningPlace,
  ) => string | void;
  selectedOpeningId?: string | null;
  /**
   * A door, window or opening in a freestanding partition, tapped on the
   * board. The wall it is in is selected with it.
   */
  selectedWallOpeningId?: string | null;
  onSelectWallOpening?: (wallId: string, openingId: string) => void;
  /** A partition opening dragged along its wall: a live edit, mm offset. */
  onMoveWallOpening?: (
    wallId: string,
    openingId: string,
    offsetMm: number,
  ) => void;
  /** One press of the arrow pad or an arrow key on a partition opening. */
  onPlaceWallOpening?: (
    wallId: string,
    openingId: string,
    offsetMm: number,
  ) => void;
  /** Rooms an error names; they are outlined in red on the board. */
  errorRoomIds?: ReadonlySet<string>;
  /** Lengths and areas in the visitor's own units. Metres when absent. */
  formatLength?: (metres: number) => string;
  formatArea?: (squareMetres: number) => string;
  /** Controls drawn over the board's corner, such as undo and redo. */
  overlay?: ReactNode;
  /**
   * Shown in the middle of an empty floor (no rooms and no walls): what to do
   * first, instead of a blank grid with "0 m" dimension lines.
   */
  emptyState?: ReactNode;
  /**
   * The magnet. While a room is dragged, an edge or centre that comes within a
   * few pixels of a neighbour's is held exactly on it and a guide line shows
   * what it is holding onto; a dragged opening is held on the two corners and
   * the middle of its wall. On by default, and the studio lets it be switched
   * off for a drawing that has to be nudged freehand.
   */
  magnet?: boolean;
  /**
   * Furniture on the board: drawn on top of the rooms, chosen with a click,
   * dragged to move, and moved, turned or removed from the keyboard. Layout
   * only; it never changes a measure.
   */
  selectedFurnitureId?: string | null;
  onSelectFurniture?: (id: string | null) => void;
  onMoveFurniture?: (id: string, x: number, y: number) => void;
  onNudgeFurniture?: (id: string, dx: number, dy: number) => void;
  onRotateFurniture?: (id: string) => void;
  onRemoveFurniture?: (id: string) => void;
  /** Market, for the bed names a North American visitor knows. */
  marketCode?: string | null;
  /**
   * Walls drawn by hand on this floor. They are picked, moved and turned on the
   * board exactly as rooms are, because to a draughtsman they are the same kind
   * of thing: something you put where you want it.
   */
  walls?: PresetWall[];
  selectedWallId?: string | null;
  onSelectWall?: (wallId: string | null) => void;
  /** A wall dragged to a new centre. */
  onMoveWallTo?: (wallId: string, centre: Point) => void;
  /** One end of a wall dragged; the other end stays where it is. */
  onMoveWallEndTo?: (wallId: string, end: WallEnd, point: Point) => void;
  /**
   * Draw mode: a press, drag and release on the board draws a wall from where
   * the pointer went down to where it came up, over rooms and all.
   */
  drawingWall?: boolean;
  /** When true together with drawingWall, dragging previews and draws a curved arc wall. */
  drawingCurve?: boolean;
  /** Signed bow depth in mm for curved wall draw mode (positive bends left of drag). */
  curveDepthMm?: number;
  onDrawWall?: (start: Point, end: Point) => void;
  /**
   * Elastic stretch mode: map two points (tap-tap or press-drag-release) to
   * stretch part of the selected room's wall or corner across a gap without
   * moving neighboring rooms. Applies to every room type including porches
   * and verandas.
   */
  stretchingRoom?: boolean;
  stretchMode?: StretchMode;
  onStretchRoom?: (pointA: Point, pointB: Point) => void;
  /**
   * The walls between rooms on this floor. Taking hold of one selects it, and
   * dragging slides it across, the rooms either side following.
   */
  roomWalls?: RoomWall[];
  selectedRoomWallKey?: string | null;
  onSelectRoomWall?: (key: string | null) => void;
  /**
   * The outer wall chosen by a tap on its handle, by its place in the outline,
   * so the studio can name it in the bar over the board and move it.
   */
  selectedSegmentIndex?: number | null;
  onSelectSegment?: (index: number | null) => void;
  onMoveRoomWallTo?: (key: string, at: number) => void;
  /**
   * "clean" writes only each room's name and floor area (the chosen room keeps
   * its full size) and leaves the outer wall lengths to the overall
   * dimensions; "full" writes every room's size and every wall length.
   */
  measurements?: "clean" | "full";
  /**
   * Wall point mode. A sheet lies over the board and a press picks a point on
   * a wall: "section" picks the cut points of a stretch to shift, bend or
   * curve on a hand-drawn wall; "opening" picks where a door or window goes
   * on any wall. A finger can slide along the wall with the loupe showing the
   * point; the pick is made when it lifts.
   */
  wallPick?: "section" | "opening" | null;
  onPickWallPoint?: (pick: WallPointPick) => void;
  /** The stretch being reshaped, its cut points and the preview of the result. */
  wallSection?: {
    wallId: string;
    fromMm: number | null;
    toMm: number | null;
    preview?: Array<{
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      sagittaMm?: number;
    }> | null;
  } | null;
  /** Where a door or window is about to go, marked until it is placed. */
  openingTarget?: Point | null;
  /** Active ruler measurement unit; aligns the SVG graph grid lines cleanly. */
  rulerUnit?: RulerUnit;
  /** Reports the live visible world rect and SVG screen size for synced rulers. */
  onViewportChange?: (viewport: BoardViewportInfo) => void;
}

/** Wall ink: walls are drawn solid, as a drawing office draws them. */
const WALL_INK = "#1e293b";

/** One press of an arrow moves a door or window by the board's grid step. */
const NUDGE_STEP_MM = Math.round(PRESET_GRID_M * 1000);
/** Held down, the arrow keeps moving it after this pause, at this rate. */
const NUDGE_REPEAT_DELAY_MS = 400;
const NUDGE_REPEAT_MS = 70;

const ARROW_DIRECTION: Record<string, NudgeDirection | undefined> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

/** The arrow drawn in each pad button, pointing its way, in a unit box. */
const ARROW_PATH: Record<NudgeDirection, string> = {
  up: "M 0 -0.45 L 0.4 0.25 L -0.4 0.25 Z",
  down: "M 0 0.45 L 0.4 -0.25 L -0.4 -0.25 Z",
  left: "M -0.45 0 L 0.25 -0.4 L 0.25 0.4 Z",
  right: "M 0.45 0 L -0.25 -0.4 L -0.25 0.4 Z",
};
const PAD_VECTOR: Record<NudgeDirection, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** Stroke weight of each part of a door or window, in plan metres. */
const MARK_WEIGHT: Partial<Record<OpeningMark["role"], number>> = {
  frame: 0.05,
  jamb: 0.04,
  pane: 0.03,
  glass: 0.02,
  sash: 0.04,
  louvre: 0.015,
  leaf: 0.04,
  swing: 0.02,
  panel: 0.05,
  pocket: 0.02,
  head: 0.02,
};

const MIN_ZOOM = 1;
/** 16x lets a 60 m block be zoomed to a single door swing or stair nosing. */
const MAX_ZOOM = 16;
const metres = (value: number) => `${value.toFixed(2)} m`;
/** "11.81 ft" → "11.81": the unit is said once per label. */
const stripUnit = (text: string) => text.replace(/\s*[a-z²′″'"]+$/i, "");

const squareMetres = (value: number) => `${value.toFixed(2)} m²`;

export function PresetCanvas({
  document: preset,
  roofOverlay,
  selectedId,
  onSelect,
  onMoveRoom,
  onResizeRoom,
  onMoveSegment,
  onDragStart,
  onDragEnd,
  onDragCancel,
  carryRequest,
  onCarryChange,
  onCursor,
  floor = 0,
  onSelectOpening,
  onMoveOpening,
  onMoveOpeningToWall,
  onPlaceOpening,
  onEditCountedOpening,
  selectedOpeningId = null,
  selectedWallOpeningId = null,
  onSelectWallOpening,
  onMoveWallOpening,
  onPlaceWallOpening,
  errorRoomIds,
  formatLength = metres,
  formatArea = squareMetres,
  measurements = "full",
  wallPick = null,
  onPickWallPoint,
  wallSection = null,
  openingTarget = null,
  overlay,
  emptyState,
  magnet = true,
  onRotateRoom,
  selectedFurnitureId = null,
  walls = [],
  selectedWallId = null,
  onSelectWall,
  onMoveWallTo,
  onMoveWallEndTo,
  drawingWall = false,
  drawingCurve = false,
  curveDepthMm = 600,
  onDrawWall,
  stretchingRoom = false,
  stretchMode = "area",
  onStretchRoom,
  roomWalls = [],
  selectedRoomWallKey = null,
  onSelectRoomWall,
  selectedSegmentIndex = null,
  onSelectSegment,
  onMoveRoomWallTo,
  onSelectFurniture,
  onMoveFurniture,
  onNudgeFurniture,
  onRotateFurniture,
  onRemoveFurniture,
  marketCode,
  rulerUnit = "m",
  onViewportChange,
}: PresetCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  /**
   * The room whose turning grip is out. The grip used to come out on every
   * chosen room, a round knob above its top wall: a finger reaching for the
   * top edge or the room above caught it and turned the room instead, and the
   * turn redrew the whole plan on every step (2026-12-25). It now comes out
   * only when asked for, with a double tap on the chosen room (double click
   * with a mouse), and goes away when the room is let go. The inspector's
   * angle field and the [ and ] keys still turn a room without it.
   */
  const [turnGripFor, setTurnGripFor] = useState<string | null>(null);
  const lastRoomPress = useRef<{
    roomId: string;
    at: number;
    count: number;
  } | null>(null);
  useEffect(() => {
    if (turnGripFor && turnGripFor !== selectedId) setTurnGripFor(null);
  }, [selectedId, turnGripFor]);
  // Cancel transient board states when switching floors so nothing leaks across storeys.
  useEffect(() => {
    setCarry(null);
    setTurnGripFor(null);
    wallDraftRef.current = null;
    setWallDraft(null);
    pickRef.current = null;
    setPickHover(null);
    stretchDraftRef.current = null;
    stretchAnchorRef.current = null;
    setStretchDraft(null);
  }, [floor]);

  /**
   * A room picked up and carried (2026-12-26). On a laptop a drag is a held
   * button or a held trackpad, which tires the hand over a long plan; a CAD
   * draughtsman picks a thing up, moves the pointer and clicks where it goes.
   * A triple tap/click on a room (mouse, trackpad, pen or touch) or M on the keyboard
   * picks it up: its centre follows the pointer on the grid, a click puts it
   * down as one undo step, and Escape puts it back where it was.
   */
  const [carry, setCarry] = useState<{
    roomId: string;
    start: { x: number; y: number; w: number; h: number };
  } | null>(null);
  const carryRef = useRef(carry);
  carryRef.current = carry;
  /** The last room press's pointer, and whether that press moved the room. */
  const lastPressType = useRef<string>("");
  const pressMoved = useRef(false);
  /** The click that follows the press which put a carried room down. */
  const swallowClick = useRef(false);
  /**
   * A press on something on the board ended (2026-12-29). Every drag captures
   * the pointer on the board's <svg>, so in a real browser the click that
   * follows the release lands on the <svg> itself, which reads as a click on
   * the empty board and cleared the selection: a room or opening let go after
   * a drag (or a plain click on it) was deselected and its inspector closed.
   * The next board click after such a press does not deselect.
   */
  const pressEndedOnItem = useRef(false);
  /**
   * What the latest press landed on, when it was something on the board (a
   * room, an opening, a wall). Because the board captures the pointer, a real
   * browser sends the click, double click and triple click after the release
   * to the <svg> rather than to that thing, so its own handlers never ran:
   * double-clicking a room no longer opened its wall, and triple-clicking no
   * longer picked it up. The board hands those clicks back to it.
   */
  const pressedItem = useRef<Element | null>(null);

  /**
   * The position loupe. A finger on a room hides the very spot it is being
   * placed on, so while a finger or pen drags anything on the board a
   * magnified copy of the plan round the fingertip shows in a corner away
   * from the finger, with a cross on the exact point (2026-12-25). It is the
   * board itself shown again through <use>, moved by setting its viewBox
   * directly on each pointer step, so it costs no React redraw.
   */
  const boardContentId = `board-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [loupeOn, setLoupeOn] = useState(false);
  const loupeFrameRef = useRef<HTMLDivElement>(null);
  const loupeSvgRef = useRef<SVGSVGElement>(null);
  /** The outline of the room being placed, drawn over it in the loupe. */
  const loupeTargetRef = useRef<SVGRectElement>(null);
  /*
   * The loupe used to show the board through one <use> of the whole drawing.
   * A <use> is rebuilt from scratch whenever anything inside what it points
   * at changes, so every pointer step of every drag built a second copy of
   * the entire plan, its styles and its layout: on a phone that was more work
   * than drawing the step itself (2026-12-25). The loupe now holds a plain
   * copy of the board, taken when it opens and refreshed at most every
   * LOUPE_COPY_MS, without the chosen room; the chosen room, which is what a
   * drag almost always moves, is shown through <use> of its own small layers,
   * so it follows the finger exactly.
   */
  const loupeCopyRef = useRef<SVGGElement>(null);
  const loupeCopyAt = useRef(0);
  const loupeCopyTimer = useRef<number | null>(null);
  const loupeLive = (
    selected: boolean,
    pass: "body" | "openings" | "handles",
  ) =>
    selected
      ? { id: `${boardContentId}-live-${pass}`, "data-loupe-live": "" }
      : {};
  const refreshLoupeCopy = () => {
    const target = loupeCopyRef.current;
    const source = window.document.getElementById(boardContentId);
    if (!target || !source) return;
    const copy = source.cloneNode(true) as Element;
    copy.removeAttribute("id");
    copy.querySelectorAll("[data-loupe-live]").forEach((node) => node.remove());
    copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    target.replaceChildren(copy);
    loupeCopyAt.current = performance.now();
  };
  const scheduleLoupeCopy = () => {
    if (loupeCopyTimer.current !== null) return;
    const wait = Math.max(
      0,
      LOUPE_COPY_MS - (performance.now() - loupeCopyAt.current),
    );
    loupeCopyTimer.current = window.setTimeout(() => {
      loupeCopyTimer.current = null;
      refreshLoupeCopy();
    }, wait);
  };
  const dropLoupeCopy = () => {
    if (loupeCopyTimer.current !== null) {
      window.clearTimeout(loupeCopyTimer.current);
      loupeCopyTimer.current = null;
    }
    loupeCopyRef.current?.replaceChildren();
  };
  useEffect(() => {
    if (!drag) {
      setLoupeOn(false);
      dropLoupeCopy();
    }
  }, [drag]);
  useEffect(() => dropLoupeCopy, []);
  /**
   * What the magnet is holding onto right now, drawn as guide lines. Held in a
   * ref as well so a move that changes nothing does not re-render the board:
   * a pointer reports dozens of positions a second and most of them are the
   * same alignment as the one before.
   */
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const guideKey = useRef("");
  /** The plan as last drawn, for a held pad arrow's repeats to read. */
  const latestPreset = useRef(preset);
  latestPreset.current = preset;
  /** A held arrow on the pad: its timers, so letting go stops it. */
  const padRepeat = useRef<{
    delay: ReturnType<typeof setTimeout> | null;
    every: ReturnType<typeof setInterval> | null;
  }>({ delay: null, every: null });
  const stopPadRepeat = useCallback(() => {
    if (padRepeat.current.delay) clearTimeout(padRepeat.current.delay);
    if (padRepeat.current.every) clearInterval(padRepeat.current.every);
    padRepeat.current = { delay: null, every: null };
  }, []);
  useEffect(() => {
    const stop = () => stopPadRepeat();
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
      stopPadRepeat();
    };
  }, [stopPadRepeat]);
  /** The wall place a dragged opening is held on, mm from the wall's corner. */
  const [openingHold, setOpeningHold] = useState<{
    roomId: string;
    wall: PresetOpening["wall"];
    atMm: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  /** The wall being drawn in draw mode, from press to pointer, snapped. */
  /** The wall point under the pointer in wall point mode, and its ref copy. */
  const [pickHover, setPickHover] = useState<WallPointPick | null>(null);
  const pickRef = useRef<WallPointPick | null>(null);
  useEffect(() => {
    pickRef.current = null;
    setPickHover(null);
  }, [wallPick, wallSection?.wallId]);
  const [wallDraft, setWallDraft] = useState<{ from: Point; to: Point } | null>(
    null,
  );
  const wallDraftRef = useRef<{ from: Point; to: Point } | null>(null);
  const [stretchDraft, setStretchDraft] = useState<{
    from: Point;
    to: Point;
  } | null>(null);
  const stretchDraftRef = useRef<{ from: Point; to: Point } | null>(null);
  const stretchAnchorRef = useRef<Point | null>(null);
  useEffect(() => {
    if (!stretchingRoom) {
      stretchDraftRef.current = null;
      stretchAnchorRef.current = null;
      setStretchDraft(null);
    }
  }, [stretchingRoom, selectedId]);
  /**
   * What has keyboard focus on the board, drawn by the board itself. The
   * browser's own focus ring is measured in the drawing's units, which are
   * metres here: Chrome painted a five-metre black disc over the room.
   */
  const [focusRing, setFocusRing] = useState<{
    roomId: string;
    openingId?: string;
  } | null>(null);
  const showFocus = (
    event: React.FocusEvent<Element>,
    roomId: string,
    openingId?: string,
  ) => {
    if (event.target !== event.currentTarget) return;
    const visible = (() => {
      try {
        return event.currentTarget.matches(":focus-visible");
      } catch {
        return true;
      }
    })();
    setFocusRing(visible ? { roomId, openingId } : null);
  };
  const hideFocus = () => setFocusRing(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  /** The board's screen box and offset inside its container, kept current on rescale. */
  const [boardMetrics, setBoardMetrics] = useState({
    width: 0,
    height: 0,
    offsetTop: 0,
    offsetLeft: 0,
  });
  const boardWidth = boardMetrics.width;
  const boardHeight = boardMetrics.height;
  const [takesTouch] = useState(() =>
    typeof window === "undefined" ? false : deviceTakesTouch(),
  );
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const rect = svg.getBoundingClientRect();
      const parentRect = svg.parentElement?.getBoundingClientRect();
      const next = {
        width: rect.width,
        height: rect.height,
        offsetTop: parentRect
          ? Math.max(0, Math.round(rect.top - parentRect.top))
          : 0,
        offsetLeft: parentRect
          ? Math.max(0, Math.round(rect.left - parentRect.left))
          : 0,
      };
      setBoardMetrics((current) =>
        current.width === next.width &&
        current.height === next.height &&
        current.offsetTop === next.offsetTop &&
        current.offsetLeft === next.offsetLeft
          ? current
          : next,
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    if (svg.parentElement) observer.observe(svg.parentElement);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // The board draws one floor. A duplex is two drawings, not one drawing with a
  // storey count, so the rooms on other floors are left off the canvas and out
  // of the dimension lines.
  const rooms = useMemo(
    () => preset.rooms.filter((room) => floorOf(room) === floor),
    [preset.rooms, floor],
  );
  const furniture = useMemo(
    () => furnitureOnFloor(preset, floor),
    [preset, floor],
  );
  const measures = useMemo(
    () => measuresOfFloor(preset, floor),
    [preset, floor],
  );
  const outline = useMemo(() => outlineOf(rooms), [rooms]);
  const sharedWallSpans = useMemo(
    () => partitionSharedSpans(rooms, walls),
    [rooms, walls],
  );
  /**
   * Points an outer wall's handle keeps clear of: the selected room's grips,
   * and every door and window on this floor, so a handle never sits on top of
   * something else a finger is reaching for.
   */
  const keepClear = useMemo(() => {
    const room = rooms.find((entry) => entry.id === selectedId);
    const points = room ? gripCentres(room) : [];
    for (const each of rooms) {
      for (const opening of roomOpenings(each)) {
        const { x1, y1, x2, y2 } = openingLine(each, opening);
        const steps = Math.max(
          1,
          Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 0.1),
        );
        for (let i = 0; i <= steps; i += 1) {
          points.push({
            x: x1 + ((x2 - x1) * i) / steps,
            y: y1 + ((y2 - y1) * i) / steps,
          });
        }
      }
    }
    return points;
  }, [rooms, selectedId]);
  // The floor below, traced faintly under an upper floor, so walls and the
  // stairwell can be lined up with what holds them up.
  const roomsBelow = useMemo(
    () =>
      floor > 0
        ? preset.rooms.filter((room) => floorOf(room) === floor - 1)
        : [],
    [preset.rooms, floor],
  );

  // A margin wide enough for the dimension lines on every side.
  const margin = 2.4;
  const drawingBounds = useMemo(
    () => computeDrawingBounds(rooms, walls, furniture),
    [rooms, walls, furniture],
  );
  const pinnedLive = useMemo(
    () =>
      computePinnedView({
        bounds: drawingBounds,
        margin,
        zoom,
        pan,
        minSpan: 6,
      }),
    [drawingBounds, zoom, pan],
  );
  const liveWidth = pinnedLive.width;
  const liveDepth = pinnedLive.depth;
  const liveOriginX = pinnedLive.originX;
  const liveOriginY = pinnedLive.originY;
  // While a drag is under way the board keeps the size it had when the drag
  // began; it settles to the new drawing when the pointer is released.
  const frozen = drag !== null && drag.kind !== "pan" && drag.kind !== "page";
  const width = frozen ? drag.frame.width : liveWidth;
  const depth = frozen ? drag.frame.depth : liveDepth;
  const originX = frozen ? drag.frame.originX : liveOriginX;
  const originY = frozen ? drag.frame.originY : liveOriginY;
  const liveView = useMemo(
    () =>
      computePinnedView({
        bounds: {
          minX: originX,
          minY: originY,
          maxX: originX + width,
          maxY: originY + depth,
        },
        margin,
        zoom,
        pan,
        minSpan: 6,
      }).view,
    [originX, originY, width, depth, zoom, pan],
  );
  const view = frozen ? drag.frame.view : liveView;
  const viewBox = `${view.x} ${view.y} ${view.w} ${view.h}`;
  // Exact world rectangle visible inside the SVG box (xMidYMid meet). The graph
  // grid and hit overlays expand across this entire white sheet with a small
  // bleed so no plain white strips ever appear around the board edges.
  const visibleRect = useMemo(
    () => computeVisibleWorldRect(view, boardWidth, boardHeight),
    [view, boardWidth, boardHeight],
  );
  const gridBleed = Math.max(1, Math.max(visibleRect.w, visibleRect.h) * 0.05);
  const gridRect = useMemo(
    () => ({
      x: visibleRect.x - gridBleed,
      y: visibleRect.y - gridBleed,
      w: visibleRect.w + gridBleed * 2,
      h: visibleRect.h + gridBleed * 2,
    }),
    [visibleRect, gridBleed],
  );
  const gridPattern = useMemo(() => graphGridForUnit(rulerUnit), [rulerUnit]);
  const lastReportedViewport = useRef<BoardViewportInfo | null>(null);
  useEffect(() => {
    if (!onViewportChange) return;
    const next: BoardViewportInfo = {
      view,
      visibleRect,
      boardWidth,
      boardHeight,
      svgOffsetTop: boardMetrics.offsetTop,
      svgOffsetLeft: boardMetrics.offsetLeft,
    };
    if (sameBoardViewport(lastReportedViewport.current, next)) return;
    lastReportedViewport.current = next;
    onViewportChange(next);
  }, [
    onViewportChange,
    view,
    visibleRect,
    boardWidth,
    boardHeight,
    boardMetrics.offsetTop,
    boardMetrics.offsetLeft,
  ]);
  /**
   * Plan metres per screen pixel, roughly. Grips are sized from this so they
   * stay a finger's width on screen however large the plan or deep the zoom.
   */
  // Read from the drag's own frame, or from a resize observer, never measured
  // during render: a layout read here made the browser lay out the whole page
  // on every pointer step of a drag.
  const boxWidth =
    (drag && drag.kind !== "pan" ? drag.frame.rect.width : boardWidth) || 600;
  const perPixel = view.w / boxWidth;
  // A mouse can hit 14 px; a thumb cannot. The grips keep their look and gain
  // a target a finger can actually land on, which matters because the studio is
  // used on phones far more than on a desktop in most of our markets.
  const fingerPx = takesTouch ? 26 : 14;
  const grip = Math.min(0.6, Math.max(0.08, perPixel * fingerPx));
  const handleRadius = Math.min(
    0.5,
    Math.max(0.08, perPixel * (fingerPx === 14 ? 11 : 20)),
  );
  /** The drawn wall-handle dot: small on screen, inside its larger target. */
  const dotRadius = Math.min(handleRadius, Math.max(0.05, perPixel * 7));
  /**
   * How near counts as near, in plan metres: about a fingertip on the screen at
   * whatever the zoom is, so the magnet feels the same on a phone looking at a
   * whole plan and on a desktop zoomed into one corner. Never so wide that two
   * different alignments are both in reach.
   */
  const openingGrip = Math.min(1.2, Math.max(0.4, perPixel * fingerPx));
  const magnetM = Math.min(0.4, Math.max(0.05, perPixel * 12));
  const magnetMm = Math.round(magnetM * 1000);

  /** The board's current size and place on screen. */
  const captureFrame = useCallback((): BoardFrame => {
    const rect = svgRef.current?.getBoundingClientRect();
    return {
      width: liveWidth,
      depth: liveDepth,
      originX: liveOriginX,
      originY: liveOriginY,
      view: liveView,
      rect: rect
        ? {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }
        : { left: 0, top: 0, width: 0, height: 0 },
    };
  }, [liveWidth, liveDepth, liveView]);

  /**
   * Client pixels to plan metres, in the frame captured when the drag began.
   * The board is drawn "xMidYMid meet": one scale on both axes, centred in its
   * box, so a board whose shape differs from its box is letterboxed and the
   * offset is taken off before scaling. Stretching each axis separately, as
   * before, put the room off the pointer on any board that was not square.
   */
  const toPlan = useCallback(
    (clientX: number, clientY: number, frame: BoardFrame) => {
      const { rect, view: box } = frame;
      if (!rect.width || !rect.height) return { x: clientX, y: clientY };
      const scale = Math.max(box.w / rect.width, box.h / rect.height);
      const offsetX = (rect.width - box.w / scale) / 2;
      const offsetY = (rect.height - box.h / scale) / 2;
      return {
        x: box.x + (clientX - rect.left - offsetX) * scale,
        y: box.y + (clientY - rect.top - offsetY) * scale,
      };
    },
    [],
  );

  const zoomBy = useCallback((factor: number) => {
    setZoom((current) => {
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current * factor));
      if (next === MIN_ZOOM) setPan({ x: 0, y: 0 });
      return Math.round(next * 100) / 100;
    });
  }, []);
  const fitBoard = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  /**
   * Ctrl + wheel, and a trackpad pinch (which arrives as one), zoom the board;
   * a plain wheel still scrolls the page. Bound natively and not passive, so
   * the browser's own page zoom does not fire as well.
   */
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 1.2 : 1 / 1.2);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  /** Active drag pointer id, captured on the always-mounted SVG so re-rendering
   * child joinery/handles (e.g. changing a window style or width) never drops
   * pointer capture mid-drag. */
  const activePointerId = useRef<number | null>(null);
  const captureBoardPointer = (pointerId: number) => {
    activePointerId.current = Number.isFinite(pointerId) ? pointerId : null;
    try {
      svgRef.current?.setPointerCapture?.(pointerId);
    } catch {
      // Pointer may already be released or synthetic (e.g. automated tests).
    }
  };

  const beginPan = (event: React.PointerEvent) => {
    if (zoom <= MIN_ZOOM) {
      // The board blocks the browser's own touch scrolling, so that a drag on
      // a room moves the room and not the page. At full view there is nothing
      // to pan, and a finger on the empty grid scrolls the page instead; a
      // board most of a phone's height tall was otherwise a dead patch the
      // page could not be scrolled past from.
      if (event.pointerType !== "touch") return;
      captureBoardPointer(event.pointerId);
      setDrag({
        kind: "page",
        originX: event.clientX,
        originY: event.clientY,
        start: { x: 0, y: 0, w: 0, h: 0 },
        frame: captureFrame(),
      });
      return;
    }
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    setDrag({
      kind: "pan",
      originX: event.clientX,
      originY: event.clientY,
      start: { x: 0, y: 0, w: 0, h: 0 },
      panStart: pan,
      frame,
    });
  };

  /**
   * A wall under the pointer, held.
   *
   * The board records where the wall's centre was when it was picked up, and
   * every step is measured from there rather than from the last step, so
   * bringing the pointer back brings the wall back exactly. The whole drag is
   * one edit: the page opens and closes it, so one undo puts the wall back.
   */
  const beginWallDrag = (event: React.PointerEvent, wall: PresetWall) => {
    if (!onMoveWallTo) return;
    event.stopPropagation();
    event.preventDefault();
    onSelectWall?.(wall.id);
    captureBoardPointer(event.pointerId);
    // The move handler measures the pointer in plan metres, so the pickup
    // point must be in plan metres too. Client pixels here threw the wall
    // hundreds of metres on the first move.
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: "wall",
      wallId: wall.id,
      startCentre: {
        x: (wall.x1 + wall.x2) / 2,
        y: (wall.y1 + wall.y2) / 2,
      },
      originX: point.x,
      originY: point.y,
      start: { x: wall.x1, y: wall.y1, w: 0, h: 0 },
      frame,
    });
  };

  /** A wall between rooms, held: it slides square to itself. */
  const beginRoomWallDrag = (event: React.PointerEvent, wall: RoomWall) => {
    event.stopPropagation();
    event.preventDefault();
    onSelectRoomWall?.(wall.key);
    if (!onMoveRoomWallTo) return;
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: "roomWall",
      roomWallKey: wall.key,
      startAt: wall.at,
      roomWallAxis: wall.axis,
      roomWallFrameDeg: wall.frameDeg,
      originX: point.x,
      originY: point.y,
      start: { x: 0, y: 0, w: 0, h: 0 },
      frame,
    });
  };

  /** The wall a press means in wall point mode, with a finger's reach. */
  const pickAt = (point: Point, frame: BoardFrame): WallPointPick | null => {
    const { rect, view: box } = frame;
    const metresPerPixel = rect.width
      ? Math.max(box.w / rect.width, box.h / (rect.height || 1))
      : 0.02;
    return pickWallPoint(point, {
      mode: wallPick === "section" ? "section" : "opening",
      rooms,
      walls,
      // About 22 px either side, never less than 25 cm of plan.
      toleranceM: Math.max(0.25, metresPerPixel * 22),
      onlyWallId: wallPick === "section" ? (wallSection?.wallId ?? null) : null,
    });
  };
  const showPick = (pick: WallPointPick | null) => {
    const old = pickRef.current;
    pickRef.current = pick;
    if (
      old?.point.x === pick?.point.x &&
      old?.point.y === pick?.point.y &&
      old?.kind === pick?.kind
    ) {
      return;
    }
    setPickHover(pick);
  };
  const beginWallPick = (event: React.PointerEvent) => {
    if (!onPickWallPoint) return;
    event.stopPropagation();
    event.preventDefault();
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    showPick(pickAt(point, frame));
    if (event.pointerType !== "mouse") {
      showLoupe(event.clientX, event.clientY, frame);
    }
    setDrag({
      kind: "pickWall",
      originX: point.x,
      originY: point.y,
      start: { x: point.x, y: point.y, w: 0, h: 0 },
      frame,
    });
  };
  /** A mouse over the sheet shows where a click would land. */
  const hoverWallPick = (event: React.PointerEvent) => {
    if (drag || event.pointerType !== "mouse") return;
    const frame = captureFrame();
    showPick(pickAt(toPlan(event.clientX, event.clientY, frame), frame));
  };

  /** Draw mode: the press that starts a new wall. */
  const beginWallDraw = (event: React.PointerEvent) => {
    if (!onDrawWall) return;
    event.stopPropagation();
    event.preventDefault();
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    const from = { x: snapSigned(point.x), y: snapSigned(point.y) };
    const draft = { from, to: from };
    wallDraftRef.current = draft;
    setWallDraft(draft);
    setDrag({
      kind: "drawWall",
      originX: point.x,
      originY: point.y,
      start: { x: from.x, y: from.y, w: 0, h: 0 },
      frame,
    });
  };

  /** Elastic stretch mode: supports both tap-tap (P1 then P2) and drag (P1 to P2). */
  const beginStretchPointer = (event: React.PointerEvent) => {
    if (!onStretchRoom || !selectedId) return;
    event.stopPropagation();
    event.preventDefault();
    const frame = captureFrame();
    const raw = toPlan(event.clientX, event.clientY, frame);
    const snapped = snapStretchPoint(raw, rooms);
    // Second tap when Point 1 is already anchored: complete the stretch now.
    const anchor = stretchAnchorRef.current;
    if (anchor) {
      const dist = Math.hypot(snapped.x - anchor.x, snapped.y - anchor.y);
      stretchAnchorRef.current = null;
      stretchDraftRef.current = null;
      setStretchDraft(null);
      if (dist >= 0.05) {
        onStretchRoom(anchor, snapped);
      }
      return;
    }
    captureBoardPointer(event.pointerId);
    const draft = { from: snapped, to: snapped };
    stretchDraftRef.current = draft;
    setStretchDraft(draft);
    setDrag({
      kind: "stretchRoom",
      originX: snapped.x,
      originY: snapped.y,
      start: { x: snapped.x, y: snapped.y, w: 0, h: 0 },
      frame,
    });
  };

  /** One end of a wall, held: the other end stays exactly where it is. */
  const beginWallEndDrag = (
    event: React.PointerEvent,
    wall: PresetWall,
    end: WallEnd,
  ) => {
    if (!onMoveWallEndTo) return;
    event.stopPropagation();
    event.preventDefault();
    onSelectWall?.(wall.id);
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: "wallEnd",
      wallId: wall.id,
      wallEnd: end,
      originX: point.x,
      originY: point.y,
      start: {
        x: end === "start" ? wall.x1 : wall.x2,
        y: end === "start" ? wall.y1 : wall.y2,
        w: 0,
        h: 0,
      },
      frame,
    });
  };

  /**
   * The rotate handle.
   *
   * The drag remembers the angle the room was at and the direction the pointer
   * came from, so the room follows the pointer rather than accumulating steps:
   * bringing the pointer back brings the room back exactly.
   */
  const beginRotateDrag = (event: React.PointerEvent, room: PresetRoom) => {
    if (!onRotateRoom) return;
    event.stopPropagation();
    event.preventDefault();
    onSelect(room.id);
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    const centre = roomCentre(room);
    onDragStart?.();
    setDrag({
      kind: "rotate",
      roomId: room.id,
      originX: point.x,
      originY: point.y,
      start: { x: room.x, y: room.y, w: room.w, h: room.h },
      startDeg: roomRotationDeg(room),
      startAngleDeg:
        (Math.atan2(point.y - centre.y, point.x - centre.x) * 180) / Math.PI,
      frame,
    });
  };

  const beginRoomDrag = (
    event: React.PointerEvent,
    room: PresetRoom,
    handle?: ResizeHandle,
  ) => {
    event.stopPropagation();
    onSelect(room.id);
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: handle ? "resize" : "room",
      roomId: room.id,
      handle,
      originX: point.x,
      originY: point.y,
      start: { x: room.x, y: room.y, w: room.w, h: room.h },
      frame,
    });
  };

  const beginOpeningDrag = (
    event: React.PointerEvent,
    room: PresetRoom,
    opening: PresetOpening,
  ) => {
    event.stopPropagation();
    onSelect(room.id);
    onSelectOpening?.(room.id, opening.id);
    if (!onMoveOpening) return;
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: "opening",
      roomId: room.id,
      openingId: opening.id,
      startOffsetMm: opening.offsetMm,
      originX: point.x,
      originY: point.y,
      start: { x: room.x, y: room.y, w: room.w, h: room.h },
      frame,
    });
  };

  const beginCountedOpeningDrag = (
    event: React.PointerEvent,
    room: PresetRoom,
    opening: PresetOpening,
  ) => {
    if (!onEditCountedOpening) return;
    event.stopPropagation();
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    if (!onMoveOpening) {
      onEditCountedOpening(room.id, opening, "select");
      return;
    }
    onDragStart?.();
    const realId = onEditCountedOpening(room.id, opening, "drag");
    if (!realId) {
      onDragCancel?.();
      return;
    }
    // Capture on the svg (which stays mounted) because promoting the counted
    // opening swaps this <g> for a placed opening node before pointermove.
    captureBoardPointer(event.pointerId);
    setDrag({
      kind: "opening",
      roomId: room.id,
      openingId: realId,
      startOffsetMm: opening.offsetMm,
      originX: point.x,
      originY: point.y,
      start: { x: room.x, y: room.y, w: room.w, h: room.h },
      frame,
    });
  };

  /**
   * A door, window or opening in a partition, pressed: it is chosen (with its
   * wall), and held it slides along the wall. A tap without moving only
   * chooses it, so the arrow pad appears.
   */
  const beginWallOpeningDrag = (
    event: React.PointerEvent,
    wall: PresetWall,
    opening: PresetWallOpening,
  ) => {
    event.stopPropagation();
    event.preventDefault();
    onSelectWallOpening?.(wall.id, opening.id);
    if (!onMoveWallOpening) return;
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: "wallOpening",
      wallId: wall.id,
      openingId: opening.id,
      startOffsetMm: opening.offsetMm,
      originX: point.x,
      originY: point.y,
      start: { x: wall.x1, y: wall.y1, w: 0, h: 0 },
      frame,
    });
  };

  const beginFurnitureDrag = (
    event: React.PointerEvent,
    item: PresetFurniture,
  ) => {
    event.stopPropagation();
    onSelectFurniture?.(item.id);
    if (!onMoveFurniture) return;
    captureBoardPointer(event.pointerId);
    const frame = captureFrame();
    const point = toPlan(event.clientX, event.clientY, frame);
    onDragStart?.();
    setDrag({
      kind: "furniture",
      furnitureId: item.id,
      originX: point.x,
      originY: point.y,
      start: { x: item.x, y: item.y, w: item.w, h: item.h },
      frame,
    });
  };

  const beginSegmentDrag = (
    event: React.PointerEvent,
    segment: OutlineSegment,
  ) => {
    event.stopPropagation();
    captureBoardPointer(event.pointerId);
    onSelectSegment?.(segment.index);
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

  /**
   * Fingers on the board, by pointer id. Two of them pinch: the board zooms
   * about the point between them and follows them as they move together.
   * A trackpad pinch already arrives as Ctrl + wheel; this is the phone's.
   */
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{
    distance: number;
    zoom: number;
    /** The plan point under the middle of the two fingers at the start. */
    anchor: { x: number; y: number };
    frame: BoardFrame;
  } | null>(null);
  const [pinching, setPinching] = useState(false);

  const fingerPair = () => {
    const [a, b] = [...touches.current.values()];
    return {
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  };

  /** Hands a click the board's capture took to the thing that was pressed. */
  const forwardToPressedItem = (native: MouseEvent) => {
    const item = pressedItem.current;
    const svg = svgRef.current;
    if (!item || !svg || item === svg || !item.isConnected) return;
    if (!svg.contains(item)) return;
    item.dispatchEvent(
      new MouseEvent(native.type, {
        bubbles: true,
        cancelable: true,
        clientX: native.clientX,
        clientY: native.clientY,
        screenX: native.screenX,
        screenY: native.screenY,
        detail: native.detail,
        button: native.button,
        buttons: native.buttons,
        shiftKey: native.shiftKey,
        ctrlKey: native.ctrlKey,
        altKey: native.altKey,
        metaKey: native.metaKey,
      }),
    );
  };

  const onPointerDownCapture = (event: React.PointerEvent) => {
    // A new press starts fresh: a release the board never followed with a
    // click (a touch the browser kept) must not swallow this one's.
    pressEndedOnItem.current = false;
    pressedItem.current =
      event.target instanceof Element && event.target !== event.currentTarget
        ? event.target
        : null;
    if (carryRef.current) {
      // The press that puts a carried room down goes no further: it neither
      // chooses what is under it nor starts a drag.
      event.stopPropagation();
      event.preventDefault();
      carryTo(event.clientX, event.clientY);
      swallowClick.current = true;
      endCarry(true);
      return;
    }
    if (event.pointerType !== "touch") return;
    // A first finger starts the count again, so a lift the board never saw
    // cannot leave a ghost finger behind.
    if (event.isPrimary) touches.current.clear();
    touches.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (touches.current.size !== 2) return;
    // The second finger turns whatever the first one started into a pinch.
    // The second finger's press goes no further, so it neither selects nor
    // starts a drag of its own.
    event.stopPropagation();
    // Keep hearing the second finger if it slides off the board mid-pinch.
    try {
      svgRef.current?.setPointerCapture?.(event.pointerId);
    } catch {
      // A pointer that has already gone cannot be captured.
    }
    // A pinch is a look, not an edit: whatever the first finger had begun to
    // move goes back to where it was.
    cancelDrag();
    const frame = captureFrame();
    const { distance, mid } = fingerPair();
    pinch.current = {
      distance: Math.max(distance, 1),
      zoom,
      anchor: toPlan(mid.x, mid.y, frame),
      frame,
    };
    setPinching(true);
  };

  const pinchMove = () => {
    const start = pinch.current;
    if (!start || touches.current.size < 2) return;
    const { distance, mid } = fingerPair();
    const next =
      Math.round(
        Math.min(
          MAX_ZOOM,
          Math.max(MIN_ZOOM, (start.zoom * distance) / start.distance),
        ) * 100,
      ) / 100;
    const { rect } = start.frame;
    const fullW = start.frame.width + margin * 2;
    const fullH = start.frame.depth + margin * 2;
    const w = fullW / next;
    const h = fullH / next;
    if (!rect.width || !rect.height) {
      setZoom(next);
      return;
    }
    // Keep the plan point that was under the fingers under them.
    const scale = Math.max(w / rect.width, h / rect.height);
    const offsetX = (rect.width - w / scale) / 2;
    const offsetY = (rect.height - h / scale) / 2;
    const viewX = start.anchor.x - (mid.x - rect.left - offsetX) * scale;
    const viewY = start.anchor.y - (mid.y - rect.top - offsetY) * scale;
    setZoom(next);
    const maxPanX = Math.max(0, (fullW - w) / 2);
    const maxPanY = Math.max(0, (fullH - h) / 2);
    setPan(
      next <= MIN_ZOOM
        ? { x: 0, y: 0 }
        : {
            x: Math.min(
              maxPanX,
              Math.max(
                -maxPanX,
                viewX - start.frame.originX + margin - (fullW - w) / 2,
              ),
            ),
            y: Math.min(
              maxPanY,
              Math.max(
                -maxPanY,
                viewY - start.frame.originY + margin - (fullH - h) / 2,
              ),
            ),
          },
    );
  };

  /**
   * The last place a drag step sent a room, resize or piece of furniture to.
   * The pointer reports a position every few pixels, and on the 50 mm grid
   * most of those land on the step already drawn; each one still redrew the
   * whole studio around the board, which is what made a dragged room trail
   * behind the finger on a phone. A step that changes nothing is not sent.
   */
  const lastStep = useRef("");
  const sendStep = (key: string, send: () => void) => {
    if (key === lastStep.current) return;
    lastStep.current = key;
    send();
  };

  /**
   * Show the loupe for a drag step. With `placing`, a room is being moved:
   * the loupe frames the whole room with the plan round it and outlines it,
   * because the fingertip is always inside the room and a view round the
   * fingertip only ever showed the room's own floor (2027-01-02). Without it,
   * the loupe magnifies the point under the fingertip, for fine work at a
   * point: a resize grip, a door on a wall, a wall end.
   */
  const showLoupe = (
    clientX: number,
    clientY: number,
    frame: BoardFrame,
    placing?: {
      rect: { x: number; y: number; w: number; h: number };
      rotationDeg: number;
    },
  ) => {
    const { rect, view: box } = frame;
    if (!rect.width || !rect.height) return;
    const scale = Math.max(box.w / rect.width, box.h / rect.height);
    const offsetX = (rect.width - box.w / scale) / 2;
    const offsetY = (rect.height - box.h / scale) / 2;
    const boardSize = { width: rect.width, height: rect.height };
    const size = placing
      ? placementLoupeSize(boardSize, LOUPE_PLACE_PX, LOUPE_PX)
      : LOUPE_PX;
    const svg = loupeSvgRef.current;
    const target = loupeTargetRef.current;
    let avoid: {
      left: number;
      top: number;
      width: number;
      height: number;
    } | null = null;
    if (placing) {
      const footprint = roomFootprint(placing.rect, placing.rotationDeg);
      const view = placementView(footprint);
      if (svg) {
        svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.w} ${view.h}`);
        svg.setAttribute("width", String(size));
        svg.setAttribute("height", String(size));
      }
      if (target) {
        const { x, y, w, h } = placing.rect;
        target.setAttribute("x", String(x));
        target.setAttribute("y", String(y));
        target.setAttribute("width", String(w));
        target.setAttribute("height", String(h));
        target.setAttribute(
          "transform",
          placing.rotationDeg
            ? `rotate(${placing.rotationDeg} ${x + w / 2} ${y + h / 2})`
            : "",
        );
        target.setAttribute("stroke-width", String(view.w / 70));
        target.setAttribute(
          "stroke-dasharray",
          `${view.w / 35} ${view.w / 70}`,
        );
        target.removeAttribute("display");
      }
      avoid = {
        left: (footprint.x - box.x) / scale + offsetX,
        top: (footprint.y - box.y) / scale + offsetY,
        width: footprint.w / scale,
        height: footprint.h / scale,
      };
    } else {
      const point = toPlan(clientX, clientY, frame);
      const span = (LOUPE_PX * scale) / LOUPE_ZOOM;
      if (svg) {
        svg.setAttribute(
          "viewBox",
          `${point.x - span / 2} ${point.y - span / 2} ${span} ${span}`,
        );
        svg.setAttribute("width", String(size));
        svg.setAttribute("height", String(size));
      }
      target?.setAttribute("display", "none");
    }
    // Into a corner clear of the finger and, for a room, of the room too.
    const frameEl = loupeFrameRef.current;
    if (frameEl) {
      const corner = chooseLoupeCorner({
        finger: { x: clientX - rect.left, y: clientY - rect.top },
        board: boardSize,
        size,
        inset: LOUPE_INSET_PX,
        avoid,
      });
      const right = corner.endsWith("right");
      const bottom = corner.startsWith("bottom");
      frameEl.dataset.side = right ? "right" : "left";
      frameEl.dataset.corner = corner;
      frameEl.dataset.mode = placing ? "room" : "point";
      // The cross marks a point; a room move outlines the room instead.
      frameEl
        .querySelectorAll<HTMLElement>("[data-loupe-cross]")
        .forEach((cross) => {
          cross.hidden = Boolean(placing);
        });
      frameEl.style.width = `${size}px`;
      frameEl.style.height = `${size}px`;
      frameEl.style.left = right ? "" : `${LOUPE_INSET_PX}px`;
      frameEl.style.right = right ? `${LOUPE_INSET_PX}px` : "";
      // The frame sits in the board's wrapper; the board's own top is where
      // a corner is measured from, so a toolbar row above it is allowed for.
      const wrapperTop =
        frameEl.offsetParent?.getBoundingClientRect().top ?? rect.top;
      const boardTop = Math.max(0, rect.top - wrapperTop);
      frameEl.style.top = bottom
        ? `${boardTop + rect.height - LOUPE_INSET_PX - size}px`
        : `${boardTop + LOUPE_INSET_PX}px`;
    }
    if (!loupeOn) {
      refreshLoupeCopy();
      setLoupeOn(true);
    } else {
      scheduleLoupeCopy();
    }
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (onCursor && event.pointerType !== "touch") {
      const point = toPlan(event.clientX, event.clientY, captureFrame());
      onCursor({
        x: Math.round(point.x * 100) / 100,
        y: Math.round(point.y * 100) / 100,
      });
    }
    if (carryRef.current) {
      carryTo(event.clientX, event.clientY);
      return;
    }
    if (touches.current.has(event.pointerId)) {
      touches.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
    }
    if (pinch.current) {
      pinchMove();
      return;
    }
    if (!drag) {
      if (stretchingRoom && stretchAnchorRef.current) {
        const point = toPlan(event.clientX, event.clientY, captureFrame());
        const to = snapStretchPoint(point, rooms);
        const draft = { from: stretchAnchorRef.current, to };
        stretchDraftRef.current = draft;
        setStretchDraft(draft);
      }
      return;
    }
    // A room move shows the loupe once it knows where the room goes, below.
    if (
      event.pointerType !== "mouse" &&
      drag.kind !== "pan" &&
      drag.kind !== "page" &&
      drag.kind !== "room"
    ) {
      showLoupe(event.clientX, event.clientY, drag.frame);
    }
    if (drag.kind === "page") {
      const dy = event.clientY - drag.originY;
      if (dy !== 0) {
        window.scrollBy(0, -dy);
        setDrag({ ...drag, originX: event.clientX, originY: event.clientY });
      }
      return;
    }
    if (drag.kind === "pan" && drag.panStart) {
      const { rect, view: box } = drag.frame;
      const scale = rect.width
        ? Math.max(box.w / rect.width, box.h / (rect.height || 1))
        : 0;
      const fullW = drag.frame.width + margin * 2;
      const fullH = drag.frame.depth + margin * 2;
      const maxX = Math.max(0, (fullW - box.w) / 2);
      const maxY = Math.max(0, (fullH - box.h) / 2);
      const nextX = drag.panStart.x - (event.clientX - drag.originX) * scale;
      const nextY = drag.panStart.y - (event.clientY - drag.originY) * scale;
      setPan({
        x: Math.min(maxX, Math.max(-maxX, nextX)),
        y: Math.min(maxY, Math.max(-maxY, nextY)),
      });
      return;
    }
    const point = toPlan(event.clientX, event.clientY, drag.frame);

    if (drag.kind === "pickWall") {
      showPick(pickAt(point, drag.frame));
      return;
    }

    if (drag.kind === "furniture" && drag.furnitureId) {
      // From where it was picked up, on the 50 mm grid, like a room.
      const x = drag.start.x + snapDelta(point.x - drag.originX);
      const y = drag.start.y + snapDelta(point.y - drag.originY);
      const id = drag.furnitureId;
      sendStep(`furniture:${id}:${x}:${y}`, () => onMoveFurniture?.(id, x, y));
      return;
    }

    if (drag.kind === "room" && drag.roomId) {
      // Always measured from where the room was picked up, never from the
      // last step, so bringing the pointer back brings the room back exactly.
      const dx = snapDelta(point.x - drag.originX);
      const dy = snapDelta(point.y - drag.originY);
      // Free of the origin while the drag runs: the plan is brought back onto
      // it when the room is let go, so a room can be moved out past the
      // plan's top or left edge.
      const gridX = snapSigned(drag.start.x + dx);
      const gridY = snapSigned(drag.start.y + dy);
      const roomId = drag.roomId;
      if (dx !== 0 || dy !== 0) pressMoved.current = true;
      const heldRoom = rooms.find((room) => room.id === roomId);
      const placeLoupe = (x: number, y: number) => {
        if (event.pointerType === "mouse") return;
        showLoupe(event.clientX, event.clientY, drag.frame, {
          rect: { x, y, w: drag.start.w, h: drag.start.h },
          rotationDeg: heldRoom ? roomRotationDeg(heldRoom) : 0,
        });
      };
      if (!magnet) {
        placeLoupe(gridX, gridY);
        setHeldGuides([]);
        sendStep(`room:${roomId}:${gridX}:${gridY}`, () =>
          onMoveRoom(roomId, gridX, gridY),
        );
        return;
      }
      // The grid puts the room on a 50 mm step; the magnet is what makes it
      // line up with the rooms around it.
      const aligned = snapToNeighbours(
        { x: gridX, y: gridY, w: drag.start.w, h: drag.start.h },
        rooms.filter((room) => room.id !== drag.roomId),
        magnetM,
      );
      placeLoupe(aligned.x, aligned.y);
      setHeldGuides(aligned.guides);
      sendStep(`room:${roomId}:${aligned.x}:${aligned.y}`, () =>
        onMoveRoom(roomId, aligned.x, aligned.y),
      );
      return;
    }

    if (
      drag.kind === "wallOpening" &&
      drag.wallId &&
      drag.openingId &&
      onMoveWallOpening
    ) {
      const wall = walls.find((entry) => entry.id === drag.wallId);
      if (!wall) {
        endDrag();
        return;
      }
      // Along the wall only, from where it was picked up, on the board grid.
      const raw = wallOpeningDragOffset(wall, drag.startOffsetMm ?? 0, {
        x: point.x - drag.originX,
        y: point.y - drag.originY,
      });
      const start = drag.startOffsetMm ?? 0;
      const offset = Math.round(start + snapDelta((raw - start) / 1000) * 1000);
      const wallId = drag.wallId;
      const openingId = drag.openingId;
      sendStep(`wall-opening:${wallId}:${openingId}:${offset}`, () =>
        onMoveWallOpening(wallId, openingId, offset),
      );
      return;
    }

    if (drag.kind === "opening" && drag.roomId && drag.openingId) {
      const room = preset.rooms.find((entry) => entry.id === drag.roomId);
      const opening = room?.openings?.find(
        (entry) => entry.id === drag.openingId,
      );
      if (!room || !opening) {
        endDrag();
        return;
      }
      // Carried round a corner or across the room: once the pointer is clearly
      // nearer another wall the opening moves onto it, centred under the
      // pointer, and the slide carries on from there.
      // A turned room is read in its own frame, so its walls run square and
      // both the slide and the jump to another wall work as in a square room.
      const local = pointInRoomFrame(room, point);
      const localOrigin = pointInRoomFrame(room, {
        x: drag.originX,
        y: drag.originY,
      });
      const roomId = drag.roomId;
      const openingId = drag.openingId;
      if (onMoveOpeningToWall) {
        const jump = wallSwitchForDrag(room, opening, local);
        if (jump) {
          lastStep.current = "";
          setOpeningHold(null);
          onMoveOpeningToWall(roomId, openingId, jump);
          setDrag((current) =>
            current && current.kind === "opening"
              ? {
                  ...current,
                  originX: point.x,
                  originY: point.y,
                  startOffsetMm: jump.offsetMm,
                }
              : current,
          );
          return;
        }
      }
      const horizontal = opening.wall === "north" || opening.wall === "south";
      const delta = snapDelta(
        horizontal ? local.x - localOrigin.x : local.y - localOrigin.y,
      );
      // Measured from where it was picked up, so the pointer and the opening
      // stay together and bringing the pointer back puts it back.
      // Held inside its wall: an opening dragged past a corner stops there.
      const wallMm = Math.round((horizontal ? room.w : room.h) * 1000);
      const maxOffset = Math.max(0, wallMm - opening.widthMm);
      const offset = Math.round((drag.startOffsetMm ?? 0) + delta * 1000);
      const held = Math.min(Math.max(0, offset), maxOffset);
      if (!magnet) {
        setOpeningHold(null);
        sendStep(`opening:${roomId}:${openingId}:${opening.wall}:${held}`, () =>
          onMoveOpening?.(roomId, openingId, held),
        );
        return;
      }
      // The same two corners and middle the inspector offers as buttons, so a
      // window dragged towards the middle of its wall lands on it exactly.
      const snap = snapOpeningOffset(
        held,
        { wallMm, widthMm: opening.widthMm },
        magnetMm,
      );
      setOpeningHold((current) => {
        if (snap.atMm === null) return current === null ? current : null;
        if (
          current &&
          current.roomId === roomId &&
          current.wall === opening.wall &&
          current.atMm === snap.atMm
        ) {
          return current;
        }
        return { roomId, wall: opening.wall, atMm: snap.atMm };
      });
      sendStep(
        `opening:${roomId}:${openingId}:${opening.wall}:${snap.offsetMm}`,
        () => onMoveOpening?.(roomId, openingId, snap.offsetMm),
      );
      return;
    }

    if (drag.kind === "stretchRoom") {
      const from = { x: drag.start.x, y: drag.start.y };
      const to = snapStretchPoint(point, rooms);
      const draft = { from, to };
      stretchDraftRef.current = draft;
      setStretchDraft(draft);
      return;
    }

    if (drag.kind === "drawWall") {
      const from = { x: drag.start.x, y: drag.start.y };
      let to = { x: snapSigned(point.x), y: snapSigned(point.y) };
      // Square to the axis unless Shift frees the angle (or curve mode is on,
      // where diagonal curved walls can be dragged freely).
      if (!event.shiftKey && !drawingCurve) {
        to =
          Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)
            ? { x: to.x, y: from.y }
            : { x: from.x, y: to.y };
      }
      const draft = { from, to };
      wallDraftRef.current = draft;
      setWallDraft(draft);
      return;
    }

    if (
      drag.kind === "wall" &&
      drag.wallId &&
      drag.startCentre &&
      onMoveWallTo
    ) {
      // Measured from the centre the wall was picked up by, so the pointer and
      // the wall stay together and coming back puts it back.
      const dx = snapDelta(point.x - drag.originX);
      const dy = snapDelta(point.y - drag.originY);
      onMoveWallTo(drag.wallId, {
        x: drag.startCentre.x + dx,
        y: drag.startCentre.y + dy,
      });
      return;
    }

    if (
      drag.kind === "roomWall" &&
      drag.roomWallKey &&
      drag.startAt !== undefined &&
      onMoveRoomWallTo
    ) {
      // A wall slides square to itself: along x for a vertical wall in its own
      // frame, along that frame's other axis for a horizontal one, and along
      // the turned direction when the frame is turned.
      const rad = ((drag.roomWallFrameDeg ?? 0) * Math.PI) / 180;
      const normal =
        drag.roomWallAxis === "vertical"
          ? { x: Math.cos(rad), y: Math.sin(rad) }
          : { x: -Math.sin(rad), y: Math.cos(rad) };
      const delta = snapDelta(
        (point.x - drag.originX) * normal.x +
          (point.y - drag.originY) * normal.y,
      );
      onMoveRoomWallTo(drag.roomWallKey, drag.startAt + delta);
      return;
    }

    if (
      drag.kind === "wallEnd" &&
      drag.wallId &&
      drag.wallEnd &&
      onMoveWallEndTo
    ) {
      const dx = snapDelta(point.x - drag.originX);
      const dy = snapDelta(point.y - drag.originY);
      onMoveWallEndTo(drag.wallId, drag.wallEnd, {
        x: drag.start.x + dx,
        y: drag.start.y + dy,
      });
      return;
    }

    if (drag.kind === "rotate" && drag.roomId && onRotateRoom) {
      const room = preset.rooms.find((entry) => entry.id === drag.roomId);
      if (!room) return;
      const centre = roomCentre(room);
      const angle =
        (Math.atan2(point.y - centre.y, point.x - centre.x) * 180) / Math.PI;
      // A whole degree by default, fifteen with shift, which is the step people
      // expect for a room set out on a diagonal.
      const step = event.shiftKey ? 15 : 1;
      const raw = (drag.startDeg ?? 0) + angle - (drag.startAngleDeg ?? 0);
      const snapped = Math.round(raw / step) * step;
      const normalised = ((snapped % 360) + 360) % 360;
      onRotateRoom(drag.roomId, normalised);
      return;
    }

    if (drag.kind === "resize" && drag.roomId && drag.handle) {
      const room = preset.rooms.find((entry) => entry.id === drag.roomId);
      let rawX = point.x - drag.originX;
      let rawY = point.y - drag.originY;
      const angle = room ? roomRotationDeg(room) : 0;
      if (angle !== 0) {
        // The grip sits on the room's own edge, so the pointer has to be read
        // in the room's frame; otherwise a turned room would resize along the
        // drawing's axes instead of its own.
        const rad = (-angle * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const turnedX = rawX * cos - rawY * sin;
        const turnedY = rawX * sin + rawY * cos;
        rawX = turnedX;
        rawY = turnedY;
      }
      const dx = snapDelta(rawX);
      const dy = snapDelta(rawY);
      const rect = resizeFromHandle(
        drag.start,
        drag.handle,
        dx,
        dy,
        minSideForRoom(room ?? {}),
        undefined,
        undefined,
        true,
      );
      const roomId = drag.roomId;
      sendStep(`resize:${roomId}:${rect.x}:${rect.y}:${rect.w}:${rect.h}`, () =>
        onResizeRoom(roomId, rect),
      );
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

  /**
   * Guides only re-render when the alignment itself changes. Comparing the
   * rendered lines rather than the array identity keeps a slow drag along one
   * edge from repainting the board on every pointer sample.
   */
  const setHeldGuides = useCallback((next: AlignmentGuide[]) => {
    const key = next
      .map((guide) => `${guide.axis}:${guide.at}:${guide.from}:${guide.to}`)
      .join("|");
    if (key === guideKey.current) return;
    guideKey.current = key;
    setGuides(next);
  }, []);

  // A release and the lost capture that follows it are one drag ending.
  const dragging = useRef(false);
  dragging.current = drag !== null;
  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    activePointerId.current = null;
    lastStep.current = "";
    const wasPan = drag?.kind === "pan" || drag?.kind === "page";
    if (!wasPan) pressEndedOnItem.current = true;
    if (drag?.kind === "pickWall") {
      const pick = pickRef.current;
      setDrag(null);
      // A mouse keeps its hover mark; a finger's goes when it lifts.
      if (pick) onPickWallPoint?.(pick);
      return;
    }
    if (drag?.kind === "stretchRoom") {
      const draft = stretchDraftRef.current;
      setDrag(null);
      if (!draft) {
        stretchDraftRef.current = null;
        setStretchDraft(null);
        return;
      }
      const dist = Math.hypot(
        draft.to.x - draft.from.x,
        draft.to.y - draft.from.y,
      );
      // Short click/tap anchors Point 1 for tap-tap stretch; drag applies right away.
      if (dist < 0.15) {
        stretchAnchorRef.current = draft.from;
        stretchDraftRef.current = { from: draft.from, to: draft.from };
        setStretchDraft({ from: draft.from, to: draft.from });
        return;
      }
      stretchAnchorRef.current = null;
      stretchDraftRef.current = null;
      setStretchDraft(null);
      onStretchRoom?.(draft.from, draft.to);
      return;
    }
    if (drag?.kind === "drawWall") {
      const draft = wallDraftRef.current;
      wallDraftRef.current = null;
      setWallDraft(null);
      setDrag(null);
      // A tap is not a wall: anything shorter than a nib is let go.
      if (
        draft &&
        Math.hypot(draft.to.x - draft.from.x, draft.to.y - draft.from.y) >=
          0.3 - 1e-6
      ) {
        onDrawWall?.(draft.from, draft.to);
      }
      return;
    }
    setDrag(null);
    setHeldGuides([]);
    setOpeningHold(null);
    if (!wasPan) onDragEnd?.();
  };

  /**
   * Let a drag go without making an edit. Every kind of drag goes back to its
   * pickup state, and a half-drawn wall is dropped rather than drawn. Used when
   * a second finger starts a pinch and when the system cancels the gesture
   * (an incoming call, a palm, the browser taking over the touch).
   */
  const cancelDrag = () => {
    if (!dragging.current || !drag) return;
    dragging.current = false;
    activePointerId.current = null;
    lastStep.current = "";
    // Put back what the first finger had begun to move: a pinch is a look,
    // not an edit.
    if (drag.kind === "room" && drag.roomId) {
      onMoveRoom(drag.roomId, drag.start.x, drag.start.y);
    } else if (drag.kind === "resize" && drag.roomId) {
      onResizeRoom(drag.roomId, drag.start);
    } else if (
      drag.kind === "opening" &&
      drag.roomId &&
      drag.openingId &&
      drag.startOffsetMm !== undefined
    ) {
      onMoveOpening?.(drag.roomId, drag.openingId, drag.startOffsetMm);
    } else if (
      drag.kind === "wallOpening" &&
      drag.wallId &&
      drag.openingId &&
      drag.startOffsetMm !== undefined
    ) {
      onMoveWallOpening?.(drag.wallId, drag.openingId, drag.startOffsetMm);
    } else if (drag.kind === "wall" && drag.wallId && drag.startCentre) {
      onMoveWallTo?.(drag.wallId, drag.startCentre);
    } else if (drag.kind === "wallEnd" && drag.wallId && drag.wallEnd) {
      onMoveWallEndTo?.(drag.wallId, drag.wallEnd, {
        x: drag.start.x,
        y: drag.start.y,
      });
    } else if (
      drag.kind === "roomWall" &&
      drag.roomWallKey &&
      drag.startAt !== undefined
    ) {
      onMoveRoomWallTo?.(drag.roomWallKey, drag.startAt);
    } else if (drag.kind === "furniture" && drag.furnitureId) {
      onMoveFurniture?.(drag.furnitureId, drag.start.x, drag.start.y);
    } else if (drag.kind === "rotate" && drag.roomId) {
      onRotateRoom?.(drag.roomId, drag.startDeg ?? 0);
    }
    wallDraftRef.current = null;
    setWallDraft(null);
    stretchAnchorRef.current = null;
    stretchDraftRef.current = null;
    setStretchDraft(null);
    setDrag(null);
    setHeldGuides([]);
    setOpeningHold(null);
    if (
      drag.kind === "pan" ||
      drag.kind === "page" ||
      drag.kind === "drawWall" ||
      drag.kind === "stretchRoom" ||
      drag.kind === "pickWall"
    ) {
      pickRef.current = null;
      setPickHover(null);
      return;
    }
    // The page restores the whole plan from before the drag, which also
    // covers furniture, rotation and outline-edge drags.
    if (onDragCancel) onDragCancel();
    else onDragEnd?.();
  };

  const endDragRef = useRef(endDrag);
  endDragRef.current = endDrag;
  const cancelDragRef = useRef(cancelDrag);
  cancelDragRef.current = cancelDrag;
  const onDragEndRef = useRef(onDragEnd);
  onDragEndRef.current = onDragEnd;
  const isDragging = drag !== null;
  // Never leave a drag or live history edit stuck open if the browser loses
  // focus or releases the pointer outside the SVG canvas.
  useEffect(() => {
    if (!isDragging) return;
    const finish = () => endDragRef.current();
    const abort = () => {
      if (!pinch.current) cancelDragRef.current();
    };
    window.addEventListener("blur", finish);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", abort);
    return () => {
      window.removeEventListener("blur", finish);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", abort);
    };
  }, [isDragging]);
  useEffect(
    () => () => {
      if (dragging.current) {
        dragging.current = false;
        activePointerId.current = null;
        onDragEndRef.current?.();
      }
    },
    [],
  );

  const beginCarry = (roomId: string) => {
    const room = rooms.find((item) => item.id === roomId);
    if (!room || carryRef.current) return;
    setTurnGripFor(null);
    onSelect(room.id);
    onDragStart?.();
    const next = {
      roomId,
      start: { x: room.x, y: room.y, w: room.w, h: room.h },
    };
    carryRef.current = next;
    setCarry(next);
    onCarryChange?.(roomId);
  };
  const carryTo = (clientX: number, clientY: number) => {
    const held = carryRef.current;
    if (!held) return;
    const point = toPlan(clientX, clientY, captureFrame());
    const gridX = snapSigned(point.x - held.start.w / 2);
    const gridY = snapSigned(point.y - held.start.h / 2);
    if (!magnet) {
      setHeldGuides([]);
      sendStep(`carry:${held.roomId}:${gridX}:${gridY}`, () =>
        onMoveRoom(held.roomId, gridX, gridY),
      );
      return;
    }
    const aligned = snapToNeighbours(
      { x: gridX, y: gridY, w: held.start.w, h: held.start.h },
      rooms.filter((room) => room.id !== held.roomId),
      magnetM,
    );
    setHeldGuides(aligned.guides);
    sendStep(`carry:${held.roomId}:${aligned.x}:${aligned.y}`, () =>
      onMoveRoom(held.roomId, aligned.x, aligned.y),
    );
  };
  /** Put the carried room down where it is (true) or back where it was. */
  const endCarry = (keep: boolean) => {
    const held = carryRef.current;
    if (!held) return;
    carryRef.current = null;
    setCarry(null);
    lastStep.current = "";
    setHeldGuides([]);
    if (keep) {
      onDragEnd?.();
    } else {
      onMoveRoom(held.roomId, held.start.x, held.start.y);
      if (onDragCancel) onDragCancel();
      else onDragEnd?.();
    }
    onCarryChange?.(null);
  };
  const endCarryRef = useRef(endCarry);
  endCarryRef.current = endCarry;
  // Escape puts the room back, Enter puts it down; heard before anything
  // else so Escape does not also let the room go or leave the workspace.
  useEffect(() => {
    if (!carry) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        endCarryRef.current(event.key === "Enter");
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [carry]);
  // The page asks (the M key): pick the room up once per request.
  const lastCarryNonce = useRef<number | null>(null);
  useEffect(() => {
    if (!carryRequest || carryRequest.nonce === lastCarryNonce.current) return;
    lastCarryNonce.current = carryRequest.nonce;
    beginCarry(carryRequest.roomId);
    // beginCarry reads the rooms of this draw; only a new request runs it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carryRequest]);
  // A room that leaves the board (another floor, deleted, undone) is let go.
  useEffect(() => {
    if (carry && !rooms.some((room) => room.id === carry.roomId)) {
      carryRef.current = null;
      setCarry(null);
      onCarryChange?.(null);
    }
  }, [carry, rooms, onCarryChange]);

  /** A cancelled gesture: no wall is drawn and nothing that moved is kept. */
  const onPointerCancel = (event: React.PointerEvent) => {
    touches.current.delete(event.pointerId);
    if (pinch.current) {
      if (touches.current.size < 2) {
        pinch.current = null;
        setPinching(false);
      }
      return;
    }
    cancelDrag();
  };

  /** A finger lifted: a pinch ends when fewer than two are left. */
  const onPointerEnd = (event: React.PointerEvent) => {
    touches.current.delete(event.pointerId);
    if (pinch.current) {
      if (touches.current.size < 2) {
        pinch.current = null;
        setPinching(false);
      }
      return;
    }
    endDrag();
  };

  const draggedRoom =
    drag && (drag.kind === "room" || drag.kind === "resize")
      ? (rooms.find((room) => room.id === drag.roomId) ?? null)
      : null;

  // While a room is held the toolbar cannot be used (the pointer is busy with
  // the room) and on a touch screen it steps aside for the size readout. It is
  // made inert too, so a second finger brushing Undo mid-drag does nothing.
  const toolbarRef = useRef<HTMLDivElement>(null);
  const toolbarSteppedAside = draggedRoom !== null;
  useEffect(() => {
    toolbarRef.current?.toggleAttribute("inert", toolbarSteppedAside);
  }, [toolbarSteppedAside]);

  // The board draws in layers, so nothing hides anything it should not: the
  // rooms and their walls first, then the outer walls, then every door and
  // window over all of them, then the chosen room's grips on top. Drawn room
  // by room, a later room's wall (and the outer wall over everything) was
  // painted across the doors and windows already on that wall, so a window
  // on an outside wall could not be seen at all.
  // Walls at their drawn thickness, kept readable at any plan size; a cut for
  // a door or window is wider than the thickest wall, so it opens it fully.
  const wallSpec = wallsOf(preset);
  const exteriorM = Math.min(
    0.3,
    Math.max(0.12, wallSpec.externalThicknessMm / 1000),
  );
  const partitionM = Math.min(
    0.2,
    Math.max(0.08, wallSpec.internalThicknessMm / 1000),
  );
  const openingCutM = exteriorM + 0.03;
  // Draw enclosing/larger rooms before nested inner rooms so a room placed
  // inside another room stays visible and clickable even when the outer room
  // is selected.
  const roomsInOrder = [...rooms].sort((a, b) => {
    if (roomContains(a, b)) return -1;
    if (roomContains(b, a)) return 1;
    const areaDiff = b.w * b.h - a.w * a.h;
    if (Math.abs(areaDiff) > 0.001) return areaDiff;
    if (a.id === selectedId && b.id !== selectedId) return 1;
    if (b.id === selectedId && a.id !== selectedId) return -1;
    return 0;
  });
  /**
   * While a drag is under way, only what it moves is drawn again (Plan Studio,
   * 2026-12-24). Every pointer step re-drew every room's floor, walls, doors,
   * windows and labels, though a drag changes one room: on a plan of twenty
   * rooms that was most of each step, and on a low-end phone the room trailed
   * the finger. A room the drag has not touched keeps the very drawing it had
   * when the drag began, which React then skips without looking inside. The
   * rooms a drag leaves alone keep their objects (setRoomRect copies only the
   * moved one), and the board's frame and scale are held for the drag, so
   * nothing else that drawing reads can change until the pointer lets go,
   * when the store is emptied and every room is drawn fresh.
   */
  const heldLayers = useRef(
    new Map<string, { inputs: readonly unknown[]; drawn: ReactElement }>(),
  );
  if (drag === null || drag.kind === "pan" || drag.kind === "page") {
    heldLayers.current.clear();
  }
  const roomLayer = (
    room: PresetRoom,
    pass: "body" | "openings" | "handles",
  ): ReactElement | null => {
    if (drag === null || drag.kind === "pan" || drag.kind === "page") {
      return drawRoomLayer(room, pass);
    }
    const inputs = [
      room,
      perPixel,
      zoom,
      selectedId,
      selectedOpeningId,
      errorRoomIds,
      measurements,
      focusRing,
      turnGripFor,
      formatLength,
      marketCode,
      openingCutM,
      partitionM,
    ];
    const key = `${room.id}:${pass}`;
    const held = heldLayers.current.get(key);
    if (
      held &&
      held.inputs.length === inputs.length &&
      held.inputs.every((value, index) => Object.is(value, inputs[index]))
    ) {
      return held.drawn;
    }
    const drawn = drawRoomLayer(room, pass);
    if (drawn) heldLayers.current.set(key, { inputs, drawn });
    else heldLayers.current.delete(key);
    return drawn;
  };
  /**
   * One press of a pad arrow, read against the plan as it is now (a held arrow
   * repeats, and each repeat has to start from where the last one left it).
   */
  const stepOpening = (
    roomId: string,
    openingId: string,
    direction: NudgeDirection,
  ): boolean => {
    const room = latestPreset.current.rooms.find(
      (entry) => entry.id === roomId,
    );
    const opening = room?.openings?.find((entry) => entry.id === openingId);
    if (!room || !opening || !onPlaceOpening) return false;
    const place = nudgeOpening(room, opening, direction, NUDGE_STEP_MM);
    if (!place) return false;
    // Keep the plan the next repeat reads in step before React re-renders.
    latestPreset.current = {
      ...latestPreset.current,
      rooms: latestPreset.current.rooms.map((entry) =>
        entry.id === roomId
          ? {
              ...entry,
              openings: (entry.openings ?? []).map((each) =>
                each.id === openingId ? { ...each, ...place } : each,
              ),
            }
          : entry,
      ),
    };
    onPlaceOpening(roomId, openingId, place);
    return true;
  };

  const renderOpeningPad = (): ReactElement | null => {
    if (!onPlaceOpening || !selectedOpeningId) return null;
    if (drag && drag.kind !== "pan" && drag.kind !== "page") return null;
    const room = preset.rooms.find((entry) =>
      (entry.openings ?? []).some((each) => each.id === selectedOpeningId),
    );
    const opening = room?.openings?.find(
      (entry) => entry.id === selectedOpeningId,
    );
    if (!room || !opening) return null;
    const line = openingLine(room, opening);
    const mid = { x: (line.x1 + line.x2) / 2, y: (line.y1 + line.y2) / 2 };
    const inward =
      opening.wall === "north"
        ? { x: 0, y: 1 }
        : opening.wall === "south"
          ? { x: 0, y: -1 }
          : opening.wall === "west"
            ? { x: 1, y: 0 }
            : { x: -1, y: 0 };
    // A 40 px button, whatever the zoom, so a thumb can hit it.
    const r = perPixel * (takesTouch ? 22 : 16);
    const spacing = r * 2.3;
    const gap = spacing + r + perPixel * 12;
    const centre = { x: mid.x + inward.x * gap, y: mid.y + inward.y * gap };
    const angle = roomRotationDeg(room);
    const turned = angle
      ? `rotate(${angle} ${roomCentre(room).x} ${roomCentre(room).y})`
      : undefined;
    const noun =
      opening.category === "window"
        ? "window"
        : opening.category === "entrance_door"
          ? "entrance door"
          : "door";
    return (
      <g
        data-opening-pad={opening.id}
        transform={turned}
        role="group"
        aria-label={`Move the ${noun}`}
      >
        {NUDGE_DIRECTIONS.map((direction) => {
          const place = nudgeOpening(room, opening, direction, NUDGE_STEP_MM);
          const disabled = place === null;
          const v = PAD_VECTOR[direction];
          const at = {
            x: centre.x + v.x * spacing,
            y: centre.y + v.y * spacing,
          };
          const label = nudgeLabel(opening.wall, direction, noun);
          return (
            <g
              key={direction}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-label={label}
              aria-disabled={disabled || undefined}
              data-pad-direction={direction}
              transform={`translate(${at.x} ${at.y})`}
              className={disabled ? "cursor-not-allowed" : "cursor-pointer"}
              style={{ outline: "none", touchAction: "none" }}
              onPointerDown={(event) => {
                event.stopPropagation();
                event.preventDefault();
                if (disabled) return;
                stopPadRepeat();
                if (!stepOpening(room.id, opening.id, direction)) return;
                const roomId = room.id;
                const openingId = opening.id;
                padRepeat.current.delay = setTimeout(() => {
                  padRepeat.current.every = setInterval(() => {
                    if (!stepOpening(roomId, openingId, direction)) {
                      stopPadRepeat();
                    }
                  }, NUDGE_REPEAT_MS);
                }, NUDGE_REPEAT_DELAY_MS);
              }}
              onPointerUp={stopPadRepeat}
              onPointerLeave={stopPadRepeat}
              onPointerCancel={stopPadRepeat}
              onClick={(event) => {
                event.stopPropagation();
                // A pointer press already moved it; a keyboard "click" has not.
                if (event.detail === 0 && !disabled) {
                  stepOpening(room.id, opening.id, direction);
                }
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                event.stopPropagation();
                if (!disabled) stepOpening(room.id, opening.id, direction);
              }}
            >
              <title>{label}</title>
              <circle
                r={r}
                fill={disabled ? "#e2e8f0" : "#ffffff"}
                stroke={disabled ? "#cbd5e1" : "#b45309"}
                strokeWidth={perPixel * 1.5}
                opacity={disabled ? 0.6 : 0.95}
              />
              <path
                d={ARROW_PATH[direction]}
                transform={`scale(${r})`}
                fill={disabled ? "#94a3b8" : "#b45309"}
              />
            </g>
          );
        })}
      </g>
    );
  };

  /** The plan's partitions as last drawn, for a held arrow's repeats. */
  const latestWalls = useRef(walls);
  latestWalls.current = walls;

  /** One press of an arrow on a partition opening, read against the plan now. */
  const stepWallOpening = (
    wallId: string,
    openingId: string,
    sign: 1 | -1,
    stepMm = NUDGE_STEP_MM,
  ): boolean => {
    if (!onPlaceWallOpening) return false;
    const wall = latestWalls.current.find((entry) => entry.id === wallId);
    if (!wall) return false;
    const offset = nudgeWallOpening(wall, openingId, sign, stepMm);
    if (offset === null) return false;
    latestWalls.current = latestWalls.current.map((entry) =>
      entry.id === wallId
        ? {
            ...entry,
            openings: (entry.openings ?? []).map((each) =>
              each.id === openingId ? { ...each, offsetMm: offset } : each,
            ),
          }
        : entry,
    );
    onPlaceWallOpening(wallId, openingId, offset);
    return true;
  };

  /**
   * The arrow pad on a door, window or opening in a freestanding partition:
   * two arrows beside it, pointing each way along its wall. A partition has no
   * opposite wall to jump to, so there are no across arrows.
   */
  const renderWallOpeningPad = (): ReactElement | null => {
    if (!onPlaceWallOpening || !selectedWallOpeningId) return null;
    if (drag && drag.kind !== "pan" && drag.kind !== "page") return null;
    const wall = walls.find(
      (entry) =>
        entry.id === selectedWallId &&
        (entry.openings ?? []).some(
          (each) => each.id === selectedWallOpeningId,
        ),
    );
    const opening = wall?.openings?.find(
      (entry) => entry.id === selectedWallOpeningId,
    );
    if (!wall || !opening) return null;
    const length = wallLengthM(wall);
    if (length <= 0) return null;
    const ux = (wall.x2 - wall.x1) / length;
    const uy = (wall.y2 - wall.y1) / length;
    const midAt = (opening.offsetMm + opening.widthMm / 2) / 1000;
    const mid = { x: wall.x1 + ux * midAt, y: wall.y1 + uy * midAt };
    const r = perPixel * (takesTouch ? 22 : 16);
    const spacing = r * 1.3;
    // Beside the wall, on the side a person reading the board looks at first
    // (below a level wall, right of an upright one), clear of the wall itself.
    let nx = -uy;
    let ny = ux;
    if (ny < 0 || (Math.abs(ny) < 1e-9 && nx < 0)) {
      nx = -nx;
      ny = -ny;
    }
    const gap = wallThicknessM(preset, wall) / 2 + r + perPixel * 10;
    const centre = { x: mid.x + nx * gap, y: mid.y + ny * gap };
    const wallDeg = (Math.atan2(uy, ux) * 180) / Math.PI;
    const noun =
      opening.category === "window"
        ? "window"
        : opening.category === "opening"
          ? "opening"
          : "door";
    const [towardsStart, towardsEnd] = wallSlideDirections(wall);
    const arrows: Array<{ sign: 1 | -1; direction: NudgeDirection }> = [
      { sign: -1, direction: towardsStart },
      { sign: 1, direction: towardsEnd },
    ];
    return (
      <g
        data-wall-opening-pad={opening.id}
        role="group"
        aria-label={`Move the ${noun} along the wall`}
      >
        {arrows.map(({ sign, direction }) => {
          const disabled =
            nudgeWallOpening(wall, opening.id, sign, NUDGE_STEP_MM) === null;
          const at = {
            x: centre.x + ux * sign * spacing,
            y: centre.y + uy * sign * spacing,
          };
          const label = `Move ${noun} ${direction}`;
          return (
            <g
              key={direction}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-label={label}
              aria-disabled={disabled || undefined}
              data-pad-direction={direction}
              transform={`translate(${at.x} ${at.y})`}
              className={disabled ? "cursor-not-allowed" : "cursor-pointer"}
              style={{ outline: "none", touchAction: "none" }}
              onPointerDown={(event) => {
                event.stopPropagation();
                event.preventDefault();
                if (disabled) return;
                stopPadRepeat();
                if (!stepWallOpening(wall.id, opening.id, sign)) return;
                const wallId = wall.id;
                const openingId = opening.id;
                padRepeat.current.delay = setTimeout(() => {
                  padRepeat.current.every = setInterval(() => {
                    if (!stepWallOpening(wallId, openingId, sign)) {
                      stopPadRepeat();
                    }
                  }, NUDGE_REPEAT_MS);
                }, NUDGE_REPEAT_DELAY_MS);
              }}
              onPointerUp={stopPadRepeat}
              onPointerLeave={stopPadRepeat}
              onPointerCancel={stopPadRepeat}
              onClick={(event) => {
                event.stopPropagation();
                if (event.detail === 0 && !disabled) {
                  stepWallOpening(wall.id, opening.id, sign);
                }
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                event.stopPropagation();
                if (!disabled) stepWallOpening(wall.id, opening.id, sign);
              }}
            >
              <title>{label}</title>
              <circle
                r={r}
                fill={disabled ? "#e2e8f0" : "#ffffff"}
                stroke={disabled ? "#cbd5e1" : "#b45309"}
                strokeWidth={perPixel * 1.5}
                opacity={disabled ? 0.6 : 0.95}
              />
              <path
                d={ARROW_PATH.right}
                transform={`rotate(${wallDeg + (sign < 0 ? 180 : 0)}) scale(${r})`}
                fill={disabled ? "#94a3b8" : "#b45309"}
              />
            </g>
          );
        })}
      </g>
    );
  };

  const drawRoomLayer = (
    room: PresetRoom,
    pass: "body" | "openings" | "handles",
  ): ReactElement | null => {
    const selected = room.id === selectedId;
    const faulty = errorRoomIds?.has(room.id) ?? false;
    const angle = roomRotationDeg(room);
    const centre = roomCentre(room);
    const frame = angle
      ? `rotate(${angle} ${centre.x} ${centre.y})`
      : undefined;
    const showSize = measurements === "full" || selected;
    if (pass === "openings") {
      return (
        <g
          key={`${room.id}:openings`}
          data-room-openings={room.id}
          {...loupeLive(selected, "openings")}
          transform={frame}
        >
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
                data-opening-id={opening.id}
                data-category={opening.category}
                style={{
                  outline: "none",
                  ...(onMoveOpening
                    ? {
                        cursor:
                          opening.wall === "north" || opening.wall === "south"
                            ? "ew-resize"
                            : "ns-resize",
                      }
                    : {}),
                }}
                onFocus={(event) => showFocus(event, room.id, opening.id)}
                onBlur={hideFocus}
                onPointerDown={(event) =>
                  beginOpeningDrag(event, room, opening)
                }
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(room.id);
                  onSelectOpening?.(room.id, opening.id);
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  onSelect(room.id);
                  onSelectOpening?.(room.id, opening.id);
                }}
                onKeyDown={(event) => {
                  const arrow = ARROW_DIRECTION[event.key];
                  if (arrow && onPlaceOpening) {
                    event.preventDefault();
                    event.stopPropagation();
                    const place = nudgeOpening(
                      room,
                      opening,
                      // Read on screen: in a turned room the key's way is
                      // turned into the room's own frame first.
                      boardDirectionInRoom(room, arrow),
                      event.shiftKey ? NUDGE_STEP_MM * 10 : NUDGE_STEP_MM,
                    );
                    if (place) onPlaceOpening(room.id, opening.id, place);
                    return;
                  }
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  onSelectOpening?.(room.id, opening.id);
                }}
              >
                {/* The wall is opened: paint over it, then draw the joinery. */}
                <line
                  {...line}
                  stroke="white"
                  strokeWidth={openingCutM}
                  className="dark:stroke-slate-950"
                />
                {isWindow && (
                  // The glass: a pale band across the cut, so a window
                  // reads as glazing in the wall and never as a gap.
                  <line
                    {...line}
                    data-opening-glass
                    stroke={WINDOW_GLASS}
                    strokeWidth={openingCutM * GLASS_BAND_SHARE}
                    strokeLinecap="butt"
                  />
                )}
                {/* Drawn in its style: the same marks the printed
                        sheet uses, so the board and the print agree. */}
                {openingMarks(room, opening).map((mark, index) => {
                  const colour = chosen
                    ? "#b45309"
                    : isWindow
                      ? WINDOW_INK
                      : DOOR_INK;
                  const width = MARK_WEIGHT[mark.role] ?? 0.02;
                  const tag = {
                    "data-mark": mark.role,
                    ...(mark.role === "leaf" ? { "data-door-leaf": true } : {}),
                    ...(mark.role === "swing"
                      ? { "data-door-swing": opening.swing ?? "in" }
                      : {}),
                  };
                  return mark.type === "line" ? (
                    <line
                      key={index}
                      {...tag}
                      x1={mark.x1}
                      y1={mark.y1}
                      x2={mark.x2}
                      y2={mark.y2}
                      stroke={colour}
                      strokeWidth={width}
                      strokeDasharray={mark.dashed ? "0.12 0.08" : undefined}
                    />
                  ) : (
                    <path
                      key={index}
                      {...tag}
                      d={mark.d}
                      fill="none"
                      stroke={colour}
                      strokeWidth={width}
                      strokeDasharray={mark.dashed ? "0.12 0.08" : undefined}
                    />
                  );
                })}
                {/* A wide, invisible grip along the opening: the drawn
                        lines are a few pixels thick, and the middle of a door's
                        swing is empty, so without this a door was hard to pick
                        up and a press beside it moved the room instead. */}
                <line
                  {...line}
                  data-opening-grip
                  stroke="transparent"
                  // A fingertip wide on screen at any zoom, never less than
                  // the 0.4 m it always was: at a phone's whole-plan view,
                  // 0.4 m is about seven pixels, too thin to tap.
                  strokeWidth={openingGrip}
                  strokeLinecap="butt"
                  pointerEvents="stroke"
                />
              </g>
            );
          })}
          {/* Counted but not yet placed: the doors and windows the room is
                priced on, drawn dashed where placing the first opening will
                put them, so typing "3 windows" shows three windows. */}
          {countedOpenings(room, marketCode ?? preset.marketCode).map(
            (opening) => {
              const line = openingLine(room, opening);
              const isWindow = opening.category === "window";
              const editable = Boolean(onEditCountedOpening);
              return (
                <g
                  key={opening.id}
                  data-counted-opening={opening.id}
                  data-category={opening.category}
                  pointerEvents={editable ? undefined : "none"}
                  role={editable ? "button" : undefined}
                  tabIndex={editable ? 0 : undefined}
                  aria-label={
                    editable
                      ? `Edit counted ${isWindow ? "window" : "door"} on the ${opening.wall} wall of ${room.name}`
                      : undefined
                  }
                  className={editable ? "cursor-pointer" : undefined}
                  style={
                    editable
                      ? {
                          outline: "none",
                          ...(onMoveOpening
                            ? {
                                cursor:
                                  opening.wall === "north" ||
                                  opening.wall === "south"
                                    ? "ew-resize"
                                    : "ns-resize",
                              }
                            : {}),
                        }
                      : undefined
                  }
                  onFocus={
                    editable
                      ? (event) => showFocus(event, room.id, opening.id)
                      : undefined
                  }
                  onBlur={editable ? hideFocus : undefined}
                  onPointerDown={
                    editable
                      ? (event) => beginCountedOpeningDrag(event, room, opening)
                      : undefined
                  }
                  onClick={
                    editable
                      ? (event) => {
                          event.stopPropagation();
                          onEditCountedOpening?.(room.id, opening, "select");
                        }
                      : undefined
                  }
                  onKeyDown={
                    editable
                      ? (event) => {
                          const arrow = ARROW_DIRECTION[event.key];
                          if (arrow && onPlaceOpening) {
                            event.preventDefault();
                            event.stopPropagation();
                            const place = nudgeOpening(
                              room,
                              opening,
                              boardDirectionInRoom(room, arrow),
                              event.shiftKey
                                ? NUDGE_STEP_MM * 10
                                : NUDGE_STEP_MM,
                            );
                            if (place) {
                              onEditCountedOpening?.(
                                room.id,
                                opening,
                                "place",
                                place,
                              );
                            }
                            return;
                          }
                          if (event.key !== "Enter" && event.key !== " ")
                            return;
                          event.preventDefault();
                          event.stopPropagation();
                          onEditCountedOpening?.(room.id, opening, "select");
                        }
                      : undefined
                  }
                >
                  <title>{`Counted ${isWindow ? "window" : "door"} on the ${opening.wall} wall of ${room.name}${editable ? " - click or drag to edit" : ", not placed yet"}`}</title>
                  <line
                    {...line}
                    stroke="white"
                    strokeWidth={openingCutM}
                    className="dark:stroke-slate-950"
                  />
                  {openingMarks(room, opening).map((mark, index) =>
                    mark.type === "line" ? (
                      <line
                        key={index}
                        x1={mark.x1}
                        y1={mark.y1}
                        x2={mark.x2}
                        y2={mark.y2}
                        stroke={isWindow ? WINDOW_INK : DOOR_INK}
                        strokeOpacity={0.75}
                        strokeWidth={MARK_WEIGHT[mark.role] ?? 0.02}
                        strokeDasharray="0.12 0.08"
                      />
                    ) : (
                      <path
                        key={index}
                        d={mark.d}
                        fill="none"
                        stroke={isWindow ? WINDOW_INK : DOOR_INK}
                        strokeOpacity={0.75}
                        strokeWidth={MARK_WEIGHT[mark.role] ?? 0.02}
                        strokeDasharray="0.12 0.08"
                      />
                    ),
                  )}
                  {editable && (
                    <line
                      {...line}
                      data-opening-grip
                      stroke="transparent"
                      strokeWidth={openingGrip}
                      strokeLinecap="butt"
                      pointerEvents="stroke"
                    />
                  )}
                </g>
              );
            },
          )}
        </g>
      );
    }
    if (pass === "handles") {
      if (!selected) return null;
      return (
        <g
          key={`${room.id}:handles`}
          data-room-handles={room.id}
          {...loupeLive(selected, "handles")}
          transform={hasCustomPolygon(room) ? undefined : frame}
        >
          {selected &&
            onRotateRoom &&
            turnGripFor === room.id &&
            (!drag || drag.kind === "rotate" || drag.kind === "pan") && (
              <g
                data-rotate-handle={room.id}
                className="cursor-grab"
                onPointerDown={(event) => beginRotateDrag(event, room)}
              >
                {/* A grip on a short arm above the room, drawn in the room's
                      own frame so it follows the walls it turns. */}
                <line
                  x1={centre.x}
                  y1={room.y - 0.12}
                  x2={centre.x}
                  y2={room.y - 0.55}
                  stroke="#0f766e"
                  strokeWidth={0.035}
                />
                <circle
                  cx={centre.x}
                  cy={room.y - 0.62}
                  r={0.16}
                  fill="#ffffff"
                  stroke="#0f766e"
                  strokeWidth={0.05}
                />
                <circle
                  cx={centre.x}
                  cy={room.y - 0.62}
                  r={0.05}
                  fill="#0f766e"
                />
              </g>
            )}
          {selected && hasCustomPolygon(room) && (
            <g data-stretch-vertices={room.id} pointerEvents="none">
              {room.polygon.map((vertex, idx) => (
                <circle
                  key={`v-${idx}`}
                  data-stretch-vertex={idx}
                  cx={vertex.x}
                  cy={vertex.y}
                  r={grip * 0.36}
                  fill="#ffffff"
                  stroke="#0f766e"
                  strokeWidth={grip * 0.16}
                />
              ))}
            </g>
          )}
          {selected && !hasCustomPolygon(room) && (
            <>
              {RESIZE_HANDLES.map((handle) => {
                const cx = handle.includes("w")
                  ? room.x
                  : handle.includes("e")
                    ? room.x + room.w
                    : room.x + room.w / 2;
                const cy = handle.includes("n")
                  ? room.y
                  : handle.includes("s")
                    ? room.y + room.h
                    : room.y + room.h / 2;
                return (
                  <rect
                    key={handle}
                    data-handle={handle}
                    aria-label={`Resize ${room.name.trim() || "room"} from the ${HANDLE_NAMES[handle]}`}
                    x={cx - grip / 2}
                    y={cy - grip / 2}
                    width={grip}
                    height={grip}
                    rx={handle.length === 1 ? grip / 2 : 0}
                    fill="#ffffff"
                    stroke="#0f766e"
                    strokeWidth={grip / 5}
                    style={{ cursor: HANDLE_CURSOR[handle] }}
                    onPointerDown={(event) =>
                      beginRoomDrag(event, room, handle)
                    }
                    // Reachable from the keyboard too: Tab to a grip, then
                    // the arrows move that edge 50 mm (500 mm with shift),
                    // in the room's own frame. Each press is one undo step.
                    role="button"
                    tabIndex={0}
                    aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
                    onKeyDown={(event) => {
                      const arrows: Record<string, [number, number]> = {
                        ArrowLeft: [-1, 0],
                        ArrowRight: [1, 0],
                        ArrowUp: [0, -1],
                        ArrowDown: [0, 1],
                      };
                      const dir = arrows[event.key];
                      if (!dir) return;
                      // The board's own arrow keys move the whole room.
                      event.preventDefault();
                      event.stopPropagation();
                      const step = event.shiftKey ? 0.5 : 0.05;
                      onDragStart?.();
                      onResizeRoom(
                        room.id,
                        resizeFromHandle(
                          { x: room.x, y: room.y, w: room.w, h: room.h },
                          handle,
                          dir[0] * step,
                          dir[1] * step,
                          minSideForRoom(room),
                          undefined,
                          undefined,
                          true,
                        ),
                      );
                      onDragEnd?.();
                    }}
                  />
                );
              })}
            </>
          )}
        </g>
      );
    }
    const isStretched = hasCustomPolygon(room);
    const labelPoint = isStretched
      ? polygonCentroid(room.polygon)
      : { x: room.x + room.w / 2, y: room.y + room.h / 2 };
    const ShapeTag = isStretched ? "polygon" : "rect";
    const shapeGeometry = isStretched
      ? {
          points: room.polygon.map((pt) => `${pt.x},${pt.y}`).join(" "),
          "data-stretched": "true",
        }
      : {
          x: room.x,
          y: room.y,
          width: room.w,
          height: room.h,
        };
    return (
      <g
        key={room.id}
        data-room-id={room.id}
        {...loupeLive(selected, "body")}
        data-faulty={faulty || undefined}
        data-stretched={isStretched || undefined}
        data-rotation={angle || undefined}
        // Everything about a rectangular room is drawn in its own frame.
        // Stretched polygons already carry world-space vertices.
        transform={isStretched ? undefined : frame}
      >
        <ShapeTag
          {...shapeGeometry}
          fill={FILL[room.spaceType] ?? FILL.other}
          stroke={selected ? "#0f766e" : faulty ? "#dc2626" : WALL_INK}
          strokeWidth={partitionM}
          strokeLinejoin="miter"
          strokeDasharray={faulty && !selected ? "0.2 0.12" : undefined}
          // The dark-mode outline is only for an ordinary room: a CSS
          // stroke outranks the attribute, so on every room it painted
          // over the teal selection and the red fault outline.
          className={
            selected || faulty
              ? "cursor-move"
              : "cursor-move dark:stroke-slate-200"
          }
          data-outline={selected ? "selected" : faulty ? "faulty" : undefined}
          style={{ outline: "none" }}
          onFocus={(event) => showFocus(event, room.id)}
          onBlur={hideFocus}
          onPointerDown={(event) => {
            const now = performance.now();
            const last = lastRoomPress.current;
            lastPressType.current = event.pointerType ?? "";
            const withinStreak =
              last !== null &&
              last.roomId === room.id &&
              now - last.at < TRIPLE_TAP_MS;
            const count = withinStreak ? last.count + 1 : 1;
            const finePointer =
              event.pointerType === "mouse" || event.pointerType === "pen";
            if (count >= 3 && !pressMoved.current) {
              // Triple tap/click: anchor-hold and carry the room.
              lastRoomPress.current = null;
              event.stopPropagation();
              event.preventDefault();
              beginCarry(room.id);
              carryTo(event.clientX, event.clientY);
              return;
            }
            pressMoved.current = false;
            if (
              onRotateRoom &&
              !finePointer &&
              count === 2 &&
              now - (last?.at ?? 0) < DOUBLE_TAP_MS &&
              room.id === selectedId
            ) {
              // Touch double-tap still brings the turn grip while staying open
              // to a third tap for anchor-hold carry.
              lastRoomPress.current = { roomId: room.id, at: now, count };
              setTurnGripFor((open) => (open === room.id ? null : room.id));
            } else {
              lastRoomPress.current = { roomId: room.id, at: now, count };
            }
            beginRoomDrag(event, room);
          }}
          // A drawing is still an interface: a room can be reached and
          // chosen from the keyboard, not only by pointing at it.
          role="button"
          tabIndex={0}
          aria-label={`Select ${room.name.trim() || "unnamed room"}`}
          aria-pressed={selected}
          onClick={(event) => {
            event.stopPropagation();
            if (event.detail >= 3 && !pressMoved.current && !carryRef.current) {
              lastRoomPress.current = null;
              beginCarry(room.id);
              carryTo(event.clientX, event.clientY);
              return;
            }
            onSelect(room.id);
          }}
          onDoubleClick={(event) => {
            // Double tap/click is strictly for editing walls or openings,
            // never for anchoring and moving the room. Triple tap/click
            // (or pressing M) picks the room up to carry it.
            event.stopPropagation();
            if (pressMoved.current) return;
            if (onSelectRoomWall && roomWalls.length > 0) {
              const point = toPlan(
                event.clientX,
                event.clientY,
                captureFrame(),
              );
              let nearest: RoomWall | null = null;
              let bestDist = 0.45;
              for (const rw of roomWalls) {
                if (
                  !rw.before.includes(room.id) &&
                  !rw.after.includes(room.id)
                ) {
                  continue;
                }
                const dx = rw.x2 - rw.x1;
                const dy = rw.y2 - rw.y1;
                const lenSq = dx * dx + dy * dy;
                const t =
                  lenSq > 0
                    ? Math.max(
                        0,
                        Math.min(
                          1,
                          ((point.x - rw.x1) * dx + (point.y - rw.y1) * dy) /
                            lenSq,
                        ),
                      )
                    : 0;
                const dist = Math.hypot(
                  point.x - (rw.x1 + dx * t),
                  point.y - (rw.y1 + dy * t),
                );
                if (dist <= bestDist) {
                  bestDist = dist;
                  nearest = rw;
                }
              }
              if (nearest) {
                onSelectRoomWall(nearest.key);
                return;
              }
            }
            onSelect(room.id);
            const fine =
              lastPressType.current === "mouse" ||
              lastPressType.current === "pen";
            // Touch already toggled the turn grip on the second pointerDown;
            // only toggle here for mouse/trackpad/pen so it never toggles twice.
            if (fine && onRotateRoom) {
              setTurnGripFor((open) => (open === room.id ? null : room.id));
            }
          }}
          onKeyDown={(event) => {
            if (
              (event.key === "m" || event.key === "M") &&
              !event.altKey &&
              !event.ctrlKey &&
              !event.metaKey
            ) {
              event.preventDefault();
              beginCarry(room.id);
              return;
            }
            const turn =
              event.code === "BracketRight" ||
              event.key === "]" ||
              event.key === "}"
                ? 1
                : event.code === "BracketLeft" ||
                    event.key === "[" ||
                    event.key === "{"
                  ? -1
                  : 0;
            if (
              onRotateRoom &&
              turn !== 0 &&
              !event.altKey &&
              !event.ctrlKey &&
              !event.metaKey
            ) {
              // Turning a room has to be possible without a pointer: the
              // same two steps the handle offers, on [ and ]. Not on
              // Alt + arrows: the studio already resizes the chosen room
              // with those, so one key press both widened the room and
              // turned it a degree, and a copy placed beside the turned
              // room overlapped it.
              event.preventDefault();
              const step = (event.shiftKey ? 15 : 1) * turn;
              onDragStart?.();
              onRotateRoom(room.id, roomRotationDeg(room) + step);
              onDragEnd?.();
              return;
            }
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            onSelect(room.id);
          }}
        />
        {room.spaceType === "staircase" &&
          (() => {
            const treads = stairTreads(room);
            return (
              <g
                data-stair-treads={treads.lines.length}
                className="pointer-events-none"
                stroke="#475569"
                strokeWidth={0.015}
                strokeOpacity={0.7}
              >
                {treads.lines.map((line, index) => (
                  <line key={index} {...line} />
                ))}
                {treads.divider && (
                  <line {...treads.divider} strokeWidth={0.03} />
                )}
              </g>
            );
          })()}
        {(() => {
          // Open to the air: no wall on the open sides (dashed), posts that
          // hold up the roof, a balustrade on a balcony or terrace, and a
          // porch's step down to the ground — the same as the 3D model.
          const marks = outdoorMarks(room, rooms);
          if (marks.openEdges.length === 0) return null;
          return (
            <g
              data-outdoor-marks={room.spaceType}
              data-outdoor-posts={marks.posts.length}
              data-outdoor-rails={marks.rails.length}
              data-outdoor-step={marks.step ? "yes" : "no"}
              className="pointer-events-none"
            >
              {marks.openEdges.map((line, index) => (
                <line
                  key={`edge-${index}`}
                  {...line}
                  stroke="#475569"
                  strokeWidth={0.03}
                  strokeDasharray="0.18 0.12"
                />
              ))}
              {marks.rails.map((line, index) => (
                <line
                  key={`rail-${index}`}
                  {...line}
                  stroke="#334155"
                  strokeWidth={0.04}
                />
              ))}
              {marks.step && (
                <g data-porch-step="">
                  <rect
                    x={marks.step.x}
                    y={marks.step.y}
                    width={marks.step.w}
                    height={marks.step.h}
                    fill="rgba(148,163,184,0.25)"
                    stroke="#475569"
                    strokeWidth={0.02}
                  />
                </g>
              )}
              {marks.posts.map((post, index) => (
                <rect
                  key={`post-${index}`}
                  data-outdoor-post=""
                  x={post.x}
                  y={post.y}
                  width={post.size}
                  height={post.size}
                  className="fill-slate-700 dark:fill-slate-300"
                />
              ))}
            </g>
          );
        })()}
        <text
          x={labelPoint.x}
          y={labelPoint.y - 0.15}
          textAnchor="middle"
          fontSize={Math.min(0.34, Math.max(0.2, Math.min(room.w, room.h) / 6))}
          className="pointer-events-none fill-slate-800 dark:fill-slate-100"
          style={{ fontWeight: 600 }}
        >
          {room.name}
        </text>
        <text
          data-room-size={showSize ? "full" : "area"}
          x={labelPoint.x}
          y={labelPoint.y + 0.45}
          textAnchor="middle"
          fontSize={Math.min(
            0.28,
            Math.max(0.16, Math.min(room.w, room.h) / 7),
          )}
          className="pointer-events-none fill-slate-500 dark:fill-slate-400"
        >
          {!showSize
            ? // A clean board: the name and the floor area, nothing
              // else. The sizes come back on the chosen room, or for
              // the whole board with the Room sizes switch.
              formatArea(roomArea(room))
            : formatLength === metres
              ? `${room.w.toFixed(2)} × ${room.h.toFixed(2)} · ${roomArea(room).toFixed(1)} m²`
              : // Feet run longer: the unit once, and the area on its own
                // line, so the label stays inside a normal room.
                `${stripUnit(formatLength(room.w))} × ${formatLength(room.h)}`}
        </text>
        {showSize && formatLength !== metres && (
          <text
            x={labelPoint.x}
            y={labelPoint.y + 0.85}
            textAnchor="middle"
            fontSize={Math.min(
              0.28,
              Math.max(0.16, Math.min(room.w, room.h) / 7),
            )}
            className="pointer-events-none fill-slate-500 dark:fill-slate-400"
          >
            {formatArea(roomArea(room))}
          </text>
        )}
      </g>
    );
  };

  return (
    // A column so that, on a touch screen, the board's toolbar can take its own
    // row above the drawing (see the toolbar below); with a mouse the drawing
    // alone fills the column and the toolbar floats in the corner.
    <div className="relative flex h-full min-h-0 w-full flex-1 flex-col">
      <svg
        ref={svgRef}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        data-zoom={zoom}
        data-grid-minor-step={gridPattern.minorStepM}
        data-grid-major-step={gridPattern.majorStepM}
        // role="group", not "img": the board holds focusable rooms and grips,
        // and an img role makes every descendant presentational, which hid the
        // whole keyboard editing surface from a screen reader.
        role="group"
        aria-label={`Draft of ${preset.name}, ${measures.rooms} rooms, ${formatArea(measures.floorAreaM2)}`}
        className="h-full min-h-0 w-full flex-1 touch-none select-none"
        data-pinching={pinching || undefined}
        data-carrying={carry ? carry.roomId : undefined}
        style={carry ? { cursor: "move" } : undefined}
        onClickCapture={(event) => {
          if (!swallowClick.current) return;
          swallowClick.current = false;
          event.stopPropagation();
        }}
        onPointerDownCapture={onPointerDownCapture}
        onPointerMove={onPointerMove}
        onPointerLeave={onCursor ? () => onCursor(null) : undefined}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={(event) => {
          if (
            activePointerId.current !== null &&
            event.pointerId !== activePointerId.current
          ) {
            return;
          }
          endDrag();
        }}
        // Only the empty board clears the selection. A click that landed on a
        // room or an opening bubbles up to here after it has selected something,
        // and clearing on every click meant a room could never stay chosen: the
        // drawer closed the moment it opened.
        onClick={(event) => {
          const afterItemPress = pressEndedOnItem.current;
          pressEndedOnItem.current = false;
          if (afterItemPress) {
            if (event.target === event.currentTarget) {
              forwardToPressedItem(event.nativeEvent);
            }
            return;
          }
          if (event.target === event.currentTarget) onSelect(null);
        }}
        onDoubleClick={(event) => {
          if (event.target !== event.currentTarget) return;
          forwardToPressedItem(event.nativeEvent);
        }}
      >
        <defs>
          <pattern
            id="preset-grid"
            width={gridPattern.minorStepM}
            height={gridPattern.minorStepM}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${gridPattern.minorStepM} 0 L ${gridPattern.minorStepM} ${gridPattern.minorStepM} L 0 ${gridPattern.minorStepM}`}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="0.012"
            />
          </pattern>
          <pattern
            id="preset-grid-major"
            width={gridPattern.majorStepM}
            height={gridPattern.majorStepM}
            patternUnits="userSpaceOnUse"
          >
            <rect
              width={gridPattern.majorStepM}
              height={gridPattern.majorStepM}
              fill="url(#preset-grid)"
            />
            <path
              d={`M ${gridPattern.majorStepM} 0 L ${gridPattern.majorStepM} ${gridPattern.majorStepM} L 0 ${gridPattern.majorStepM}`}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.34"
              strokeWidth="0.02"
            />
          </pattern>
        </defs>

        <g id={boardContentId}>
          <rect
            x={gridRect.x}
            y={gridRect.y}
            width={gridRect.w}
            height={gridRect.h}
            data-board-graph="full"
            fill="url(#preset-grid-major)"
            className={
              zoom > MIN_ZOOM ? "cursor-grab text-slate-500" : "text-slate-500"
            }
            // Once zoomed, dragging the empty grid moves the view.
            onPointerDown={beginPan}
            // Clicking the empty grid is how a draughtsman deselects.
            onClick={(event) => {
              event.stopPropagation();
              onSelect(null);
            }}
          />

          {/* The floor below, traced and not editable. */}
          {roomsBelow.length > 0 && (
            <g
              data-floor-below={floor}
              aria-hidden
              className="pointer-events-none"
            >
              {roomsBelow.map((room) => (
                <rect
                  key={room.id}
                  data-ghost-room={room.id}
                  x={room.x}
                  y={room.y}
                  width={room.w}
                  height={room.h}
                  fill="none"
                  stroke="#64748b"
                  strokeOpacity={0.45}
                  strokeWidth={0.03}
                  strokeDasharray="0.15 0.1"
                />
              ))}
            </g>
          )}

          {/* Rooms. Filled by use, outlined as walls. */}
          {roomsInOrder.map((room) => roomLayer(room, "body"))}

          {/* The outline, drawn over the rooms, with a grab handle per segment. */}
          {outline.outer.length > 0 && (
            <polygon
              points={outline.outer
                .map((point) => `${point.x},${point.y}`)
                .join(" ")}
              fill="none"
              stroke="#0f172a"
              strokeWidth={exteriorM}
              strokeLinejoin="miter"
              className="pointer-events-none dark:stroke-slate-50"
            />
          )}
          {(outline.islands ?? []).map((ring, index) => (
            <polygon
              key={`island-${index}`}
              data-testid="plan-outline-island"
              points={ring.map((point) => `${point.x},${point.y}`).join(" ")}
              fill="none"
              stroke="#0f172a"
              strokeWidth={exteriorM}
              strokeLinejoin="miter"
              className="pointer-events-none dark:stroke-slate-50"
            />
          ))}

          {/* Doors and windows, over every wall. */}
          <g data-opening-layer>
            {roomsInOrder.map((room) => roomLayer(room, "openings"))}
          </g>

          {/* The chosen room's grips, over everything they sit on. */}
          {roomsInOrder.map((room) => roomLayer(room, "handles"))}

          {/* The arrow pad round a tapped door or window. */}
          {renderOpeningPad()}

          {/*
          The walls between rooms, as things to take hold of. Only the stretches
          clear of doors are live, so a door in the wall is still the door's to
          drag, and a selected room keeps its own grips.
        */}
          {onSelectRoomWall &&
            roomWalls.length > 0 &&
            !drawingWall &&
            !stretchingRoom && (
              <g data-room-wall-layer>
                {roomWalls.map((wall) => {
                  const chosen = wall.key === selectedRoomWallKey;
                  const ownRoomChosen =
                    selectedId !== null &&
                    (wall.before.includes(selectedId) ||
                      wall.after.includes(selectedId));
                  if (ownRoomChosen && !chosen) return null;
                  const vertical = wall.axis === "vertical";
                  // The wall's ends are world points, so a turned wall is drawn on
                  // the line it actually runs along.
                  const along = wall.to - wall.from;
                  const pointAt = (at: number) => {
                    const t = along > 0 ? (at - wall.from) / along : 0;
                    return {
                      x: wall.x1 + (wall.x2 - wall.x1) * t,
                      y: wall.y1 + (wall.y2 - wall.y1) * t,
                    };
                  };
                  const line = (from: number, to: number) => {
                    const a = pointAt(from);
                    const b = pointAt(to);
                    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
                  };
                  const spans = roomWallFreeSpansWorld(preset, wall);
                  return (
                    <g
                      key={wall.key}
                      data-room-wall-key={wall.key}
                      data-room-wall-selected={chosen || undefined}
                    >
                      {chosen && (
                        <line
                          {...line(wall.from, wall.to)}
                          stroke="#0f766e"
                          strokeOpacity={0.55}
                          strokeWidth={
                            (preset.walls?.internalThicknessMm ?? 150) / 1000
                          }
                          pointerEvents="none"
                        />
                      )}
                      {spans.map((span) => (
                        <line
                          key={`${span.x1}-${span.y1}-${span.x2}-${span.y2}`}
                          data-room-wall-hit
                          {...span}
                          stroke="transparent"
                          strokeWidth={0.16}
                          style={{
                            cursor: vertical ? "ew-resize" : "ns-resize",
                          }}
                          onPointerDown={(event) =>
                            beginRoomWallDrag(event, wall)
                          }
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelectRoomWall?.(wall.key);
                          }}
                          onDoubleClick={(event) => {
                            event.stopPropagation();
                            onSelectRoomWall?.(wall.key);
                          }}
                        />
                      ))}
                    </g>
                  );
                })}
              </g>
            )}

          {/* Walls drawn by hand, over the rooms: a screen, a nib, a store. */}
          {walls.length > 0 && (
            <g data-wall-layer>
              {walls.map((wall) => {
                // A stretch along a room wall or an earlier wall is that wall:
                // drawn once, so the two read as one wall, unless this one is
                // chosen and shows its whole length.
                const ownSpans = partitionOwnSpans(
                  wall,
                  sharedWallSpans.get(wall.id),
                );
                const thickness = wallThicknessM(preset, wall);
                const length = wallLengthM(wall);
                const ux = (wall.x2 - wall.x1) / (length || 1);
                const uy = (wall.y2 - wall.y1) / (length || 1);
                const at = (metres: number) => ({
                  x: wall.x1 + ux * metres,
                  y: wall.y1 + uy * metres,
                });
                const chosen = wall.id === selectedWallId;
                const curved = wallArc(wall) !== null;
                const openings = wall.openings ?? [];
                return (
                  <g
                    key={wall.id}
                    data-wall-id={wall.id}
                    data-wall-selected={chosen || undefined}
                  >
                    {/* The hit area is a finger wide whatever the wall is. */}
                    {curved ? (
                      <path
                        d={wallPathD(wall)}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={Math.max(thickness, 0.22)}
                        style={{ cursor: "move" }}
                        onPointerDown={(event) => beginWallDrag(event, wall)}
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectWall?.(wall.id);
                        }}
                        onDoubleClick={(event) => {
                          event.stopPropagation();
                          onSelectWall?.(wall.id);
                        }}
                      />
                    ) : (
                      <line
                        x1={wall.x1}
                        y1={wall.y1}
                        x2={wall.x2}
                        y2={wall.y2}
                        stroke="transparent"
                        strokeWidth={Math.max(thickness, 0.22)}
                        strokeLinecap="butt"
                        style={{ cursor: "move" }}
                        onPointerDown={(event) => beginWallDrag(event, wall)}
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectWall?.(wall.id);
                        }}
                        onDoubleClick={(event) => {
                          event.stopPropagation();
                          onSelectWall?.(wall.id);
                        }}
                      />
                    )}
                    {/* A curved piece is drawn as its true arc. */}
                    {curved && (
                      <path
                        data-wall-run
                        data-wall-arc
                        d={wallPathD(wall)}
                        fill="none"
                        stroke={chosen ? "#0f766e" : "#334155"}
                        strokeWidth={thickness}
                        strokeLinecap="butt"
                      />
                    )}
                    {!curved &&
                      (chosen
                        ? ([[0, length]] as [number, number][])
                        : ownSpans.length > 0
                          ? ownSpans
                          : ([[0, length]] as [number, number][])
                      ).map(([lo, hi]) => {
                        const a = at(lo);
                        const b = at(hi);
                        const sharedOnly = !chosen && ownSpans.length === 0;
                        return (
                          <line
                            key={`${lo}-${hi}`}
                            data-wall-run={sharedOnly ? "shared" : true}
                            x1={a.x}
                            y1={a.y}
                            x2={b.x}
                            y2={b.y}
                            stroke={
                              chosen
                                ? "#0f766e"
                                : sharedOnly
                                  ? "#475569"
                                  : "#334155"
                            }
                            strokeOpacity={sharedOnly ? 0.6 : undefined}
                            strokeDasharray={
                              sharedOnly ? "0.18 0.1" : undefined
                            }
                            strokeWidth={
                              sharedOnly
                                ? Math.max(0.04, thickness * 0.55)
                                : thickness
                            }
                            strokeLinecap="butt"
                          />
                        );
                      })}
                    {/* Openings are cut out of the wall, not laid on top of it. */}
                    {openings.map((opening) => {
                      const from = opening.offsetMm / 1000;
                      const width = opening.widthMm / 1000;
                      const a = at(from);
                      const b = at(from + width);
                      const nx = -uy;
                      const ny = ux;
                      return (
                        <g
                          key={opening.id}
                          data-wall-opening-id={opening.id}
                          data-wall-opening-kind={opening.category}
                          data-wall-opening-selected={
                            opening.id === selectedWallOpeningId || undefined
                          }
                          role={onSelectWallOpening ? "button" : undefined}
                          tabIndex={onSelectWallOpening ? 0 : undefined}
                          aria-label={
                            onSelectWallOpening
                              ? `${
                                  opening.category === "window"
                                    ? "Window"
                                    : opening.category === "opening"
                                      ? "Opening"
                                      : "Door"
                                } in wall, ${formatLength(opening.widthMm / 1000)} wide`
                              : undefined
                          }
                          style={
                            onSelectWallOpening
                              ? { cursor: "grab", outline: "none" }
                              : undefined
                          }
                          onPointerDown={(event) => {
                            if (!onSelectWallOpening) return;
                            beginWallOpeningDrag(event, wall, opening);
                          }}
                          onClick={(event) => {
                            if (onSelectWallOpening) event.stopPropagation();
                          }}
                          onDoubleClick={(event) => {
                            if (!onSelectWallOpening) return;
                            event.stopPropagation();
                            onSelectWallOpening(wall.id, opening.id);
                          }}
                          onKeyDown={(event) => {
                            if (!onSelectWallOpening) return;
                            const arrow = ARROW_DIRECTION[event.key];
                            if (arrow && onPlaceWallOpening) {
                              event.preventDefault();
                              event.stopPropagation();
                              const sign = wallSignForDirection(wall, arrow);
                              if (sign === null) return;
                              const offset = nudgeWallOpening(
                                wall,
                                opening.id,
                                sign,
                                event.shiftKey
                                  ? NUDGE_STEP_MM * 10
                                  : NUDGE_STEP_MM,
                              );
                              if (offset !== null) {
                                onPlaceWallOpening(wall.id, opening.id, offset);
                              }
                              return;
                            }
                            if (event.key !== "Enter" && event.key !== " ") {
                              return;
                            }
                            event.preventDefault();
                            onSelectWallOpening(wall.id, opening.id);
                          }}
                        >
                          {/* A finger-wide target over the gap in the wall. */}
                          {onSelectWallOpening && (
                            <line
                              data-wall-opening-hit
                              x1={a.x}
                              y1={a.y}
                              x2={b.x}
                              y2={b.y}
                              stroke="transparent"
                              strokeWidth={Math.max(thickness, 0.3)}
                              strokeLinecap="butt"
                            />
                          )}
                          <line
                            x1={a.x}
                            y1={a.y}
                            x2={b.x}
                            y2={b.y}
                            stroke="#ffffff"
                            strokeWidth={thickness + 0.012}
                            strokeLinecap="butt"
                            className="dark:stroke-slate-950"
                          />
                          {opening.category === "window" ? (
                            <>
                              <line
                                data-opening-glass
                                x1={a.x}
                                y1={a.y}
                                x2={b.x}
                                y2={b.y}
                                stroke={WINDOW_GLASS}
                                strokeWidth={thickness * GLASS_BAND_SHARE}
                                strokeLinecap="butt"
                              />
                              <line
                                x1={
                                  a.x + nx * thickness * WALL_WINDOW_LINE_SHARE
                                }
                                y1={
                                  a.y + ny * thickness * WALL_WINDOW_LINE_SHARE
                                }
                                x2={
                                  b.x + nx * thickness * WALL_WINDOW_LINE_SHARE
                                }
                                y2={
                                  b.y + ny * thickness * WALL_WINDOW_LINE_SHARE
                                }
                                stroke={WINDOW_INK}
                                strokeWidth={0.018}
                              />
                              <line
                                x1={
                                  a.x - nx * thickness * WALL_WINDOW_LINE_SHARE
                                }
                                y1={
                                  a.y - ny * thickness * WALL_WINDOW_LINE_SHARE
                                }
                                x2={
                                  b.x - nx * thickness * WALL_WINDOW_LINE_SHARE
                                }
                                y2={
                                  b.y - ny * thickness * WALL_WINDOW_LINE_SHARE
                                }
                                stroke={WINDOW_INK}
                                strokeWidth={0.018}
                              />
                            </>
                          ) : opening.category === "opening" ? (
                            <>
                              <line
                                x1={a.x}
                                y1={a.y}
                                x2={a.x + nx * thickness * 0.5}
                                y2={a.y + ny * thickness * 0.5}
                                stroke={OPENING_INK}
                                strokeWidth={0.018}
                              />
                              <line
                                x1={b.x}
                                y1={b.y}
                                x2={b.x + nx * thickness * 0.5}
                                y2={b.y + ny * thickness * 0.5}
                                stroke={OPENING_INK}
                                strokeWidth={0.018}
                              />
                            </>
                          ) : (
                            <>
                              {/* A door: the leaf on its hinge, and the arc it sweeps. */}
                              {(() => {
                                const hingeAtStart = opening.hinge !== "end";
                                const hinge = hingeAtStart ? a : b;
                                const swingOut = opening.swing === "out";
                                const side = swingOut ? -1 : 1;
                                const leafX =
                                  hinge.x + nx * thickness * 0.5 * side;
                                const leafY =
                                  hinge.y + ny * thickness * 0.5 * side;
                                const tip = {
                                  x: leafX + (hingeAtStart ? ux : -ux) * width,
                                  y: leafY + (hingeAtStart ? uy : -uy) * width,
                                };
                                const far = hingeAtStart ? b : a;
                                return (
                                  <>
                                    <line
                                      x1={leafX}
                                      y1={leafY}
                                      x2={tip.x}
                                      y2={tip.y}
                                      stroke={DOOR_INK}
                                      strokeWidth={0.022}
                                    />
                                    <path
                                      d={`M ${tip.x} ${tip.y} A ${width} ${width} 0 0 ${
                                        (hingeAtStart ? 1 : 0) ^
                                        (swingOut ? 1 : 0)
                                          ? 0
                                          : 1
                                      } ${far.x + nx * thickness * 0.5 * side} ${far.y + ny * thickness * 0.5 * side}`}
                                      fill="none"
                                      stroke={DOOR_INK}
                                      strokeWidth={0.012}
                                      strokeDasharray="0.06 0.04"
                                    />
                                  </>
                                );
                              })()}
                            </>
                          )}
                        </g>
                      );
                    })}
                    {chosen && (
                      <>
                        {/* The two ends, held to change the wall's position. */}
                        {(
                          [
                            ["start", wall.x1, wall.y1],
                            ["end", wall.x2, wall.y2],
                          ] as const
                        ).map(([end, x, y]) => (
                          <circle
                            key={end}
                            data-wall-end={end}
                            cx={x}
                            cy={y}
                            r={grip / 2}
                            fill="#ffffff"
                            stroke="#0f766e"
                            strokeWidth={grip / 5}
                            style={{ cursor: "crosshair" }}
                            onPointerDown={(event) =>
                              beginWallEndDrag(event, wall, end)
                            }
                          />
                        ))}
                      </>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* The arrow pad on a door or window in a freestanding wall. */}
          {renderWallOpeningPad()}

          {/* Furniture, over the rooms: layout only. */}
          {furniture.length > 0 && (
            <g data-furniture-layer>
              {furniture.map((item) => {
                const chosen = item.id === selectedFurnitureId;
                const turn = furnitureRotation(item);
                const name = furnitureName(
                  item,
                  marketCode ?? preset.marketCode,
                );
                return (
                  <g
                    key={item.id}
                    data-furniture-id={item.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={chosen}
                    aria-label={`${name}, ${formatLength(item.w)} by ${formatLength(item.h)}${turn ? `, turned ${turn}°` : ""}`}
                    transform={`translate(${item.x + item.w / 2} ${item.y + item.h / 2})${turn ? ` rotate(${turn})` : ""}`}
                    style={{
                      outline: "none",
                      cursor: onMoveFurniture ? "move" : "pointer",
                    }}
                    onPointerDown={(event) => beginFurnitureDrag(event, item)}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectFurniture?.(item.id);
                    }}
                    onKeyDown={(event) => {
                      const step = event.shiftKey ? 0.5 : 0.05;
                      const moves: Record<string, [number, number]> = {
                        ArrowLeft: [-step, 0],
                        ArrowRight: [step, 0],
                        ArrowUp: [0, -step],
                        ArrowDown: [0, step],
                      };
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        onSelectFurniture?.(item.id);
                      } else if (moves[event.key] && onNudgeFurniture) {
                        event.preventDefault();
                        event.stopPropagation();
                        onNudgeFurniture(item.id, ...moves[event.key]);
                      } else if (
                        (event.key === "r" || event.key === "R") &&
                        onRotateFurniture
                      ) {
                        event.preventDefault();
                        event.stopPropagation();
                        onRotateFurniture(item.id);
                      } else if (
                        (event.key === "Delete" || event.key === "Backspace") &&
                        onRemoveFurniture
                      ) {
                        event.preventDefault();
                        event.stopPropagation();
                        onRemoveFurniture(item.id);
                      }
                    }}
                  >
                    <title>{name}</title>
                    <rect
                      x={-item.w / 2}
                      y={-item.h / 2}
                      width={item.w}
                      height={item.h}
                      rx={Math.min(0.03, item.w / 6)}
                      fill="#ffffff"
                      fillOpacity={0.75}
                      stroke={chosen ? "#b45309" : "#475569"}
                      strokeWidth={chosen ? perPixel * 2.5 : perPixel * 1.2}
                      className="dark:fill-slate-900"
                    />
                    <g
                      fill="none"
                      stroke={chosen ? "#b45309" : "#64748b"}
                      strokeWidth={perPixel}
                      transform={`translate(${-item.w / 2} ${-item.h / 2})`}
                      className="pointer-events-none"
                    >
                      {furnitureSymbol(item).map((shape, index) =>
                        shape.type === "line" ? (
                          <line
                            key={index}
                            x1={shape.x1}
                            y1={shape.y1}
                            x2={shape.x2}
                            y2={shape.y2}
                          />
                        ) : shape.type === "rect" ? (
                          <rect
                            key={index}
                            x={shape.x}
                            y={shape.y}
                            width={shape.w}
                            height={shape.h}
                            rx={shape.rx}
                          />
                        ) : (
                          <ellipse
                            key={index}
                            cx={shape.cx}
                            cy={shape.cy}
                            rx={shape.rx}
                            ry={shape.ry}
                          />
                        ),
                      )}
                    </g>
                  </g>
                );
              })}
            </g>
          )}

          {/* What the magnet is holding: a dashed line where an edge or centre
            has been made to agree with a neighbour, and a tick through the wall
            where a dragged opening has landed on a place. Drawn over the rooms
            and under nothing, so it reads as a guide rather than as geometry. */}
          {(guides.length > 0 || openingHold) && (
            <g className="pointer-events-none" data-magnet-guides>
              {guides.map((guide) => (
                <line
                  key={`${guide.axis}:${guide.at}`}
                  x1={guide.axis === "x" ? guide.at : guide.from}
                  y1={guide.axis === "x" ? guide.from : guide.at}
                  x2={guide.axis === "x" ? guide.at : guide.to}
                  y2={guide.axis === "x" ? guide.to : guide.at}
                  stroke="#f59e0b"
                  strokeWidth={perPixel * 1.5}
                  strokeDasharray={`${perPixel * 6} ${perPixel * 4}`}
                />
              ))}
              {openingHold
                ? (() => {
                    const room = rooms.find(
                      (entry) => entry.id === openingHold.roomId,
                    );
                    if (!room) return null;
                    const along = openingHold.atMm / 1000;
                    const horizontal =
                      openingHold.wall === "north" ||
                      openingHold.wall === "south";
                    return (
                      <line
                        data-opening-hold
                        x1={horizontal ? room.x + along : room.x}
                        y1={horizontal ? room.y : room.y + along}
                        x2={horizontal ? room.x + along : room.x + room.w}
                        y2={horizontal ? room.y + room.h : room.y + along}
                        stroke="#f59e0b"
                        strokeWidth={perPixel * 1.5}
                        strokeDasharray={`${perPixel * 6} ${perPixel * 4}`}
                      />
                    );
                  })()
                : null}
            </g>
          )}

          {outline.segments.map((segment) => {
            const midX = (segment.from.x + segment.to.x) / 2;
            const midY = (segment.from.y + segment.to.y) / 2;
            // The handle steps along its wall, clear of the selected room's
            // grips, so a grip is never hidden under it; on a wall too short for
            // that, the room's own edge grip does the same job.
            const handleAt = placeSegmentHandle(
              segment,
              keepClear,
              handleRadius + grip / 2,
            );
            // The length is written outside the wall, clear of the handle.
            const side = outwardSide(segment, rooms);
            const labelGap = dotRadius + perPixel * 6;
            return (
              // Keyed by its place in the outline, not by where it is: a key
              // made of coordinates changed on every step of a drag, so React
              // threw away and rebuilt every wall's handle and label each time.
              <g key={segment.index}>
                {segment.index === selectedSegmentIndex && (
                  <line
                    data-segment-selected={segment.index}
                    x1={segment.from.x}
                    y1={segment.from.y}
                    x2={segment.to.x}
                    y2={segment.to.y}
                    stroke="#f59e0b"
                    strokeWidth={perPixel * 5}
                    strokeLinecap="round"
                    strokeOpacity={0.85}
                    className="pointer-events-none"
                  />
                )}
                {handleAt && (
                  <>
                    <circle
                      cx={handleAt.x}
                      cy={handleAt.y}
                      r={dotRadius}
                      fill="#0f766e"
                      fillOpacity={0.9}
                      className="pointer-events-none"
                    />
                    {/* The target is a finger wide; the dot stays small. */}
                    <circle
                      data-segment-handle={segment.index}
                      cx={handleAt.x}
                      cy={handleAt.y}
                      r={handleRadius}
                      fill="transparent"
                      className={
                        segment.axis === "vertical"
                          ? "cursor-ew-resize"
                          : "cursor-ns-resize"
                      }
                      onPointerDown={(event) =>
                        beginSegmentDrag(event, segment)
                      }
                    />
                  </>
                )}
                {measurements === "full" && (
                  <text
                    data-segment-label={segment.index}
                    x={
                      segment.axis === "vertical"
                        ? segment.at + side * labelGap
                        : midX
                    }
                    y={
                      segment.axis === "vertical"
                        ? midY + 0.1
                        : segment.at +
                          side * labelGap +
                          (side > 0 ? 0.24 : -0.04)
                    }
                    textAnchor={
                      segment.axis === "vertical"
                        ? side > 0
                          ? "start"
                          : "end"
                        : "middle"
                    }
                    fontSize={0.3}
                    className="pointer-events-none fill-slate-600 dark:fill-slate-300"
                  >
                    {formatLength(segment.lengthM)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Keyboard focus, drawn in screen-sized strokes. */}
          {focusRing &&
            (() => {
              const room = rooms.find((entry) => entry.id === focusRing.roomId);
              if (!room) return null;
              const pad = perPixel * 4;
              const opening = focusRing.openingId
                ? room.openings?.find(
                    (entry) => entry.id === focusRing.openingId,
                  )
                : undefined;
              const box = opening
                ? (() => {
                    const line = openingLine(room, opening);
                    return {
                      x: Math.min(line.x1, line.x2) - pad * 2,
                      y: Math.min(line.y1, line.y2) - pad * 2,
                      w: Math.abs(line.x2 - line.x1) + pad * 4,
                      h: Math.abs(line.y2 - line.y1) + pad * 4,
                    };
                  })()
                : {
                    x: room.x - pad,
                    y: room.y - pad,
                    w: room.w + pad * 2,
                    h: room.h + pad * 2,
                  };
              // Drawn in the room's own frame, like the room and its openings,
              // so the ring sits on a turned room instead of a square box
              // around where it would be unturned.
              const angle = roomRotationDeg(room);
              const centre = roomCentre(room);
              return (
                <rect
                  data-focus-ring={focusRing.openingId ?? focusRing.roomId}
                  transform={
                    angle
                      ? `rotate(${angle} ${centre.x} ${centre.y})`
                      : undefined
                  }
                  x={box.x}
                  y={box.y}
                  width={box.w}
                  height={box.h}
                  fill="none"
                  stroke="#7c3aed"
                  strokeWidth={perPixel * 2.5}
                  strokeDasharray={`${perPixel * 6} ${perPixel * 4}`}
                  className="pointer-events-none"
                />
              );
            })()}

          {/* Overall dimensions: none on an empty floor, where every line
            would read 0. */}
          {rooms.length > 0 &&
            (() => {
              const roomBox = computeDrawingBounds(rooms) ?? {
                minX: 0,
                minY: 0,
                maxX: measures.widthM,
                maxY: measures.depthM,
              };
              const dimMidX = (roomBox.minX + roomBox.maxX) / 2;
              const dimMidY = (roomBox.minY + roomBox.maxY) / 2;
              return (
                <g
                  className="fill-slate-700 dark:fill-slate-200"
                  fontSize={0.34}
                >
                  <line
                    x1={roomBox.minX}
                    y1={roomBox.minY - 1.1}
                    x2={roomBox.maxX}
                    y2={roomBox.minY - 1.1}
                    stroke="currentColor"
                    strokeWidth={0.03}
                    className="text-slate-500"
                    markerStart="url(#dim-tick)"
                    markerEnd="url(#dim-tick)"
                  />
                  <text x={dimMidX} y={roomBox.minY - 1.4} textAnchor="middle">
                    {formatLength(measures.widthM)}
                  </text>
                  <line
                    x1={roomBox.minX - 1.1}
                    y1={roomBox.minY}
                    x2={roomBox.minX - 1.1}
                    y2={roomBox.maxY}
                    stroke="currentColor"
                    strokeWidth={0.03}
                    className="text-slate-500"
                  />
                  <text
                    x={roomBox.minX - 1.5}
                    y={dimMidY}
                    textAnchor="middle"
                    transform={`rotate(-90 ${roomBox.minX - 1.5} ${dimMidY})`}
                  >
                    {formatLength(measures.depthM)}
                  </text>
                  <text
                    x={roomBox.minX}
                    y={roomBox.maxY + 1.2}
                    fontSize={0.3}
                    className="fill-slate-500"
                  >
                    {formatArea(measures.floorAreaM2)} floor ·{" "}
                    {formatLength(measures.externalWallM)} external wall ·{" "}
                    {formatLength(measures.internalWallM)} partitions
                  </text>
                </g>
              );
            })()}
          {/* The stretch being reshaped: its cut points, the stretch between
            them, and the walls it will become, dashed, before anything
            changes. */}
          {(() => {
            if (!wallSection) return null;
            const wall = walls.find((entry) => entry.id === wallSection.wallId);
            if (!wall) return null;
            const thickness = wallThicknessM(preset, wall);
            const cuts = [wallSection.fromMm, wallSection.toMm];
            const a =
              wallSection.fromMm !== null
                ? pointOnWall(wall, wallSection.fromMm)
                : null;
            const b =
              wallSection.toMm !== null
                ? pointOnWall(wall, wallSection.toMm)
                : null;
            return (
              <g pointerEvents="none" data-wall-section={wall.id}>
                {a && b && (
                  <line
                    data-wall-section-stretch
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="#f59e0b"
                    strokeOpacity={0.55}
                    strokeWidth={thickness + 0.08}
                  />
                )}
                {(wallSection.preview ?? []).map((piece, index) => (
                  <path
                    key={index}
                    data-wall-section-preview
                    d={wallPathD(piece)}
                    fill="none"
                    stroke="#0f766e"
                    strokeOpacity={0.75}
                    strokeWidth={thickness}
                    strokeDasharray="0.12 0.08"
                    strokeLinecap="round"
                  />
                ))}
                {[a, b].map((point, index) =>
                  point ? (
                    <g
                      key={index}
                      data-wall-section-cut={index === 0 ? "from" : "to"}
                    >
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={0.16}
                        fill="#ffffff"
                        stroke="#b45309"
                        strokeWidth={0.04}
                      />
                      <text
                        x={point.x}
                        y={point.y + 0.075}
                        fontSize={0.2}
                        fontWeight={700}
                        textAnchor="middle"
                        fill="#b45309"
                      >
                        {index === 0 ? "A" : "B"}
                      </text>
                      <text
                        x={point.x}
                        y={point.y - 0.26}
                        fontSize={0.22}
                        textAnchor="middle"
                        className="fill-amber-800"
                      >
                        {formatLength((cuts[index] ?? 0) / 1000)}
                      </text>
                    </g>
                  ) : null,
                )}
              </g>
            );
          })()}
          {openingTarget && (
            <g pointerEvents="none" data-opening-target>
              <circle
                cx={openingTarget.x}
                cy={openingTarget.y}
                r={0.2}
                fill="rgba(14,165,233,0.18)"
                stroke="#0284c7"
                strokeWidth={0.04}
              />
              <circle
                cx={openingTarget.x}
                cy={openingTarget.y}
                r={0.05}
                fill="#0284c7"
              />
            </g>
          )}
          {/* Wall point mode: a sheet over everything, so a press anywhere
            near a wall picks the point on it, never the room under it. */}
          {wallPick && onPickWallPoint && (
            <g data-wall-pick-layer={wallPick}>
              <rect
                data-testid="wall-pick-surface"
                x={gridRect.x}
                y={gridRect.y}
                width={gridRect.w}
                height={gridRect.h}
                fill="transparent"
                style={{ cursor: "crosshair", touchAction: "none" }}
                onPointerDown={beginWallPick}
                onPointerMove={hoverWallPick}
                onPointerLeave={(event) => {
                  if (event.pointerType === "mouse" && !drag) showPick(null);
                }}
                onClick={(event) => event.stopPropagation()}
              />
              {pickHover && (
                <g pointerEvents="none" data-wall-pick-hover={pickHover.kind}>
                  <circle
                    cx={pickHover.point.x}
                    cy={pickHover.point.y}
                    r={0.14}
                    fill="none"
                    stroke={wallPick === "section" ? "#b45309" : "#0284c7"}
                    strokeWidth={0.035}
                  />
                  <line
                    x1={pickHover.point.x - 0.22}
                    y1={pickHover.point.y}
                    x2={pickHover.point.x + 0.22}
                    y2={pickHover.point.y}
                    stroke={wallPick === "section" ? "#b45309" : "#0284c7"}
                    strokeWidth={0.02}
                  />
                  <line
                    x1={pickHover.point.x}
                    y1={pickHover.point.y - 0.22}
                    x2={pickHover.point.x}
                    y2={pickHover.point.y + 0.22}
                    stroke={wallPick === "section" ? "#b45309" : "#0284c7"}
                    strokeWidth={0.02}
                  />
                  <text
                    data-wall-pick-label
                    x={pickHover.point.x}
                    y={pickHover.point.y - 0.3}
                    fontSize={0.24}
                    textAnchor="middle"
                    className={
                      wallPick === "section" ? "fill-amber-800" : "fill-sky-800"
                    }
                  >
                    {formatLength(pickHover.offsetMm / 1000)} ·{" "}
                    {formatLength(
                      Math.max(0, pickHover.wallLengthMm - pickHover.offsetMm) /
                        1000,
                    )}
                  </text>
                </g>
              )}
            </g>
          )}
          {/* Draw mode lays a sheet over everything, so a wall can start inside
            a room as easily as on the empty grid. */}
          {stretchingRoom && onStretchRoom && selectedId && (
            <g data-stretch-layer>
              <rect
                data-testid="stretch-surface"
                x={gridRect.x}
                y={gridRect.y}
                width={gridRect.w}
                height={gridRect.h}
                fill="transparent"
                style={{ cursor: "crosshair" }}
                onPointerDown={beginStretchPointer}
                onClick={(event) => event.stopPropagation()}
              />
              {stretchDraft &&
                (() => {
                  const target = rooms.find((room) => room.id === selectedId);
                  if (!target) return null;
                  const targetRing = roomCorners(target);
                  const patch = buildStretchPatch(
                    targetRing,
                    stretchDraft.from,
                    stretchDraft.to,
                    stretchMode,
                  );
                  const dir = stretchDirectionLabel(
                    stretchDraft.from,
                    stretchDraft.to,
                  );
                  const spanX = Math.abs(
                    stretchDraft.to.x - stretchDraft.from.x,
                  );
                  const spanY = Math.abs(
                    stretchDraft.to.y - stretchDraft.from.y,
                  );
                  const midX = (stretchDraft.from.x + stretchDraft.to.x) / 2;
                  const midY = (stretchDraft.from.y + stretchDraft.to.y) / 2;
                  return (
                    <g pointerEvents="none" data-stretch-preview>
                      {patch && (
                        <polygon
                          data-stretch-preview-poly
                          points={patch
                            .map((pt) => `${pt.x},${pt.y}`)
                            .join(" ")}
                          fill="#0f766e"
                          fillOpacity={0.22}
                          stroke="#0f766e"
                          strokeWidth={0.05}
                          strokeDasharray="0.16 0.1"
                        />
                      )}
                      <line
                        x1={stretchDraft.from.x}
                        y1={stretchDraft.from.y}
                        x2={stretchDraft.to.x}
                        y2={stretchDraft.to.y}
                        stroke="#0f766e"
                        strokeWidth={0.04}
                        strokeDasharray="0.12 0.08"
                      />
                      <circle
                        data-stretch-pin="1"
                        cx={stretchDraft.from.x}
                        cy={stretchDraft.from.y}
                        r={0.14}
                        fill="#0f766e"
                        stroke="#ffffff"
                        strokeWidth={0.04}
                      />
                      {(spanX >= 0.05 || spanY >= 0.05) && (
                        <>
                          <circle
                            data-stretch-pin="2"
                            cx={stretchDraft.to.x}
                            cy={stretchDraft.to.y}
                            r={0.14}
                            fill="#ffffff"
                            stroke="#0f766e"
                            strokeWidth={0.05}
                          />
                          <text
                            data-stretch-badge
                            x={midX}
                            y={midY - 0.28}
                            textAnchor="middle"
                            fontSize={0.26}
                            fill="#0f766e"
                            style={{ fontWeight: 700 }}
                          >
                            {`${dir} · ${formatLength(spanX)} × ${formatLength(spanY)}`}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })()}
            </g>
          )}
          {drawingWall && onDrawWall && (
            <g data-wall-draw-layer>
              <rect
                data-testid="wall-draw-surface"
                x={gridRect.x}
                y={gridRect.y}
                width={gridRect.w}
                height={gridRect.h}
                fill="transparent"
                style={{ cursor: "crosshair" }}
                onPointerDown={beginWallDraw}
                onClick={(event) => event.stopPropagation()}
              />
              {wallDraft &&
                (() => {
                  const chordM = Math.hypot(
                    wallDraft.to.x - wallDraft.from.x,
                    wallDraft.to.y - wallDraft.from.y,
                  );
                  const maxSagMm = Math.max(
                    0,
                    Math.floor((chordM * 1000) / 2) - 20,
                  );
                  const previewSagMm =
                    drawingCurve && chordM >= 0.6
                      ? Math.sign(curveDepthMm || 1) *
                        Math.min(Math.abs(curveDepthMm), Math.max(50, maxSagMm))
                      : 0;
                  const previewWall = {
                    x1: wallDraft.from.x,
                    y1: wallDraft.from.y,
                    x2: wallDraft.to.x,
                    y2: wallDraft.to.y,
                    sagittaMm: previewSagMm,
                  };
                  const previewArc = drawingCurve ? wallArc(previewWall) : null;
                  const midX = (wallDraft.from.x + wallDraft.to.x) / 2;
                  const midY = (wallDraft.from.y + wallDraft.to.y) / 2;
                  const labelX = previewArc ? previewArc.apex.x : midX;
                  const labelY = (previewArc ? previewArc.apex.y : midY) - 0.25;
                  return (
                    <g pointerEvents="none" data-wall-draft>
                      {previewArc ? (
                        <>
                          <line
                            x1={wallDraft.from.x}
                            y1={wallDraft.from.y}
                            x2={wallDraft.to.x}
                            y2={wallDraft.to.y}
                            stroke="#0f766e"
                            strokeOpacity={0.35}
                            strokeWidth={0.04}
                            strokeDasharray="0.14 0.1"
                          />
                          <path
                            data-wall-draft-arc
                            d={wallPathD(previewWall)}
                            fill="none"
                            stroke="#0f766e"
                            strokeOpacity={0.78}
                            strokeWidth={
                              (preset.walls?.internalThicknessMm ?? 115) / 1000
                            }
                            strokeLinecap="round"
                          />
                        </>
                      ) : (
                        <line
                          x1={wallDraft.from.x}
                          y1={wallDraft.from.y}
                          x2={wallDraft.to.x}
                          y2={wallDraft.to.y}
                          stroke="#0f766e"
                          strokeOpacity={0.6}
                          strokeWidth={
                            (preset.walls?.internalThicknessMm ?? 115) / 1000
                          }
                        />
                      )}
                      <text
                        x={labelX}
                        y={labelY}
                        fontSize={0.3}
                        textAnchor="middle"
                        className="fill-teal-800"
                      >
                        {(() => {
                          const rawDeg =
                            (Math.atan2(
                              wallDraft.to.y - wallDraft.from.y,
                              wallDraft.to.x - wallDraft.from.x,
                            ) *
                              180) /
                            Math.PI;
                          const angleDeg = Math.round(
                            ((rawDeg % 360) + 360) % 360,
                          );
                          const dist = previewArc
                            ? `${formatLength(previewArc.lengthM)} arc`
                            : formatLength(chordM);
                          return chordM >= 0.05
                            ? `${dist} · ${angleDeg}°`
                            : dist;
                        })()}
                      </text>
                    </g>
                  );
                })()}
            </g>
          )}
        </g>
        {roofOverlay ? (
          <g
            data-roof-layer="true"
            pointerEvents="none"
            aria-hidden="true"
            data-crease-count={roofOverlay.creases.length}
          >
            {roofOverlay.eaves.map((ring, index) => (
              <polygon
                key={`roof-eaves-${index}`}
                data-roof-eaves="true"
                points={ring.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="none"
                stroke="#0f172a"
                strokeOpacity={0.75}
                strokeWidth={0.03}
                strokeDasharray="0.22 0.12"
              />
            ))}
            {roofOverlay.creases.map((crease, index) => (
              <line
                key={`roof-crease-${index}`}
                data-roof-crease={crease.kind}
                x1={crease.a.x}
                y1={crease.a.y}
                x2={crease.b.x}
                y2={crease.b.y}
                stroke={crease.kind === "valley" ? "#b91c1c" : "#0f172a"}
                strokeOpacity={0.9}
                strokeWidth={crease.kind === "ridge" ? 0.06 : 0.04}
                strokeLinecap="round"
              />
            ))}
            {(roofOverlay.arrows ?? []).map((arrow, index) => {
              const dx = arrow.tip.x - arrow.start.x;
              const dy = arrow.tip.y - arrow.start.y;
              const length = Math.hypot(dx, dy) || 1;
              const ux = dx / length;
              const uy = dy / length;
              const head = 0.18;
              const points = [
                arrow.tip,
                {
                  x: arrow.tip.x - ux * head - uy * head * 0.45,
                  y: arrow.tip.y - uy * head + ux * head * 0.45,
                },
                {
                  x: arrow.tip.x - ux * head + uy * head * 0.45,
                  y: arrow.tip.y - uy * head - ux * head * 0.45,
                },
              ];
              return (
                <g key={`roof-arrow-${index}`} data-roof-arrow="true">
                  <line
                    x1={arrow.start.x}
                    y1={arrow.start.y}
                    x2={arrow.tip.x}
                    y2={arrow.tip.y}
                    stroke="#0f172a"
                    strokeOpacity={0.8}
                    strokeWidth={0.025}
                  />
                  <polygon
                    points={points.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill="#0f172a"
                    fillOpacity={0.8}
                  />
                </g>
              );
            })}
          </g>
        ) : null}
      </svg>

      {
        <div
          ref={loupeFrameRef}
          data-position-loupe={loupeOn ? "on" : "off"}
          hidden={!loupeOn}
          aria-hidden
          className="pointer-events-none absolute top-2 z-20 overflow-hidden rounded-xl border-2 border-teal-700 bg-background shadow-lg"
          style={{ width: LOUPE_PX, height: LOUPE_PX, left: LOUPE_INSET_PX }}
        >
          <svg
            ref={loupeSvgRef}
            width={LOUPE_PX}
            height={LOUPE_PX}
            className="block text-slate-500"
          >
            {/* A copy of the board, taken when the loupe opens and again a few
                times a second; the chosen room is shown live over it. */}
            <g ref={loupeCopyRef} data-loupe-copy />
            <use href={`#${boardContentId}-live-body`} />
            <use href={`#${boardContentId}-live-openings`} />
            <use href={`#${boardContentId}-live-handles`} />
            {/* Where the room being moved will land, outlined over it. */}
            <rect
              ref={loupeTargetRef}
              data-loupe-target
              display="none"
              fill="rgb(225 29 72 / 0.08)"
              stroke="rgb(225 29 72)"
              strokeLinejoin="round"
              vectorEffect="none"
            />
          </svg>
          {/* The exact point under the fingertip, for work at a point. */}
          <span
            data-loupe-cross
            className="absolute left-1/2 top-1/2 h-5 w-px -translate-x-1/2 -translate-y-1/2 bg-rose-600"
          />
          <span
            data-loupe-cross
            className="absolute left-1/2 top-1/2 h-px w-5 -translate-x-1/2 -translate-y-1/2 bg-rose-600"
          />
        </div>
      }
      {/* While a room is held, its size and place are read out large, so the
          drag can stop on the number wanted rather than on a guess. On a
          touch screen the board's toolbar has its own row at the top, and the
          readout sat in that same row underneath it: the toolbar, drawn
          later, covered it for the whole drag. The readout is now drawn over
          the toolbar's row, and the toolbar steps aside (hidden, not removed,
          so the drawing does not jump) until the room is let go; nothing on
          it can be used mid-drag anyway. With a mouse the toolbar floats in
          the corner and the readout is simply drawn above it. */}
      {draggedRoom && (
        <div
          aria-live="polite"
          data-testid="drag-readout"
          className="pointer-events-none absolute left-1/2 top-2 z-30 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-1.5 rounded-full bg-slate-900/90 px-3 py-1 text-center text-xs font-semibold tabular-nums text-white shadow [@media(pointer:coarse)]:top-1.5 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:rounded-xl [@media(pointer:coarse)]:text-[13px]"
        >
          <span data-readout-size className="whitespace-nowrap">
            {draggedRoom.name.trim() || "Room"}: {formatLength(draggedRoom.w)} ×{" "}
            {formatLength(draggedRoom.h)} · {formatArea(roomArea(draggedRoom))}{" "}
            ·
          </span>{" "}
          <span data-readout-position className="whitespace-nowrap">
            at {formatLength(draggedRoom.x)}, {formatLength(draggedRoom.y)}
          </span>
        </div>
      )}
      {emptyState &&
      rooms.length === 0 &&
      walls.length === 0 &&
      !drawingWall &&
      !stretchingRoom ? (
        <div
          data-board-empty
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-3 pt-14 sm:p-4"
        >
          <div className="pointer-events-auto w-full max-w-sm">
            {emptyState}
          </div>
        </div>
      ) : null}
      {/* History and zoom. A mouse gets small buttons floating in the corner.
          A touch screen gives every button a 44px target, which made the row
          tall enough to lie over the plan's top edge on a phone's shorter
          board, so a finger reaching for a room's top grip landed on Undo or
          Zoom instead. There the toolbar takes its own row above the drawing
          and never covers it. */}
      <div
        ref={toolbarRef}
        data-board-toolbar
        data-stepped-aside={draggedRoom ? "" : undefined}
        aria-hidden={draggedRoom ? true : undefined}
        className="absolute right-2.5 top-2.5 flex flex-wrap items-center justify-end gap-1.5 data-[stepped-aside]:[@media(pointer:coarse)]:invisible [@media(pointer:coarse)]:static [@media(pointer:coarse)]:order-first [@media(pointer:coarse)]:shrink-0 [@media(pointer:coarse)]:px-2 [@media(pointer:coarse)]:pt-1.5"
      >
        {overlay}
        <div
          role="group"
          aria-label="Zoom"
          className="flex items-center gap-0.5 rounded-lg border border-border/90 bg-card/90 p-0.5 shadow-lg backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => zoomBy(1 / 1.25)}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
            title="Zoom out (Ctrl + wheel)"
            className="rounded-md p-1.5 hover:bg-accent disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" aria-hidden />
          </button>
          <span
            className="min-w-[3ch] text-center text-[11px] tabular-nums text-muted-foreground"
            aria-label="Zoom level"
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomBy(1.25)}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
            title="Zoom in (Ctrl + wheel)"
            className="rounded-md p-1.5 hover:bg-accent disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={fitBoard}
            disabled={zoom === MIN_ZOOM}
            aria-label="Fit the plan"
            title="Fit the whole plan"
            className="rounded-md p-1.5 hover:bg-accent disabled:opacity-40"
          >
            <Maximize2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

/** The position loupe: its size on screen, and how much it magnifies. */
export const LOUPE_PX = 132;
export const LOUPE_ZOOM = 2.5;
/** A room move frames the whole room, so its loupe is drawn larger. */
export const LOUPE_PLACE_PX = 172;
/** The loupe's distance from the board's edge. */
export const LOUPE_INSET_PX = 8;
/** How often the loupe's copy of the board is refreshed during a drag. */
export const LOUPE_COPY_MS = 120;
/** Two presses on a room this close together are a double tap. */
const DOUBLE_TAP_MS = 350;
/** Three presses on a room this close together anchor-hold and carry it. */
const TRIPLE_TAP_MS = 550;

const HANDLE_NAMES: Record<ResizeHandle, string> = {
  n: "top edge",
  s: "bottom edge",
  e: "right edge",
  w: "left edge",
  ne: "top-right corner",
  nw: "top-left corner",
  se: "bottom-right corner",
  sw: "bottom-left corner",
};

export default PresetCanvas;
