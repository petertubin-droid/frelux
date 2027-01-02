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

import { StudioDrawingSheet } from "@/components/plans/StudioDrawingSheet";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useDeferredValue,
  useState,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Copy,
  Footprints,
  Download,
  FileImage,
  FileText,
  GraduationCap,
  RotateCw,
  Sofa,
  Waves,
  Expand,
  Diamond,
  ArrowLeftRight,
  Magnet,
  Grid2x2,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Trash2,
  Undo2,
  Upload,
  LayoutGrid,
  Minimize2,
  MonitorSmartphone,
  DoorOpen,
  AppWindow,
  X,
  PanelRightClose,
  PanelRightOpen,
  Check,
  CircleDot,
} from "lucide-react";
import {
  shapeDraftWithPoint,
  startShapeDraft,
  shapePreview,
  type WallShapeDraft,
} from "@/components/plans/WallShapeTool";
import { OpeningPlacer } from "@/components/plans/OpeningPlacer";
import type { WallPointPick } from "@/lib/plans/wall-pick";
import {
  hasCustomPolygon,
  resetRoomShape,
  stretchRoomByPoints,
  type StretchMode,
} from "@/lib/plans/elastic-stretch";

import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import SectionJumpNav from "@/components/ui/SectionJumpNav";
import AdSlot from "@/components/ui/AdSlot";
import { BrowserLibrarySection } from "@/components/plans/studio/BrowserLibrarySection";
import { ChecksSection } from "@/components/plans/studio/ChecksSection";
import { LiveCostSection } from "@/components/plans/studio/LiveCostSection";
import { OcrReaderSection } from "@/components/plans/studio/OcrReaderSection";
import { PlotSection } from "@/components/plans/studio/PlotSection";
import { RoomListSection } from "@/components/plans/studio/RoomListSection";
import { SelectedRoomSection } from "@/components/plans/studio/SelectedRoomSection";
import { StartFromSection } from "@/components/plans/studio/StartFromSection";
import {
  buildNigerianTemplateDocument,
  listNigerianTemplateSummaries,
} from "@/lib/plans/nigerian-house-templates";
import { AccountLibrarySection } from "@/components/plans/studio/AccountLibrarySection";
import {
  StudioAboutThisTool,
  StudioFaq,
  StudioHighlights,
  StudioHowItWorks,
  StudioRelatedAndDisclaimer,
} from "@/components/plans/studio/StudioPageSections";
import {
  areaReadout,
  IS_MAC,
  BOARD_SIZE_KEY,
  BOARD_SIZE_LABELS,
  BOARD_SIZES,
  type BoardSize,
  hasStoredBoardSize,
  isTypingTarget,
  lengthReadout,
  routesKeyToBoard,
  createCursorStore,
  MOD_KEY,
  PRESET_GRID_LABEL,
  roomLabel,
  storedBoardSize,
  typedToMetres,
} from "@/components/plans/studio/studio-helpers";
import { usePlanStudioSettings } from "@/lib/plans/plan-studio-settings";
import {
  readLibrary,
  type SavedPreset,
  writeLibrary,
} from "@/lib/plans/local-library";
import {
  AutosaveBadge,
  useAutosaveStore,
} from "@/components/plans/studio/AutosaveBadge";
import {
  clearAutosaveDraft,
  formatAutosaveTime,
  isMeaningfulDraft,
  readAutosaveDraft,
  writeAutosaveDraft,
} from "@/lib/plans/studio-autosave";
import {
  PLAN_STUDIO_DESCRIPTION,
  PLAN_STUDIO_FEATURE_LIST,
  PLAN_STUDIO_KEYWORDS,
  PLAN_STUDIO_LANGUAGES,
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
  boardFrameStyle,
  isDesktop,
  isPhone,
  showDesktopNote,
} from "@/lib/plans/board-view";
import { useBoardView } from "@/lib/plans/use-board-view";
import {
  createBoardViewportStore,
  nextRulerUnit,
  type RulerUnit,
} from "@/lib/plans/board-grid-ruler";
import {
  QUICK_SPACES,
  nextSpaceName,
  openingToolTarget,
  type QuickSpace,
} from "@/lib/plans/space-palette";
import { describeBoardSelection } from "@/lib/plans/board-selection";
import { BoardSelectionBar } from "@/components/plans/studio/BoardSelectionBar";
import { StudioErrorBoundary } from "@/components/plans/studio/StudioErrorBoundary";
import { HeldWhileDragging } from "@/components/plans/studio/HeldWhileDragging";
import {
  defaultInspectorState,
  effectiveInspectorState,
  openForSelection,
  pageColumns,
  pageGridColumns,
  pageRailShowsLabels,
  railShowsLabels,
  setAllInspectorGroups,
  studioGridStyle,
  inspectorStartsOpen,
  toggleInspectorGroup,
  toolTileClass,
  workspaceLayout,
  type InspectorGroupId,
  type InspectorOpenState,
} from "@/lib/plans/studio-layout";
import {
  StudioBoardRuler,
  InspectorGroup,
  ToolGroup,
  ToolLabel,
  StudioBrandMark,
} from "@/components/plans/studio/StudioChrome";
import { lazy, Suspense as LazySuspense } from "react";
import { planCostDetailed } from "@/lib/plans/plan-costing";
import { coveringRateKey } from "@/lib/plans/roof-takeoff";
import { resolveRoofTakeoffRates } from "@/lib/plans/roof-rates";
import { downloadBlob } from "@/lib/plans/plan-export";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import { useSearchParams } from "react-router-dom";
import { SITE_URL, useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import {
  PRESET_GRID_M,
  presetGridFor,
  addFloor,
  addRoom,
  nextRoomId,
  placeOpening,
  addStaircase,
  stairFlightFrom,
  DEFAULT_SETBACKS,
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
  nudgeOutlineSegment,
  outlineOf,
  parsePreset,
  plotFit,
  plotOf,
  removeFloor,
  removeRoom,
  OUTDOOR_SPACE_SIZE_M,
  OUTDOOR_SPACE_TYPES,
  promoteCountedOpening,
  removeOpening,
  roomOpenings,
  scaleFloorPlan,
  serializePreset,
  setRoomRect,
  setRoomRotation,
  roomRotationDeg,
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
  openingDefaultsForMarket,
  type OpeningCategory,
} from "@/lib/estimation/openings";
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
  listAccountPresets,
  mergeAccountPage,
  type AccountCursor,
  type AccountPreset,
} from "@/lib/plans/preset-library";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { takeOcrDocument } from "@/lib/plans/ocr-handoff";
import { resolvePlanFromQuery } from "@/lib/plans/plan-handoff";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import {
  draftsToSchedule,
  scheduleTotals,
} from "@/lib/measurement/building-schedule";
import { SPACE_TYPE_LABELS } from "@/lib/measurement/types";
import { useAuthSafe } from "@/lib/auth";
import { useMarket } from "@/lib/international/market-context";
import AuditTrackNextSteps from "@/components/audit-track/AuditTrackNextSteps";
import { baselineFromPlanCost } from "@/lib/quote-audit/estimate-baseline";
import FeatureGate from "@/components/entitlements/FeatureGate";
import FeedbackInlineNote from "@/components/FeedbackInlineNote";
import {
  getStoredUnitSystem,
  inputUnitLabel,
  metresToInput,
} from "@/lib/international/units-display";
import { useBuildingSize } from "@/lib/measurement/building-size-context";
import { rememberSelectedPlan } from "@/lib/plans/selected-plan-store";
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
  outdoorSpaceIcon,
  quickSpaceIcon,
} from "@/components/plans/studio/space-icons";

/**
 * On a narrow rail every tile shows its icon over a short caption, at a fixed
 * width so the palette reads as an even grid of named buttons.
 */
/**
 * A phone's page palette: each group one row that scrolls sideways, with a
 * soft edge so the row reads as continuing past the screen.
 */
const PHONE_RAIL_ROWS =
  "[&>[role=group]]:space-y-1.5 [&>[role=group]>div]:flex-nowrap [&>[role=group]>div]:overflow-x-auto [&>[role=group]>div]:overscroll-x-contain [&>[role=group]>div]:pb-1 [&>[role=group]>div]:[scrollbar-width:none] [&>[role=group]>div]:[mask-image:linear-gradient(to_right,#000_88%,transparent)] [&>[role=group]>div]:snap-x [&_.studio-tool]:snap-start";

const RAIL_CAPTION_TILES =
  "[&_.studio-tool]:w-[4.75rem] [&_.studio-tool]:shrink-0 [&_.studio-tool]:flex-col [&_.studio-tool]:justify-center [&_.studio-tool]:gap-1 [&_.studio-tool]:px-1 [&_.studio-tool]:py-1.5";
import {
  addWall,
  moveWall,
  moveWallEnd,
  moveWallOpening,
  placeWallCentre,
  removeWall,
  rotateWallBy,
  wallIssues,
  wallLengthMm,
  wallsOnFloor,
} from "@/lib/plans/partition-walls";
import {
  reshapeWallSection,
  shapeOf,
  WALL_SECTION_MIN_BEND_MM,
} from "@/lib/plans/wall-shape";
import {
  duplicateRoom,
  nudgeRoom,
  roomsWithErrors,
} from "@/lib/plans/room-edit";

import { useLanguage } from "@/lib/i18n";
import {
  buildParametricRoof,
  roofSettingsOf,
} from "@/lib/plans/roof-parametric";
import { roofOverlayOf } from "@/lib/plans/roof-plan";
import { withMarketDefaults } from "@/lib/plans/market-drawing-defaults";
import RoofStudioPanel from "@/components/plans/RoofStudioPanel";
import { fill } from "@/lib/diaspora/display";
import { StudioStatusBar } from "@/components/plans/studio/StudioStatusBar";
import { StudioShortcutsSheet } from "@/components/plans/studio/StudioShortcutsSheet";

const PresetShell3D = lazy(() => import("@/components/plans/PresetShell3D"));

/**
 * How often the cost, plot and checks catch up with the drawing while a drag
 * runs: often enough to read as live, rarely enough that working them out
 * does not hold the board back on a phone.
 */
const DRAG_READOUT_MS = 250;

/** How long a note about the last action stays above the board. */
export const STATUS_NOTE_MS = 7000;

export default function PlanStudio() {
  const { t } = useLanguage();
  const { market } = useMarket();
  const marketCode = market?.marketCode ?? "NG";
  const sharedBuilding = useBuildingSize();

  const structuredDataArray = useMemo(
    () => [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Plan Studio",
        url: `${SITE_URL}${PLAN_STUDIO_PATH}/`,
        description: PLAN_STUDIO_DESCRIPTION,
        applicationCategory: "DesignApplication",
        applicationSubCategory: "Floor Plan Drawing and Construction Costing",
        operatingSystem: "Web",
        browserRequirements: "Requires JavaScript and HTML5 Canvas/SVG",
        isAccessibleForFree: true,
        inLanguage: [...PLAN_STUDIO_LANGUAGES],
        keywords: PLAN_STUDIO_KEYWORDS,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        featureList: [...PLAN_STUDIO_FEATURE_LIST],
      },
    ],
    [],
  );

  useSeo({
    title: PLAN_STUDIO_TITLE,
    description: PLAN_STUDIO_DESCRIPTION,
    canonicalPath: PLAN_STUDIO_PATH,
    ogType: "website",
    keywords: PLAN_STUDIO_KEYWORDS,
    structuredDataArray,
  });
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
    () =>
      createHistory<PresetDocument>(
        withMarketDefaults(
          emptyPreset("Untitled plan", marketCode),
          marketCode,
        ),
      ),
  );
  const document = history.present;
  // The market is often known only after the first paint (a saved setting or
  // the visitor's location). A board nobody has drawn on yet takes it on, so a
  // US visitor's blank drawing is a US building, not the first market guessed.
  useEffect(() => {
    if (history.past.length > 0 || history.future.length > 0) return;
    if (document.rooms.length > 0) return;
    if ((document.marketCode || "") === marketCode) return;
    dispatchHistory({
      type: "replace",
      value: withMarketDefaults(
        {
          ...emptyPreset(document.name || "Untitled plan", marketCode),
          id: document.id,
        },
        marketCode,
      ),
    });
  }, [marketCode, document, history.past.length, history.future.length]);
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const nextUndo = undoLabel(history);
  const nextRedo = redoLabel(history);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** The wall drawn by hand that the panel and the board are working on. */
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  /** Draw mode: the next press and drag on the board draws a wall. */
  const [drawingWall, setDrawingWall] = useState(false);
  /** A room picked up on the board (double click or M), and the M request. */
  const [carryingRoomId, setCarryingRoomId] = useState<string | null>(null);
  /** The pointer's place on the plan, for the status bar; see createCursorStore. */
  const [cursorStore] = useState(createCursorStore);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [carryRequest, setCarryRequest] = useState<{
    roomId: string;
    nonce: number;
  } | null>(null);
  /** When true alongside drawingWall, dragging creates a curved arc wall. */
  const [drawingCurve, setDrawingCurve] = useState(false);
  /** Elastic stretch mode: map two points to pull any wall or corner across a gap. */
  const [stretchingRoom, setStretchingRoom] = useState(false);
  const [stretchMode, setStretchMode] = useState<StretchMode>("area");
  /** Signed bow depth (mm) used by curved wall draw mode. */
  const [curveDepthMm, setCurveDepthMm] = useState(600);
  /** Reshaping a stretch of the selected hand-drawn wall. */
  const [shapeDraft, setShapeDraft] = useState<WallShapeDraft | null>(null);
  /** Tap a wall to put a door or window there. */
  const [placingOpening, setPlacingOpening] = useState(false);
  const [openingPick, setOpeningPick] = useState<WallPointPick | null>(null);
  /** The wall between two rooms chosen on the board or in the drawer. */
  const [selectedRoomWallKey, setSelectedRoomWallKey] = useState<string | null>(
    null,
  );
  const [library, setLibrary] = useState<SavedPreset[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  // A note about the last action is read and then gone: it used to stay above
  // the board until the next one replaced it, a line of stale news.
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(null), STATUS_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [status]);
  // The window's own width decides the page layout (see pageColumns).
  const [studioWindowWidth, setStudioWindowWidth] = useState(0);
  const studioWindowObserver = useRef<ResizeObserver | null>(null);
  const studioWindowRef = useRef<HTMLDivElement | null>(null);
  const setStudioWindowNode = useCallback((node: HTMLDivElement | null) => {
    studioWindowRef.current = node;
    studioWindowObserver.current?.disconnect();
    studioWindowObserver.current = null;
    if (!node) return;
    const read = () =>
      setStudioWindowWidth(Math.round(node.getBoundingClientRect().width));
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(node);
    studioWindowObserver.current = observer;
  }, []);
  const [floor, setFloor] = useState(0);
  // Admin > Plan Studio: the board's heights, the size it opens at, autosave and
  // the tour. Read from site_settings, so the admin's change reaches every
  // visitor; a row that says nothing leaves the studio exactly as it shipped.
  const planStudio = usePlanStudioSettings();
  // Kept out of this component's state so an autosave never redraws the studio.
  const autosaveStore = useAutosaveStore();
  const setAutosaveState = autosaveStore.set;
  const restoredAutosaveRef = useRef(false);
  const ocrLoadedRef = useRef(false);
  const skipInitialAutosaveRef = useRef(true);
  const autosaveTimerRef = useRef<number | null>(null);
  const lastAutosavedRef = useRef<{ json: string; floor: number } | null>(null);
  const hasEditedDraftRef = useRef(false);
  const awaitingRestoreRef = useRef<string | null>(null);
  const latestDraftRef = useRef<{ document: PresetDocument; floor: number }>({
    document,
    floor: 0,
  });
  latestDraftRef.current = { document, floor };
  const roomWalls = useMemo(
    () => roomWallsOnFloor(document, floor),
    [document, floor],
  );
  /**
   * The outer wall a tap on its handle chose, by its place in this floor's
   * outline: the same outline, from the same rooms, the board numbers its
   * handles from, so the two agree on which wall is which.
   */
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<
    number | null
  >(null);
  const floorRooms = useMemo(
    () => document.rooms.filter((room) => floorOf(room) === floor),
    [document.rooms, floor],
  );
  const floorOutline = useMemo(() => outlineOf(floorRooms), [floorRooms]);
  const selectedSegment =
    selectedSegmentIndex === null
      ? null
      : (floorOutline.segments.find(
          (segment) => segment.index === selectedSegmentIndex,
        ) ?? null);
  /**
   * The 3D shell is a second view of the same drawing, opened on demand. It is
   * lazy-loaded and off by default, so a visitor who only wants the numbers
   * never pays for the renderer.
   */
  const [showShell, setShowShell] = useState(false);
  const [showRoofCard, setShowRoofCard] = useState(false);
  const [showRoofPlan, setShowRoofPlan] = useState(false);
  // The generated roof: one build per drawing change, used by the 2D layer and
  // the roof card alike, so the plan and the quantities cannot disagree. It is
  // built only when one of them is open: a visitor reading the drawing is not
  // paying for a skeleton on every wall they nudge.
  const roofWanted = showRoofCard || showRoofPlan;
  const generatedRoof = useMemo(() => {
    if (!roofWanted) return null;
    return buildParametricRoof(document.rooms, roofSettingsOf(document.roof));
  }, [
    roofWanted,
    document.rooms,
    document.roof?.style,
    document.roof?.pitchDeg,
    document.roof?.overhangMm,
    document.roof?.material,
  ]);
  const roofOverlay = useMemo(() => {
    if (!showRoofPlan || !generatedRoof) return null;
    // Eaves, creases and the fall of every face, lean-tos over lower
    // verandas included, so the layer reads like the exported roof plan.
    return roofOverlayOf(generatedRoof, document.rooms);
  }, [showRoofPlan, generatedRoof, document.rooms]);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(
    null,
  );
  /** A door, window or opening in a freestanding partition, tapped on the board. */
  const [selectedWallOpeningId, setSelectedWallOpeningId] = useState<
    string | null
  >(null);
  const [openingCategory, setOpeningCategory] =
    useState<OpeningCategory>("internal_door");
  const [openingWall, setOpeningWall] =
    useState<PresetOpening["wall"]>("south");
  /**
   * The magnet, on unless switched off. Rooms hold an edge or a centre when one
   * comes near, and openings hold the corners and middle of their wall.
   */
  const [magnet, setMagnet] = useState(() => {
    try {
      const saved = window.localStorage.getItem("frelux.plan-studio.magnet");
      return saved === "0" ? false : true;
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(
        "frelux.plan-studio.magnet",
        magnet ? "1" : "0",
      );
    } catch {
      // Ignore storage denial.
    }
  }, [magnet]);
  // A clean board by default: each room's name and area, and the chosen
  // room's size. "Room sizes" writes every size and wall length again.
  const [roomSizes, setRoomSizes] = useState(() => {
    try {
      return (
        window.localStorage.getItem("frelux.plan-studio.room-sizes") === "1"
      );
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(
        "frelux.plan-studio.room-sizes",
        roomSizes ? "1" : "0",
      );
    } catch {
      // Ignore storage denial.
    }
  }, [roomSizes]);
  /** The piece of furniture chosen on the board, if any. */
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(
    null,
  );
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null);
  const [furnitureGroup, setFurnitureGroup] =
    useState<FurnitureGroup>("bedroom");
  const [boardSize, setBoardSize] = useState<BoardSize>(storedBoardSize);
  // Edit on the board, or read the plan as a printed drawing in the presets' hand.
  const [sheetView, setSheetView] = useState<"board" | "drawing">("board");
  /**
   * Open at the size the admin set, once the site settings arrive, unless this
   * visitor has already chosen a size on this device.
   */
  const appliedDefaultBoardSizeRef = useRef(false);
  useEffect(() => {
    if (!planStudio.loaded || appliedDefaultBoardSizeRef.current) return;
    appliedDefaultBoardSizeRef.current = true;
    if (hasStoredBoardSize()) return;
    setBoardSize(planStudio.defaultBoardSize);
  }, [planStudio.loaded, planStudio.defaultBoardSize]);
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
      commit(withMarketDefaults(next, marketCode), undefined, label);
      setSelectedId(null);
      setSelectedOpeningId(null);
      setSelectedWallId(null);
      setSelectedWallOpeningId(null);
      setSelectedFurnitureId(null);
      setFloor(0);
    },
    [commit, marketCode],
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
    ocrLoadedRef.current = true;
    loadDrawing(staged);
    setStatus(
      `Opened ${staged.rooms.length} room${staged.rooms.length === 1 ? "" : "s"} read from your drawing. Place the doors and windows, then measure.`,
    );
  }, [loadDrawing]);

  // Restore the last automatically saved draft if the visitor refreshed or
  // returned without picking a specific ?plan= link or OCR scan.
  useEffect(() => {
    if (restoredAutosaveRef.current) return;
    restoredAutosaveRef.current = true;
    if (seededFromQuery.current || ocrLoadedRef.current) {
      skipInitialAutosaveRef.current = false;
      return;
    }
    // With autosave off nothing keeps a draft current, so bringing an old one
    // back would silently lose every change made since it was written. This
    // reads the value this device last had from the site (its cache) and does
    // not wait for the network: a slow or failed read must not hold autosave
    // back for the whole visit.
    const draft = planStudio.autosaveEnabled ? readAutosaveDraft() : null;
    if (draft) {
      // The board fills a draft's missing walls and roof from its market on
      // load, so wait for that filled drawing, not the raw one, before saving.
      const restored = withMarketDefaults(draft.document, marketCode);
      const json = serializePreset(restored);
      lastAutosavedRef.current = { json, floor: draft.floor };
      awaitingRestoreRef.current = json;
      hasEditedDraftRef.current = true;
      loadDrawing(restored, "restore draft");
      if (draft.floor > 0) setFloor(draft.floor);
      setAutosaveState({ kind: "saved", savedAt: draft.savedAt });
      const when = formatAutosaveTime(draft.savedAt);
      const isEmpty = !isMeaningfulDraft(draft.document);
      setStatus(
        isEmpty
          ? when
            ? `Restored your empty board from ${when}.`
            : "Restored your empty board from this browser."
          : when
            ? `Restored your last drawing from ${when}.`
            : "Restored your last drawing from this browser.",
      );
    }
    skipInitialAutosaveRef.current = false;
  }, [loadDrawing, marketCode, planStudio.autosaveEnabled]);

  // Automatically save changes to this browser as the user draws, debounced
  // during edits so dragging stays smooth, and flush immediately on exit or
  // refresh so work is never lost.
  useEffect(() => {
    if (!planStudio.autosaveEnabled) return;
    if (skipInitialAutosaveRef.current) return;
    const json = serializePreset(document);
    if (awaitingRestoreRef.current !== null) {
      if (json === awaitingRestoreRef.current) {
        awaitingRestoreRef.current = null;
      }
      return;
    }
    const meaningful = isMeaningfulDraft(document);
    if (meaningful) {
      hasEditedDraftRef.current = true;
    } else if (
      !hasEditedDraftRef.current &&
      lastAutosavedRef.current === null
    ) {
      return;
    }
    const prev = lastAutosavedRef.current;
    if (prev && prev.json === json && prev.floor === floor) return;
    setAutosaveState((current) =>
      current.kind === "saving" ? current : { ...current, kind: "saving" },
    );
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      const res = writeAutosaveDraft(document, floor, undefined, {
        allowEmpty: !meaningful,
      });
      if (res.ok) {
        lastAutosavedRef.current = { json, floor };
        setAutosaveState({ kind: "saved", savedAt: res.savedAt });
      } else {
        setAutosaveState({ kind: "error", savedAt: "" });
      }
    }, 350);
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, [document, floor, planStudio.autosaveEnabled]);

  useEffect(() => {
    if (!planStudio.autosaveEnabled) return;
    const flushNow = () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      const latest = latestDraftRef.current;
      if (awaitingRestoreRef.current !== null) return;
      const meaningful = isMeaningfulDraft(latest.document);
      if (meaningful) {
        hasEditedDraftRef.current = true;
      } else if (
        !hasEditedDraftRef.current &&
        lastAutosavedRef.current === null
      ) {
        return;
      }
      const json = serializePreset(latest.document);
      const prev = lastAutosavedRef.current;
      if (prev && prev.json === json && prev.floor === latest.floor) return;
      const res = writeAutosaveDraft(latest.document, latest.floor, undefined, {
        allowEmpty: !meaningful,
      });
      if (res.ok) {
        lastAutosavedRef.current = { json, floor: latest.floor };
      }
    };
    const onVisibility = () => {
      if (window.document.visibilityState === "hidden") flushNow();
    };
    window.addEventListener("beforeunload", flushNow);
    window.addEventListener("pagehide", flushNow);
    window.document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("beforeunload", flushNow);
      window.removeEventListener("pagehide", flushNow);
      window.document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [planStudio.autosaveEnabled]);

  /**
   * Furniture and hand-drawn walls belong to one floor. Changing floor used to
   * leave a piece of furniture selected, with its size controls still on screen
   * for a floor the board was no longer drawing.
   */
  useEffect(() => {
    setSelectedFurnitureId(null);
    setSelectedWallId(null);
    setSelectedWallOpeningId(null);
    setSelectedRoomWallKey(null);
    setDrawingWall(false);
    setDrawingCurve(false);
    setStretchingRoom(false);
  }, [floor]);

  /**
   * A room chosen from anywhere (the board, the drawer, the room list) takes
   * the keyboard. A hand-drawn wall chosen earlier used to keep it, so the
   * arrow keys moved that wall instead of the room just picked.
   */
  // Only when a wall is held: clearing an empty choice again still cost the
  // studio a draw on every add (2026-12-25).
  useEffect(() => {
    setShapeDraft((draft) =>
      draft && draft.wallId !== selectedWallId ? null : draft,
    );
  }, [selectedWallId]);
  useEffect(() => {
    setShapeDraft(null);
    setOpeningPick(null);
  }, [floor]);
  const shapeSection = useMemo(() => {
    if (!shapeDraft) return null;
    const wall = (document.partitions ?? []).find(
      (entry) => entry.id === shapeDraft.wallId,
    );
    return {
      wallId: shapeDraft.wallId,
      fromMm: shapeDraft.fromMm,
      toMm: shapeDraft.toMm,
      preview: shapePreview(wall, shapeDraft),
    };
  }, [shapeDraft, document.partitions]);
  const wallHeld = useRef(selectedWallId);
  wallHeld.current = selectedWallId;
  useEffect(() => {
    if (selectedId && wallHeld.current !== null) setSelectedWallId(null);
  }, [selectedId]);

  /**
   * Undo and redo swap the whole plan, and the whole studio draws it again.
   * They go as a transition (2026-12-25): the press shows at once, the studio
   * draws the plan in one pass that yields to the next tap or key, and the
   * board and the slower costing and checks get there together instead of the
   * board first and the rest a second pass behind. Undo and redo carry no
   * copy of the plan, so a second press before the first is drawn still steps
   * back from where the first left it.
   */
  const undo = useCallback(
    () => startTransition(() => dispatchHistory({ type: "undo" })),
    [],
  );
  const redo = useCallback(
    () => startTransition(() => dispatchHistory({ type: "redo" })),
    [],
  );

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
  // Outside a drag the costing, takeoff and checks now run with the edit
  // itself. A deferred copy made every add, undo, delete or typed value redraw
  // the whole studio twice, once for the board and once more a moment later
  // for the totals, and the second pass cost as much as the first (measured
  // 2026-12-25: about half of each add or undo on a slowed phone). The three
  // together take a few milliseconds; a whole-studio redraw takes tens.
  // Drags keep their own catch-up below, so a drag still never waits on them.
  // While a drag is running the costing, takeoff and checks hold the drawing as
  // it was picked up and are worked out once, when it is let go. A deferred
  // copy alone still re-ran all three between pointer samples, which is most of
  // what made a large plan trail the finger on a phone.
  //
  // Held for the whole drag, they said nothing until the pointer let go: a
  // visitor dragging a room past a setback, or onto another room, only found
  // out afterwards (2026-12-24). Now, while the drag runs, they catch up with
  // the drawing a few times a second (a readout tick), and the board, which
  // redraws only the moved room, stays with the finger between ticks.
  const dragging = history.live && history.liveBase !== null;
  const [readout, setReadout] = useState<{
    value: PresetDocument;
    tick: number;
  } | null>(null);
  const latestDocument = useRef(document);
  latestDocument.current = document;
  const readoutTimer = useRef<number | null>(null);
  const readoutHeld = useRef(false);
  useEffect(() => {
    if (!dragging) {
      if (readoutTimer.current !== null) {
        window.clearTimeout(readoutTimer.current);
        readoutTimer.current = null;
      }
      // Only when a drag left one behind: setting it to null again on every
      // edit still cost the studio an extra (if short) draw (2026-12-25).
      if (readoutHeld.current) {
        readoutHeld.current = false;
        setReadout(null);
      }
      return;
    }
    readoutHeld.current = true;
    // One tick at a time: a change while one is pending is picked up by it.
    if (readoutTimer.current !== null) return;
    readoutTimer.current = window.setTimeout(() => {
      readoutTimer.current = null;
      setReadout((previous) => ({
        value: latestDocument.current,
        tick: (previous?.tick ?? 0) + 1,
      }));
    }, DRAG_READOUT_MS);
  }, [dragging, document]);
  useEffect(
    () => () => {
      if (readoutTimer.current !== null)
        window.clearTimeout(readoutTimer.current);
    },
    [],
  );
  const readoutTick = readout?.tick ?? 0;
  const settled =
    dragging && history.liveBase
      ? (readout?.value ?? history.liveBase.value)
      : document;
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
  // The market book's rates for the roof coverings, read once per market, so
  // a stone-coated or tiled roof is costed at its own piece price.
  const [roofRates, setRoofRates] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    resolveRoofTakeoffRates(marketCode)
      .then((resolved) => {
        if (alive) setRoofRates(resolved.rates);
      })
      .catch(() => {
        if (alive) setRoofRates({});
      });
    return () => {
      alive = false;
    };
  }, [marketCode]);
  const roofCoveringRate =
    roofRates[coveringRateKey(roofSettingsOf(settled.roof).material)] ?? null;
  const valleyGutterRate = roofRates["valley-gutter"] ?? null;
  const costDetail = useMemo(
    () =>
      planCostDetailed(settled, marketCode, {
        roofCoveringRate,
        valleyGutterRate,
      }),
    [settled, marketCode, roofCoveringRate, valleyGutterRate],
  );
  const cost = costDetail.cost;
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
  const [rulerUnit, setRulerUnit] = useState<RulerUnit>(() => {
    try {
      const stored = window.localStorage.getItem(
        "frelux.plan-studio.ruler-unit",
      );
      if (
        stored === "m" ||
        stored === "cm" ||
        stored === "mm" ||
        stored === "ft"
      ) {
        return stored;
      }
    } catch {
      // Ignore storage denial.
    }
    return unitSystem === "imperial" ? "ft" : "m";
  });
  useEffect(() => {
    try {
      window.localStorage.setItem("frelux.plan-studio.ruler-unit", rulerUnit);
    } catch {
      // Ignore storage denial.
    }
  }, [rulerUnit]);
  // The board reports its viewport after every pan, zoom or re-fit. Only the
  // two rulers read it, so it lives in a small store they subscribe to; held
  // in studio state it redrew the whole studio a second time on every add.
  const [boardViewportStore] = useState(createBoardViewportStore);
  const handleViewportChange = boardViewportStore.set;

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
    const fileName = `${document.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "preset"}.json`;
    downloadBlob(blob, fileName);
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
        if (sheets.length === 0) {
          setStatus("Nothing to export yet. Add a room or wall first.");
          return;
        }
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
    // A full 600-room, multi-floor plan with furniture passes 5 MB.
    const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
    if (file.size > MAX_IMPORT_BYTES) {
      setStatus("Import failed: file is larger than 20 MB.");
      return;
    }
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
    const templateDoc = buildNigerianTemplateDocument(typeKey, marketCode);
    const plan = buildPlanSpecifications(type, marketCode)[0];
    loadDrawing(templateDoc ?? documentFromPlan(plan));
    setStatus(`Started from ${templateDoc?.name ?? `${type.label}, ${plan.name}`}.`);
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
    //
    // Drawn as a transition (2026-12-25): the press answers at once and the
    // studio draws the new room, its panel and the costing in one pass that
    // yields to the next tap. The room is added to the plan as it is when the
    // pass runs, with its id chosen here, so a second press before the first
    // is drawn adds a second room rather than replacing the first.
    const id = nextRoomId();
    startTransition(() => {
      commit(
        (current) => addRoom(current, { id, spaceType: "bedroom", floor }),
        undefined,
        "add room",
      );
      setSelectedId(id);
      setSelectedOpeningId(null);
    });
  };

  /**
   * Add a room pre-angled at 45 degrees so bay wings, diagonal studies and
   * splayed spaces start angled in a single click and undo cleanly in one step.
   */
  const addAngledRoomAndSelect = () => {
    const id = nextRoomId();
    startTransition(() => {
      commit(
        (current) =>
          setRoomRotation(
            addRoom(current, {
              id,
              spaceType: "living_room",
              name: nextSpaceName(current, "Angled room"),
              floor,
            }),
            id,
            45,
          ),
        undefined,
        "add angled room",
      );
      setSelectedId(id);
      setSelectedOpeningId(null);
      setStatus(
        "Added an angled room (45°). Pick another angle or drag its round handle to turn it.",
      );
    });
  };

  /**
   * Add a space already named and used for what it is (a toilet & bath, a
   * walk-in wardrobe, a corridor), at its usual size and with its usual
   * doors and windows, so it never has to be added as a room and renamed.
   */
  const addQuickSpaceAndSelect = (space: QuickSpace) => {
    const name = nextSpaceName(document, space.label);
    const next = addRoom(document, {
      spaceType: space.spaceType,
      floor,
      name,
      w: space.w,
      h: space.h,
      doors: space.doors,
      windows: space.windows,
    });
    commit(next, undefined, `add ${name.toLowerCase()}`);
    const added = next.rooms[next.rooms.length - 1];
    if (added) {
      setSelectedId(added.id);
      setSelectedOpeningId(null);
      setStatus(
        `${name} added at ${lengthReadout(space.w)} × ${lengthReadout(space.h)}. Drag it into place, then resize it like any other room.`,
      );
    }
  };

  /**
   * Put a door or a window on a wall of the chosen room: a window on an
   * outside wall, a door on the wall it shares with the next room (or the
   * entrance door on a room standing alone). It lands in the first free
   * stretch of that wall, and is then dragged along the wall like any other.
   */
  const placeOpeningOnWall = (kind: "door" | "window") => {
    const room = selectedId
      ? document.rooms.find((entry) => entry.id === selectedId)
      : undefined;
    if (!room) {
      setStatus(
        `Choose a room on the board first, then press "${kind === "door" ? "Door on a wall" : "Window on a wall"}".`,
      );
      return;
    }
    const target = openingToolTarget(document, room, kind);
    const result = placeOpening(
      document,
      room.id,
      { category: target.category, wall: target.wall },
      marketCode,
    );
    const roomName = room.name.trim() || "this room";
    if (!result.placed) {
      setStatus(
        `No wall of ${roomName} has space left for another ${kind}. Remove or narrow an opening, or make the room bigger.`,
      );
      return;
    }
    commit(() => result.document, undefined, `add a ${kind} to ${roomName}`);
    setSelectedOpeningId(result.placed.id);
    setStatus(
      `${kind === "door" ? (result.placed.category === "entrance_door" ? "Entrance door" : "Door") : "Window"} added on the ${result.placed.wall} wall of ${roomName}. Drag it along the wall to place it.`,
    );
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
  // The same rooms keep the same set, so a readout tick during a drag that
  // finds the same faults leaves the board's held room drawings alone.
  const lastErrorRoomIds = useRef<ReadonlySet<string>>(new Set());
  const errorRoomIds = useMemo(() => {
    const next = roomsWithErrors(issues);
    const last = lastErrorRoomIds.current;
    if (next.size === last.size && [...next].every((id) => last.has(id))) {
      return last;
    }
    lastErrorRoomIds.current = next;
    return next;
  }, [issues]);

  /** An outer wall chosen on one floor is let go on another. */
  useEffect(() => {
    setSelectedSegmentIndex(null);
  }, [floor]);

  /**
   * A selection that undo or a floor change removed is let go, and so is a
   * room on a floor the board is not showing: the drawer's Delete and size
   * fields must never act on a room the visitor cannot see (Add floor used to
   * keep the room below chosen, and Delete removed it from the hidden floor).
   */
  // Let go during the render rather than in an effect afterwards: as an
  // effect it cost an undo a second whole-studio redraw (2026-12-25).
  if (
    selectedId &&
    !document.rooms.some(
      (room) => room.id === selectedId && floorOf(room) === floor,
    )
  ) {
    setSelectedId(null);
    setSelectedOpeningId(null);
  }
  if (
    selectedWallId &&
    !(document.partitions ?? []).some(
      (wall) => wall.id === selectedWallId && (wall.floor ?? 0) === floor,
    )
  ) {
    setSelectedWallId(null);
    setSelectedWallOpeningId(null);
  }
  if (
    selectedFurnitureId &&
    !(document.furniture ?? []).some(
      (item) => item.id === selectedFurnitureId && (item.floor ?? 0) === floor,
    )
  ) {
    setSelectedFurnitureId(null);
  }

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
  // An explicit ?tutorial=1 link is a request, so it always opens; the offer is
  // the site's invitation, and Admin > Plan Studio can switch it off.
  useEffect(() => {
    if (!planStudio.loaded || planStudio.tutorialEnabled) return;
    setTutorialOffer(false);
  }, [planStudio.loaded, planStudio.tutorialEnabled]);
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

  const clearAllSelections = useCallback(() => {
    setSelectedId(null);
    setSelectedOpeningId(null);
    setSelectedWallId(null);
    setSelectedWallOpeningId(null);
    setSelectedRoomWallKey(null);
    setSelectedSegmentIndex(null);
    setSelectedFurnitureId(null);
    setShapeDraft(null);
    setOpeningPick(null);
    setDrawingWall(false);
    setDrawingCurve(false);
    setStretchingRoom(false);
  }, []);
  const resetToBlankPlan = useCallback(
    (label: string, message: string) => {
      clearAutosaveDraft();
      lastAutosavedRef.current = null;
      hasEditedDraftRef.current = false;
      awaitingRestoreRef.current = null;
      setAutosaveState({ kind: "idle", savedAt: "" });
      setAccountPresetId(null);
      commit(
        withMarketDefaults(
          emptyPreset("Untitled plan", marketCode),
          marketCode,
        ),
        undefined,
        label,
      );
      clearAllSelections();
      setFloor(0);
      setStatus(message);
    },
    [clearAllSelections, commit, marketCode, setAutosaveState],
  );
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
  const onBoardKeyDown = (event: React.KeyboardEvent | KeyboardEvent) => {
    // A room, grip or opening on the board that answered the key itself
    // (a room's [ and ] turn it) has the last word.
    if (event.defaultPrevented) return;
    if (isTypingTarget(event.target)) return;
    if (event.key === "Escape") {
      // Escape first lets go of what is chosen; only an Escape with nothing
      // chosen leaves the workspace. One press did both, so letting go of a
      // room threw an architect out of the full-screen drawing.
      if (stretchingRoom) {
        event.preventDefault();
        setStretchingRoom(false);
        setStatus("Exited stretch mode.");
        return;
      }
      if (
        drawingWall ||
        selectedId ||
        selectedFurnitureId ||
        selectedOpeningId ||
        selectedWallId ||
        selectedRoomWallKey
      ) {
        event.preventDefault();
      }
      setDrawingWall(false);
      setDrawingCurve(false);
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
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // M picks the chosen room up: it follows the pointer until a click puts
    // it down (Escape puts it back). See the board's carry.
    if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      setCarryRequest({ roomId: selected.id, nonce: Date.now() });
      return;
    }
    // Turning from the keyboard wherever focus is: R a quarter turn (Shift
    // the other way), [ and ] a degree (Shift fifteen). The room itself
    // answers [ and ] when it holds focus, and that press stops above.
    const turn =
      event.key.toLowerCase() === "r"
        ? event.shiftKey
          ? -90
          : 90
        : event.key === "]" || event.key === "}"
          ? event.shiftKey
            ? 15
            : 1
          : event.key === "[" || event.key === "{"
            ? event.shiftKey
              ? -15
              : -1
            : 0;
    if (turn !== 0) {
      event.preventDefault();
      const room = selected;
      commit(
        (current) => {
          const now = current.rooms.find((item) => item.id === room.id);
          return now
            ? setRoomRotation(current, room.id, roomRotationDeg(now) + turn)
            : current;
        },
        undefined,
        `rotate ${roomLabel(room)}`,
      );
    }
  };

  // Keys pressed away from the board, for a chosen room or wall: see
  // routesKeyToBoard. Heard in the capture phase so a chosen room's Escape
  // is spent letting it go before the workspace's own Escape leaves.
  const boardKeysRef = useRef(onBoardKeyDown);
  boardKeysRef.current = onBoardKeyDown;
  const boardKeyContext = useRef({ workspace: false, hasSelection: false });
  boardKeyContext.current = {
    workspace: boardView.workspace,
    hasSelection: Boolean(
      selectedId ||
      selectedOpeningId ||
      selectedWallId ||
      selectedWallOpeningId ||
      selectedRoomWallKey ||
      selectedSegmentIndex !== null ||
      selectedFurnitureId ||
      drawingWall ||
      stretchingRoom,
    ),
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (
        !routesKeyToBoard(event, {
          board: boardRef.current,
          studio: studioWindowRef.current,
          ...boardKeyContext.current,
        })
      )
        return;
      boardKeysRef.current(event);
    };
    window.document.addEventListener("keydown", onKey, true);
    return () => window.document.removeEventListener("keydown", onKey, true);
  }, []);
  // Pressing Escape anywhere (even if focus returned to body after Reset shape)
  // exits elastic stretch mode cleanly without clearing the selected room.
  useEffect(() => {
    if (!stretchingRoom) return;
    const onStretchEsc = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      setStretchingRoom(false);
      setStatus("Exited stretch mode.");
    };
    window.document.addEventListener("keydown", onStretchEsc, true);
    return () =>
      window.document.removeEventListener("keydown", onStretchEsc, true);
  }, [stretchingRoom]);
  // ? opens the shortcuts sheet from anywhere in the studio, or from the page
  // body while the workspace has the screen (the sheet closes itself).
  const shortcutsKeyContext = useRef({ workspace: false, open: false });
  shortcutsKeyContext.current = {
    workspace: boardView.workspace,
    open: shortcutsOpen,
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "?" || event.ctrlKey || event.metaKey || event.altKey)
        return;
      if (shortcutsKeyContext.current.open || event.defaultPrevented) return;
      const target = event.target;
      if (!(target instanceof Element) || isTypingTarget(target)) return;
      const studio = studioWindowRef.current;
      const resting =
        target === target.ownerDocument?.body ||
        target === target.ownerDocument?.documentElement;
      if (
        !studio?.contains(target) &&
        !(shortcutsKeyContext.current.workspace && resting)
      )
        return;
      event.preventDefault();
      setShortcutsOpen(true);
    };
    window.document.addEventListener("keydown", onKey);
    return () => window.document.removeEventListener("keydown", onKey);
  }, []);

  /**
   * Undo and redo from the keyboard, anywhere on the page except inside a
   * text field, where the browser's own undo belongs to what is being typed.
   */
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.defaultPrevented) return;
      const key = event.key.toLowerCase();
      if (key === "s" && !event.shiftKey) {
        event.preventDefault();
        saveRef.current();
        return;
      }
      if (isTypingTarget(event.target)) return;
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

  /**
   * The drawer's groups. Choosing a room or a wall on the board opens the group
   * that edits it, and the tutorial opens every group so each step finds its
   * control.
   */
  const [inspector, setInspector] = useState<InspectorOpenState>(
    defaultInspectorState,
  );
  // Asked only when the group is shut: handing React the same state again
  // still cost a draw of the studio on every add (2026-12-25).
  const inspectorNow = useRef(inspector);
  inspectorNow.current = inspector;
  useEffect(() => {
    const current = inspectorNow.current;
    const next = openForSelection(current, {
      room: Boolean(selectedId),
      wall: Boolean(selectedWallId || selectedRoomWallKey),
    });
    if (next !== current) setInspector(next);
  }, [selectedId, selectedWallId, selectedRoomWallKey]);
  const inspectorOpen = effectiveInspectorState(
    inspector,
    tutorialStart !== null,
  );
  // The workspace's inspector column. A rotated phone starts with it closed
  // so the canvas has the screen; the title bar opens it. The tutorial always
  // has it open, so each step finds its target.
  const [inspectorPaneChoice, setInspectorPaneChoice] = useState<
    boolean | null
  >(null);
  const inspectorPane =
    tutorialStart !== null ||
    (inspectorPaneChoice ?? inspectorStartsOpen(boardView.viewport));
  // Save state for the title bar: compared off the deferred plan, so typing
  // a room name never waits on the comparison.
  const deferredDocument = useDeferredValue(document);
  const saveState = useMemo<"new" | "saved" | "changed">(() => {
    const entry = library.find((item) => item.id === deferredDocument.id);
    if (!entry) return "new";
    if (entry.document === deferredDocument) return "saved";
    return serializePreset(entry.document) === serializePreset(deferredDocument)
      ? "saved"
      : "changed";
  }, [library, deferredDocument]);
  const toggleGroup = (id: InspectorGroupId) =>
    setInspector((current) => toggleInspectorGroup(current, id));
  // Held only once a drag has actually moved something: a press that has not
  // moved yet (a tap, a click) never freezes the panels around the board.
  const dragUnderWay = history.live && history.liveBase !== null;
  const boardSelection = describeBoardSelection(
    document,
    floor,
    {
      roomId: selectedId,
      openingId: selectedOpeningId,
      roomWallKey: selectedRoomWallKey,
      wallId: selectedWallId,
      roomWalls,
      segment: selectedSegment,
      floorRooms,
    },
    t,
  );
  const clearBoardSelection = () => {
    setSelectedSegmentIndex(null);
    setSelectedOpeningId(null);
    setSelectedRoomWallKey(null);
    setSelectedWallId(null);
  };
  /** Bring the controls that edit what was tapped into view, opened. */
  const editBoardSelection = () => {
    if (!boardSelection) return;
    const group = boardSelection.group;
    if (!group) return;
    if (!inspectorOpen[group]) toggleGroup(group);
    window.requestAnimationFrame(() => {
      const node = window.document.querySelector(
        `[data-inspector-group="${group}"]`,
      );
      node?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    });
  };
  /** Open the library group and put the published-plan picker in focus. */
  const goToPublishedPlans = () => {
    if (!inspectorOpen.library) toggleGroup("library");
    window.requestAnimationFrame(() => {
      const section = window.document.querySelector(
        '[data-tutorial="start-from"]',
      );
      section?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      section?.querySelector<HTMLSelectElement>("select")?.focus({
        preventScroll: true,
      });
    });
  };
  /** One step out or in for the outer wall in the bar, as one undo. */
  const nudgeStepM =
    presetGridFor(getStoredUnitSystem()) === PRESET_GRID_M ? 0.1 : 0.1016;
  const nudgeBoardSelection = (direction: "out" | "in") => {
    if (boardSelection?.kind !== "outerWall" || !selectedSegment) return;
    const outward = boardSelection.outward ?? 1;
    const delta = (direction === "out" ? outward : -outward) * nudgeStepM;
    const segment = selectedSegment;
    const before = document;
    const next = nudgeOutlineSegment(document, segment, delta, floor);
    if (next === before) return;
    commit(() => next, undefined, `move outer wall ${direction}`);
    setStatus(
      `${boardSelection.where ? `The ${boardSelection.where} wall` : "The outer wall"} moved ${direction} ${lengthReadout(nudgeStepM)}. Undo puts it back.`,
    );
  };
  const deleteBoardSelection = () => {
    if (!boardSelection?.deletable) return;
    if (boardSelection.kind === "opening" && selectedId && selectedOpeningId) {
      const roomId = selectedId;
      const openingId = selectedOpeningId;
      commit(
        (current) => removeOpening(current, roomId, openingId),
        undefined,
        `delete ${boardSelection.title.toLowerCase()}`,
      );
      setSelectedOpeningId(null);
      setStatus(`${boardSelection.title} deleted. Undo puts it back.`);
    } else if (boardSelection.kind === "wall" && selectedWallId) {
      const wallId = selectedWallId;
      commit(
        (current) => removeWall(current, wallId),
        undefined,
        "delete wall",
      );
      setSelectedWallId(null);
      setStatus("Wall deleted. Undo puts it back.");
    }
  };
  const pageLayout = pageColumns(studioWindowWidth);
  const railLabels = boardView.workspace
    ? railShowsLabels(boardView.viewport, true)
    : pageRailShowsLabels(pageLayout, isPhone(boardView.viewport));
  // On a phone the page palette scrolls sideways one row per group, so the
  // board is a screen higher than it was under five wrapped rows of tiles.
  const phoneRail = !boardView.workspace && isPhone(boardView.viewport);
  // Group titles ("Rooms & spaces", "Outdoor spaces"…) stay visible on a
  // phone's wrapping palette; only the one-row stacked workspace hides them.
  // In the workspace the icon rail of a rotated phone is too narrow for
  // group names, so they show only where the tools have their names too.
  const railTitles = railLabels || !boardView.workspace;
  // The workspace title bar names its buttons only where one row holds them
  // and a readable plan name (a 1180 px tablet does not).
  const titleLabels = boardView.workspace
    ? boardView.viewport.width >= 1280
    : railLabels;
  // A rotated phone's workspace puts the canvas first: the floor and size
  // rows follow the board instead of pushing it below the fold.
  const canvasFirst =
    boardView.workspace &&
    workspaceLayout(boardView.viewport) === "columns" &&
    !inspectorStartsOpen(boardView.viewport);

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* Fixed wording: drawn once, not again on every edit of the plan. */}
      <HeldWhileDragging held>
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
      </HeldWhileDragging>

      <Container className="space-y-6 py-8">
        <HeldWhileDragging held={dragUnderWay}>
          <SectionJumpNav
            label="Jump to a part of this page"
            sections={[
              { id: "studio-board", label: "Drawing board" },
              { id: "studio-how", label: "How it works" },
              { id: "studio-tutorial", label: "Tutorial" },
              { id: "studio-about", label: "About" },
              { id: "studio-faq", label: "Questions" },
            ]}
          />

          {tutorialOffer && tutorialStart === null ? (
            <div
              role="region"
              aria-label="Plan Studio tutorial offer"
              className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <GraduationCap className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold tracking-tight text-foreground">
                    New to Plan Studio?
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    A two-minute guided tour points at each control in turn,
                    with instructions for{" "}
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
                  className="min-h-9 rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Start the tour
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTutorialOffer(false);
                    writeTutorialState("dismissed");
                  }}
                  className="min-h-9 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  Not now
                </button>
              </div>
            </div>
          ) : null}
          <StudioHighlights />
        </HeldWhileDragging>
        {/* The editor is a paid feature the admin can switch on. Until then the
            gate is inert and the studio renders exactly as it does today. */}
        <FeatureGate feature="plan_editor">
          <div
            ref={setStudioWindowNode}
            data-studio-window
            data-page-columns={boardView.workspace ? undefined : pageLayout}
            data-workspace={boardView.workspace ? "true" : undefined}
            data-studio-theme="dark"
            data-workspace-layout={
              boardView.workspace
                ? workspaceLayout(boardView.viewport)
                : undefined
            }
            role={boardView.workspace ? "dialog" : undefined}
            aria-modal={boardView.workspace ? true : undefined}
            aria-label={
              boardView.workspace ? "Plan Studio CAD workspace" : undefined
            }
            className={
              boardView.workspace
                ? "plan-studio-window fixed inset-0 z-[60] !m-0 flex h-[100dvh] flex-col overflow-hidden text-foreground"
                : "plan-studio-window overflow-hidden rounded-xl border border-border text-foreground shadow-[0_12px_40px_-16px_rgba(15,23,42,0.18)]"
            }
          >
            <HeldWhileDragging held={dragUnderWay}>
              {/* Title bar: the window lights, the plan's name, the drawing's
                floor and grid, the file actions and the workspace switch. */}
              <div
                data-studio-titlebar
                className={
                  boardView.workspace
                    ? "studio-titlebar flex min-h-12 shrink-0 flex-nowrap items-center gap-2 border-b border-border px-2.5 py-1.5"
                    : "studio-titlebar flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3.5 py-2"
                }
              >
                <StudioBrandMark compact={boardView.workspace && !railLabels} />
                <span
                  aria-hidden
                  className="hidden h-5 w-px bg-border sm:block"
                />
                {/* At least a readable name: on a phone the toolbar wraps
                    under it instead of squeezing the name to three letters. */}
                <div
                  className={
                    boardView.workspace
                      ? "flex min-w-[8rem] flex-1 items-center gap-2"
                      : "flex min-w-[11rem] flex-1 items-center gap-2"
                  }
                >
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
                    className="min-w-[7rem] max-w-[16rem] flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-foreground hover:border-border focus:border-primary focus:outline-none"
                    aria-label="Plan name"
                  />
                  <span
                    data-testid="studio-title-meta"
                    className="hidden truncate text-xs text-muted-foreground md:inline"
                  >
                    Floor {floor + 1} of {floors} ·{" "}
                    {unitSystem === "imperial"
                      ? "1 in grid"
                      : `${PRESET_GRID_LABEL} grid`}
                  </span>
                  {/* Whether the plan on the board is the one kept in this
                      browser: a CAD window always says so beside the name. */}
                  <span
                    data-testid="studio-save-state"
                    data-save-state={saveState}
                    title={
                      saveState === "saved"
                        ? "This plan is saved in this browser"
                        : saveState === "changed"
                          ? "Changes since the last save in this browser"
                          : "This plan has not been saved in this browser yet"
                    }
                    className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-medium ${
                      saveState === "saved"
                        ? "text-emerald-400"
                        : "text-amber-300"
                    }`}
                  >
                    {saveState === "saved" ? (
                      <Check className="h-3 w-3" aria-hidden />
                    ) : (
                      <CircleDot className="h-3 w-3" aria-hidden />
                    )}
                    <span
                      className={
                        boardView.workspace && !railLabels ? "sr-only" : ""
                      }
                    >
                      {saveState === "saved"
                        ? "Saved"
                        : saveState === "changed"
                          ? "Unsaved changes"
                          : "Not saved yet"}
                    </span>
                  </span>
                  {planStudio.autosaveEnabled ? (
                    <AutosaveBadge store={autosaveStore} />
                  ) : (
                    <span
                      className="text-xs text-muted-foreground"
                      data-testid="autosave-off"
                    >
                      Autosave off
                    </span>
                  )}
                </div>
                <div
                  id="studio-board"
                  data-tutorial="toolbar"
                  role="toolbar"
                  aria-label="Plan Studio actions"
                  className={
                    boardView.workspace
                      ? "flex min-w-0 shrink scroll-mt-36 flex-nowrap items-center gap-0.5 overflow-x-auto"
                      : "flex min-w-0 max-w-full scroll-mt-36 flex-nowrap items-center gap-0.5 overflow-x-auto sm:flex-wrap"
                  }
                >
                  <button
                    type="button"
                    onClick={undo}
                    disabled={!canUndo}
                    title={
                      nextUndo
                        ? `Undo ${nextUndo} (${MOD_KEY}+Z)`
                        : "Nothing to undo"
                    }
                    aria-keyshortcuts={IS_MAC ? "Meta+Z" : "Control+Z"}
                    className={toolTileClass()}
                  >
                    <Undo2 className="h-4 w-4" aria-hidden />
                    <span className="sr-only">Undo</span>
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
                    className={toolTileClass()}
                  >
                    <Redo2 className="h-4 w-4" aria-hidden />
                    <span className="sr-only">Redo</span>
                  </button>
                  <span aria-hidden className="mx-1 h-5 w-px bg-border" />
                  <button
                    type="button"
                    onClick={save}
                    title="Save in this browser"
                    className={toolTileClass()}
                  >
                    <Save className="h-4 w-4" aria-hidden />
                    <span className="sr-only">Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportJson}
                    title="Export JSON"
                    className={toolTileClass()}
                  >
                    <Download className="h-4 w-4" aria-hidden />
                    <span className="sr-only">Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportSheet("png")}
                    disabled={exporting !== null}
                    aria-busy={exporting === "png"}
                    title="Export PNG"
                    className={toolTileClass()}
                  >
                    <FileImage className="h-4 w-4" aria-hidden />
                    <span className="sr-only">
                      {exporting === "png" ? "Exporting…" : "Export PNG"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportSheet("pdf")}
                    disabled={exporting !== null}
                    aria-busy={exporting === "pdf"}
                    title="Export PDF"
                    className={toolTileClass()}
                  >
                    <FileText className="h-4 w-4" aria-hidden />
                    <span className="sr-only">
                      {exporting === "pdf" ? "Exporting…" : "Export PDF"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    title="Import JSON"
                    className={toolTileClass()}
                  >
                    <Upload className="h-4 w-4" aria-hidden />
                    <span className="sr-only">Import JSON</span>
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
                  <span aria-hidden className="mx-1 h-5 w-px bg-border" />
                  <button
                    type="button"
                    onClick={useInCalculators}
                    data-tutorial="handoff"
                    disabled={document.rooms.length === 0}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 py-1.5 text-[13px] font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-95 disabled:opacity-40"
                  >
                    <Ruler className="h-4 w-4" aria-hidden />{" "}
                    <span
                      className={
                        isPhone(boardView.viewport) ||
                        (boardView.workspace && !titleLabels)
                          ? "sr-only"
                          : ""
                      }
                    >
                      Use in the calculators
                    </span>
                  </button>
                </div>
                {boardView.workspace &&
                workspaceLayout(boardView.viewport) === "columns" ? (
                  <button
                    type="button"
                    onClick={() => setInspectorPaneChoice(!inspectorPane)}
                    aria-pressed={inspectorPane}
                    aria-controls="studio-inspector"
                    title={
                      inspectorPane
                        ? "Hide the inspector to give the canvas the width"
                        : "Show the inspector beside the canvas"
                    }
                    className="studio-tool inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border/80 bg-background px-2.5 py-1.5 text-[13px] font-medium text-foreground/85 transition-colors hover:bg-muted/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {inspectorPane ? (
                      <PanelRightClose className="h-4 w-4" aria-hidden />
                    ) : (
                      <PanelRightOpen className="h-4 w-4" aria-hidden />
                    )}
                    <span className={titleLabels ? "" : "sr-only"}>
                      Inspector
                    </span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={boardView.toggleWorkspace}
                  aria-pressed={boardView.workspace}
                  title={
                    boardView.workspace
                      ? "Leave the CAD workspace for the page view (Esc)"
                      : "Open the full-screen CAD workspace: tools, canvas and inspector side by side"
                  }
                  className={`studio-tool inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    boardView.workspace
                      ? "border-primary/35 bg-primary/10 text-primary hover:bg-primary/15"
                      : "border-border/80 bg-background text-foreground/85 hover:bg-muted/80 hover:text-foreground"
                  }`}
                >
                  {boardView.workspace ? (
                    <Minimize2 className="h-4 w-4" aria-hidden />
                  ) : (
                    <MonitorSmartphone className="h-4 w-4" aria-hidden />
                  )}
                  <span className={titleLabels ? "" : "sr-only"}>
                    {boardView.workspace ? "Leave workspace" : "CAD workspace"}
                  </span>
                </button>
              </div>
            </HeldWhileDragging>

            {status && (
              <div className="flex items-start justify-between gap-3 border-b border-border bg-primary/10 px-4 py-2">
                <p role="status" className="text-sm">
                  {status}
                </p>
                <button
                  type="button"
                  onClick={() => setStatus(null)}
                  aria-label="Dismiss this note"
                  className="-my-0.5 shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            )}

            <div
              data-studio-body
              className={
                boardView.workspace
                  ? "grid min-h-0 flex-1 overflow-hidden"
                  : "grid gap-0"
              }
              style={
                boardView.workspace
                  ? studioGridStyle(boardView.viewport, true, inspectorPane)
                  : { gridTemplateColumns: pageGridColumns(pageLayout) }
              }
            >
              {/* Tool palette */}
              <nav
                aria-label="Drafting tools"
                data-studio-rail
                data-rail-captions={railLabels ? undefined : ""}
                className={`${
                  boardView.workspace &&
                  workspaceLayout(boardView.viewport) === "columns"
                    ? "studio-rail min-h-0 space-y-5 overflow-y-auto border-r border-border p-2"
                    : boardView.workspace
                      ? "studio-rail flex flex-nowrap items-center gap-2 overflow-x-auto border-b border-border px-2 py-1.5 [&>[role=group]>div]:flex-nowrap [&>[role=group]]:shrink-0 [&>[role=group]]:space-y-0"
                      : pageLayout !== "stacked"
                        ? "studio-rail space-y-5 border-r border-border p-2 [&>[role=group]>div]:flex-col [&>[role=group]>div]:items-stretch"
                        : phoneRail
                          ? `studio-rail space-y-3 border-b border-border px-3 py-2.5 ${PHONE_RAIL_ROWS}`
                          : "studio-rail flex flex-wrap gap-4 border-b border-border p-3"
                } ${railLabels ? "" : RAIL_CAPTION_TILES}`}
              >
                <HeldWhileDragging held={dragUnderWay}>
                  <ToolGroup title="Drafting tools" showTitle={railTitles}>
                    <div className="flex flex-wrap gap-1 lg:flex-col">
                      <button
                        type="button"
                        onClick={addRoomAndSelect}
                        data-tutorial="add-room"
                        title="Add room"
                        className={toolTileClass(true)}
                      >
                        <Plus className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Room">
                          Add room
                        </ToolLabel>
                      </button>
                      <button
                        type="button"
                        data-testid="add-angled-room"
                        onClick={addAngledRoomAndSelect}
                        title="Add angled room (45°)"
                        className={toolTileClass()}
                      >
                        <Diamond className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Angled">
                          Angled room
                        </ToolLabel>
                      </button>
                      <button
                        type="button"
                        data-testid="stretch-room-tool"
                        aria-pressed={stretchingRoom}
                        onClick={() => {
                          if (!selected) {
                            setStatus(
                              "Select any room, porch, or veranda first, then click Stretch to map the gap or corner.",
                            );
                            return;
                          }
                          const activating = !stretchingRoom;
                          setStretchingRoom(activating);
                          setDrawingWall(false);
                          setDrawingCurve(false);
                          setPlacingOpening(false);
                          setShapeDraft(null);
                          if (activating) {
                            setStatus(
                              `Stretch mode for ${roomLabel(selected)}: click or drag two points across the gap (any direction or angle). Neighbors stay locked with zero double pricing.`,
                            );
                          } else {
                            setStatus("Exited stretch mode.");
                          }
                        }}
                        title="Elastic stretch wall or corner"
                        className={toolTileClass(stretchingRoom)}
                      >
                        <Expand className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Stretch">
                          Stretch wall
                        </ToolLabel>
                      </button>
                      <button
                        type="button"
                        data-testid="draw-curved-wall"
                        aria-pressed={drawingWall && drawingCurve}
                        onClick={() => {
                          const activating = !(drawingWall && drawingCurve);
                          setDrawingWall(activating);
                          setDrawingCurve(activating);
                          setPlacingOpening(false);
                          setShapeDraft(null);
                          if (activating) setStretchingRoom(false);
                          if (activating) {
                            setStatus(
                              "Curved wall mode: drag across the board to draw an arc wall. Choose a bow depth or Flip bow above the board.",
                            );
                          }
                        }}
                        title="Draw curved wall"
                        className={toolTileClass(drawingWall && drawingCurve)}
                      >
                        <Waves className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Curve">
                          Curved wall
                        </ToolLabel>
                      </button>
                      <button
                        type="button"
                        onClick={addStaircaseAndSelect}
                        title="Add staircase"
                        className={toolTileClass()}
                      >
                        <Footprints className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Stairs">
                          Add staircase
                        </ToolLabel>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          resetToBlankPlan(
                            "new blank plan",
                            "Started a blank plan. Undo brings the last one back.",
                          )
                        }
                        title="New blank preset"
                        className={toolTileClass()}
                      >
                        <Grid2x2 className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Blank plan">
                          New blank preset
                        </ToolLabel>
                      </button>
                    </div>
                  </ToolGroup>
                  {/* The spaces a house is made of, one press each, already
                  named: no adding a room and renaming it a toilet. */}
                  <ToolGroup title="Rooms & spaces" showTitle={railTitles}>
                    <div
                      role="group"
                      aria-label="Add a room or space"
                      className="flex flex-wrap gap-1 lg:flex-col"
                    >
                      {QUICK_SPACES.map((space) => {
                        const SpaceIcon = quickSpaceIcon(space.key);
                        return (
                          <button
                            key={space.key}
                            type="button"
                            data-quick-space={space.key}
                            onClick={() => addQuickSpaceAndSelect(space)}
                            aria-label={`Add ${/^[aeiou]/i.test(space.label) ? "an" : "a"} ${space.label.toLowerCase()}`}
                            title={`Add ${/^[aeiou]/i.test(space.label) ? "an" : "a"} ${space.label.toLowerCase()}`}
                            className={toolTileClass()}
                          >
                            <SpaceIcon
                              className="h-4 w-4 shrink-0"
                              aria-hidden
                            />
                            <ToolLabel show={railLabels} caption={space.label}>
                              + {space.label}
                            </ToolLabel>
                          </button>
                        );
                      })}
                    </div>
                  </ToolGroup>
                  <ToolGroup title="Doors & windows" showTitle={railTitles}>
                    <div
                      role="group"
                      aria-label="Put a door or window on the chosen room"
                      className="flex flex-wrap gap-1 lg:flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => placeOpeningOnWall("door")}
                        title="Door on a wall of the chosen room"
                        className={toolTileClass()}
                      >
                        <DoorOpen className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Door">
                          Door on a wall
                        </ToolLabel>
                      </button>
                      <button
                        type="button"
                        onClick={() => placeOpeningOnWall("window")}
                        title="Window on a wall of the chosen room"
                        className={toolTileClass()}
                      >
                        <AppWindow className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Window">
                          Window on a wall
                        </ToolLabel>
                      </button>
                    </div>
                  </ToolGroup>
                  {/* The spaces outside the walls, one press each: a sit-out or a
                  balcony is what most plans need next. */}
                  <ToolGroup title="Outdoor spaces" showTitle={railTitles}>
                    <div
                      role="group"
                      aria-label="Add an outdoor space"
                      className="flex flex-wrap gap-1 lg:flex-col"
                    >
                      {OUTDOOR_SPACE_TYPES.map((type) => {
                        const OutdoorIcon = outdoorSpaceIcon(type);
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => addOutdoorSpaceAndSelect(type)}
                            aria-label={`Add a ${SPACE_TYPE_LABELS[type].toLowerCase()}`}
                            title={`Add a ${SPACE_TYPE_LABELS[type].toLowerCase()}`}
                            className={toolTileClass()}
                          >
                            <OutdoorIcon
                              className="h-4 w-4 shrink-0"
                              aria-hidden
                            />
                            <ToolLabel
                              show={railLabels}
                              caption={SPACE_TYPE_LABELS[type]}
                            >
                              + {SPACE_TYPE_LABELS[type]}
                            </ToolLabel>
                          </button>
                        );
                      })}
                    </div>
                  </ToolGroup>
                  <ToolGroup title="Guides" showTitle={railTitles}>
                    <div className="flex flex-wrap gap-1 lg:flex-col">
                      <button
                        type="button"
                        onClick={() => openTutorial(0)}
                        aria-haspopup="dialog"
                        aria-label="Tutorial: open the step-by-step guide"
                        title="Tutorial"
                        className={toolTileClass()}
                      >
                        <GraduationCap
                          className="h-4 w-4 shrink-0"
                          aria-hidden
                        />
                        <ToolLabel show={railLabels}>Tutorial</ToolLabel>
                      </button>
                      <Link
                        to={FLOOR_PLAN_OCR_PATH}
                        title="Read a plan photo"
                        className={toolTileClass()}
                      >
                        <Camera className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Read photo">
                          Read a plan photo
                        </ToolLabel>
                      </Link>
                      <Link
                        to="/design-plans"
                        title="Browse the published plans"
                        className={toolTileClass()}
                      >
                        <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden />
                        <ToolLabel show={railLabels} caption="Browse plans">
                          Browse the published plans
                        </ToolLabel>
                      </Link>
                    </div>
                  </ToolGroup>
                </HeldWhileDragging>
              </nav>

              {/* The board */}
              <section
                aria-label="Drafting board"
                className={
                  boardView.workspace
                    ? "studio-canvas min-h-0 space-y-2.5 overflow-y-auto p-2"
                    : "studio-canvas min-w-0 space-y-2.5 p-0 sm:p-3"
                }
              >
                <div
                  data-canvas-first={canvasFirst ? "" : undefined}
                  className={`rounded-none border-0 bg-card/90 px-1.5 py-2 sm:rounded-xl sm:border sm:border-border/90 sm:p-3 sm:shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
                    canvasFirst ? "flex flex-col !p-1" : ""
                  }`}
                >
                  <HeldWhileDragging held={dragUnderWay}>
                    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                      <p
                        className={
                          boardView.workspace && !isDesktop(boardView.viewport)
                            ? "sr-only"
                            : "text-xs text-muted-foreground"
                        }
                      >
                        Drag a room to move it, a corner or edge grip to resize
                        it, a green handle to move an outer wall. Everything
                        snaps to{" "}
                        {unitSystem === "imperial"
                          ? "1 inch"
                          : PRESET_GRID_LABEL}
                        ; zoom with the buttons or {MOD_KEY} + wheel.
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
                        className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border/80 bg-muted/70 p-0.5"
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
                              className={`inline-flex min-h-8 items-center rounded-md px-2.5 py-1 text-[13px] transition-colors duration-150 ${
                                active
                                  ? "bg-background font-semibold text-foreground shadow-sm ring-1 ring-border/70"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              Floor {index + 1}
                              <span className="ml-1.5 text-[11px] tabular-nums opacity-70">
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
                          setSelectedId(null);
                          setSelectedOpeningId(null);
                          setFloor(floors);
                        }}
                        className="inline-flex min-h-9 items-center rounded-md border border-border/80 bg-background px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-border hover:bg-muted/70 hover:text-foreground"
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
                          className="inline-flex min-h-9 items-center rounded-md border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-medium text-red-300 transition-colors hover:border-red-400/50 hover:bg-red-500/20"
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
                        <span className="text-xs text-muted-foreground">
                          Plan
                        </span>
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
                        className="flex items-center gap-0.5 rounded-lg border border-border/80 bg-muted/70 p-0.5"
                      >
                        <span className="px-1.5 text-[11px] font-medium text-muted-foreground">
                          Board
                        </span>
                        {BOARD_SIZES.map((size) => (
                          <button
                            key={size}
                            type="button"
                            aria-pressed={boardSize === size}
                            aria-label={`${BOARD_SIZE_LABELS[size]} board`}
                            onClick={() => chooseBoardSize(size)}
                            className={`rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150 ${
                              boardSize === size
                                ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {BOARD_SIZE_LABELS[size]}
                          </button>
                        ))}
                      </div>
                      <div
                        role="group"
                        aria-label="How the plan is shown"
                        className="flex items-center gap-0.5 rounded-lg border border-border/80 bg-muted/70 p-0.5"
                      >
                        {(["board", "drawing"] as const).map((view) => (
                          <button
                            key={view}
                            type="button"
                            aria-pressed={sheetView === view}
                            onClick={() => setSheetView(view)}
                            className={`rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150 ${
                              sheetView === view
                                ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {view === "board" ? "Edit board" : "Drawing"}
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
                        {/* Offered on any phone, upright or on its side, and
                        not while the board has the screen: the board then
                        carries its own way back. */}
                        {boardView.canLandscape && !boardView.landscape ? (
                          <button
                            type="button"
                            onClick={boardView.toggleLandscape}
                            aria-pressed={false}
                            aria-label="Landscape board"
                            className="rounded-md border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground hover:bg-accent"
                          >
                            Landscape
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </HeldWhileDragging>

                  <HeldWhileDragging held={dragUnderWay} version={readoutTick}>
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
                              "inline-flex min-h-7 items-center rounded-md border px-2.5 py-0.5 text-xs font-medium transition-colors duration-150 " +
                              (room.id === selectedId
                                ? "border-primary/70 bg-primary/10 text-primary"
                                : "border-border/80 bg-background text-muted-foreground hover:border-border hover:text-foreground")
                            }
                          >
                            {roomLabel(room)}
                          </button>
                        ))}
                      </div>
                    )}

                    {showDesktopNote(boardView.viewport) &&
                    !boardView.workspace ? (
                      <p className="mb-2 text-[11px] leading-snug text-muted-foreground">
                        {DESKTOP_NOTE}
                      </p>
                    ) : null}
                  </HeldWhileDragging>

                  {/* Calibrated rulers and origin square along the drafting sheet. */}
                  {sheetView === "drawing" ? (
                    <StudioDrawingSheet
                      document={document}
                      units={unitSystem === "imperial" ? "imperial" : "metric"}
                      onEdit={() => setSheetView("board")}
                      onSummaryChange={(text) =>
                        commit(
                          (current) => ({ ...current, description: text }),
                          "plan-summary",
                          "edit the plan summary",
                        )
                      }
                    />
                  ) : null}
                  {stretchingRoom && selected && sheetView !== "drawing" && (
                    <div
                      data-testid="stretch-room-bar"
                      role="region"
                      aria-label={`Elastic stretch for ${roomLabel(selected)}`}
                      className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-teal-600/40 bg-teal-950/30 px-2.5 py-1.5 text-xs text-foreground"
                    >
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-300">
                        <Expand className="h-3.5 w-3.5" aria-hidden />
                        Stretch: {roomLabel(selected)}
                      </span>
                      <span className="text-muted-foreground">
                        Pick or drag 2 points across the gap. Neighbors stay fixed.
                      </span>
                      <button
                        type="button"
                        aria-pressed={stretchMode === "area"}
                        onClick={() => setStretchMode("area")}
                        className={`rounded border px-2 py-0.5 transition-colors ${
                          stretchMode === "area"
                            ? "border-teal-400 bg-teal-500/20 font-semibold text-teal-200"
                            : "border-border bg-background/40 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Map gap (2 pts)
                      </button>
                      <button
                        type="button"
                        aria-pressed={stretchMode === "corner"}
                        onClick={() => setStretchMode("corner")}
                        className={`rounded border px-2 py-0.5 transition-colors ${
                          stretchMode === "corner"
                            ? "border-teal-400 bg-teal-500/20 font-semibold text-teal-200"
                            : "border-border bg-background/40 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Corner / angle
                      </button>
                      {hasCustomPolygon(selected) && (
                        <button
                          type="button"
                          onClick={() => {
                            const name = roomLabel(selected);
                            commit(
                              (current) => resetRoomShape(current, selected.id),
                              undefined,
                              `reset ${name} shape`,
                            );
                            setStatus(`Reset ${name} back to its rectangle.`);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-border bg-background/40 px-2 py-0.5 text-muted-foreground hover:text-foreground"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden />
                          Reset shape
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setStretchingRoom(false);
                          setStatus("Exited stretch mode.");
                        }}
                        className="ml-auto rounded border border-border bg-background/40 px-2 py-0.5 text-muted-foreground hover:text-foreground"
                      >
                        Done
                      </button>
                    </div>
                  )}
                  {drawingWall && drawingCurve && sheetView !== "drawing" && (
                    <div
                      data-testid="curve-draw-bar"
                      role="region"
                      aria-label="Curved wall settings"
                      className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-teal-600/40 bg-teal-950/30 px-2.5 py-1.5 text-xs text-foreground"
                    >
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-300">
                        <Waves className="h-3.5 w-3.5" aria-hidden />
                        Curved wall
                      </span>
                      <span className="text-muted-foreground">Bow depth:</span>
                      {[300, 600, 900, 1200].map((mm) => {
                        const active = Math.abs(curveDepthMm) === mm;
                        return (
                          <button
                            key={mm}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setCurveDepthMm((cur) => (cur < 0 ? -mm : mm))
                            }
                            className={`rounded border px-2 py-0.5 tabular-nums transition-colors ${
                              active
                                ? "border-teal-400 bg-teal-500/20 font-semibold text-teal-200"
                                : "border-border bg-background/40 text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {lengthReadout(mm / 1000)}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setCurveDepthMm((cur) => -cur)}
                        className="inline-flex items-center gap-1 rounded border border-border bg-background/40 px-2 py-0.5 text-muted-foreground hover:text-foreground"
                      >
                        <ArrowLeftRight className="h-3 w-3" aria-hidden />
                        Flip bow
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawingWall(false);
                          setDrawingCurve(false);
                        }}
                        className="ml-auto rounded border border-border bg-background/40 px-2 py-0.5 text-muted-foreground hover:text-foreground"
                      >
                        Done
                      </button>
                    </div>
                  )}
                  <div
                    data-board-rulers
                    className={
                      canvasFirst || sheetView === "drawing"
                        ? "hidden"
                        : "relative block pl-[22px]"
                    }
                  >
                    <button
                      type="button"
                      data-testid="ruler-unit-toggle"
                      onClick={() =>
                        setRulerUnit((current) => nextRulerUnit(current))
                      }
                      title={`Ruler unit: ${rulerUnit} (click to switch between m, cm, mm, and ft)`}
                      aria-label={`Ruler unit ${rulerUnit}. Switch ruler unit`}
                      className="absolute bottom-0 left-0 top-0 z-10 flex w-[22px] cursor-pointer items-center justify-center rounded-tl-md border-b border-r border-border/80 bg-muted/90 text-[8px] font-semibold uppercase text-foreground/80 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      {rulerUnit}
                    </button>
                    <div className="flex h-[22px] items-end overflow-hidden rounded-tr-md border-b border-border/80 bg-muted/70">
                      <StudioBoardRuler
                        store={boardViewportStore}
                        orientation="horizontal"
                        unit={rulerUnit}
                        edgePx={
                          isPhone(boardView.viewport) ||
                          boardView.fullscreen ||
                          boardView.landscape
                            ? 0
                            : 1
                        }
                      />
                    </div>
                  </div>
                  <div
                    className={
                      sheetView === "drawing"
                        ? "hidden"
                        : canvasFirst
                          ? "relative order-first mb-2"
                          : "relative pl-[22px]"
                    }
                  >
                    <div
                      aria-hidden
                      className={
                        canvasFirst
                          ? "hidden"
                          : "pointer-events-none absolute bottom-0 left-0 top-0 block w-[22px] overflow-hidden rounded-bl-md border-r border-border/80 bg-muted/70"
                      }
                    >
                      <StudioBoardRuler
                        store={boardViewportStore}
                        orientation="vertical"
                        unit={rulerUnit}
                        edgePx={
                          isPhone(boardView.viewport) ||
                          boardView.fullscreen ||
                          boardView.landscape
                            ? 0
                            : 1
                        }
                      />
                    </div>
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
                      className={`${boardFrameClass({
                        viewport: boardView.viewport,
                        boardSize,
                        fullscreen: boardView.fullscreen,
                        landscape: boardView.landscape,
                        workspace: boardView.workspace,
                        heights: planStudio.siteBoardHeights
                          ? planStudio.boardHeights
                          : null,
                      })}${
                        boardView.fullscreen ||
                        (boardView.landscape && !boardView.workspace)
                          ? " flex flex-col"
                          : ""
                      } plan-studio-sheet`}
                      style={boardFrameStyle({
                        viewport: boardView.viewport,
                        boardSize,
                        fullscreen: boardView.fullscreen,
                        landscape: boardView.landscape,
                        workspace: boardView.workspace,
                        heights: planStudio.siteBoardHeights
                          ? planStudio.boardHeights
                          : null,
                      })}
                      // Light architectural drafting paper framed by the dark CAD workspace.
                      data-sheet-theme="cad-light"
                    >
                      {/* Top left: the board's own toolbar (magnet, undo, zoom)
                      sits top right, and this button used to cover its zoom
                      level and zoom-in on a phone. */}
                      {boardView.fullscreen ? (
                        <button
                          type="button"
                          onClick={() => void boardView.toggleFullscreen()}
                          aria-label="Exit full screen board"
                          className="absolute left-2 top-2 z-20 rounded-md border border-border bg-card/95 px-2 py-1 text-xs font-semibold shadow-sm"
                        >
                          Exit full screen
                        </button>
                      ) : boardView.landscape ? (
                        <button
                          type="button"
                          onClick={boardView.toggleLandscape}
                          aria-label="Leave landscape board"
                          className="absolute left-2 top-2 z-20 rounded-md border border-border bg-card/95 px-2 py-1 text-xs font-semibold shadow-sm"
                        >
                          Back to page
                        </button>
                      ) : null}
                      {/* BoardSelectionBar renders outside the drawing canvas so it never collides with dragged rooms. */}
                      {boardView.landscape && !boardView.fullscreen ? (
                        <button
                          type="button"
                          onClick={boardView.toggleWorkspace}
                          aria-label="Show the board with the drawer"
                          className="absolute left-28 top-2 z-20 rounded-md border border-border bg-card/95 px-2 py-1 text-xs font-semibold shadow-sm"
                        >
                          Board + drawer
                        </button>
                      ) : null}
                      {carryingRoomId ? (
                        <p
                          role="status"
                          data-carry-hint
                          className="pointer-events-none absolute left-1/2 top-2 z-20 -translate-x-1/2 rounded-full border border-sky-500/60 bg-card/95 px-3 py-1 text-xs font-medium shadow-md"
                        >
                          {fill(
                            t(
                              "Moving {name}: click where it goes, Esc puts it back",
                            ),
                            {
                              name: roomLabel(
                                document.rooms.find(
                                  (room) => room.id === carryingRoomId,
                                ),
                              ),
                            },
                          )}
                        </p>
                      ) : null}
                      <PresetCanvas
                        roofOverlay={roofOverlay}
                        carryRequest={carryRequest}
                        onCarryChange={setCarryingRoomId}
                        onCursor={cursorStore.set}
                        rulerUnit={rulerUnit}
                        onViewportChange={handleViewportChange}
                        magnet={magnet}
                        measurements={roomSizes ? "full" : "clean"}
                        floor={floor}
                        marketCode={marketCode}
                        selectedFurnitureId={selectedFurnitureId}
                        onSelectFurniture={(id) => {
                          setSelectedSegmentIndex(null);
                          setSelectedFurnitureId(id);
                          if (id) {
                            setSelectedId(null);
                            setSelectedOpeningId(null);
                          }
                        }}
                        onMoveFurniture={(id, x, y) =>
                          liveEdit(
                            (current) =>
                              moveFurniture(current, id, x, y, 0.001),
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
                            setSelectedSegmentIndex(null);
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
                          setSelectedSegmentIndex(null);
                          setSelectedWallId(wallId);
                          setSelectedWallOpeningId(null);
                          if (wallId) {
                            setSelectedRoomWallKey(null);
                            setSelectedId(null);
                            setSelectedOpeningId(null);
                            setSelectedFurnitureId(null);
                          }
                        }}
                        drawingWall={drawingWall}
                        drawingCurve={drawingCurve}
                        curveDepthMm={curveDepthMm}
                        stretchingRoom={stretchingRoom && Boolean(selected)}
                        stretchMode={stretchMode}
                        onStretchRoom={(pointA, pointB) => {
                          if (!selected) return;
                          const result = stretchRoomByPoints(
                            document,
                            selected.id,
                            pointA,
                            pointB,
                            { mode: stretchMode },
                          );
                          if (result.ok) {
                            commit(
                              () => result.document,
                              undefined,
                              `stretch ${roomLabel(selected)}`,
                            );
                            setStatus(result.summary);
                          } else {
                            setStatus(result.reason);
                          }
                        }}
                        wallPick={
                          shapeDraft?.picking
                            ? "section"
                            : placingOpening && !drawingWall
                              ? "opening"
                              : null
                        }
                        onPickWallPoint={(pick) => {
                          if (shapeDraft?.picking) {
                            if (
                              pick.kind === "partition" &&
                              pick.wallId === shapeDraft.wallId
                            ) {
                              setShapeDraft((draft) =>
                                draft
                                  ? shapeDraftWithPoint(draft, pick.offsetMm)
                                  : draft,
                              );
                            }
                            return;
                          }
                          setOpeningPick(pick);
                        }}
                        wallSection={shapeSection}
                        openingTarget={
                          placingOpening ? (openingPick?.point ?? null) : null
                        }
                        onDrawWall={(start, end) => {
                          const base = addWall(document, start, end, { floor });
                          const created = (base.partitions ?? []).find(
                            (wall) =>
                              !(document.partitions ?? []).some(
                                (old) => old.id === wall.id,
                              ),
                          );
                          if (!created) return;
                          let finalDoc = base;
                          let selectId = created.id;
                          let label = "draw wall";
                          if (drawingCurve) {
                            const lenMm = wallLengthMm(created);
                            if (lenMm >= WALL_SECTION_MIN_BEND_MM) {
                              const maxDepth = Math.max(
                                50,
                                Math.floor(lenMm / 2 / 50) * 50 - 50,
                              );
                              const safeDepth =
                                Math.sign(curveDepthMm || 1) *
                                Math.min(Math.abs(curveDepthMm), maxDepth);
                              const curved = reshapeWallSection(base, {
                                wallId: created.id,
                                kind: "curve",
                                fromMm: 0,
                                toMm: lenMm,
                                depthMm: safeDepth,
                              });
                              if (curved.ok) {
                                finalDoc = curved.document;
                                selectId =
                                  (curved.document.partitions ?? []).find(
                                    (entry) =>
                                      curved.wallIds.includes(entry.id) &&
                                      shapeOf(entry),
                                  )?.id ??
                                  curved.wallIds[0] ??
                                  created.id;
                                label = "draw curved wall";
                                setStatus(
                                  "Added a curved wall. Select it anytime to straighten or adjust.",
                                );
                              } else {
                                setStatus(curved.reason);
                              }
                            } else {
                              setStatus(
                                "That drag was too short to curve; placed a straight wall instead.",
                              );
                            }
                          }
                          commit(() => finalDoc, undefined, label);
                          setDrawingWall(false);
                          setDrawingCurve(false);
                          setSelectedSegmentIndex(null);
                          setSelectedRoomWallKey(null);
                          setSelectedWallId(selectId);
                          setSelectedId(null);
                          setSelectedOpeningId(null);
                          setSelectedFurnitureId(null);
                        }}
                        onMoveWallTo={(wallId, centre) =>
                          liveEdit(
                            (current) =>
                              placeWallCentre(current, wallId, centre),
                            "move wall",
                          )
                        }
                        onMoveWallEndTo={(wallId, end, point) =>
                          liveEdit(
                            (current) =>
                              moveWallEnd(current, wallId, end, point),
                            "move wall end",
                          )
                        }
                        selectedWallOpeningId={selectedWallOpeningId}
                        onSelectWallOpening={(wallId, openingId) => {
                          setSelectedSegmentIndex(null);
                          setSelectedWallId(wallId);
                          setSelectedWallOpeningId(openingId);
                          setSelectedRoomWallKey(null);
                          setSelectedId(null);
                          setSelectedOpeningId(null);
                          setSelectedFurnitureId(null);
                        }}
                        onMoveWallOpening={(wallId, openingId, offsetMm) =>
                          liveEdit(
                            (current) =>
                              moveWallOpening(
                                current,
                                wallId,
                                openingId,
                                offsetMm,
                              ),
                            "slide opening in wall",
                          )
                        }
                        onPlaceWallOpening={(wallId, openingId, offsetMm) =>
                          commit(
                            (current) =>
                              moveWallOpening(
                                current,
                                wallId,
                                openingId,
                                offsetMm,
                              ),
                            `nudge-wall-opening:${wallId}:${openingId}`,
                            "move opening",
                          )
                        }
                        selectedOpeningId={selectedOpeningId}
                        onSelectOpening={(roomId, openingId) => {
                          setSelectedWallOpeningId(null);
                          setSelectedSegmentIndex(null);
                          setSelectedId(roomId);
                          setSelectedOpeningId(openingId);
                        }}
                        onEditCountedOpening={(
                          roomId,
                          countedOpening,
                          mode,
                          place,
                        ) => {
                          const result = promoteCountedOpening(
                            document,
                            roomId,
                            countedOpening.id,
                            marketCode,
                          );
                          if (!result.opening) return;
                          const realId = result.opening.id;
                          const nextDoc =
                            mode === "place" && place
                              ? updateOpening(
                                  result.document,
                                  roomId,
                                  realId,
                                  place,
                                )
                              : result.document;
                          const label =
                            countedOpening.category === "window"
                              ? "edit window"
                              : "edit door";
                          if (mode === "drag") {
                            liveEdit(() => nextDoc, label);
                          } else if (result.promoted || mode === "place") {
                            commit(nextDoc, undefined, label);
                          }
                          setSelectedWallOpeningId(null);
                          setSelectedSegmentIndex(null);
                          setSelectedId(roomId);
                          setSelectedOpeningId(realId);
                          return realId;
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
                        onMoveOpeningToWall={(roomId, openingId, place) =>
                          liveEdit(
                            (current) =>
                              updateOpening(current, roomId, openingId, place),
                            "move opening to another wall",
                          )
                        }
                        onPlaceOpening={(roomId, openingId, place) =>
                          commit(
                            (current) =>
                              updateOpening(current, roomId, openingId, place),
                            `nudge-opening:${openingId}`,
                            "move opening",
                          )
                        }
                        document={document}
                        selectedId={selectedId}
                        onSelect={(roomId) => {
                          setSelectedId(roomId);
                          setSelectedSegmentIndex(null);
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
                              setRoomRect(
                                current,
                                roomId,
                                rect,
                                undefined,
                                true,
                              ),
                            `resize ${roomLabel(document.rooms.find((room) => room.id === roomId))}`,
                          )
                        }
                        onRotateRoom={(roomId, degrees) =>
                          liveEdit(
                            (current) =>
                              setRoomRotation(current, roomId, degrees),
                            `rotate ${roomLabel(document.rooms.find((room) => room.id === roomId))}`,
                          )
                        }
                        selectedSegmentIndex={selectedSegmentIndex}
                        onSelectSegment={(index) => {
                          setSelectedSegmentIndex(index);
                          if (index !== null) {
                            setSelectedOpeningId(null);
                            setSelectedRoomWallKey(null);
                            setSelectedWallId(null);
                            setSelectedFurnitureId(null);
                          }
                        }}
                        onMoveSegment={(segment, delta) =>
                          liveEdit(
                            (current) =>
                              moveOutlineSegment(
                                current,
                                segment,
                                delta,
                                floor,
                              ),
                            "move outer wall",
                          )
                        }
                        errorRoomIds={errorRoomIds}
                        emptyState={
                          <EmptyBoardCard
                            floorNumber={floor + 1}
                            firstFloor={document.rooms.length === 0}
                            marketCode={marketCode}
                            onAddRoom={addRoomAndSelect}
                            onPublishedPlan={goToPublishedPlans}
                            onPickTemplate={startFromType}
                            onTour={() => openTutorial(0)}
                          />
                        }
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
                            className="flex items-center gap-0.5 rounded-lg border border-border/90 bg-card/90 p-0.5 shadow-lg backdrop-blur-md"
                          >
                            <button
                              type="button"
                              aria-pressed={roomSizes}
                              aria-label={
                                roomSizes
                                  ? "Room sizes on: every room's size and wall length is written"
                                  : "Room sizes off: a clean board with names and areas"
                              }
                              title={
                                roomSizes
                                  ? "Hide room sizes"
                                  : "Show room sizes"
                              }
                              onClick={() => setRoomSizes((on) => !on)}
                              className={`rounded-md p-1.5 hover:bg-accent ${
                                roomSizes
                                  ? "text-primary"
                                  : "text-muted-foreground"
                              }`}
                            >
                              <Ruler className="h-4 w-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              aria-pressed={placingOpening}
                              aria-label={
                                placingOpening
                                  ? "Placing doors and windows: tap a wall. Press to stop"
                                  : "Place a door or window: tap a wall where it goes"
                              }
                              title={
                                placingOpening
                                  ? "Stop placing doors and windows"
                                  : "Tap a wall to place a door or window"
                              }
                              onClick={() => {
                                setPlacingOpening((on) => !on);
                                setOpeningPick(null);
                                setDrawingWall(false);
                                setDrawingCurve(false);
                                setShapeDraft((draft) =>
                                  draft ? { ...draft, picking: false } : draft,
                                );
                              }}
                              className={`rounded-md p-1.5 hover:bg-accent ${
                                placingOpening
                                  ? "text-primary"
                                  : "text-muted-foreground"
                              }`}
                            >
                              <DoorOpen className="h-4 w-4" aria-hidden />
                            </button>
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
                                magnet
                                  ? "text-primary"
                                  : "text-muted-foreground"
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
                                nextUndo
                                  ? `Undo ${nextUndo}`
                                  : "Nothing to undo"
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
                                nextRedo
                                  ? `Redo ${nextRedo}`
                                  : "Nothing to redo"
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
                      {boardSelection &&
                      (boardView.fullscreen ||
                        (boardView.landscape && !boardView.workspace)) ? (
                        <div
                          className="shrink-0 pt-1.5"
                          data-board-selection-slot="overlay"
                        >
                          <BoardSelectionBar
                            selection={boardSelection}
                            length={lengthReadout(boardSelection.lengthM)}
                            onEdit={editBoardSelection}
                            onDelete={deleteBoardSelection}
                            onClear={clearBoardSelection}
                            onNudge={nudgeBoardSelection}
                            step={lengthReadout(nudgeStepM)}
                          />
                        </div>
                      ) : null}
                    </div>
                    {boardSelection &&
                    !(
                      boardView.fullscreen ||
                      (boardView.landscape && !boardView.workspace)
                    ) ? (
                      <div className="mt-2" data-board-selection-slot="below">
                        <BoardSelectionBar
                          selection={boardSelection}
                          length={lengthReadout(boardSelection.lengthM)}
                          onEdit={editBoardSelection}
                          onDelete={deleteBoardSelection}
                          onClear={clearBoardSelection}
                          onNudge={nudgeBoardSelection}
                          step={lengthReadout(nudgeStepM)}
                        />
                      </div>
                    ) : null}
                    {placingOpening && (
                      <div className="mt-2" data-opening-placer-slot>
                        {openingPick ? (
                          <OpeningPlacer
                            pick={openingPick}
                            document={document}
                            marketCode={marketCode}
                            unitSystem={unitSystem}
                            formatLength={lengthReadout}
                            onCancel={() => {
                              setOpeningPick(null);
                              setPlacingOpening(false);
                            }}
                            onPlace={(result, label) => {
                              commit(() => result.document, undefined, label);
                              const pick = openingPick;
                              setOpeningPick(null);
                              setSelectedFurnitureId(null);
                              if (pick.kind === "room") {
                                setSelectedWallId(null);
                                setSelectedRoomWallKey(null);
                                setSelectedId(pick.roomId);
                                setSelectedOpeningId(result.openingId);
                              } else {
                                setSelectedId(null);
                                setSelectedOpeningId(null);
                                setSelectedWallId(pick.wallId);
                                setSelectedWallOpeningId(result.openingId);
                              }
                              setStatus(
                                result.slid
                                  ? `Placed ${lengthReadout(result.offsetMm / 1000)} from the wall's start, slid along to clear what is already there. Tap another wall to place the next one.`
                                  : "Placed. Tap another wall to place the next one.",
                              );
                            }}
                          />
                        ) : (
                          <p
                            role="status"
                            className="rounded-lg border border-dashed border-sky-300 bg-sky-50/60 p-2 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-200"
                          >
                            Tap a wall where the door or window goes. Slide your
                            finger along it to fine-tune; the loupe shows the
                            point.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <HeldWhileDragging held={dragUnderWay} version={readoutTick}>
                    {/* Furniture: layout only, never priced. Placed in the chosen
                  room, or in the middle of the floor when none is chosen. */}
                    <div
                      data-tutorial="furniture"
                      className="rounded-xl border border-border/90 bg-card p-3.5"
                      role="group"
                      aria-label="Furniture"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            <Sofa className="h-3.5 w-3.5" aria-hidden />{" "}
                            Furniture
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
                          const label = furnitureLabelFor(
                            spec.kind,
                            marketCode,
                          );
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
                              className="inline-flex min-h-7 items-center rounded-md border border-border/80 bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground transition-colors duration-150 hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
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
                                        {
                                          [key]: typedToMetres(
                                            next,
                                            unitSystem,
                                          ),
                                        },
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
                                  rotateFurniture(
                                    current,
                                    selectedFurniture.id,
                                  ),
                                undefined,
                                "turn furniture",
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 hover:bg-accent"
                          >
                            <RotateCw className="h-3.5 w-3.5" aria-hidden />{" "}
                            Turn
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const result = duplicateFurniture(
                                document,
                                selectedFurniture.id,
                              );
                              if (!result.id) return;
                              commit(
                                result.document,
                                undefined,
                                "copy furniture",
                              );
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
                                  removeFurniture(
                                    current,
                                    selectedFurniture.id,
                                  ),
                                undefined,
                                "remove furniture",
                              );
                              setSelectedFurnitureId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-background px-2 py-1 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />{" "}
                            Remove
                          </button>
                        </div>
                      ) : null}
                      {furnitureWarnings.length > 0 ? (
                        <ul
                          aria-label="Furniture checks"
                          className="mt-2 space-y-1 text-xs text-amber-700 dark:text-amber-400"
                        >
                          {furnitureWarnings.map((issue, index) => (
                            <li key={`${issue.code}-${index}`}>
                              {issue.message}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </HeldWhileDragging>
                  <HeldWhileDragging held={dragUnderWay} version={readoutTick}>
                    {/* The drawing as a solid: the same rooms and openings, seen
                  from above and turned by hand. Off until asked for. */}
                    <div
                      data-tutorial="shell"
                      className="rounded-xl border border-border/90 bg-card p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            3D shell
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Rooms, walls, openings and a roof as a full
                            building, in 3D or as 2D front and side elevations.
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
                          <StudioErrorBoundary label="3D shell">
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
                                onRoofChange={(roof) =>
                                  commit(
                                    (current) => ({ ...current, roof }),
                                    "roof",
                                    "change the roof",
                                  )
                                }
                              />
                            </LazySuspense>
                          </StudioErrorBoundary>
                        )}
                      </div>
                    </div>
                    {/* The roof: four settings, the plan it draws and what it
                    costs, all from the same generated geometry as the shell. */}
                    <div
                      data-tutorial="roof"
                      className="mt-2 rounded-xl border border-border/90 bg-card p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Roof
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            The roof the plan generates: style, pitch, eaves and
                            material, with its drawing and its take-off.
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-pressed={showRoofCard}
                          aria-controls="preset-roof-studio"
                          onClick={() => setShowRoofCard((open) => !open)}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                        >
                          {showRoofCard ? "Hide roof" : "Show roof"}
                        </button>
                      </div>
                      <div id="preset-roof-studio" hidden={!showRoofCard}>
                        {showRoofCard && (
                          <StudioErrorBoundary label="Roof studio">
                            <RoofStudioPanel
                              document={document}
                              marketCode={marketCode}
                              generated={generatedRoof ?? undefined}
                              showPlan={showRoofPlan}
                              onShowPlanChange={setShowRoofPlan}
                              onRoofChange={(roof) =>
                                commit(
                                  (current) => ({ ...current, roof }),
                                  "roof",
                                  "change the roof",
                                )
                              }
                            />
                          </StudioErrorBoundary>
                        )}
                      </div>
                    </div>
                  </HeldWhileDragging>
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
                        {lengthReadout(selected.w)} ×{" "}
                        {lengthReadout(selected.h)} ·{" "}
                        {areaReadout(selected.w * selected.h)}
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
                      (Shift for ten steps), Alt + arrows resize it, [ and ]
                      turn it a degree (Shift for 15°), Delete removes it,{" "}
                      {MOD_KEY}+D copies it, {MOD_KEY}+Z undoes and {MOD_KEY}
                      +Shift+Z redoes.
                    </p>
                  )}
                </div>

                <HeldWhileDragging held={dragUnderWay} version={readoutTick}>
                  {/* Live measures, from the drawing */}
                  <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-4">
                    {[
                      [
                        floors > 1 ? `Floor ${floor + 1} area` : "Floor area",
                        floorMeasures.bayAreaM2 > 0
                          ? `${areaReadout(floorMeasures.floorAreaM2)} (incl. ${areaReadout(floorMeasures.bayAreaM2)} of bay)`
                          : areaReadout(floorMeasures.floorAreaM2),
                      ],
                      ...(floors > 1
                        ? ([
                            [
                              "Whole building",
                              `${areaReadout(measures.floorAreaM2)} over ${floors} floors`,
                            ],
                          ] as [string, string][])
                        : []),
                      [
                        "External wall",
                        lengthReadout(floorMeasures.externalWallM),
                      ],
                      [
                        "Partitions",
                        lengthReadout(floorMeasures.internalWallM),
                      ],
                      [
                        "Circulation",
                        areaReadout(floorMeasures.circulationAreaM2),
                      ],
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
                </HeldWhileDragging>

                {/* What the drawing costs, from the engine that prices a building */}
                <HeldWhileDragging held={dragUnderWay} version={readoutTick}>
                  <LiveCostSection
                    cost={cost}
                    error={costDetail.error}
                    document={document}
                    market={market}
                    marketCode={marketCode}
                  />
                </HeldWhileDragging>

                {cost?.priced && (cost.grandTotal ?? 0) > 0 && (
                  <AuditTrackNextSteps
                    getBaseline={() =>
                      cost
                        ? baselineFromPlanCost(cost, {
                            marketCode,
                            currencyCode: market?.currencyCode ?? "NGN",
                            projectName: document.name,
                          })
                        : null
                    }
                  />
                )}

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
                    of net wall
                    {measures.bayAreaM2 > 0
                      ? `, room by room; the ${areaReadout(measures.bayAreaM2)} of bay floor stands outside the rooms and is priced in the cost above.`
                      : ", so the plan and its quantities agree."}
                  </p>
                )}
              </section>

              {/* Inspector: the drawer, in collapsible groups */}
              <aside
                id="studio-inspector"
                aria-label="Inspector"
                data-studio-inspector
                hidden={
                  boardView.workspace &&
                  workspaceLayout(boardView.viewport) === "columns" &&
                  !inspectorPane
                }
                className={
                  boardView.workspace
                    ? "studio-inspector min-h-0 overflow-y-auto border-l border-border"
                    : pageLayout === "three" || pageLayout === "three-compact"
                      ? "studio-inspector border-l border-border"
                      : pageLayout === "two"
                        ? "studio-inspector col-span-2 border-t border-border"
                        : "studio-inspector border-t border-border"
                }
              >
                <div className="flex items-center justify-between gap-2 border-b border-border bg-background/80 px-4 py-2.5 backdrop-blur-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground">
                    Inspector
                  </p>
                  <div className="flex items-center gap-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setInspector(setAllInspectorGroups(true))}
                      className="rounded-md px-2 py-1 font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      Expand all
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspector(setAllInspectorGroups(false))}
                      className="rounded-md px-2 py-1 font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      Collapse all
                    </button>
                  </div>
                </div>
                <InspectorGroup
                  id="walls"
                  title="Walls & partitions"
                  open={inspectorOpen.walls}
                  onToggle={() => toggleGroup("walls")}
                >
                  {/* Plot and walls: the land the plan must fit, and what it is built from */}
                  <WallInspector
                    document={document}
                    floor={floor}
                    selectedWallId={selectedWallId}
                    unitSystem={unitSystem}
                    drawingWall={drawingWall}
                    onToggleDrawWall={() => {
                      const nextOn = !(drawingWall && !drawingCurve);
                      setDrawingWall(nextOn);
                      setDrawingCurve(false);
                      setPlacingOpening(false);
                      setShapeDraft(null);
                      if (nextOn) setStretchingRoom(false);
                    }}
                    drawingCurve={drawingCurve}
                    onToggleDrawCurvedWall={() => {
                      const nextOn = !(drawingWall && drawingCurve);
                      setDrawingWall(nextOn);
                      setDrawingCurve(nextOn);
                      setPlacingOpening(false);
                      setShapeDraft(null);
                    }}
                    shapeDraft={shapeDraft}
                    onShapeDraftChange={(draft) => {
                      setShapeDraft(draft);
                      if (draft?.picking) {
                        setPlacingOpening(false);
                        setDrawingWall(false);
                        setDrawingCurve(false);
                      }
                    }}
                    formatLength={lengthReadout}
                    onSelectWall={(wallId) => {
                      setSelectedSegmentIndex(null);
                      setSelectedWallId(wallId);
                      setSelectedWallOpeningId(null);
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
                    onMarkWallSpan={(wallId) => {
                      setSelectedRoomWallKey(null);
                      setSelectedId(null);
                      setSelectedOpeningId(null);
                      setSelectedFurnitureId(null);
                      setSelectedWallId(wallId);
                      setSelectedWallOpeningId(null);
                      setPlacingOpening(false);
                      setDrawingWall(false);
                      setDrawingCurve(false);
                      setShapeDraft(startShapeDraft(wallId, "shift"));
                    }}
                    unitSystem={unitSystem}
                    marketCode={marketCode}
                    commit={(next, label) => commit(next, undefined, label)}
                  />
                </InspectorGroup>

                <HeldWhileDragging held={dragUnderWay} version={readoutTick}>
                  <InspectorGroup
                    id="plot"
                    title="Plot & setbacks"
                    open={inspectorOpen.plot}
                    onToggle={() => toggleGroup("plot")}
                  >
                    <PlotSection
                      boardView={boardView}
                      buildable={buildable}
                      choosePlot={choosePlot}
                      document={document}
                      fit={fit}
                      plot={plot}
                      plotPresets={plotPresets}
                      setPlotField={setPlotField}
                      setWallThickness={setWallThickness}
                      unitLabel={unitLabel}
                      unitSystem={unitSystem}
                      walls={walls}
                      marketCode={marketCode}
                    />
                  </InspectorGroup>
                </HeldWhileDragging>
                <HeldWhileDragging held={dragUnderWay} version={readoutTick}>
                  <InspectorGroup
                    id="rooms"
                    title="Rooms & openings"
                    open={inspectorOpen.rooms}
                    onToggle={() => toggleGroup("rooms")}
                  >
                    <RoomListSection
                      addRoomAndSelect={addRoomAndSelect}
                      boardView={boardView}
                      floor={floor}
                      floors={floors}
                      roomsOnBoard={roomsOnBoard}
                      selectedId={selectedId}
                      setSelectedId={setSelectedId}
                      setSelectedOpeningId={setSelectedOpeningId}
                    />

                    <SelectedRoomSection
                      addRoomAndSelect={addRoomAndSelect}
                      boardView={boardView}
                      commit={commit}
                      deleteSelected={deleteSelected}
                      document={document}
                      duplicateSelected={duplicateSelected}
                      floors={floors}
                      marketCode={marketCode}
                      openingCategory={openingCategory}
                      openingPalette={openingPalette}
                      openingWall={openingWall}
                      patchSelected={patchSelected}
                      roomsOnBoard={roomsOnBoard}
                      selected={selected}
                      selectedOpeningId={selectedOpeningId}
                      selectedOpenings={selectedOpenings}
                      setOpeningCategory={setOpeningCategory}
                      setOpeningWall={setOpeningWall}
                      setSelectedOpeningId={setSelectedOpeningId}
                      setStatus={setStatus}
                      stretchingRoom={stretchingRoom}
                      stretchMode={stretchMode}
                      onToggleStretchRoom={() => {
                        if (!selected) return;
                        const next = !stretchingRoom;
                        setStretchingRoom(next);
                        setDrawingWall(false);
                        setDrawingCurve(false);
                        setPlacingOpening(false);
                        setShapeDraft(null);
                        setStatus(
                          next
                            ? `Stretch mode for ${roomLabel(selected)}: click or drag two points across the gap (any direction or angle). Neighbors stay locked with zero double pricing.`
                            : "Exited stretch mode.",
                        );
                      }}
                      onStretchModeChange={setStretchMode}
                    />
                  </InspectorGroup>
                </HeldWhileDragging>
                <HeldWhileDragging held={dragUnderWay} version={readoutTick}>
                  <InspectorGroup
                    id="checks"
                    title="Checks"
                    open={inspectorOpen.checks}
                    onToggle={() => toggleGroup("checks")}
                  >
                    <ChecksSection
                      boardView={boardView}
                      errors={errors}
                      issues={issues}
                    />
                  </InspectorGroup>
                </HeldWhileDragging>
                <HeldWhileDragging held={dragUnderWay}>
                  <InspectorGroup
                    id="library"
                    title="Start, read & library"
                    open={inspectorOpen.library}
                    onToggle={() => toggleGroup("library")}
                  >
                    <StartFromSection
                      boardView={boardView}
                      startFromType={startFromType}
                      marketCode={marketCode}
                    />

                    {/* Reading a drawing the visitor already has: the plan comes in as
                rooms and sizes, and the studio draws the rest. */}
                    <OcrReaderSection
                      boardView={boardView}
                      commit={commit}
                      marketCode={marketCode}
                      setSelectedId={setSelectedId}
                      onClearAllSelections={clearAllSelections}
                      setStatus={setStatus}
                    />

                    {/* The account library. The browser save above is the guest path;
                this one follows the account to any device. */}
                    <AccountLibrarySection
                      accountBusy={accountBusy}
                      accountCursor={accountCursor}
                      accountLoadingMore={accountLoadingMore}
                      accountPresetId={accountPresetId}
                      accountPresets={accountPresets}
                      boardView={boardView}
                      document={document}
                      drawingGeneration={drawingGeneration}
                      loadDrawing={loadDrawing}
                      loadMoreAccountPresets={loadMoreAccountPresets}
                      setAccountBusy={setAccountBusy}
                      setAccountPresetId={setAccountPresetId}
                      setAccountPresets={setAccountPresets}
                      setStatus={setStatus}
                      user={user}
                    />

                    <BrowserLibrarySection
                      boardView={boardView}
                      library={library}
                      loadDrawing={loadDrawing}
                      setLibrary={setLibrary}
                      setStatus={setStatus}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        resetToBlankPlan(
                          "clear the board",
                          "Board cleared. Undo brings the plan back.",
                        )
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden /> Clear the
                      board
                    </button>
                  </InspectorGroup>
                </HeldWhileDragging>
              </aside>
            </div>
            {boardView.workspace ? (
              <StudioStatusBar
                cursor={cursorStore}
                formatLength={lengthReadout}
                chosen={
                  selected
                    ? `${roomLabel(selected)} · ${lengthReadout(selected.w)} × ${lengthReadout(selected.h)} · at ${lengthReadout(selected.x)}, ${lengthReadout(selected.y)}`
                    : null
                }
                magnet={magnet}
                floorLabel={`Floor ${floor + 1} of ${floors}`}
                onShowShortcuts={() => setShortcutsOpen(true)}
              />
            ) : null}
            {shortcutsOpen ? (
              <StudioShortcutsSheet
                mod={MOD_KEY}
                onClose={() => setShortcutsOpen(false)}
              />
            ) : null}
          </div>
        </FeatureGate>

        {/* Fixed wording: drawn once, not again on every edit of the plan. */}
        <HeldWhileDragging held>
          <StudioHowItWorks />
        </HeldWhileDragging>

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

        {/* Fixed wording: drawn once, not again on every edit of the plan. */}
        <HeldWhileDragging held>
          <StudioAboutThisTool />

          <AdSlot slotKey="calculator_mid" className="my-2" />

          <StudioFaq />

          <StudioRelatedAndDisclaimer />

          {/* In the page, not floating: the floating card covered tools. */}
          <FeedbackInlineNote />
        </HeldWhileDragging>
      </Container>
    </div>
  );
}

/**
 * The first thing on an empty board: three ways in, so a new visitor is not
 * left reading a blank grid. On an upper floor it is one line and one button.
 */
function EmptyBoardCard({
  floorNumber,
  firstFloor,
  marketCode = "NG",
  onAddRoom,
  onPublishedPlan,
  onPickTemplate,
  onTour,
}: {
  floorNumber: number;
  firstFloor: boolean;
  marketCode?: string;
  onAddRoom: () => void;
  onPublishedPlan: () => void;
  onPickTemplate: (typeKey: string) => void;
  onTour: () => void;
}) {
  const isNigeria = marketCode === "NG";
  const starterTemplates = useMemo(
    () => (firstFloor ? listNigerianTemplateSummaries(marketCode) : []),
    [firstFloor, marketCode],
  );
  return (
    <div
      role="region"
      aria-label="Start drawing"
      className="rounded-xl border border-slate-200/95 bg-white/95 p-3.5 text-center text-slate-900 shadow-[0_14px_38px_-14px_rgba(15,23,42,0.18)] backdrop-blur-md sm:p-5"
    >
      <span className="mx-auto hidden h-10 w-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 sm:inline-flex">
        <LayoutGrid className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
      </span>
      <p className="mt-2 font-display text-sm font-semibold tracking-tight text-slate-900 sm:mt-3 sm:text-base">
        {firstFloor ? "Start your plan" : `Floor ${floorNumber} is empty`}
      </p>
      <p className="mx-auto mt-1 max-w-[28ch] text-[11px] leading-snug text-slate-600 sm:text-xs sm:leading-relaxed">
        {firstFloor
          ? "Add a room and drag it into place, or start from a published plan and reshape it."
          : "Add a room, or pick a space from the palette."}
      </p>
      <div className="mt-3 flex flex-col gap-1.5 sm:mt-4 sm:gap-2">
        <button
          type="button"
          onClick={onAddRoom}
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:min-h-10 sm:px-3.5 sm:py-2 sm:text-sm"
        >
          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden />
          {firstFloor
            ? "Add your first room"
            : `Add a room to floor ${floorNumber}`}
        </button>
        {firstFloor ? (
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onPublishedPlan}
              className="min-h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-10 sm:px-2.5 sm:py-2 sm:text-xs"
            >
              Use a published plan
            </button>
            <button
              type="button"
              onClick={onTour}
              className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-10 sm:px-2.5 sm:py-2 sm:text-xs"
            >
              <GraduationCap className="h-3.5 w-3.5" aria-hidden />
              Guided tour
            </button>
          </div>
        ) : null}
      </div>
      {firstFloor && starterTemplates.length > 0 ? (
        <div
          role="region"
          aria-label={
            isNigeria ? "Nigerian house templates" : "Starter house templates"
          }
          data-testid="empty-board-templates"
          className="mt-3 border-t border-slate-200 pt-2.5 text-left"
        >
          <p className="mb-1.5 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
            {isNigeria
              ? "Or load a Nigerian house template"
              : "Or load a starter house template"}
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {starterTemplates.map((template) => (
              <button
                key={template.id}
                type="button"
                data-testid={`empty-template-${template.typeKey}`}
                onClick={() => onPickTemplate(template.typeKey)}
                className="min-h-9 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-left transition-colors hover:border-blue-400 hover:bg-blue-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="block truncate text-[11px] font-semibold text-slate-900">
                  {template.displayLabel}
                </span>
                <span className="block text-[10px] text-slate-600">
                  {Math.round(template.floorAreaM2)} m² · {template.storeys}F
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {firstFloor ? (
        <p className="mt-3 hidden border-t border-slate-200 pt-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-slate-500 sm:block">
          50 mm grid · Snap to wall · Instant quantities
        </p>
      ) : null}
    </div>
  );
}
