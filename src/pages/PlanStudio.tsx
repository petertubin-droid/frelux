/**
 * Plan Studio: the preset editor.
 *
 * The published plans are generated from a programme. This page is the other
 * direction: a drafting board where a preset is drawn room by room, with its
 * outline, its dimensions and its schedule measured from the drawing as it
 * changes. Nothing on the page is a stored figure. The floor area is the union of
 * the rooms, the wall runs are measured off that union and its partitions, and
 * the validation list is derived from the same rectangles, so the page cannot
 * print a number the drawing does not support.
 *
 * A preset can start from any published plan, or from nothing. It can be saved
 * in this browser, exported as JSON, imported back, and handed to the measuring
 * engines, where the same rooms are what the calculators price.
 */

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Coins,
  Copy,
  Footprints,
  DoorOpen,
  Download,
  FileImage,
  FileText,
  GraduationCap,
  RotateCw,
  Sofa,
  LandPlot,
  Magnet,
  PencilRuler,
  Grid2x2,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";

import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import SectionJumpNav from "@/components/ui/SectionJumpNav";
import AdSlot from "@/components/ui/AdSlot";
import { RelatedTools } from "@/components/seo/SeoSections";
import EstimateDisclaimer from "@/components/calculators/EstimateDisclaimer";
import {
  PLAN_STUDIO_DESCRIPTION,
  PLAN_STUDIO_FAQS,
  PLAN_STUDIO_KEYWORDS,
  PLAN_STUDIO_PATH,
  PLAN_STUDIO_TITLE,
} from "@/content/plan-studio";
import { FLOOR_PLAN_OCR_PATH } from "@/content/floor-plan-ocr";
import PresetCanvas from "@/components/plans/PresetCanvas";
import StudioTutorial from "@/components/plans/StudioTutorial";
import StudioTutorialGuide from "@/components/plans/StudioTutorialGuide";
import {
  readTutorialState,
  writeTutorialState,
  type TutorialMode,
} from "@/content/plan-studio-tutorial";
import {
  DESKTOP_NOTE,
  boardFrameClass,
  drawerSectionClass,
  isDesktop,
  showDesktopNote,
} from "@/lib/plans/board-view";
import { useBoardView } from "@/lib/plans/use-board-view";
import { lazy, Suspense as LazySuspense } from "react";
import PlotInset from "@/components/plans/PlotInset";
import { planCost } from "@/lib/plans/plan-costing";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import {
  OPENING_POSITIONS,
  OPENING_POSITION_LABELS,
  OPENING_WALL_START_CORNER,
  offsetOnAnotherWall,
  openingOffsetFor,
  openingPositionOf,
} from "@/lib/plans/opening-position";
import { useSearchParams } from "react-router-dom";
import { useSeo, useBreadcrumbJsonLd, useFaqJsonLd } from "@/lib/seo";
import {
  PRESET_MAX_CEILING_M,
  PRESET_MAX_ROOM_M,
  PRESET_MIN_CEILING_M,
  PRESET_WALLS,
  PRESET_GRID_M,
  minSideForRoom,
  presetGridFor,
  PRESET_WALL_LABELS,
  addFloor,
  addOpening,
  addRoom,
  addStaircase,
  alignStairAbove,
  isStair,
  stairFlightFrom,
  DEFAULT_SETBACKS,
  WALL_PRESETS,
  customPlotFor,
  plotPresetsForMarket,
  buildableArea,
  documentFromPlan,
  documentToRoomDrafts,
  emptyPreset,
  floorCount,
  floorOf,
  measuresOf,
  measuresOfFloor,
  moveOutlineSegment,
  parsePreset,
  plotFit,
  plotOf,
  removeFloor,
  removeOpening,
  removeRoom,
  OUTDOOR_SPACE_SIZE_M,
  OUTDOOR_SPACE_TYPES,
  roomOpenings,
  scaleFloorPlan,
  serializePreset,
  setRoomFloor,
  setRoomRect,
  roomRotationDeg,
  setRoomRotation,
  shiftToOrigin,
  updateOpening,
  updateRoom,
  validatePreset,
  wallsOf,
  type OutdoorSpaceType,
  type PresetDocument,
  type PresetOpening,
  type PresetPlot,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import {
  OPENING_CATEGORY_LABELS,
  openingDefaultsForMarket,
  type OpeningCategory,
} from "@/lib/estimation/openings";
import {
  MAX_PANES,
  openingStyleOf,
  panesOf,
  styleHasPaneChoice,
  styleOptionsFor,
  widthForStyleChange,
  type OpeningStyle,
} from "@/lib/plans/opening-styles";
import {
  FURNITURE_CATALOGUE,
  FURNITURE_GROUP_LABELS,
  addFurniture,
  carryFurnitureWithRoom,
  duplicateFurniture,
  furnitureIssues,
  furnitureLabelFor,
  furnitureName,
  furnitureOf,
  furnitureRotation,
  moveFurniture,
  nudgeFurniture,
  removeFurniture,
  rotateFurniture,
  updateFurniture,
  withoutRoomFurniture,
  type FurnitureGroup,
  type FurnitureKind,
} from "@/lib/plans/furniture";
import { planSheet, planSheets, sheetFileName } from "@/lib/plans/plan-sheet";
import {
  accountLibraryAvailable,
  deleteAccountPreset,
  listAccountPresets,
  mergeAccountPage,
  type AccountCursor,
  saveAccountPreset,
  type AccountPreset,
} from "@/lib/plans/preset-library";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import OcrDrawingReader from "@/components/plans/OcrDrawingReader";
import { takeOcrDocument } from "@/lib/plans/ocr-handoff";
import { resolvePlanFromQuery } from "@/lib/plans/plan-handoff";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import {
  draftsToSchedule,
  scheduleTotals,
} from "@/lib/measurement/building-schedule";
import { SPACE_TYPE_LABELS } from "@/lib/measurement/types";
import type { SpaceType } from "@/lib/measurement/types";
import { useAuthSafe } from "@/lib/auth";
import { useMarket } from "@/lib/international/market-context";
import FeatureGate from "@/components/entitlements/FeatureGate";
import {
  formatArea,
  formatLength,
  CONVERSIONS,
  getStoredUnitSystem,
  inputUnitLabel,
  metresToInput,
  type UnitSystem,
} from "@/lib/international/units-display";
import { useBuildingSize } from "@/lib/measurement/building-size-context";
import { rememberSelectedPlan } from "@/lib/plans/selected-plan-store";
import { FieldHelper } from "@/components/calculators/InputHelper";
import { formatMoney } from "@/lib/currency/engine";
import {
  createHistory,
  historyReducer,
  redoLabel,
  undoLabel,
  type HistoryAction,
  type StudioHistory,
} from "@/lib/plans/studio-history";
import { WallInspector } from "@/components/plans/WallInspector";
import { RoomWallPanel } from "@/components/plans/RoomWallPanel";
import { moveRoomWall, roomWallsOnFloor } from "@/lib/plans/room-walls";
import {
  addWall,
  addWallOpening,
  findWall,
  moveWall,
  moveWallEnd,
  moveWallOpening,
  placeWallCentre,
  removeWall,
  removeWallOpening,
  rotateWallBy,
  setWallAngle,
  setWallLength,
  setWallThickness,
  wallIssues,
  wallLengthMm,
  wallAngleDeg,
  wallsOnFloor,
  type PresetWall,
  type PresetWallOpening,
  type WallOpeningCategory,
} from "@/lib/plans/partition-walls";
import {
  duplicateRoom,
  nudgeRoom,
  roomsWithErrors,
  setCeilingOnFloor,
} from "@/lib/plans/room-edit";

/**
 * Studio readouts.
 *
 * Two decimals in metres keeps a small room legible and keeps the printed
 * figure the same one the tests and the schedule quote. An imperial visitor sees
 * feet and square feet from the shared conversion, never a metre figure labelled
 * as feet.
 */
function areaReadout(sqMetres: number): string {
  const system = getStoredUnitSystem();
  return system === "imperial"
    ? formatArea(sqMetres, system)
    : `${sqMetres.toFixed(2)} m²`;
}

/** A size typed in the visitor's unit, in metres, before grid snapping. */
function typedToMetres(value: number, system: UnitSystem): number {
  return system === "imperial" ? value / CONVERSIONS.M_TO_FT : value;
}

function lengthReadout(metres: number): string {
  const system = getStoredUnitSystem();
  return system === "imperial"
    ? formatLength(metres, system)
    : `${metres.toFixed(2)} m`;
}

const PresetShell3D = lazy(() => import("@/components/plans/PresetShell3D"));

const STORAGE_KEY = "frelux.preset-studio.v1";

/** A room's name as a person reads it in an undo label. */
const roomLabel = (room: { name: string } | null | undefined) =>
  room?.name.trim() || "room";

/** Typing in a field owns its keys: the board's shortcuts stand aside. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/** Ctrl on Windows and Linux, Cmd on a Mac. */
const IS_MAC =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const MOD_KEY = IS_MAC ? "⌘" : "Ctrl";

const SPACE_TYPES: SpaceType[] = [
  "living_room",
  "parlour",
  "dining",
  "kitchen",
  "bedroom",
  "bathroom",
  "toilet",
  "corridor",
  "staircase",
  "store",
  "office",
  "balcony",
  "veranda",
  "sitout",
  "terrace",
  "porch",
  "garage",
  "other",
];

/**
 * How tall the drawing board is drawn. The board is the window onto the plan,
 * so it has three sizes rather than one: a phone-sized strip while the numbers
 * are being typed, the standard board for drawing, and a tall board for a plan
 * that needs the whole footprint in view. The choice is remembered.
 */
const BOARD_SIZES = ["compact", "standard", "tall"] as const;
type BoardSize = (typeof BOARD_SIZES)[number];
const BOARD_SIZE_LABELS: Record<BoardSize, string> = {
  compact: "Compact",
  standard: "Standard",
  tall: "Tall",
};
const BOARD_SIZE_CLASS: Record<BoardSize, string> = {
  compact: "h-[42svh] min-h-[280px] sm:h-[380px]",
  standard: "h-[58svh] min-h-[340px] sm:h-[520px]",
  tall: "h-[76svh] min-h-[440px] sm:h-[720px]",
};
const BOARD_SIZE_KEY = "frelux.plan-board-size";

function storedBoardSize(): BoardSize {
  try {
    const stored = window.localStorage.getItem(BOARD_SIZE_KEY);
    return BOARD_SIZES.includes(stored as BoardSize)
      ? (stored as BoardSize)
      : "standard";
  } catch {
    return "standard";
  }
}

interface SavedPreset {
  id: string;
  name: string;
  savedAt: string;
  document: PresetDocument;
}

function readLibrary(): SavedPreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const entries: SavedPreset[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object" || typeof entry.id !== "string")
        continue;
      // Each saved plan goes through the same checks as an imported file. A
      // damaged entry (an edit by hand, an older shape, a half-written save)
      // used to reach the list and crash it on its room count; now it is
      // skipped and the rest of the library still opens.
      let document: PresetDocument | null = null;
      try {
        document = parsePreset(JSON.stringify(entry.document));
      } catch {
        document = null;
      }
      if (!document) continue;
      entries.push({
        id: entry.id,
        name:
          typeof entry.name === "string" && entry.name
            ? entry.name
            : document.name,
        savedAt: typeof entry.savedAt === "string" ? entry.savedAt : "",
        document,
      });
    }
    return entries;
  } catch {
    return [];
  }
}

/** False when the browser refused the write, usually because storage is full. */
function writeLibrary(entries: SavedPreset[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

export default function PlanStudio() {
  const { market } = useMarket();
  const marketCode = market?.marketCode ?? "NG";
  const sharedBuilding = useBuildingSize();

  useSeo({
    title: PLAN_STUDIO_TITLE,
    description: PLAN_STUDIO_DESCRIPTION,
    canonicalPath: PLAN_STUDIO_PATH,
    keywords: PLAN_STUDIO_KEYWORDS,
  });
  useFaqJsonLd(PLAN_STUDIO_FAQS);
  useBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Design plans", path: "/design-plans" },
    { name: "Plan Studio", path: "/plan-studio" },
  ]);

  const [history, dispatchHistory] = useReducer(
    historyReducer as (
      state: StudioHistory<PresetDocument>,
      action: HistoryAction<PresetDocument>,
    ) => StudioHistory<PresetDocument>,
    undefined,
    () => createHistory<PresetDocument>(emptyPreset()),
  );
  const document = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const nextUndo = undoLabel(history);
  const nextRedo = redoLabel(history);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** The wall drawn by hand that the panel and the board are working on. */
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  /** Draw mode: the next press and drag on the board draws a wall. */
  const [drawingWall, setDrawingWall] = useState(false);
  /** The wall between two rooms chosen on the board or in the drawer. */
  const [selectedRoomWallKey, setSelectedRoomWallKey] = useState<string | null>(
    null,
  );
  const [library, setLibrary] = useState<SavedPreset[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [floor, setFloor] = useState(0);
  const roomWalls = useMemo(
    () => roomWallsOnFloor(document, floor),
    [document, floor],
  );
  /**
   * The 3D shell is a second view of the same drawing, opened on demand. It is
   * lazy-loaded and off by default, so a visitor who only wants the numbers
   * never pays for the renderer.
   */
  const [showShell, setShowShell] = useState(false);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(
    null,
  );
  const [openingCategory, setOpeningCategory] =
    useState<OpeningCategory>("internal_door");
  const [openingWall, setOpeningWall] =
    useState<PresetOpening["wall"]>("south");
  /**
   * The magnet, on unless switched off. Rooms hold an edge or a centre when one
   * comes near, and openings hold the corners and middle of their wall.
   */
  const [magnet, setMagnet] = useState(true);
  /** The piece of furniture chosen on the board, if any. */
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(
    null,
  );
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null);
  const [furnitureGroup, setFurnitureGroup] =
    useState<FurnitureGroup>("bedroom");
  const [boardSize, setBoardSize] = useState<BoardSize>(storedBoardSize);
  /**
   * A move is taken as the board gives it, to the millimetre.
   *
   * The board has already snapped the room to the 50 mm grid, or held it on a
   * neighbour's centre, which can sit half a step off that grid: two rooms 3.55
   * and 2 m wide are centred on each other at 0.775 m. Snapping the move again
   * here put the room back on the grid and broke the alignment the guide line
   * had just promised, so the value is only held to the millimetre. Typed
   * figures still go through the grid, because a typed figure is not a drag.
   */
  const MOVE_SNAP_M = 0.001;
  const { user } = useAuthSafe();
  const [accountPresets, setAccountPresets] = useState<AccountPreset[]>([]);
  // Where the next page of the account library starts; null at the end.
  const [accountCursor, setAccountCursor] = useState<AccountCursor | null>(
    null,
  );
  const [accountLoadingMore, setAccountLoadingMore] = useState(false);
  // Which account the shown pages belong to, so a late page for a previous
  // sign-in is not appended to the next one's list.
  const accountListOwner = useRef<string | null>(null);
  const [accountPresetId, setAccountPresetId] = useState<string | null>(null);
  /**
   * Which drawing is on the board, counted up every time a different one is
   * loaded (a file, a template, a saved plan, a catalogue plan). The account
   * preset a save will update belongs to one drawing only: loading another
   * forgets it, and a save that finishes after another drawing was loaded does
   * not link itself to that one. Without this, opening an account plan and then
   * importing a file made the next save overwrite the account plan.
   */
  const drawingGeneration = useRef(0);

  const [accountBusy, setAccountBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => setLibrary(readLibrary()), []);

  // The account library is loaded once there is an account to load it for.
  // Keyed on the account id, not the user object: a token refresh hands back a
  // new object for the same person, and that must not throw away the pages
  // already loaded.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId || !accountLibraryAvailable()) {
      accountListOwner.current = null;
      setAccountPresets([]);
      setAccountCursor(null);
      return;
    }
    let alive = true;
    accountListOwner.current = userId;
    listAccountPresets(userId)
      .then((page) => {
        if (!alive) return;
        setAccountPresets(page.entries);
        setAccountCursor(page.nextCursor);
      })
      .catch(() => {
        if (alive) setStatus("Could not load your saved presets.");
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const loadMoreAccountPresets = useCallback(async () => {
    if (!user || !accountCursor || accountLoadingMore) return;
    const owner = user.id;
    setAccountLoadingMore(true);
    try {
      const page = await listAccountPresets(owner, accountCursor);
      if (accountListOwner.current !== owner) return;
      setAccountPresets((shown) => mergeAccountPage(shown, page.entries));
      setAccountCursor(page.nextCursor);
    } catch {
      if (accountListOwner.current === owner) {
        setStatus("Could not load more of your saved presets.");
      }
    } finally {
      setAccountLoadingMore(false);
    }
  }, [user, accountCursor, accountLoadingMore]);

  /**
   * Every edit goes through here, so undo is one place rather than twenty.
   *
   * Typing a room name is one edit to a person, not one edit per character: a
   * commit with the same coalesce key inside a short window joins the previous
   * history entry, so undo returns the name to what it was before the typing
   * rather than walking back a letter at a time. The label is what the Undo
   * button will say it takes back.
   */
  const commit = useCallback(
    (
      next: PresetDocument | ((current: PresetDocument) => PresetDocument),
      coalesceKey?: string,
      label?: string,
    ) => {
      dispatchHistory({
        type: "commit",
        value: next,
        coalesceKey,
        label,
        now: Date.now(),
      });
    },
    [],
  );

  /**
   * A drag on the board is one edit. Every step of it redraws the room, but
   * only the document from before the drag goes into the undo history, so one
   * undo returns the room to where it was picked up.
   */
  /**
   * Put a different drawing on the board. Everything that pointed into the old
   * one is let go: the account preset it was saved as, and any room, opening,
   * wall or furniture selection.
   */
  const loadDrawing = useCallback(
    (next: PresetDocument, label = "open plan") => {
      drawingGeneration.current += 1;
      setAccountPresetId(null);
      commit(next, undefined, label);
      setSelectedId(null);
      setSelectedOpeningId(null);
      setSelectedWallId(null);
      setSelectedFurnitureId(null);
      setFloor(0);
    },
    [commit],
  );

  const dragLabel = useRef("drag");
  const startLiveEdit = useCallback(() => {
    dispatchHistory({ type: "beginLive" });
  }, []);
  const liveEdit = useCallback(
    (next: (current: PresetDocument) => PresetDocument, label = "drag") => {
      dragLabel.current = label;
      dispatchHistory({ type: "live", value: next });
    },
    [],
  );
  const endLiveEdit = useCallback(() => {
    // A drag may have pulled the plan past the board's origin; the whole plan
    // moves back onto it as part of the same step, so one undo takes both.
    dispatchHistory({ type: "live", value: shiftToOrigin });
    dispatchHistory({ type: "endLive", label: dragLabel.current });
  }, []);
  // A pinch or a gesture the system cut short is not an edit.
  const cancelLiveEdit = useCallback(() => {
    dispatchHistory({ type: "cancelLive" });
  }, []);

  /**
   * A plan card links here with its own id, so the editor opens the plan the
   * visitor was looking at rather than an empty board. The id is resolved
   * against this market's catalogue, so a US visitor edits the US plan.
   */
  const [searchParams, setSearchParams] = useSearchParams();
  const queryPlanId = searchParams.get("plan");
  const queryTypeKey = searchParams.get("type");
  const seededFromQuery = useRef<string | null>(null);
  useEffect(() => {
    if (!queryPlanId) return;
    const key = `${marketCode}:${queryPlanId}`;
    if (seededFromQuery.current === key) return;
    const plan = resolvePlanFromQuery(queryTypeKey, queryPlanId, marketCode);
    if (!plan) return;
    seededFromQuery.current = key;
    loadDrawing(documentFromPlan(plan));
    setStatus(`Opened ${plan.name}.`);
  }, [queryPlanId, queryTypeKey, marketCode, loadDrawing]);

  // A plan read on the OCR page arrives here, once, and opens on the board.
  useEffect(() => {
    const staged = takeOcrDocument();
    if (!staged) return;
    loadDrawing(staged);
    setStatus(
      `Opened ${staged.rooms.length} room${staged.rooms.length === 1 ? "" : "s"} read from your drawing. Place the doors and windows, then measure.`,
    );
  }, [loadDrawing]);

  /**
   * Furniture and hand-drawn walls belong to one floor. Changing floor used to
   * leave a piece of furniture selected, with its size controls still on screen
   * for a floor the board was no longer drawing.
   */
  useEffect(() => {
    setSelectedFurnitureId(null);
    setSelectedWallId(null);
  }, [floor]);

  /**
   * A room chosen from anywhere (the board, the drawer, the room list) takes
   * the keyboard. A hand-drawn wall chosen earlier used to keep it, so the
   * arrow keys moved that wall instead of the room just picked.
   */
  useEffect(() => {
    if (selectedId) setSelectedWallId(null);
  }, [selectedId]);

  const undo = useCallback(() => dispatchHistory({ type: "undo" }), []);
  const redo = useCallback(() => dispatchHistory({ type: "redo" }), []);

  /**
   * The drawing settles a moment behind the pointer.
   *
   * A drag reports dozens of positions a second and every one of them changes
   * the document. The board itself must follow the pointer frame by frame, but
   * the costing engine, the takeoff schedule and the validation list are not
   * cheap, and running all three per pointer sample is what made a room feel
   * heavy to drag. React's deferred value lets the board stay on the live
   * document while those three catch up a frame later.
   */
  const deferred = useDeferredValue(document);
  // While a drag is running the costing, takeoff and checks hold the drawing as
  // it was picked up and are worked out once, when it is let go. A deferred
  // copy alone still re-ran all three between pointer samples, which is most of
  // what made a large plan trail the finger on a phone.
  const settled =
    history.live && history.liveBase ? history.liveBase.value : deferred;
  // The whole-plan total only shows on a multi-floor plan's readout; it is held
  // with the costing while a drag runs, so a frame re-traces only the floor
  // under the pointer (audit item 5).
  const measures = useMemo(() => measuresOf(settled), [settled]);
  const floors = useMemo(() => floorCount(document), [document]);
  const selectedFurniture = useMemo(
    () =>
      furnitureOf(document).find((item) => item.id === selectedFurnitureId) ??
      null,
    [document, selectedFurnitureId],
  );
  const furnitureWarnings = useMemo(
    () => furnitureIssues(document, marketCode),
    [document, marketCode],
  );
  const floorMeasures = useMemo(
    () => measuresOfFloor(document, floor),
    [document, floor],
  );
  // Checked as it will be once let go: a drag may be past the origin until then.
  const issues = useMemo(() => {
    const drawn = shiftToOrigin(settled);
    // The walls drawn by hand are checked alongside the rooms: an opening that
    // runs off its wall is as much a fault as a room that overlaps another.
    return [...validatePreset(drawn), ...wallIssues(drawn)];
  }, [settled]);
  const errors = issues.filter((issue) => issue.level === "error");
  const selected =
    document.rooms.find((room) => room.id === selectedId) ?? null;
  const selectedOpenings = selected ? roomOpenings(selected) : [];
  /** The rooms the drawer lists: the ones on the floor the board is drawing. */
  const roomsOnBoard = document.rooms.filter((room) => floorOf(room) === floor);

  /**
   * How big the plan on this floor is, corner to corner. It is read from the
   * rooms rather than stored, so it answers after a drag, a typed size or the
   * whole-plan scale without anything to keep in step.
   */
  const planWidth = roomsOnBoard.length
    ? Math.max(...roomsOnBoard.map((room) => room.x + room.w)) -
      Math.min(...roomsOnBoard.map((room) => room.x))
    : 0;
  const planDepth = roomsOnBoard.length
    ? Math.max(...roomsOnBoard.map((room) => room.y + room.h)) -
      Math.min(...roomsOnBoard.map((room) => room.y))
    : 0;

  /**
   * The same rooms the drawing holds, measured by the engines that price a
   * published plan. This is the proof the editor is not a picture: the floor
   * area and wall areas below come from the takeoff schedule, not from the page.
   */
  const engineTotals = useMemo(() => {
    if (settled.rooms.length === 0) return null;
    try {
      const schedule = draftsToSchedule(
        documentToRoomDrafts(settled),
        "meters",
        {
          label: settled.name,
          marketCode,
        },
      );
      return scheduleTotals(schedule);
    } catch {
      return null;
    }
  }, [settled, marketCode]);

  /**
   * What the drawing costs, from the engine that prices a building.
   *
   * Not a second arithmetic: the drawing is translated into the Build-to-Roof
   * input and the engine's own total, block count and wall areas are read back,
   * so the sidebar cannot disagree with the estimator page. Null when the market
   * has no price book of its own, in which case the page says so rather than
   * printing naira in dollars.
   */
  const cost = useMemo(
    () => planCost(settled, marketCode),
    [settled, marketCode],
  );
  const walls = useMemo(() => wallsOf(document), [document]);

  /**
   * The openings a draughtsman reaches for, at the sizes the shared openings
   * model gives this market, plus the wide sliding window and the toilet window
   * that one size per category cannot express.
   */
  const openingPalette = useMemo(() => {
    const defaults = openingDefaultsForMarket(marketCode);
    return [
      {
        key: "entrance",
        label: `Security door ${defaults.entrance_door.widthMm} × ${defaults.entrance_door.heightMm}`,
        category: "entrance_door" as OpeningCategory,
        widthMm: defaults.entrance_door.widthMm,
        heightMm: defaults.entrance_door.heightMm,
      },
      {
        key: "security-wide",
        label: "Security door 1200 × 2100",
        category: "entrance_door" as OpeningCategory,
        widthMm: 1200,
        heightMm: 2100,
      },
      {
        key: "internal",
        label: `Internal door ${defaults.internal_door.widthMm} × ${defaults.internal_door.heightMm}`,
        category: "internal_door" as OpeningCategory,
        widthMm: defaults.internal_door.widthMm,
        heightMm: defaults.internal_door.heightMm,
      },
      {
        key: "window",
        label: `Window ${defaults.window.widthMm} × ${defaults.window.heightMm}`,
        category: "window" as OpeningCategory,
        widthMm: defaults.window.widthMm,
        heightMm: defaults.window.heightMm,
      },
      {
        key: "sliding",
        label: "Sliding window 1800 × 1200",
        category: "window" as OpeningCategory,
        widthMm: 1800,
        heightMm: 1200,
      },
      {
        key: "toilet",
        label: "Toilet window 600 × 600",
        category: "window" as OpeningCategory,
        widthMm: 600,
        heightMm: 600,
      },
    ];
  }, [marketCode]);
  const plot = useMemo(() => plotOf(document), [document]);
  const fit = useMemo(() => plotFit(document), [document]);
  const buildable = useMemo(() => buildableArea(document), [document]);

  /** The named plots this market recognises; none outside Nigeria. */
  const plotPresets = useMemo(
    () => plotPresetsForMarket(marketCode),
    [marketCode],
  );
  const unitSystem = getStoredUnitSystem();
  const unitLabel = inputUnitLabel(unitSystem);

  /** Choose a plot: a named size, a custom one, or none. */
  const choosePlot = (key: string) => {
    if (key === "none") {
      commit((current) => ({ ...current, plot: null }));
      return;
    }
    if (key === "custom") {
      commit((current) => {
        const inForce = plotOf(current);
        return {
          ...current,
          plot: inForce
            ? { ...inForce, presetKey: undefined }
            : customPlotFor(current),
        };
      });
      return;
    }
    const preset = plotPresets.find((entry) => entry.key === key);
    if (!preset) return;
    commit((current) => ({
      ...current,
      plot: {
        widthM: preset.widthM,
        depthM: preset.depthM,
        ...DEFAULT_SETBACKS,
        presetKey: preset.key,
      },
    }));
  };

  /**
   * Change one field of the plot in force, typed in the visitor's unit. A plot
   * whose width or depth is edited is no longer the named size it came from.
   */
  const setPlotField = (field: keyof PresetPlot, typed: number) => {
    const metres = Math.max(0, typedToMetres(typed, unitSystem));
    commit((current) => {
      const inForce = plotOf(current) ?? customPlotFor(current);
      const reshaped = field === "widthM" || field === "depthM";
      return {
        ...current,
        plot: {
          ...inForce,
          [field]: metres,
          ...(reshaped ? { presetKey: undefined } : {}),
        },
      };
    });
  };

  /** Change a wall thickness. */
  const setWallThickness = (
    field: "externalThicknessMm" | "internalThicknessMm",
    thicknessMm: number,
  ) => {
    commit((current) => ({
      ...current,
      walls: { ...wallsOf(current), [field]: thicknessMm },
    }));
  };

  /**
   * Hand the drawing to the tools.
   *
   * The calculators measure one shared building. This makes the drawing that
   * building, from the same rooms the board holds, so what was drafted here is
   * what blockwork, roof, plastering, tiling, paint, electrical and plumbing all
   * measure. It is refused while the drawing has an error, because handing over a
   * plan with overlapping rooms would double-count area in every tool at once.
   */
  const useInCalculators = () => {
    if (errors.length > 0) {
      setStatus(
        "Fix the errors first: a plan with overlapping or unbuildable rooms would be measured wrong in every tool.",
      );
      return;
    }
    try {
      const drafts = documentToRoomDrafts(document);
      const schedule = draftsToSchedule(drafts, "meters", {
        label: document.name,
        marketCode,
      });
      const totals = scheduleTotals(schedule);
      sharedBuilding.setBuilding({
        schedule,
        totals,
        label: document.name,
        unit: "meters",
        drafts,
      });
      rememberSelectedPlan({
        planId: document.id,
        typeKey: document.typeKey ?? "custom",
        label: document.name,
      });
      setStatus(
        `Every tool now measures "${document.name}": ${areaReadout(totals.floorAreaM2)} of floor and ${areaReadout(totals.netWallAreaM2)} of net wall.`,
      );
    } catch {
      setStatus(
        "The engines could not measure this drawing. Check the room sizes.",
      );
    }
  };

  const save = () => {
    const entry: SavedPreset = {
      id: document.id,
      name: document.name,
      savedAt: new Date().toISOString(),
      document,
    };
    const next = [entry, ...library.filter((item) => item.id !== document.id)];
    setLibrary(next);
    // Saying "saved" when the browser refused the write let people close the
    // tab believing the plan was kept.
    if (writeLibrary(next)) {
      setStatus(`Saved "${document.name}" in this browser.`);
    } else {
      setStatus(
        `Not saved: this browser's storage is full or blocked. Export "${document.name}" as a file, or delete an older saved plan and try again.`,
      );
    }
  };

  const exportJson = () => {
    const blob = new Blob([serializePreset(document)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${document.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "preset"}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Exported the preset as JSON.");
  };

  /** Lengths and areas on the printed sheet, in the visitor's units. */
  const sheetUnits = () =>
    getStoredUnitSystem() === "imperial"
      ? { formatLength: lengthReadout, formatArea: areaReadout }
      : {};
  const sheetDate = () =>
    new Date().toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const exportSheet = async (kind: "png" | "pdf") => {
    if (exporting) return;
    setExporting(kind);
    try {
      const { downloadBlob, sheetToPngBlob, sheetsToPdfBlob } =
        await import("@/lib/plans/plan-export");
      const options = { marketCode, date: sheetDate(), ...sheetUnits() };
      if (kind === "png") {
        const sheet = planSheet(document, { ...options, floor });
        downloadBlob(
          await sheetToPngBlob(sheet),
          sheetFileName(
            document,
            floorCount(document) > 1 ? floor : null,
            "png",
          ),
        );
        setStatus(
          `Downloaded ${floorCount(document) > 1 ? `floor ${floor + 1}` : "the plan"} as a PNG at 1:${sheet.scale} on ${sheet.paper}.`,
        );
      } else {
        const sheets = planSheets(document, options);
        downloadBlob(
          await sheetsToPdfBlob(sheets, { title: document.name }),
          sheetFileName(document, null, "pdf"),
        );
        setStatus(
          `Downloaded a PDF with ${sheets.length} sheet${sheets.length === 1 ? "" : "s"} on ${sheets[0].paper}. Print at 100% to keep the scale.`,
        );
      }
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `Export failed: ${error.message}`
          : "Export failed. Try again.",
      );
    } finally {
      setExporting(null);
    }
  };

  const importJson = async (file: File) => {
    let text: string;
    try {
      text = await file.text();
    } catch {
      setStatus("Import failed: the file could not be read. Try again.");
      return;
    }
    const parsed = parsePreset(text);
    if (!parsed) {
      setStatus(
        "That file is not a preset. Import a JSON file this page exported.",
      );
      return;
    }
    loadDrawing(parsed, "import");
    setStatus(`Imported "${parsed.name}".`);
  };

  const startFromType = (typeKey: string) => {
    const type = BUILDING_TYPE_CATALOGUE.find((entry) => entry.key === typeKey);
    if (!type) return;
    const plan = buildPlanSpecifications(type, marketCode)[0];
    loadDrawing(documentFromPlan(plan));
    setStatus(`Started from ${type.label}, ${plan.name}.`);
  };

  const patchSelected = (
    patch: Partial<Omit<PresetRoom, "id">>,
    coalesceKey?: string,
  ) => {
    if (!selected) return;
    commit(
      (current) => updateRoom(current, selected.id, patch),
      coalesceKey,
      patch.name !== undefined
        ? `rename ${roomLabel(selected)}`
        : patch.ceilingM !== undefined
          ? `ceiling of ${roomLabel(selected)}`
          : `edit ${roomLabel(selected)}`,
    );
  };

  /** Add a room and open it, so it is ready to name and to hang doors on. */
  /** Remember the board size the visitor works at. */
  const chooseBoardSize = (size: BoardSize) => {
    setBoardSize(size);
    try {
      window.localStorage.setItem(BOARD_SIZE_KEY, size);
    } catch {
      // A private window that refuses storage still gets the bigger board.
    }
  };

  /**
   * Add an outdoor space where the eye is: a sit-out, balcony, veranda,
   * terrace or porch, at the size that use is normally drawn and open to the
   * air, so it starts with no doors and no windows. It lands beside the plan
   * like any new room, ready to be dragged against the wall it opens from.
   */
  const addOutdoorSpaceAndSelect = (spaceType: OutdoorSpaceType) => {
    const size = OUTDOOR_SPACE_SIZE_M[spaceType];
    const label = SPACE_TYPE_LABELS[spaceType];
    const next = addRoom(document, {
      spaceType,
      floor,
      name: label,
      w: size.w,
      h: size.h,
      doors: 0,
      windows: 0,
    });
    commit(next, undefined, `add ${label.toLowerCase()}`);
    const added = next.rooms[next.rooms.length - 1];
    if (added) {
      setSelectedId(added.id);
      setSelectedOpeningId(null);
      setStatus(
        `${label} added at ${lengthReadout(size.w)} × ${lengthReadout(size.h)}. Drag it against the wall it opens from, then resize it like any other space.`,
      );
    }
  };

  /**
   * Resize the whole plan on this floor, as a drawing is resized when the plot
   * or the brief changes. Rooms keep their shape and their places relative to
   * each other; a door stays the width a door is.
   */
  const scalePlan = (factor: number) => {
    const percent = Math.round((factor - 1) * 100);
    commit(
      (current) =>
        scaleFloorPlan(current, floor, factor, presetGridFor(unitSystem)),
      undefined,
      `${percent > 0 ? "enlarge" : "shrink"} the plan on floor ${floor + 1} by ${Math.abs(percent)}%`,
    );
  };

  const addRoomAndSelect = () => {
    // On the floor being drawn: a room added while looking at the first floor
    // must not land on the ground floor where nobody can see it.
    const next = addRoom(document, { spaceType: "bedroom", floor });
    commit(next, undefined, "add room");
    const added = next.rooms[next.rooms.length - 1];
    if (added) {
      setSelectedId(added.id);
      setSelectedOpeningId(null);
    }
  };

  /**
   * Add a staircase rising from the floor being drawn, with its stairwell on
   * the floor above (created when there is none), and open it.
   */
  const addStaircaseAndSelect = () => {
    const { document: next, stairId } = addStaircase(document, floor);
    commit(next, undefined, `add staircase on floor ${floor + 1}`);
    setSelectedId(stairId);
    setSelectedOpeningId(null);
    const flight = stairFlightFrom(next, floor);
    setStatus(
      `Added a staircase from floor ${floor + 1} to floor ${floor + 2}: ${flight.risers} risers of about ${Math.round(flight.riserMm)} mm. Drag it into place, then use "Line up floor ${floor + 2}".`,
    );
  };

  useEffect(() => {
    if (floor > floors - 1) setFloor(floors - 1);
  }, [floor, floors]);

  /** The rooms an error names, outlined in red on the board. */
  const errorRoomIds = useMemo(() => roomsWithErrors(issues), [issues]);

  /** A selection that undo or a floor change removed is let go. */
  useEffect(() => {
    if (selectedId && !document.rooms.some((room) => room.id === selectedId)) {
      setSelectedId(null);
      setSelectedOpeningId(null);
    }
  }, [document, selectedId]);

  const boardRef = useRef<HTMLDivElement | null>(null);
  /**
   * The board's frame: no border on a phone, the full height when the phone is
   * rotated, and the whole screen on a desktop when the reader asks for it.
   */
  const boardView = useBoardView();
  /**
   * The tutorial. The written steps are always on the page; the guided tour
   * opens on request, from ?tutorial=1, or from the first-visit offer. The
   * instructions follow the screen (a mouse on a desktop, a finger otherwise)
   * until the reader picks the other set.
   */
  const detectedTutorialMode: TutorialMode =
    isDesktop(boardView.viewport) && !boardView.viewport.touch
      ? "desktop"
      : "touch";
  const [chosenTutorialMode, setChosenTutorialMode] =
    useState<TutorialMode | null>(null);
  const tutorialMode = chosenTutorialMode ?? detectedTutorialMode;
  const [tutorialStart, setTutorialStart] = useState<number | null>(() =>
    searchParams.get("tutorial") === "1" ? 0 : null,
  );
  const [tutorialOffer, setTutorialOffer] = useState(
    () =>
      searchParams.get("tutorial") !== "1" && readTutorialState() === "unseen",
  );
  // Stable handlers keep the written guide below the board from re-rendering
  // on every drag of a room.
  const openTutorial = useCallback((index = 0) => {
    setTutorialOffer(false);
    setTutorialStart(index);
  }, []);
  const closeTutorial = useCallback(
    (reason: "done" | "skipped") => {
      setTutorialStart(null);
      // A ?tutorial=1 link opens the tour once; closing it takes the flag off
      // the address, so a reload or a shared link does not reopen it.
      setSearchParams(
        (current) => {
          if (current.get("tutorial") === null) return current;
          const next = new URLSearchParams(current);
          next.delete("tutorial");
          return next;
        },
        { replace: true },
      );
      writeTutorialState(reason === "done" ? "done" : "dismissed");
      setStatus(
        reason === "done"
          ? "Tutorial finished. Reopen it any time from the Tutorial button."
          : "Tutorial closed. The Tutorial button reopens it where you need it.",
      );
    },
    [setSearchParams],
  );
  const setBoardNode = (node: HTMLDivElement | null) => {
    boardRef.current = node;
    boardView.frameRef.current = node;
  };

  /** Move the chosen room by a step in the visitor's grid. */
  const nudgeSelected = useCallback(
    (dx: number, dy: number) => {
      if (!selected) return;
      const grid = presetGridFor(getStoredUnitSystem());
      commit(
        (current) =>
          carryFurnitureWithRoom(
            current,
            nudgeRoom(current, selected.id, dx, dy, grid),
            selected.id,
          ),
        `nudge:${selected.id}`,
        `move ${roomLabel(selected)}`,
      );
    },
    [commit, selected],
  );

  /** Grow or shrink the chosen room from its top-left corner by a step. */
  const resizeSelected = useCallback(
    (dw: number, dh: number) => {
      if (!selected) return;
      const grid = presetGridFor(getStoredUnitSystem());
      commit(
        (current) =>
          setRoomRect(
            current,
            selected.id,
            { w: selected.w + dw, h: selected.h + dh },
            grid,
          ),
        `nudge-size:${selected.id}`,
        `resize ${roomLabel(selected)}`,
      );
    },
    [commit, selected],
  );

  const duplicateSelected = useCallback(() => {
    if (!selected) return;
    const result = duplicateRoom(document, selected.id);
    if (!result.roomId) return;
    commit(result.document, undefined, `duplicate ${roomLabel(selected)}`);
    setSelectedId(result.roomId);
    setSelectedOpeningId(null);
    setStatus(
      `Duplicated "${roomLabel(selected)}" beside the plan. Drag it into place.`,
    );
  }, [commit, document, selected]);

  const deleteSelected = useCallback(() => {
    if (!selected) return;
    commit(
      (current) =>
        removeRoom(withoutRoomFurniture(current, selected.id), selected.id),
      undefined,
      `delete ${roomLabel(selected)}`,
    );
    setSelectedId(null);
    setSelectedOpeningId(null);
    setStatus(`Deleted "${roomLabel(selected)}". Undo brings it back.`);
  }, [commit, selected]);

  /**
   * Keys on the board: arrows move the chosen room one grid step (Shift for
   * ten), Alt + arrows resize it, Delete removes it, Ctrl+D copies it and
   * Escape lets it go. Typing in a field is left alone.
   */
  const onBoardKeyDown = (event: React.KeyboardEvent) => {
    if (isTypingTarget(event.target)) return;
    if (event.key === "Escape") {
      setDrawingWall(false);
      setSelectedId(null);
      setSelectedFurnitureId(null);
      setSelectedOpeningId(null);
      setSelectedWallId(null);
      setSelectedRoomWallKey(null);
      return;
    }
    // Focus on a door or window: the board's room shortcuts would act on the
    // room behind it, so Delete removed the whole room (audit 2026-12-15,
    // item 28). The opening handles its own keys.
    if (
      event.target instanceof Element &&
      event.target.closest("[data-opening-id], [data-wall-opening-id]")
    ) {
      return;
    }
    // A wall between rooms slides square to itself: left and right for a
    // wall running down the plan, up and down for one running across.
    const roomWall = selectedRoomWallKey
      ? roomWalls.find((item) => item.key === selectedRoomWallKey)
      : null;
    if (roomWall) {
      const step =
        presetGridFor(getStoredUnitSystem()) * (event.shiftKey ? 10 : 1);
      const along: Record<string, number> =
        roomWall.axis === "vertical"
          ? { ArrowLeft: -step, ArrowRight: step }
          : { ArrowUp: -step, ArrowDown: step };
      const delta = along[event.key];
      if (delta !== undefined) {
        event.preventDefault();
        commit(
          (current) => {
            const now = roomWallsOnFloor(current, floor).find(
              (item) => item.key === roomWall.key,
            );
            return now
              ? moveRoomWall(current, now.key, now.at + delta)
              : current;
          },
          `roomwall:${roomWall.key}:nudge`,
          "move room wall",
        );
        return;
      }
    }
    // A wall drawn by hand answers the same keys as a room: arrows move it a
    // grid step (Shift for ten), Delete removes it, R turns it a quarter.
    const wall = selectedWallId
      ? wallsOnFloor(document, floor).find((item) => item.id === selectedWallId)
      : null;
    if (wall) {
      const wallGrid = presetGridFor(getStoredUnitSystem());
      const wallStep = wallGrid * (event.shiftKey ? 10 : 1);
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-wallStep, 0],
        ArrowRight: [wallStep, 0],
        ArrowUp: [0, -wallStep],
        ArrowDown: [0, wallStep],
      };
      const move = moves[event.key];
      if (move) {
        event.preventDefault();
        commit(
          (current) => moveWall(current, wall.id, move[0], move[1]),
          `wall:${wall.id}:nudge`,
          "move wall",
        );
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        commit(
          (current) => removeWall(current, wall.id),
          undefined,
          "delete wall",
        );
        setSelectedWallId(null);
        return;
      }
      if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        commit(
          (current) =>
            rotateWallBy(current, wall.id, event.shiftKey ? -90 : 90),
          undefined,
          "turn wall",
        );
        return;
      }
    }
    if (!selected) return;
    const grid = presetGridFor(getStoredUnitSystem());
    const step = grid * (event.shiftKey ? 10 : 1);
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const arrow = arrows[event.key];
    if (arrow) {
      event.preventDefault();
      if (event.altKey) resizeSelected(arrow[0], arrow[1]);
      else nudgeSelected(arrow[0], arrow[1]);
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      deleteSelected();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") {
      event.preventDefault();
      duplicateSelected();
    }
  };

  /**
   * Undo and redo from the keyboard, anywhere on the page except inside a
   * text field, where the browser's own undo belongs to what is being typed.
   */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  return (
    <div className="min-h-screen bg-background pb-16">
      <PageHeader
        variant="tool"
        eyebrow="Free · Runs in your browser · Every market"
        title="Plan Studio"
        subtitle="Draw a building plan room by room, place doors and windows on the walls, fit it to your plot, and read the areas, block count and cost off the drawing as it changes."
        backTo="/design-plans"
        backLabel="Design plans"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Design plans", path: "/design-plans" },
          { label: "Plan Studio" },
        ]}
      />

      <Container as="main" className="space-y-6 py-8">
        <SectionJumpNav
          label="Jump to a part of this page"
          sections={[
            { id: "studio-board", label: "Drawing board" },
            { id: "studio-tutorial", label: "Tutorial" },
            { id: "studio-how", label: "How it works" },
            { id: "studio-faq", label: "Questions" },
          ]}
        />

        {tutorialOffer && tutorialStart === null ? (
          <div
            role="region"
            aria-label="Plan Studio tutorial offer"
            className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <GraduationCap className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  New to Plan Studio?
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  A two-minute guided tour points at each control in turn, with
                  instructions for{" "}
                  {tutorialMode === "desktop"
                    ? "a mouse and keyboard"
                    : "your phone or tablet"}
                  .
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => openTutorial(0)}
                className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Start the tour
              </button>
              <button
                type="button"
                onClick={() => {
                  setTutorialOffer(false);
                  writeTutorialState("dismissed");
                }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
              >
                Not now
              </button>
            </div>
          </div>
        ) : null}
        {/* What the studio does, at a glance: the four answers a plan owes. */}
        <ul
          aria-label="What Plan Studio does"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {STUDIO_HIGHLIGHTS.map((item) => (
            <li
              key={item.title}
              className="flex gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <item.icon className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {item.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {/* The editor is a paid feature the admin can switch on. Until then the
            gate is inert and the studio renders exactly as it does today. */}
        <FeatureGate feature="plan_editor">
          <div
            id="studio-board"
            data-tutorial="toolbar"
            role="toolbar"
            aria-label="Plan Studio actions"
            className="flex scroll-mt-24 flex-wrap items-center gap-2 rounded-2xl border border-border bg-card/80 p-2 shadow-sm backdrop-blur"
          >
            <button
              type="button"
              onClick={addRoomAndSelect}
              data-tutorial="add-room"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add room
            </button>
            <button
              type="button"
              onClick={addStaircaseAndSelect}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
            >
              <Footprints className="h-4 w-4" aria-hidden /> Add staircase
            </button>
            {/* The spaces outside the walls, one press each: a sit-out or a
                balcony is what most plans need next, and finding the use in a
                list after adding a room is two steps for one thought. */}
            <div
              role="group"
              aria-label="Add an outdoor space"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background/60 p-1"
            >
              {OUTDOOR_SPACE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => addOutdoorSpaceAndSelect(type)}
                  aria-label={`Add a ${SPACE_TYPE_LABELS[type].toLowerCase()}`}
                  className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  + {SPACE_TYPE_LABELS[type]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                commit(
                  emptyPreset("Untitled plan", marketCode),
                  undefined,
                  "new blank plan",
                );
                setSelectedId(null);
                setSelectedOpeningId(null);
                setFloor(0);
                setStatus(
                  "Started a blank plan. Undo brings the last one back.",
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
            >
              <Grid2x2 className="h-4 w-4" aria-hidden /> New blank preset
            </button>
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title={
                nextUndo ? `Undo ${nextUndo} (${MOD_KEY}+Z)` : "Nothing to undo"
              }
              aria-keyshortcuts={IS_MAC ? "Meta+Z" : "Control+Z"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" aria-hidden /> Undo
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title={
                nextRedo
                  ? `Redo ${nextRedo} (${MOD_KEY}+Shift+Z)`
                  : "Nothing to redo"
              }
              aria-keyshortcuts={
                IS_MAC ? "Meta+Shift+Z" : "Control+Shift+Z Control+Y"
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
            >
              <Redo2 className="h-4 w-4" aria-hidden /> Redo
            </button>
            <button
              type="button"
              onClick={useInCalculators}
              data-tutorial="handoff"
              disabled={document.rooms.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-40"
            >
              <Ruler className="h-4 w-4" aria-hidden /> Use in the calculators
            </button>
            <button
              type="button"
              onClick={save}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
            >
              <Save className="h-4 w-4" aria-hidden /> Save
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
            >
              <Download className="h-4 w-4" aria-hidden /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => void exportSheet("png")}
              disabled={exporting !== null}
              aria-busy={exporting === "png"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
            >
              <FileImage className="h-4 w-4" aria-hidden />{" "}
              {exporting === "png" ? "Exporting…" : "Export PNG"}
            </button>
            <button
              type="button"
              onClick={() => void exportSheet("pdf")}
              disabled={exporting !== null}
              aria-busy={exporting === "pdf"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
            >
              <FileText className="h-4 w-4" aria-hidden />{" "}
              {exporting === "pdf" ? "Exporting…" : "Export PDF"}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
            >
              <Upload className="h-4 w-4" aria-hidden /> Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Import a preset JSON file"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importJson(file);
                event.target.value = "";
              }}
            />
            <div className="ml-auto flex flex-wrap items-center gap-3 px-1">
              <button
                type="button"
                onClick={() => openTutorial(0)}
                aria-haspopup="dialog"
                aria-label="Tutorial: open the step-by-step guide"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-primary hover:bg-primary/10"
              >
                <GraduationCap className="h-4 w-4" aria-hidden /> Tutorial
              </button>
              <Link
                to={FLOOR_PLAN_OCR_PATH}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                <Camera className="h-4 w-4" aria-hidden /> Read a plan photo
              </Link>
              <Link
                to="/design-plans"
                className="text-sm font-medium text-primary hover:underline"
              >
                Browse the published plans
              </Link>
            </div>
          </div>

          {status && (
            <p
              role="status"
              className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm"
            >
              {status}
            </p>
          )}

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            {/* The board */}
            <section aria-label="Drafting board" className="space-y-3">
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Plan name
                    <input
                      value={document.name}
                      onChange={(event) =>
                        commit(
                          (current) => ({
                            ...current,
                            name: event.target.value,
                          }),
                          "plan-name",
                          "rename plan",
                        )
                      }
                      className="ml-2 rounded border border-border bg-background px-2 py-1 text-sm font-medium normal-case tracking-normal text-foreground"
                      aria-label="Plan name"
                    />
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Drag a room to move it, a corner or edge grip to resize it,
                    a green handle to move an outer wall. Everything snaps to{" "}
                    {unitSystem === "imperial" ? "1 inch" : PRESET_GRID_LABEL};
                    zoom with the buttons or {MOD_KEY} + wheel.
                  </p>
                </div>
                {/* One floor per drawing. The tabs are the storeys, so a duplex
                  is edited as two plans rather than one plan with a number. */}
                <div
                  className="flex flex-wrap items-center gap-2"
                  data-tutorial="floors"
                >
                  {/* Only the storeys are tabs. The add and remove buttons sat
                    inside the tab list, so a screen reader counted them as
                    floors. */}
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="tablist"
                    aria-label="Floors"
                  >
                    {Array.from({ length: floors }, (_, index) => {
                      const active = index === floor;
                      const count = document.rooms.filter(
                        (room) => floorOf(room) === index,
                      ).length;
                      return (
                        <button
                          key={index}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setFloor(index);
                            setSelectedId(null);
                            setSelectedOpeningId(null);
                          }}
                          className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
                            active
                              ? "border-primary bg-primary/10 font-semibold text-foreground"
                              : "border-border text-muted-foreground hover:bg-accent"
                          }`}
                        >
                          Floor {index + 1}
                          <span className="ml-2 text-xs tabular-nums opacity-70">
                            {count} {count === 1 ? "room" : "rooms"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      commit(
                        (current) => addFloor(current),
                        undefined,
                        "add floor",
                      );
                      setFloor(floors);
                    }}
                    className="rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent"
                  >
                    Add floor
                  </button>
                  {floors > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        commit(
                          (current) => removeFloor(current, floor),
                          undefined,
                          `remove floor ${floor + 1}`,
                        );
                        setSelectedId(null);
                        setSelectedOpeningId(null);
                        setFloor(Math.max(0, floor - 1));
                      }}
                      className="rounded-md border border-border px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      Remove floor {floor + 1}
                    </button>
                  )}
                </div>

                {/* The board is the window onto the plan and the plan itself
                    has a size, so both are adjustable here: the whole floor can
                    be scaled when the plot or the brief changes, and the board
                    can be made taller while a large footprint is drawn. */}
                <div
                  data-tutorial="board-view"
                  className="flex flex-wrap items-center gap-2"
                >
                  <div
                    role="group"
                    aria-label="Size of the plan on this floor"
                    className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-background/60 px-2 py-1"
                  >
                    <span className="text-xs text-muted-foreground">Plan</span>
                    <span
                      data-testid="plan-size"
                      className="text-xs font-semibold tabular-nums text-foreground"
                    >
                      {roomsOnBoard.length
                        ? `${lengthReadout(planWidth)} × ${lengthReadout(planDepth)}`
                        : "empty"}
                    </span>
                    <button
                      type="button"
                      onClick={() => scalePlan(0.9)}
                      disabled={roomsOnBoard.length === 0}
                      aria-label="Make the plan 10% smaller"
                      title="Scale this floor to 90%"
                      className="rounded-md border border-border px-1.5 py-0.5 text-xs font-medium hover:bg-accent disabled:opacity-40"
                    >
                      −10%
                    </button>
                    <button
                      type="button"
                      onClick={() => scalePlan(1.1)}
                      disabled={roomsOnBoard.length === 0}
                      aria-label="Make the plan 10% larger"
                      title="Scale this floor to 110%"
                      className="rounded-md border border-border px-1.5 py-0.5 text-xs font-medium hover:bg-accent disabled:opacity-40"
                    >
                      +10%
                    </button>
                  </div>
                  <div
                    role="group"
                    aria-label="Size of the drawing board"
                    className="flex items-center gap-1 rounded-lg border border-border bg-background/60 px-2 py-1"
                  >
                    <span className="text-xs text-muted-foreground">Board</span>
                    {BOARD_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={boardSize === size}
                        aria-label={`${BOARD_SIZE_LABELS[size]} board`}
                        onClick={() => chooseBoardSize(size)}
                        className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${
                          boardSize === size
                            ? "bg-primary/10 text-foreground"
                            : "text-muted-foreground hover:bg-accent"
                        }`}
                      >
                        {BOARD_SIZE_LABELS[size]}
                      </button>
                    ))}
                  </div>
                  {/* A desktop board can take the screen; a phone can be asked
                      for landscape without turning the phone. */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void boardView.toggleFullscreen()}
                      aria-pressed={boardView.fullscreen}
                      aria-label={
                        boardView.fullscreen
                          ? "Leave full screen"
                          : "Full screen board"
                      }
                      className="rounded-md border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground hover:bg-accent"
                    >
                      {boardView.fullscreen
                        ? "Exit full screen"
                        : "Full screen"}
                    </button>
                    <button
                      type="button"
                      onClick={boardView.toggleLandscape}
                      aria-pressed={boardView.landscapeForced}
                      aria-label={
                        boardView.landscapeForced
                          ? "Leave landscape board"
                          : "Landscape board"
                      }
                      className="rounded-md border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground hover:bg-accent sm:hidden"
                    >
                      {boardView.landscapeForced ? "Portrait" : "Landscape"}
                    </button>
                  </div>
                </div>

                {/* Rooms as chips. On a phone the board is small and a room can
                    be a few millimetres of glass, so choosing one by name is the
                    reliable way in, and the shortest route to that room's
                    openings, which live in the panel for the chosen room. */}
                {roomsOnBoard.length > 0 && (
                  <div
                    role="group"
                    aria-label="Rooms on this floor"
                    data-tutorial="room-chips"
                    className="mb-2 flex flex-wrap gap-1.5"
                  >
                    {roomsOnBoard.map((room) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(room.id);
                          setSelectedOpeningId(null);
                        }}
                        aria-pressed={room.id === selectedId}
                        className={
                          "rounded-full border px-2.5 py-1 text-xs transition " +
                          (room.id === selectedId
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border bg-background text-muted-foreground hover:border-primary/50")
                        }
                      >
                        {roomLabel(room)}
                      </button>
                    ))}
                  </div>
                )}

                {showDesktopNote(boardView.viewport) ? (
                  <p className="mb-2 text-[11px] leading-snug text-muted-foreground">
                    {DESKTOP_NOTE}
                  </p>
                ) : null}

                <div
                  ref={setBoardNode}
                  data-tutorial="board"
                  onKeyDown={onBoardKeyDown}
                  data-board-size={boardSize}
                  data-board-fullscreen={
                    boardView.fullscreen ? "true" : undefined
                  }
                  data-board-landscape={
                    boardView.landscape ? "true" : undefined
                  }
                  className={boardFrameClass({
                    viewport: boardView.viewport,
                    boardSize,
                    fullscreen: boardView.fullscreen,
                    landscape: boardView.landscape,
                  })}
                >
                  {boardView.fullscreen ? (
                    <button
                      type="button"
                      onClick={() => void boardView.toggleFullscreen()}
                      aria-label="Exit full screen board"
                      className="absolute right-2 top-2 z-20 rounded-md border border-border bg-card/95 px-2 py-1 text-xs font-semibold shadow-sm"
                    >
                      Exit full screen
                    </button>
                  ) : null}
                  <PresetCanvas
                    magnet={magnet}
                    floor={floor}
                    marketCode={marketCode}
                    selectedFurnitureId={selectedFurnitureId}
                    onSelectFurniture={(id) => {
                      setSelectedFurnitureId(id);
                      if (id) {
                        setSelectedId(null);
                        setSelectedOpeningId(null);
                      }
                    }}
                    onMoveFurniture={(id, x, y) =>
                      liveEdit(
                        (current) => moveFurniture(current, id, x, y, 0.001),
                        "move furniture",
                      )
                    }
                    onNudgeFurniture={(id, dx, dy) =>
                      commit(
                        (current) => nudgeFurniture(current, id, dx, dy),
                        `furniture:${id}:nudge`,
                        "move furniture",
                      )
                    }
                    onRotateFurniture={(id) =>
                      commit(
                        (current) => rotateFurniture(current, id),
                        undefined,
                        "turn furniture",
                      )
                    }
                    onRemoveFurniture={(id) => {
                      commit(
                        (current) => removeFurniture(current, id),
                        undefined,
                        "remove furniture",
                      );
                      setSelectedFurnitureId(null);
                    }}
                    roomWalls={roomWalls}
                    selectedRoomWallKey={selectedRoomWallKey}
                    onSelectRoomWall={(key) => {
                      setSelectedRoomWallKey(key);
                      if (key) {
                        setSelectedId(null);
                        setSelectedWallId(null);
                        setSelectedOpeningId(null);
                        setSelectedFurnitureId(null);
                      }
                    }}
                    onMoveRoomWallTo={(key, at) =>
                      liveEdit(
                        (current) => moveRoomWall(current, key, at),
                        "move room wall",
                      )
                    }
                    walls={wallsOnFloor(document, floor)}
                    selectedWallId={selectedWallId}
                    onSelectWall={(wallId) => {
                      setSelectedWallId(wallId);
                      if (wallId) {
                        setSelectedRoomWallKey(null);
                        setSelectedId(null);
                        setSelectedOpeningId(null);
                        setSelectedFurnitureId(null);
                      }
                    }}
                    drawingWall={drawingWall}
                    onDrawWall={(start, end) => {
                      const next = addWall(document, start, end, { floor });
                      const created = (next.partitions ?? []).find(
                        (wall) =>
                          !(document.partitions ?? []).some(
                            (old) => old.id === wall.id,
                          ),
                      );
                      if (!created) return;
                      commit(() => next, undefined, "draw wall");
                      setDrawingWall(false);
                      setSelectedWallId(created.id);
                      setSelectedId(null);
                      setSelectedOpeningId(null);
                      setSelectedFurnitureId(null);
                    }}
                    onMoveWallTo={(wallId, centre) =>
                      liveEdit(
                        (current) => placeWallCentre(current, wallId, centre),
                        "move wall",
                      )
                    }
                    onMoveWallEndTo={(wallId, end, point) =>
                      liveEdit(
                        (current) => moveWallEnd(current, wallId, end, point),
                        "move wall end",
                      )
                    }
                    selectedOpeningId={selectedOpeningId}
                    onSelectOpening={(roomId, openingId) => {
                      setSelectedId(roomId);
                      setSelectedOpeningId(openingId);
                    }}
                    onMoveOpening={(roomId, openingId, offsetMm) =>
                      liveEdit(
                        (current) =>
                          updateOpening(current, roomId, openingId, {
                            offsetMm,
                          }),
                        "slide opening",
                      )
                    }
                    document={document}
                    selectedId={selectedId}
                    onSelect={(roomId) => {
                      setSelectedId(roomId);
                      setSelectedOpeningId(null);
                      setSelectedFurnitureId(null);
                      setSelectedWallId(null);
                    }}
                    onDragStart={startLiveEdit}
                    onDragEnd={endLiveEdit}
                    onDragCancel={cancelLiveEdit}
                    onMoveRoom={(roomId, x, y) =>
                      liveEdit(
                        (current) =>
                          carryFurnitureWithRoom(
                            current,
                            setRoomRect(
                              current,
                              roomId,
                              { x, y },
                              MOVE_SNAP_M,
                              true,
                            ),
                            roomId,
                          ),
                        `move ${roomLabel(document.rooms.find((room) => room.id === roomId))}`,
                      )
                    }
                    onResizeRoom={(roomId, rect) =>
                      liveEdit(
                        (current) =>
                          setRoomRect(current, roomId, rect, undefined, true),
                        `resize ${roomLabel(document.rooms.find((room) => room.id === roomId))}`,
                      )
                    }
                    onRotateRoom={(roomId, degrees) =>
                      liveEdit(
                        (current) => setRoomRotation(current, roomId, degrees),
                        `rotate ${roomLabel(document.rooms.find((room) => room.id === roomId))}`,
                      )
                    }
                    onMoveSegment={(segment, delta) =>
                      liveEdit(
                        (current) =>
                          moveOutlineSegment(current, segment, delta, floor),
                        "move outer wall",
                      )
                    }
                    errorRoomIds={errorRoomIds}
                    formatLength={
                      unitSystem === "imperial" ? lengthReadout : undefined
                    }
                    formatArea={
                      unitSystem === "imperial" ? areaReadout : undefined
                    }
                    overlay={
                      <div
                        role="group"
                        aria-label="History"
                        data-tutorial="history"
                        className="flex items-center gap-0.5 rounded-lg border border-border bg-card/95 p-0.5 shadow-sm"
                      >
                        <button
                          type="button"
                          aria-pressed={magnet}
                          aria-label={
                            magnet
                              ? "Magnet on: rooms and openings snap to the lines beside them"
                              : "Magnet off: rooms and openings move freehand"
                          }
                          title={
                            magnet
                              ? "Magnet on: hold an edge or centre near a neighbour's"
                              : "Magnet off"
                          }
                          onClick={() => setMagnet((on) => !on)}
                          className={`rounded-md p-1.5 hover:bg-accent ${
                            magnet ? "text-primary" : "text-muted-foreground"
                          }`}
                        >
                          <Magnet className="h-4 w-4" aria-hidden />
                        </button>
                        <span
                          aria-hidden
                          className="mx-0.5 h-4 w-px bg-border"
                        />
                        <button
                          type="button"
                          onClick={undo}
                          disabled={!canUndo}
                          aria-label={
                            nextUndo ? `Undo ${nextUndo}` : "Nothing to undo"
                          }
                          title={
                            nextUndo
                              ? `Undo ${nextUndo} (${MOD_KEY}+Z)`
                              : "Nothing to undo"
                          }
                          className="rounded-md p-1.5 hover:bg-accent disabled:opacity-40"
                        >
                          <Undo2 className="h-4 w-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={redo}
                          disabled={!canRedo}
                          aria-label={
                            nextRedo ? `Redo ${nextRedo}` : "Nothing to redo"
                          }
                          title={
                            nextRedo
                              ? `Redo ${nextRedo} (${MOD_KEY}+Shift+Z)`
                              : "Nothing to redo"
                          }
                          className="rounded-md p-1.5 hover:bg-accent disabled:opacity-40"
                        >
                          <Redo2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    }
                  />
                </div>
                {/* Furniture: layout only, never priced. Placed in the chosen
                  room, or in the middle of the floor when none is chosen. */}
                <div
                  data-tutorial="furniture"
                  className="rounded-xl border border-border bg-card p-3"
                  role="group"
                  aria-label="Furniture"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Sofa className="h-3.5 w-3.5" aria-hidden /> Furniture
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Check the layout fits. Furniture is never priced and
                        does not change any measure.{" "}
                        {selected
                          ? `Adds to ${roomLabel(selected)}.`
                          : "Choose a room first to place it there."}
                      </p>
                    </div>
                    <label className="text-xs">
                      <span className="sr-only">Furniture group</span>
                      <select
                        value={furnitureGroup}
                        aria-label="Furniture group"
                        onChange={(event) =>
                          setFurnitureGroup(
                            event.target.value as FurnitureGroup,
                          )
                        }
                        className="rounded border border-border bg-background px-2 py-1 text-xs"
                      >
                        {(
                          Object.keys(
                            FURNITURE_GROUP_LABELS,
                          ) as FurnitureGroup[]
                        ).map((group) => (
                          <option key={group} value={group}>
                            {FURNITURE_GROUP_LABELS[group]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {FURNITURE_CATALOGUE.filter(
                      (spec) => spec.group === furnitureGroup,
                    ).map((spec) => {
                      const label = furnitureLabelFor(spec.kind, marketCode);
                      return (
                        <button
                          key={spec.kind}
                          type="button"
                          aria-label={`Add ${label.toLowerCase()}`}
                          onClick={() => {
                            const result = addFurniture(
                              document,
                              spec.kind as FurnitureKind,
                              {
                                roomId: selected?.id ?? null,
                                floor,
                                marketCode,
                              },
                            );
                            commit(
                              result.document,
                              undefined,
                              `add ${label.toLowerCase()}`,
                            );
                            setSelectedFurnitureId(result.id);
                            setStatus(
                              `Added a ${label.toLowerCase()}${selected ? ` to ${roomLabel(selected)}` : ""}. Drag it, or use the arrow keys and R to turn it.`,
                            );
                          }}
                          className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] text-foreground transition hover:border-primary/60 hover:bg-primary/10"
                        >
                          + {label}
                        </button>
                      );
                    })}
                  </div>
                  {selectedFurniture ? (
                    <div
                      role="group"
                      aria-label={`Edit ${furnitureName(selectedFurniture, marketCode)}`}
                      className="mt-2 flex flex-wrap items-end gap-2 rounded-lg border border-primary/30 bg-primary/5 p-2 text-xs"
                    >
                      <span className="self-center font-semibold text-foreground">
                        {furnitureName(selectedFurniture, marketCode)}
                        {furnitureRotation(selectedFurniture)
                          ? ` · turned ${furnitureRotation(selectedFurniture)}°`
                          : ""}
                      </span>
                      {(
                        [
                          ["w", "Width"],
                          ["h", "Depth"],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="block w-20">
                          <span className="text-[10px] uppercase text-muted-foreground">
                            {label} ({unitLabel})
                          </span>
                          <DraftNumberField
                            min={unitSystem === "imperial" ? 0.7 : 0.2}
                            max={unitSystem === "imperial" ? 19.6 : 6}
                            decimals={2}
                            value={metresToInput(
                              selectedFurniture[key],
                              unitSystem,
                            )}
                            aria-label={`${label} of ${furnitureName(selectedFurniture, marketCode)}`}
                            onCommit={(next) =>
                              commit(
                                (current) =>
                                  updateFurniture(
                                    current,
                                    selectedFurniture.id,
                                    { [key]: typedToMetres(next, unitSystem) },
                                  ),
                                `furniture:${selectedFurniture.id}:${key}`,
                                "resize furniture",
                              )
                            }
                            className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs tabular-nums"
                          />
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          commit(
                            (current) =>
                              rotateFurniture(current, selectedFurniture.id),
                            undefined,
                            "turn furniture",
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 hover:bg-accent"
                      >
                        <RotateCw className="h-3.5 w-3.5" aria-hidden /> Turn
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const result = duplicateFurniture(
                            document,
                            selectedFurniture.id,
                          );
                          if (!result.id) return;
                          commit(result.document, undefined, "copy furniture");
                          setSelectedFurnitureId(result.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 hover:bg-accent"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          commit(
                            (current) =>
                              removeFurniture(current, selectedFurniture.id),
                            undefined,
                            "remove furniture",
                          );
                          setSelectedFurnitureId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-background px-2 py-1 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
                      </button>
                    </div>
                  ) : null}
                  {furnitureWarnings.length > 0 ? (
                    <ul
                      aria-label="Furniture checks"
                      className="mt-2 space-y-1 text-xs text-amber-700 dark:text-amber-400"
                    >
                      {furnitureWarnings.map((issue, index) => (
                        <li key={`${issue.code}-${index}`}>{issue.message}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                {/* The drawing as a solid: the same rooms and openings, seen
                  from above and turned by hand. Off until asked for. */}
                <div
                  data-tutorial="shell"
                  className="rounded-xl border border-border bg-card p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        3D shell
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Rooms, walls and openings as a solid, at your market's
                        wall thicknesses.
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={showShell}
                      aria-controls="preset-shell-3d"
                      onClick={() => setShowShell((open) => !open)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      {showShell ? "Hide 3D shell" : "Show 3D shell"}
                    </button>
                  </div>
                  <div id="preset-shell-3d" hidden={!showShell}>
                    {showShell && (
                      <LazySuspense
                        fallback={
                          <p className="mt-3 text-xs text-muted-foreground">
                            Building the shell…
                          </p>
                        }
                      >
                        <PresetShell3D
                          document={document}
                          marketCode={marketCode}
                          className="mt-3"
                        />
                      </LazySuspense>
                    )}
                  </div>
                </div>
                {/* The chosen room, edited where the eye already is: step it
                  about, step its size, copy it or delete it without scrolling
                  to the inspector. */}
                {selected ? (
                  <div
                    role="group"
                    aria-label={`Quick edit ${roomLabel(selected)}`}
                    className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-2 text-xs"
                  >
                    <span className="min-w-0 max-w-[12rem] truncate font-semibold text-foreground">
                      {roomLabel(selected)}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {lengthReadout(selected.w)} × {lengthReadout(selected.h)}{" "}
                      · {areaReadout(selected.w * selected.h)}
                    </span>
                    <div
                      className="flex items-center gap-0.5"
                      role="group"
                      aria-label="Move the room"
                    >
                      {(
                        [
                          ["Move left", ArrowLeft, -1, 0],
                          ["Move up", ArrowUp, 0, -1],
                          ["Move down", ArrowDown, 0, 1],
                          ["Move right", ArrowRight, 1, 0],
                        ] as const
                      ).map(([label, Icon, dx, dy]) => (
                        <button
                          key={label}
                          type="button"
                          aria-label={label}
                          title={`${label} one grid step (arrow keys; Shift for ten)`}
                          onClick={() => {
                            const grid = presetGridFor(getStoredUnitSystem());
                            nudgeSelected(dx * grid, dy * grid);
                          }}
                          className="rounded-md border border-border bg-background p-1.5 hover:bg-accent"
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      ))}
                    </div>
                    <div
                      className="flex items-center gap-0.5"
                      role="group"
                      aria-label="Resize the room"
                    >
                      {(
                        [
                          ["Narrower", -1, 0, "W−"],
                          ["Wider", 1, 0, "W+"],
                          ["Shallower", 0, -1, "D−"],
                          ["Deeper", 0, 1, "D+"],
                        ] as const
                      ).map(([label, dw, dh, short]) => (
                        <button
                          key={label}
                          type="button"
                          aria-label={label}
                          title={`${label} by ${presetGridFor(getStoredUnitSystem()) === PRESET_GRID_M ? "50 mm" : "1 inch"} (Alt + arrow keys)`}
                          onClick={() => {
                            const grid = presetGridFor(getStoredUnitSystem());
                            resizeSelected(dw * grid * 2, dh * grid * 2);
                          }}
                          className="rounded-md border border-border bg-background px-1.5 py-1 font-semibold tabular-nums hover:bg-accent"
                        >
                          {short}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={duplicateSelected}
                      title={`Duplicate (${MOD_KEY}+D)`}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 hover:bg-accent"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden /> Copy
                    </button>
                    <button
                      type="button"
                      onClick={deleteSelected}
                      title="Delete (Delete key)"
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    Click a room to edit it. Arrow keys move the chosen room
                    (Shift for ten steps), Alt + arrows resize it, [ and ] turn
                    it a degree (Shift for 15°), Delete removes it, {MOD_KEY}+D
                    copies it, {MOD_KEY}+Z undoes and {MOD_KEY}+Shift+Z redoes.
                  </p>
                )}
              </div>

              {/* Live measures, from the drawing */}
              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-4">
                {[
                  [
                    floors > 1 ? `Floor ${floor + 1} area` : "Floor area",
                    areaReadout(floorMeasures.floorAreaM2),
                  ],
                  ...(floors > 1
                    ? ([
                        [
                          "Whole building",
                          `${areaReadout(measures.floorAreaM2)} over ${floors} floors`,
                        ],
                      ] as [string, string][])
                    : []),
                  ["External wall", lengthReadout(floorMeasures.externalWallM)],
                  ["Partitions", lengthReadout(floorMeasures.internalWallM)],
                  ["Circulation", areaReadout(floorMeasures.circulationAreaM2)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                      {label}
                    </dt>
                    <dd className="font-semibold tabular-nums text-foreground">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* What the drawing costs, from the engine that prices a building */}
              <section
                id="studio-cost"
                data-tutorial="cost"
                aria-label="Live cost of the drawing"
                className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-4 shadow-sm"
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary/15 blur-3xl"
                />
                <div className="relative">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                      Live cost
                    </h2>
                    <span
                      className={
                        cost && !cost.priced
                          ? "rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                          : "rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary"
                      }
                    >
                      {cost && !cost.priced
                        ? `Measured · not priced in ${market?.countryName ?? marketCode}`
                        : `Build-to-Roof engine · ${market?.currencyCode ?? "NGN"}`}
                    </span>
                  </div>

                  {cost ? (
                    <>
                      <p
                        className="mt-3 font-display text-3xl font-bold tabular-nums tracking-tight text-foreground"
                        aria-live="polite"
                        data-testid="studio-cost-total"
                      >
                        {cost.priced && cost.grandTotal !== null
                          ? formatMoney(
                              cost.grandTotal,
                              market?.currencyCode ?? "NGN",
                              { decimals: 0 },
                            )
                          : "Not priced"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {cost.priced
                          ? "Estimated total, foundation to roof, updated as you draw."
                          : "The studio's reference prices cover Nigeria only, so it shows no other country's prices in your currency. The quantities below are measured from your drawing; enter local prices in the estimator to cost them."}
                      </p>
                      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                        {[
                          ["Floor area", areaReadout(cost.floorAreaM2)],
                          ["Gross wall", areaReadout(cost.grossWallAreaM2)],
                          ["Net wall", areaReadout(cost.netWallAreaM2)],
                          [
                            "Blocks",
                            cost.blocks === null
                              ? "—"
                              : `${cost.blocks.toLocaleString("en-GB")} pcs`,
                          ],
                        ].map(([label, value]) => (
                          <div
                            key={label}
                            className="rounded-lg border border-border/60 bg-background/70 px-2.5 py-2"
                          >
                            <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
                              {label}
                            </dt>
                            <dd className="font-semibold tabular-nums text-foreground">
                              {value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        {cost.storeys > 1 ? `${cost.storeys} storeys, ` : ""}
                        {cost.blocks !== null
                          ? `${cost.blocks.toLocaleString("en-GB")} blocks across ${cost.blockLines.length} block ${cost.blockLines.length === 1 ? "line" : "lines"} (masonry build); `
                          : ""}
                        the openings take {areaReadout(cost.openingsAreaM2)} out
                        of the walls.
                      </p>
                      {!cost.priced && (
                        <Link
                          to="/build-to-roof-estimator"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          Enter local prices in the Build-to-Roof estimator
                          <ArrowRight className="h-3 w-3" aria-hidden />
                        </Link>
                      )}
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {document.rooms.length === 0
                        ? "Add a room and the quantities and cost appear here."
                        : "The engine could not measure this drawing. Check the issues list for a room or opening it refuses."}
                    </p>
                  )}
                </div>
              </section>

              {engineTotals && (
                <p className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
                  The takeoff engines measure the same drawing at{" "}
                  <strong className="tabular-nums">
                    {areaReadout(engineTotals.floorAreaM2)}
                  </strong>{" "}
                  of floor and{" "}
                  <strong className="tabular-nums">
                    {areaReadout(engineTotals.netWallAreaM2)}
                  </strong>{" "}
                  of net wall, so the plan and its quantities agree.
                </p>
              )}
            </section>

            {/* Inspector */}
            <aside className="space-y-4">
              {/* Plot and walls: the land the plan must fit, and what it is built from */}
              <WallInspector
                document={document}
                floor={floor}
                selectedWallId={selectedWallId}
                unitSystem={unitSystem}
                drawingWall={drawingWall}
                onToggleDrawWall={() => setDrawingWall((on) => !on)}
                onSelectWall={(wallId) => {
                  setSelectedWallId(wallId);
                  if (wallId) {
                    setSelectedId(null);
                    setSelectedOpeningId(null);
                    setSelectedFurnitureId(null);
                  }
                }}
                commit={(next, label) =>
                  commit(next, undefined, label ?? "wall edit")
                }
              />

              <RoomWallPanel
                document={document}
                floor={floor}
                selectedKey={selectedRoomWallKey}
                onSelectKey={(key) => {
                  setSelectedRoomWallKey(key);
                  if (key) {
                    setSelectedId(null);
                    setSelectedWallId(null);
                    setSelectedOpeningId(null);
                    setSelectedFurnitureId(null);
                  }
                }}
                selectedRoomId={selectedId}
                onSelectRoom={(roomId) => {
                  setSelectedRoomWallKey(null);
                  setSelectedId(roomId);
                }}
                unitSystem={unitSystem}
                marketCode={marketCode}
                commit={(next, label) => commit(next, undefined, label)}
              />

              <section
                id="studio-plot"
                data-tutorial="plot"
                aria-label="Plot and walls"
                className={drawerSectionClass(boardView.viewport)}
              >
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Plot and walls
                </h2>
                <div className="mt-3 space-y-3">
                  <PlotInset plan={document} />
                  <label className="block">
                    <span className="text-xs uppercase tracking-wide text-muted-foreground">
                      Plot
                    </span>
                    <select
                      aria-label="Plot size"
                      value={plot?.presetKey ?? (plot ? "custom" : "none")}
                      onChange={(event) => choosePlot(event.target.value)}
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
                    >
                      <option value="none">
                        No plot (check the plan alone)
                      </option>
                      {plotPresets.map((preset) => (
                        <option key={preset.key} value={preset.key}>
                          {preset.label}
                        </option>
                      ))}
                      <option value="custom">
                        {plotPresets.length > 0
                          ? "Custom plot (enter your own size)"
                          : "My plot (enter its surveyed size)"}
                      </option>
                    </select>
                  </label>

                  {plot && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ["widthM", `Plot width (${unitLabel})`],
                            ["depthM", `Plot depth (${unitLabel})`],
                          ] as const
                        ).map(([field, label]) => (
                          <label key={field} className="block">
                            <span className="text-[11px] uppercase text-muted-foreground">
                              {label}
                            </span>
                            <DraftNumberField
                              min={1}
                              max={unitSystem === "imperial" ? 660 : 200}
                              decimals={2}
                              value={metresToInput(plot[field], unitSystem)}
                              aria-label={label}
                              onCommit={(next) => setPlotField(field, next)}
                              className="w-full rounded border border-border bg-background px-2 py-1 text-sm tabular-nums"
                            />
                          </label>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            ["frontSetbackM", "Front"],
                            ["sideSetbackM", "Side"],
                            ["rearSetbackM", "Rear"],
                          ] as const
                        ).map(([field, label]) => (
                          <label key={field} className="block">
                            <span className="text-[11px] uppercase text-muted-foreground">
                              {label} ({unitLabel})
                            </span>
                            <DraftNumberField
                              min={0}
                              max={unitSystem === "imperial" ? 98 : 30}
                              decimals={2}
                              value={metresToInput(plot[field], unitSystem)}
                              aria-label={`${label} setback`}
                              onCommit={(next) => setPlotField(field, next)}
                              className="w-full rounded border border-border bg-background px-2 py-1 text-sm tabular-nums"
                            />
                          </label>
                        ))}
                      </div>

                      {fit && !fit.fits && (
                        <p
                          role="alert"
                          className="rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive"
                        >
                          {[
                            fit.overhang.right > 0
                              ? `${lengthReadout(fit.overhang.right)} too wide`
                              : null,
                            fit.overhang.bottom > 0
                              ? `${lengthReadout(fit.overhang.bottom)} too deep`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" and ")}{" "}
                          for the buildable area. Shrink the building, reduce a
                          setback or enlarge the plot.
                        </p>
                      )}
                      {plot && !buildable && (
                        <p
                          role="alert"
                          className="rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive"
                        >
                          The setbacks leave no buildable area on this plot.
                          Reduce a setback or enter a larger plot.
                        </p>
                      )}
                      {buildable && fit?.fits && (
                        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2 text-xs text-emerald-800 dark:text-emerald-300">
                          Fits, with {lengthReadout(fit.spare.width)} of width
                          and {lengthReadout(fit.spare.depth)} of depth to
                          spare.
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        Setbacks start at{" "}
                        {lengthReadout(DEFAULT_SETBACKS.frontSetbackM)} front
                        and {lengthReadout(DEFAULT_SETBACKS.sideSetbackM)} side
                        and rear. Your planning authority sets the real values,
                        so enter theirs.
                      </p>
                    </>
                  )}

                  <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
                    <label className="block">
                      <span className="text-[11px] uppercase text-muted-foreground">
                        External wall
                      </span>
                      <select
                        aria-label="External wall thickness"
                        value={walls.externalThicknessMm}
                        onChange={(event) =>
                          setWallThickness(
                            "externalThicknessMm",
                            Number(event.target.value),
                          )
                        }
                        className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
                      >
                        {WALL_PRESETS.filter(
                          (preset) => preset.key !== "5inch",
                        ).map((preset) => (
                          <option key={preset.key} value={preset.thicknessMm}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] uppercase text-muted-foreground">
                        Partitions
                      </span>
                      <select
                        aria-label="Internal wall thickness"
                        value={walls.internalThicknessMm}
                        onChange={(event) =>
                          setWallThickness(
                            "internalThicknessMm",
                            Number(event.target.value),
                          )
                        }
                        className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
                      >
                        {WALL_PRESETS.filter(
                          (preset) => preset.key !== "9inch",
                        ).map((preset) => (
                          <option key={preset.key} value={preset.thicknessMm}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Defaults are a 225 mm (9 inch) outer wall and 150 mm (6
                    inch) partitions. The block count follows the thickness you
                    choose and assumes a masonry building.
                  </p>
                </div>
              </section>

              <section className={drawerSectionClass(boardView.viewport)}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    Rooms
                  </h2>
                  <button
                    type="button"
                    onClick={addRoomAndSelect}
                    className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs font-medium hover:bg-accent"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden /> Add
                  </button>
                </div>
                {roomsOnBoard.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {`No rooms ${floors > 1 ? `on floor ${floor + 1} ` : ""}yet. Add one, then name it and hang its doors and windows on the walls.`}
                  </p>
                ) : (
                  <ul
                    className="mt-2 space-y-1"
                    aria-label={
                      floors > 1
                        ? `Rooms on floor ${floor + 1}`
                        : "Rooms in this plan"
                    }
                  >
                    {roomsOnBoard.map((room) => {
                      const isChosen = room.id === selectedId;
                      return (
                        <li key={room.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(room.id);
                              setSelectedOpeningId(null);
                            }}
                            aria-pressed={isChosen}
                            className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left text-sm transition ${
                              isChosen
                                ? "border-primary bg-primary/10 text-foreground"
                                : "border-border hover:bg-accent"
                            }`}
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {room.name.trim() || "Unnamed room"}
                            </span>
                            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                              {areaReadout(room.w * room.h)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section
                data-tutorial="selected-room"
                className={drawerSectionClass(boardView.viewport)}
              >
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Selected room
                </h2>
                {selected ? (
                  <div className="mt-3 space-y-3 text-sm">
                    <label className="block">
                      <span className="text-xs text-muted-foreground">
                        Name
                      </span>
                      <input
                        value={selected.name}
                        aria-label="Room name"
                        onChange={(event) =>
                          patchSelected(
                            { name: event.target.value },
                            `room-name:${selected.id}`,
                          )
                        }
                        className="mt-1 w-full rounded border border-border bg-background px-2 py-1"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-muted-foreground">Use</span>
                      <select
                        value={selected.spaceType}
                        aria-label="Room use"
                        onChange={(event) =>
                          patchSelected({
                            spaceType: event.target.value as SpaceType,
                          })
                        }
                        className="mt-1 w-full rounded border border-border bg-background px-2 py-1"
                      >
                        {SPACE_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {SPACE_TYPE_LABELS[type]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ["x", selected.x, `Left (${inputUnitLabel()})`],
                          ["y", selected.y, `Top (${inputUnitLabel()})`],
                          ["w", selected.w, `Width (${inputUnitLabel()})`],
                          ["h", selected.h, `Depth (${inputUnitLabel()})`],
                        ] as const
                      ).map(([key, metres, label]) => (
                        <label key={key} className="block">
                          <span className="text-xs text-muted-foreground">
                            {label}
                          </span>
                          <DraftNumberField
                            min={
                              key === "x" || key === "y"
                                ? 0
                                : metresToInput(minSideForRoom(selected))
                            }
                            max={metresToInput(
                              key === "x" || key === "y"
                                ? PRESET_MAX_ROOM_M * 10
                                : PRESET_MAX_ROOM_M,
                            )}
                            value={metresToInput(metres)}
                            aria-label={label}
                            step={
                              getStoredUnitSystem() === "imperial"
                                ? 1 / 12
                                : PRESET_GRID_M
                            }
                            onCommit={(next) => {
                              // Typed in the visitor's unit, stored in metres
                              // on that unit's grid: the inch for feet, so
                              // 12 ft is stored as 12 ft and not 11.98.
                              const system = getStoredUnitSystem();
                              commit(
                                (current) =>
                                  setRoomRect(
                                    current,
                                    selected.id,
                                    { [key]: typedToMetres(next, system) },
                                    presetGridFor(system),
                                  ),
                                `room-size:${selected.id}:${key}`,
                                `${key === "x" || key === "y" ? "move" : "resize"} ${roomLabel(selected)}`,
                              );
                            }}
                            className="mt-1 w-full rounded border border-border bg-background px-2 py-1 tabular-nums"
                          />
                          {key === "w" && <FieldHelper guidance="room-width" />}
                          {key === "h" && (
                            <FieldHelper guidance="room-length" />
                          )}
                        </label>
                      ))}
                      <div className="col-span-2">
                        <span className="text-xs text-muted-foreground">
                          Drawn size
                        </span>
                        <p
                          className="mt-1 tabular-nums text-foreground"
                          aria-label="Drawn size"
                        >
                          {lengthReadout(selected.w)} ×{" "}
                          {lengthReadout(selected.h)} ·{" "}
                          {areaReadout(selected.w * selected.h)}
                        </p>
                      </div>
                    </div>

                    <div className="block">
                      <span className="text-xs text-muted-foreground">
                        Rotation
                      </span>
                      <div className="mt-1 flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Turn this room 15 degrees anticlockwise"
                          className="rounded border border-border px-2 py-1 text-sm tabular-nums"
                          onClick={() =>
                            commit(
                              (current) =>
                                setRoomRotation(
                                  current,
                                  selected.id,
                                  roomRotationDeg(selected) - 15,
                                ),
                              `rotate ${roomLabel(selected)}`,
                            )
                          }
                        >
                          −15°
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={359}
                          step={1}
                          value={Math.round(roomRotationDeg(selected))}
                          aria-label="Rotation in degrees"
                          onChange={(event) => {
                            const next = Number(event.target.value);
                            if (!Number.isFinite(next)) return;
                            commit(
                              (current) =>
                                setRoomRotation(current, selected.id, next),
                              `rotate ${roomLabel(selected)}`,
                            );
                          }}
                          className="w-full rounded border border-border bg-background px-2 py-1 text-center tabular-nums"
                        />
                        <button
                          type="button"
                          aria-label="Turn this room 15 degrees clockwise"
                          className="rounded border border-border px-2 py-1 text-sm tabular-nums"
                          onClick={() =>
                            commit(
                              (current) =>
                                setRoomRotation(
                                  current,
                                  selected.id,
                                  roomRotationDeg(selected) + 15,
                                ),
                              `rotate ${roomLabel(selected)}`,
                            )
                          }
                        >
                          +15°
                        </button>
                        <button
                          type="button"
                          aria-label="Square this room to the drawing"
                          className="rounded border border-border px-2 py-1 text-sm"
                          onClick={() =>
                            commit(
                              (current) =>
                                setRoomRotation(current, selected.id, 0),
                              `square ${roomLabel(selected)}`,
                            )
                          }
                        >
                          0°
                        </button>
                      </div>
                      {roomRotationDeg(selected) !== 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Turned {Math.round(roomRotationDeg(selected))}°. The
                          area and the schedule do not change; the outline, wall
                          runs and openings follow the drawing.
                        </p>
                      )}
                    </div>

                    <div className="block">
                      <label className="block">
                        <span className="text-xs text-muted-foreground">
                          Ceiling ({inputUnitLabel()})
                        </span>
                        <DraftNumberField
                          min={metresToInput(PRESET_MIN_CEILING_M)}
                          max={metresToInput(PRESET_MAX_CEILING_M)}
                          value={metresToInput(selected.ceilingM)}
                          aria-label={`Ceiling (${inputUnitLabel()})`}
                          step={
                            getStoredUnitSystem() === "imperial" ? 1 / 12 : 0.05
                          }
                          onCommit={(next) =>
                            patchSelected(
                              {
                                ceilingM:
                                  Math.round(
                                    typedToMetres(next, getStoredUnitSystem()) *
                                      1000,
                                  ) / 1000,
                              },
                              `room-ceiling:${selected.id}`,
                            )
                          }
                          className="mt-1 w-full rounded border border-border bg-background px-2 py-1 tabular-nums"
                        />
                      </label>
                      {roomsOnBoard.some(
                        (room) => room.ceilingM !== selected.ceilingM,
                      ) && (
                        <button
                          type="button"
                          onClick={() => {
                            commit(
                              (current) =>
                                setCeilingOnFloor(
                                  current,
                                  floorOf(selected),
                                  selected.ceilingM,
                                ),
                              undefined,
                              `ceiling on floor ${floorOf(selected) + 1}`,
                            );
                            setStatus(
                              `Every room on floor ${floorOf(selected) + 1} now has a ${lengthReadout(selected.ceilingM)} ceiling.`,
                            );
                          }}
                          className="mt-1 text-[11px] font-medium text-primary hover:underline"
                        >
                          Use this ceiling for every room on floor{" "}
                          {floorOf(selected) + 1}
                        </button>
                      )}
                    </div>
                    <label className="block">
                      <span className="text-xs text-muted-foreground">
                        Floor
                      </span>
                      <select
                        value={floorOf(selected)}
                        aria-label="Room floor"
                        onChange={(event) =>
                          commit((current) =>
                            setRoomFloor(
                              current,
                              selected.id,
                              Number(event.target.value),
                            ),
                          )
                        }
                        className="mt-1 w-full rounded border border-border bg-background px-2 py-1"
                      >
                        {Array.from({ length: floors }, (_, index) => (
                          <option key={index} value={index}>
                            Floor {index + 1}
                          </option>
                        ))}
                      </select>
                    </label>
                    {isStair(selected) &&
                      (() => {
                        const flight = stairFlightFrom(
                          document,
                          floorOf(selected),
                        );
                        const upper = floorOf(selected) + 2;
                        return (
                          <div
                            role="group"
                            aria-label="Staircase"
                            className="space-y-2 rounded-lg border border-border p-2 text-xs"
                          >
                            <p className="font-semibold uppercase tracking-wider text-muted-foreground">
                              Staircase
                            </p>
                            <p
                              className="text-muted-foreground"
                              data-testid="stair-flight"
                            >
                              Rises {lengthReadout(flight.riseMm / 1000)} to
                              floor {upper}: {flight.risers} risers of about{" "}
                              {Math.round(flight.riserMm)} mm and{" "}
                              {flight.treads} treads of {flight.goingMm} mm. A
                              straight flight needs{" "}
                              {lengthReadout(flight.straightRunM)}; a dog-leg
                              fits in {lengthReadout(flight.dogLeg.w)} ×{" "}
                              {lengthReadout(flight.dogLeg.h)}. Planning
                              figures, not a regulation check.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                commit(
                                  (current) =>
                                    alignStairAbove(current, selected.id),
                                  undefined,
                                  `line up stairwell on floor ${upper}`,
                                );
                                setStatus(
                                  `The stairwell on floor ${upper} now sits over this staircase.`,
                                );
                              }}
                              className="w-full rounded border border-border px-2 py-1 hover:bg-accent"
                            >
                              Line up floor {upper}
                            </button>
                          </div>
                        );
                      })()}
                    {selectedOpenings.length > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {selectedOpenings.length} placed openings:{" "}
                        {
                          selectedOpenings.filter(
                            (opening) => opening.category === "window",
                          ).length
                        }{" "}
                        windows,{" "}
                        {
                          selectedOpenings.filter(
                            (opening) => opening.category !== "window",
                          ).length
                        }{" "}
                        doors. The counts the calculators take come from these.
                      </p>
                    ) : (
                      <>
                        {/* Before anything is placed, a room is described by its
                          counts, and those are what the engines price. They stay
                          editable until the first opening is put on a wall. */}
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              ["doors", selected.doors, "Doors"],
                              ["windows", selected.windows, "Windows"],
                            ] as const
                          ).map(([key, value, label]) => (
                            <label key={key} className="block">
                              <span className="text-xs text-muted-foreground">
                                {label}
                              </span>
                              <DraftNumberField
                                min={0}
                                max={99}
                                decimals={0}
                                value={value}
                                aria-label={label}
                                onCommit={(next) =>
                                  patchSelected({
                                    [key]: Math.max(0, Math.round(next)),
                                  })
                                }
                                className="mt-1 w-full rounded border border-border bg-background px-2 py-1 tabular-nums"
                              />
                            </label>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Counted for now. Place one on a wall below to say
                          where it goes; the counted openings are carried onto
                          walls first, so none are lost.
                        </p>
                      </>
                    )}
                    {/* Openings placed on a chosen wall, in the shared openings
                      model's own categories and millimetres, so the schedule
                      the calculators read is these same objects. */}
                    <div
                      data-tutorial="openings"
                      className="space-y-2 rounded-lg border border-border p-2"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Doors and windows
                      </p>
                      {selectedOpenings.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          None placed yet. The room is priced on its{" "}
                          {selected.doors} doors and {selected.windows} windows;
                          place one below to choose the wall.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {selectedOpenings.map((opening) => (
                            <li
                              key={opening.id}
                              className={`space-y-1 rounded border p-2 ${
                                opening.id === selectedOpeningId
                                  ? "border-primary"
                                  : "border-border/60"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium">
                                  {OPENING_CATEGORY_LABELS[opening.category]}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Remove ${OPENING_CATEGORY_LABELS[opening.category]} on the ${opening.wall} wall`}
                                  onClick={() => {
                                    commit((current) =>
                                      removeOpening(
                                        current,
                                        selected.id,
                                        opening.id,
                                      ),
                                    );
                                    setSelectedOpeningId(null);
                                  }}
                                  className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden />
                                </button>
                              </div>
                              <div className="grid grid-cols-2 gap-1">
                                <label className="block">
                                  <span className="text-[10px] uppercase text-muted-foreground">
                                    Type
                                  </span>
                                  <select
                                    value={opening.category}
                                    aria-label={`Type of ${opening.id}`}
                                    onChange={(event) =>
                                      commit((current) =>
                                        updateOpening(
                                          current,
                                          selected.id,
                                          opening.id,
                                          {
                                            category: event.target
                                              .value as OpeningCategory,
                                          },
                                        ),
                                      )
                                    }
                                    className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs"
                                  >
                                    {(
                                      Object.keys(
                                        OPENING_CATEGORY_LABELS,
                                      ) as OpeningCategory[]
                                    ).map((category) => (
                                      <option key={category} value={category}>
                                        {OPENING_CATEGORY_LABELS[category]}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="block">
                                  <span className="text-[10px] uppercase text-muted-foreground">
                                    Wall
                                  </span>
                                  <select
                                    value={opening.wall}
                                    aria-label={`Wall of ${opening.id}`}
                                    onChange={(event) => {
                                      const wall = event.target
                                        .value as PresetOpening["wall"];
                                      // The place the opening held travels with
                                      // it: a window centred on the south wall
                                      // is centred on the east wall too, and a
                                      // door at a corner stays at that corner
                                      // rather than sliding to a new offset.
                                      commit(
                                        (current) =>
                                          updateOpening(
                                            updateOpening(
                                              current,
                                              selected.id,
                                              opening.id,
                                              { wall },
                                            ),
                                            selected.id,
                                            opening.id,
                                            {
                                              offsetMm: offsetOnAnotherWall(
                                                selected,
                                                opening,
                                                wall,
                                              ),
                                            },
                                          ),
                                        `opening:${opening.id}:wall`,
                                        `move the ${OPENING_CATEGORY_LABELS[opening.category].toLowerCase()} to the ${wall} wall`,
                                      );
                                    }}
                                    className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs"
                                  >
                                    {PRESET_WALLS.map((wall) => (
                                      <option key={wall} value={wall}>
                                        {PRESET_WALL_LABELS[wall]}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>
                              <div className="grid grid-cols-2 gap-1">
                                <label className="block">
                                  <span className="text-[10px] uppercase text-muted-foreground">
                                    Style
                                  </span>
                                  <select
                                    value={openingStyleOf(opening)}
                                    aria-label={`Style of ${opening.id}`}
                                    onChange={(event) => {
                                      const style = event.target
                                        .value as OpeningStyle;
                                      const widthMm = widthForStyleChange(
                                        opening,
                                        style,
                                        marketCode,
                                        openingDefaultsForMarket(marketCode)[
                                          opening.category
                                        ].widthMm,
                                      );
                                      commit(
                                        (current) =>
                                          updateOpening(
                                            current,
                                            selected.id,
                                            opening.id,
                                            {
                                              style,
                                              widthMm,
                                              panes: undefined,
                                            },
                                          ),
                                        undefined,
                                        `make it a ${styleOptionsFor(
                                          opening.category,
                                        )
                                          .find(
                                            (entry) => entry.value === style,
                                          )
                                          ?.label.toLowerCase()}`,
                                      );
                                    }}
                                    className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs"
                                  >
                                    {styleOptionsFor(opening.category).map(
                                      (entry) => (
                                        <option
                                          key={entry.value}
                                          value={entry.value}
                                        >
                                          {entry.label}
                                        </option>
                                      ),
                                    )}
                                  </select>
                                </label>
                                {styleHasPaneChoice(opening) ? (
                                  <label className="block">
                                    <span className="text-[10px] uppercase text-muted-foreground">
                                      {opening.category === "window"
                                        ? "Panes"
                                        : "Leaves"}
                                    </span>
                                    <select
                                      value={panesOf(opening)}
                                      aria-label={`${opening.category === "window" ? "Panes" : "Leaves"} of ${opening.id}`}
                                      onChange={(event) =>
                                        commit(
                                          (current) =>
                                            updateOpening(
                                              current,
                                              selected.id,
                                              opening.id,
                                              {
                                                panes: Number(
                                                  event.target.value,
                                                ),
                                              },
                                            ),
                                          `opening:${opening.id}:panes`,
                                          "change the panes",
                                        )
                                      }
                                      className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs tabular-nums"
                                    >
                                      {Array.from(
                                        { length: MAX_PANES },
                                        (_, index) => index + 1,
                                      )
                                        .filter(
                                          (count) =>
                                            !(
                                              (openingStyleOf(opening) ===
                                                "sliding" ||
                                                openingStyleOf(opening) ===
                                                  "bifold") &&
                                              count < 2
                                            ),
                                        )
                                        .map((count) => (
                                          <option key={count} value={count}>
                                            {count}
                                          </option>
                                        ))}
                                    </select>
                                  </label>
                                ) : null}
                              </div>
                              {/* Every wall has three places a plan reaches
                                  for, and one click puts the opening on one:
                                  a door centred, a window at a corner. The
                                  offsets run left to right along a horizontal
                                  wall and top to bottom along a vertical one,
                                  which the caption says rather than leaving the
                                  reader to guess which end is the start. */}
                              <div
                                role="group"
                                aria-label={`Place of this opening on the ${opening.wall} wall`}
                                className="grid grid-cols-3 gap-1"
                              >
                                {OPENING_POSITIONS.map((position) => {
                                  const at = openingPositionOf(
                                    selected,
                                    opening,
                                  );
                                  const active = at === position;
                                  return (
                                    <button
                                      key={position}
                                      type="button"
                                      aria-pressed={active}
                                      aria-label={`${OPENING_POSITION_LABELS[position]} of the ${opening.wall} wall`}
                                      onClick={() =>
                                        commit(
                                          (current) =>
                                            updateOpening(
                                              current,
                                              selected.id,
                                              opening.id,
                                              {
                                                offsetMm: openingOffsetFor(
                                                  selected,
                                                  opening.wall,
                                                  opening.widthMm,
                                                  position,
                                                ),
                                              },
                                            ),
                                          `opening:${opening.id}:place`,
                                          `${position === "centre" ? "centre" : `move to the ${position} of`} the ${opening.wall} wall`,
                                        )
                                      }
                                      className={`rounded border px-1 py-0.5 text-[11px] transition ${
                                        active
                                          ? "border-primary bg-primary/10 font-medium text-foreground"
                                          : "border-border text-muted-foreground hover:border-primary/60 hover:bg-accent"
                                      }`}
                                    >
                                      {OPENING_POSITION_LABELS[position]}
                                    </button>
                                  );
                                })}
                              </div>
                              <p className="text-[10px] text-muted-foreground">
                                Measured from the{" "}
                                {OPENING_WALL_START_CORNER[opening.wall]}, or
                                drag the opening on the board.
                              </p>
                              <div className="grid grid-cols-4 gap-1">
                                {(
                                  [
                                    ["widthMm", opening.widthMm, "W mm"],
                                    ["heightMm", opening.heightMm, "H mm"],
                                    ["sillMm", opening.sillMm ?? 0, "Sill mm"],
                                    ["offsetMm", opening.offsetMm, "At mm"],
                                  ] as const
                                ).map(([key, value, label]) => (
                                  <label key={key} className="block">
                                    <span className="text-[10px] uppercase text-muted-foreground">
                                      {label}
                                    </span>
                                    <DraftNumberField
                                      min={
                                        key === "widthMm" || key === "heightMm"
                                          ? 100
                                          : 0
                                      }
                                      max={PRESET_MAX_ROOM_M * 1000}
                                      decimals={0}
                                      value={value}
                                      aria-label={`${label} of ${opening.id}`}
                                      onCommit={(next) =>
                                        commit(
                                          (current) =>
                                            updateOpening(
                                              current,
                                              selected.id,
                                              opening.id,
                                              {
                                                [key]: Math.round(next),
                                              },
                                            ),
                                          `opening:${opening.id}:${key}`,
                                        )
                                      }
                                      className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs tabular-nums"
                                    />
                                  </label>
                                ))}
                              </div>
                              {opening.category !== "window" &&
                                ["single", "double", "bifold"].includes(
                                  openingStyleOf(opening),
                                ) && (
                                  <div className="grid grid-cols-2 gap-1">
                                    <button
                                      type="button"
                                      aria-label={`Hinge side of ${opening.id}`}
                                      onClick={() =>
                                        commit(
                                          (current) =>
                                            updateOpening(
                                              current,
                                              selected.id,
                                              opening.id,
                                              {
                                                hinge:
                                                  opening.hinge === "end"
                                                    ? "start"
                                                    : "end",
                                              },
                                            ),
                                          undefined,
                                          "flip door hinge",
                                        )
                                      }
                                      className="rounded border border-border px-1 py-0.5 text-[11px] hover:bg-accent"
                                    >
                                      Hinge:{" "}
                                      {opening.hinge === "end"
                                        ? "far end"
                                        : "near end"}
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Swing of ${opening.id}`}
                                      onClick={() =>
                                        commit(
                                          (current) =>
                                            updateOpening(
                                              current,
                                              selected.id,
                                              opening.id,
                                              {
                                                swing:
                                                  opening.swing === "out"
                                                    ? "in"
                                                    : "out",
                                              },
                                            ),
                                          undefined,
                                          "flip door swing",
                                        )
                                      }
                                      className="rounded border border-border px-1 py-0.5 text-[11px] hover:bg-accent"
                                    >
                                      Opens{" "}
                                      {opening.swing === "out"
                                        ? "outward"
                                        : "inward"}
                                    </button>
                                  </div>
                                )}
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* The sizes a plan reaches for, placed on the chosen wall in one click */}
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase text-muted-foreground">
                          Standard sizes on the {openingWall} wall
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {openingPalette.map((entry) => (
                            <button
                              key={entry.key}
                              type="button"
                              onClick={() =>
                                commit((current) =>
                                  addOpening(
                                    current,
                                    selected.id,
                                    {
                                      category: entry.category,
                                      wall: openingWall,
                                      widthMm: entry.widthMm,
                                      heightMm: entry.heightMm,
                                    },
                                    marketCode,
                                  ),
                                )
                              }
                              className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] text-foreground transition hover:border-primary/60 hover:bg-primary/10"
                            >
                              {entry.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Four walls, one click each: the type chosen below,
                          placed in the middle of that wall. "South centre" is
                          a place a draughtsman asks for by name, and asking for
                          it should not mean placing a door and then nudging it
                          until the numbers agree. */}
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase text-muted-foreground">
                          Place a{" "}
                          {OPENING_CATEGORY_LABELS[
                            openingCategory
                          ].toLowerCase()}{" "}
                          in the middle of
                        </span>
                        <div
                          role="group"
                          aria-label="Place a new opening in the middle of a wall"
                          className="grid grid-cols-2 gap-1"
                        >
                          {PRESET_WALLS.map((wall) => (
                            <button
                              key={wall}
                              type="button"
                              onClick={() => {
                                commit(
                                  (current) => {
                                    const room = current.rooms.find(
                                      (entry) => entry.id === selected.id,
                                    );
                                    if (!room) return current;
                                    // The width the market's own opening model
                                    // gives this type, said explicitly so the
                                    // centred offset is computed from the same
                                    // number the opening is placed at. Reading
                                    // the width back afterwards centred the
                                    // wrong opening: placing the first opening
                                    // on a room also carries its counted doors
                                    // and windows onto walls, and the counted
                                    // door was the first new one in the list.
                                    const widthMm =
                                      openingDefaultsForMarket(marketCode)[
                                        openingCategory
                                      ].widthMm;
                                    return addOpening(
                                      current,
                                      selected.id,
                                      {
                                        category: openingCategory,
                                        wall,
                                        widthMm,
                                        offsetMm: openingOffsetFor(
                                          room,
                                          wall,
                                          widthMm,
                                          "centre",
                                        ),
                                      },
                                      marketCode,
                                    );
                                  },
                                  undefined,
                                  `place a ${OPENING_CATEGORY_LABELS[openingCategory].toLowerCase()} centred on the ${wall} wall`,
                                );
                                setOpeningWall(wall);
                              }}
                              className="rounded border border-border px-1.5 py-1 text-[11px] capitalize hover:border-primary/60 hover:bg-primary/10"
                            >
                              {wall} centre
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1">
                        <label className="block">
                          <span className="text-[10px] uppercase text-muted-foreground">
                            Add a
                          </span>
                          <select
                            value={openingCategory}
                            aria-label="New opening type"
                            onChange={(event) =>
                              setOpeningCategory(
                                event.target.value as OpeningCategory,
                              )
                            }
                            className="w-full rounded border border-border bg-background px-1 py-1 text-xs"
                          >
                            {(
                              Object.keys(
                                OPENING_CATEGORY_LABELS,
                              ) as OpeningCategory[]
                            ).map((category) => (
                              <option key={category} value={category}>
                                {OPENING_CATEGORY_LABELS[category]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="text-[10px] uppercase text-muted-foreground">
                            On the
                          </span>
                          <select
                            value={openingWall}
                            aria-label="New opening wall"
                            onChange={(event) =>
                              setOpeningWall(
                                event.target.value as PresetOpening["wall"],
                              )
                            }
                            className="w-full rounded border border-border bg-background px-1 py-1 text-xs"
                          >
                            {PRESET_WALLS.map((wall) => (
                              <option key={wall} value={wall}>
                                {PRESET_WALL_LABELS[wall]}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          commit((current) =>
                            addOpening(
                              current,
                              selected.id,
                              { category: openingCategory, wall: openingWall },
                              marketCode,
                            ),
                          );
                        }}
                        className="w-full rounded border border-border px-2 py-1 text-xs hover:bg-accent"
                      >
                        Place opening
                      </button>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={duplicateSelected}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-accent"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={deleteSelected}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                        room
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Click a room on the drawing, or pick one above, to edit
                      its name, use, position, size, doors and windows.
                    </p>
                    <button
                      type="button"
                      onClick={addRoomAndSelect}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Add a room
                    </button>
                  </div>
                )}
              </section>

              <section
                data-tutorial="checks"
                className={drawerSectionClass(boardView.viewport)}
              >
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Checks
                </h2>
                {issues.length === 0 ? (
                  <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
                    The drawing passes every check: no overlapping rooms, no
                    room narrower than its use allows, and every room touches
                    the plan.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2 text-sm">
                    {issues.map((issue, index) => (
                      <li
                        key={`${issue.code}-${index}`}
                        className={
                          issue.level === "error"
                            ? "text-red-700 dark:text-red-400"
                            : "text-amber-700 dark:text-amber-400"
                        }
                      >
                        {issue.level === "error" ? "Error: " : "Check: "}
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-xs text-muted-foreground">
                  {errors.length === 0
                    ? "Ready to save and measure."
                    : `${errors.length} error${errors.length === 1 ? "" : "s"} to fix before this plan is buildable.`}
                </p>
              </section>

              <section
                data-tutorial="start-from"
                className={drawerSectionClass(boardView.viewport)}
              >
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Start from a published plan
                </h2>
                <label className="mt-2 block text-sm">
                  <span className="text-xs text-muted-foreground">
                    Building type
                  </span>
                  <select
                    aria-label="Start from a building type"
                    value=""
                    onChange={(event) => startFromType(event.target.value)}
                    className="mt-1 w-full rounded border border-border bg-background px-2 py-1"
                  >
                    <option value="">Choose a type…</option>
                    {BUILDING_TYPE_CATALOGUE.map((type) => (
                      <option key={type.key} value={type.key}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="mt-2 text-xs text-muted-foreground">
                  Seeds the board with that type's economy plan, which you can
                  then reshape.
                </p>
              </section>

              {/* Reading a drawing the visitor already has: the plan comes in as
                rooms and sizes, and the studio draws the rest. */}
              <section className={drawerSectionClass(boardView.viewport)}>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Read a plan from a photo
                </h2>
                <p className="mt-2 text-xs text-muted-foreground">
                  Photograph a printed or hand-drawn plan and the studio reads
                  the room names, dimensions, and the doors and windows it marks
                  off it. Sizes are read in your units (
                  {getStoredUnitSystem() === "imperial"
                    ? "feet and inches"
                    : "metres"}
                  ); check the openings against the drawing before measuring.
                </p>
                <OcrDrawingReader
                  marketCode={marketCode}
                  useLabel="Use this plan on the board"
                  onUse={(next, result) => {
                    commit(next);
                    setSelectedId(null);
                    setStatus(
                      `Read ${result.review.roomsFound} room${result.review.roomsFound === 1 ? "" : "s"} from the drawing. Place the doors and windows, then measure.`,
                    );
                  }}
                />
              </section>

              {/* The account library. The browser save above is the guest path;
                this one follows the account to any device. */}
              <section className={drawerSectionClass(boardView.viewport)}>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Saved to your account
                </h2>
                {!accountLibraryAvailable() ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    The account library is not available on this build. Saving
                    in this browser still works.
                  </p>
                ) : !user ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    <Link to="/login" className="text-primary underline">
                      Sign in
                    </Link>{" "}
                    to keep presets on your account and open them on any device.
                    Until then, saving in this browser still works.
                  </p>
                ) : (
                  <div className="mt-2 space-y-3 text-sm">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={accountBusy || document.rooms.length === 0}
                        onClick={async () => {
                          setAccountBusy(true);
                          // The drawing this save is for. If another drawing
                          // is loaded before the save comes back, the saved
                          // preset is not linked to it, so the next save
                          // cannot overwrite this one with a different plan.
                          const savingGeneration = drawingGeneration.current;
                          try {
                            const saved = await saveAccountPreset(
                              user.id,
                              document,
                              accountPresetId,
                            );
                            if (
                              drawingGeneration.current === savingGeneration
                            ) {
                              setAccountPresetId(saved.id);
                            }
                            setAccountPresets((entries) => [
                              saved,
                              ...entries.filter(
                                (entry) => entry.id !== saved.id,
                              ),
                            ]);
                            setStatus(
                              accountPresetId
                                ? `Updated "${saved.name}" in your library.`
                                : `Saved "${saved.name}" to your library.`,
                            );
                          } catch {
                            setStatus("Could not save to your library.");
                          } finally {
                            setAccountBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden />
                        {accountPresetId
                          ? "Update in library"
                          : "Save to library"}
                      </button>
                      {accountPresetId && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountPresetId(null);
                            setStatus(
                              "The next save will create a new preset.",
                            );
                          }}
                          className="rounded border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-accent"
                        >
                          Save as new
                        </button>
                      )}
                    </div>
                    {accountPresets.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No presets on your account yet.
                      </p>
                    ) : (
                      <ul className="divide-y divide-border">
                        {accountPresets.map((entry) => (
                          <li
                            key={entry.id}
                            className="flex items-center justify-between gap-2 py-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                loadDrawing(entry.document);
                                setAccountPresetId(entry.id);
                                setStatus(
                                  `Opened "${entry.name}" from your library.`,
                                );
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <span className="block truncate font-medium text-foreground">
                                {entry.name}
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                {entry.floors}{" "}
                                {entry.floors === 1 ? "floor" : "floors"} ·{" "}
                                {new Date(entry.updatedAt).toLocaleDateString()}
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${entry.name} from your library`}
                              onClick={async () => {
                                try {
                                  await deleteAccountPreset(user.id, entry.id);
                                  setAccountPresets((entries) =>
                                    entries.filter(
                                      (item) => item.id !== entry.id,
                                    ),
                                  );
                                  if (accountPresetId === entry.id) {
                                    setAccountPresetId(null);
                                  }
                                  setStatus(`Deleted "${entry.name}".`);
                                } catch {
                                  setStatus("Could not delete that preset.");
                                }
                              }}
                              className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {accountCursor && (
                      <button
                        type="button"
                        disabled={accountLoadingMore}
                        onClick={loadMoreAccountPresets}
                        className="w-full rounded border border-border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
                      >
                        {accountLoadingMore
                          ? "Loading more plans…"
                          : "Show more saved plans"}
                      </button>
                    )}
                  </div>
                )}
              </section>

              <section className={drawerSectionClass(boardView.viewport)}>
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Saved in this browser
                </h2>
                {library.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Nothing saved yet. Save a preset and it stays on this
                    device.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-border text-sm">
                    {library.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            loadDrawing(entry.document);
                            setStatus(`Opened "${entry.name}".`);
                          }}
                          className="text-left hover:text-primary"
                        >
                          <span className="font-medium">{entry.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {entry.document.rooms.length} rooms ·{" "}
                            {areaReadout(
                              measuresOf(entry.document).floorAreaM2,
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${entry.name}`}
                          onClick={() => {
                            const next = library.filter(
                              (item) => item.id !== entry.id,
                            );
                            setLibrary(next);
                            if (!writeLibrary(next)) {
                              setStatus(
                                `"${entry.name}" was removed from this list, but the browser would not update its storage, so it may return when the page reloads.`,
                              );
                            }
                          }}
                          className="text-muted-foreground hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <button
                type="button"
                onClick={() => {
                  commit(
                    emptyPreset("Untitled plan", marketCode),
                    undefined,
                    "clear the board",
                  );
                  setSelectedId(null);
                  setSelectedOpeningId(null);
                  setFloor(0);
                  setStatus("Board cleared. Undo brings the plan back.");
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                <RotateCcw className="h-4 w-4" aria-hidden /> Clear the board
              </button>
            </aside>
          </div>
        </FeatureGate>

        <StudioTutorialGuide
          mode={tutorialMode}
          onModeChange={setChosenTutorialMode}
          onShowStep={openTutorial}
        />

        {tutorialStart !== null ? (
          <StudioTutorial
            key={tutorialStart}
            mode={tutorialMode}
            onModeChange={setChosenTutorialMode}
            startAt={tutorialStart}
            onClose={closeTutorial}
          />
        ) : null}

        <section
          id="studio-how"
          aria-labelledby="studio-how-heading"
          className="scroll-mt-24 pt-6"
        >
          <h2
            id="studio-how-heading"
            className="font-display text-2xl font-bold tracking-tight"
          >
            How it works
          </h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STUDIO_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="relative rounded-2xl border border-border bg-card p-5"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {index + 1}
                </span>
                <h3 className="mt-3 font-display text-base font-bold">
                  {step.title}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <AdSlot slotKey="calculator_mid" className="my-2" />

        <section
          id="studio-faq"
          aria-labelledby="studio-faq-heading"
          className="scroll-mt-24"
        >
          <h2
            id="studio-faq-heading"
            className="font-display text-2xl font-bold tracking-tight"
          >
            Questions
          </h2>
          <dl className="mt-4 grid gap-4 md:grid-cols-2">
            {PLAN_STUDIO_FAQS.map((entry) => (
              <div
                key={entry.question}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <dt className="font-semibold text-foreground">
                  {entry.question}
                </dt>
                <dd className="mt-2 text-sm text-muted-foreground">
                  {entry.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <RelatedTools
          title="Measure and price the plan you draw"
          links={[
            {
              label: "Floor plan OCR",
              path: FLOOR_PLAN_OCR_PATH,
              description: "Read rooms and sizes off a photo of a drawing",
            },
            {
              label: "Build-to-Roof Estimator",
              path: "/build-to-roof-estimator",
              description: "Foundation to roof materials and cost",
            },
            {
              label: "Design plans",
              path: "/design-plans",
              description: "Published plans with room and opening schedules",
            },
            {
              label: "Building types",
              path: "/building-types",
              description: "Room schedules for every building type",
            },
          ]}
        />

        <EstimateDisclaimer text="Plan Studio measures the rooms you draw and prices them with reference rates where your market has them. It is not an architectural or structural design: have a qualified professional check the plan, the setbacks and the quantities before you build, order or quote." />
      </Container>
    </div>
  );
}

/** The four things the studio answers, shown above the board. */
const STUDIO_HIGHLIGHTS = [
  {
    icon: PencilRuler,
    title: "Draw room by room",
    body: "A 50 mm grid, every floor, and the outline reshaped by dragging a wall.",
  },
  {
    icon: DoorOpen,
    title: "Doors and windows",
    body: "Standard sizes for your market, placed on the chosen wall in one click.",
  },
  {
    icon: LandPlot,
    title: "Fit to the plot",
    body: "Plot size and setbacks in your units, with a site plan drawn to scale.",
  },
  {
    icon: Coins,
    title: "Quantities and cost",
    body: "Areas and blocks in every market; cost where the market has reference prices.",
  },
] as const;

/** From a blank board to a priced building. */
const STUDIO_STEPS = [
  {
    title: "Start a plan",
    body: "Open a published plan, read one from a photo, or start with a blank board and add rooms.",
  },
  {
    title: "Draw and place openings",
    body: "Size and move each room, draw the other floors, and hang doors and windows on the walls.",
  },
  {
    title: "Check the plot",
    body: "Choose your plot and setbacks. A building that runs past a setback is flagged and cannot be handed on.",
  },
  {
    title: "Measure and price",
    body: "Read the live quantities, then use the plan in the calculators so every trade measures the same rooms.",
  },
] as const;

/** The grid, written the way a drawing sheet states it. */
const PRESET_GRID_LABEL = "50 mm";
