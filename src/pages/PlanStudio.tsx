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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Copy,
  Download,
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
import PresetCanvas from "@/components/plans/PresetCanvas";
import PlotInset from "@/components/plans/PlotInset";
import { planCost } from "@/lib/plans/plan-costing";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import { useSearchParams } from "react-router-dom";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import {
  PRESET_MAX_CEILING_M,
  PRESET_MAX_ROOM_M,
  PRESET_MIN_CEILING_M,
  PRESET_WALLS,
  minSideForRoom,
  presetGridFor,
  PRESET_WALL_LABELS,
  addFloor,
  addOpening,
  addRoom,
  DEFAULT_SETBACKS,
  PLOT_PRESETS,
  WALL_PRESETS,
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
  roomOpenings,
  serializePreset,
  setRoomFloor,
  setRoomRect,
  snapToGrid,
  updateOpening,
  updateRoom,
  validatePreset,
  wallsOf,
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
  accountLibraryAvailable,
  deleteAccountPreset,
  listAccountPresets,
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

const STORAGE_KEY = "frelux.preset-studio.v1";
const HISTORY_LIMIT = 60;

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
  "garage",
  "other",
];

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
    return parsed.filter(
      (entry): entry is SavedPreset =>
        Boolean(entry) &&
        typeof entry.id === "string" &&
        Boolean(entry.document),
    );
  } catch {
    return [];
  }
}

function writeLibrary(entries: SavedPreset[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // A full quota keeps the session working in memory.
  }
}

export default function PlanStudio() {
  const { market } = useMarket();
  const marketCode = market?.marketCode ?? "NG";
  const sharedBuilding = useBuildingSize();

  useSeo({
    title: "Plan Studio: draw a floor plan and price it live | FRELUX",
    description:
      "Draw a floor plan on a 50 mm grid, place doors and windows on walls, check it against plot setbacks, and watch the block count and naira cost update as you draw.",
    canonicalPath: "/plan-studio",
    keywords:
      "free floor plan drawing tool, draw building plan online, 2D floor plan editor, floor plan cost calculator Nigeria, plot setback checker, building plan drawing software, room schedule from a drawing, plan studio",
  });
  useBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Design plans", path: "/design-plans" },
    { name: "Plan Studio", path: "/plan-studio" },
  ]);

  const [document, setDocument] = useState<PresetDocument>(() => emptyPreset());
  const [history, setHistory] = useState<PresetDocument[]>([]);
  const [future, setFuture] = useState<PresetDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [library, setLibrary] = useState<SavedPreset[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [floor, setFloor] = useState(0);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(
    null,
  );
  const [openingCategory, setOpeningCategory] =
    useState<OpeningCategory>("internal_door");
  const [openingWall, setOpeningWall] =
    useState<PresetOpening["wall"]>("south");
  const { user } = useAuthSafe();
  const [accountPresets, setAccountPresets] = useState<AccountPreset[]>([]);
  const [accountPresetId, setAccountPresetId] = useState<string | null>(null);

  const [accountBusy, setAccountBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => setLibrary(readLibrary()), []);

  // The account library is loaded once there is an account to load it for.
  useEffect(() => {
    if (!user || !accountLibraryAvailable()) {
      setAccountPresets([]);
      return;
    }
    let alive = true;
    listAccountPresets(user.id)
      .then((entries) => {
        if (alive) setAccountPresets(entries);
      })
      .catch(() => {
        if (alive) setStatus("Could not load your saved presets.");
      });
    return () => {
      alive = false;
    };
  }, [user]);

  /** Every edit goes through here, so undo is one place rather than twenty. */
  const commit = useCallback(
    (next: PresetDocument | ((current: PresetDocument) => PresetDocument)) => {
      setDocument((current) => {
        const resolved = typeof next === "function" ? next(current) : next;
        if (resolved === current) return current;
        setHistory((entries) => [...entries, current].slice(-HISTORY_LIMIT));
        setFuture([]);
        return resolved;
      });
    },
    [],
  );

  /**
   * A drag on the board is one edit. Every step of it redraws the room, but
   * only the document from before the drag goes into the undo history, so the
   * history is not flooded with every pointer step and one undo returns the
   * room to where it was picked up.
   */
  const beforeDrag = useRef<PresetDocument | null>(null);
  const liveDragging = useRef(false);
  const startLiveEdit = useCallback(() => {
    liveDragging.current = true;
    beforeDrag.current = null;
  }, []);
  const liveEdit = useCallback(
    (next: (current: PresetDocument) => PresetDocument) => {
      if (!liveDragging.current) {
        commit(next);
        return;
      }
      setDocument((current) => {
        const resolved = next(current);
        if (resolved === current) return current;
        if (!beforeDrag.current) beforeDrag.current = current;
        return resolved;
      });
    },
    [commit],
  );
  const endLiveEdit = useCallback(() => {
    liveDragging.current = false;
    const base = beforeDrag.current;
    beforeDrag.current = null;
    if (!base) return;
    setHistory((entries) => [...entries, base].slice(-HISTORY_LIMIT));
    setFuture([]);
  }, []);

  /**
   * A plan card links here with its own id, so the editor opens the plan the
   * visitor was looking at rather than an empty board. The id is resolved
   * against this market's catalogue, so a US visitor edits the US plan.
   */
  const [searchParams] = useSearchParams();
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
    commit(documentFromPlan(plan));
    setSelectedId(null);
    setStatus(`Opened ${plan.name}.`);
  }, [queryPlanId, queryTypeKey, marketCode, commit]);

  // A plan read on the OCR page arrives here, once, and opens on the board.
  useEffect(() => {
    const staged = takeOcrDocument();
    if (!staged) return;
    commit(staged);
    setSelectedId(null);
    setStatus(
      `Opened ${staged.rooms.length} room${staged.rooms.length === 1 ? "" : "s"} read from your drawing. Place the doors and windows, then measure.`,
    );
  }, [commit]);

  const undo = () => {
    setHistory((entries) => {
      if (entries.length === 0) return entries;
      const previous = entries[entries.length - 1];
      setDocument((current) => {
        setFuture((forward) => [current, ...forward]);
        return previous;
      });
      return entries.slice(0, -1);
    });
  };

  const redo = () => {
    setFuture((entries) => {
      if (entries.length === 0) return entries;
      const [next, ...rest] = entries;
      setDocument((current) => {
        setHistory((past) => [...past, current].slice(-HISTORY_LIMIT));
        return next;
      });
      return rest;
    });
  };

  const measures = useMemo(() => measuresOf(document), [document]);
  const floors = useMemo(() => floorCount(document), [document]);
  const floorMeasures = useMemo(
    () => measuresOfFloor(document, floor),
    [document, floor],
  );
  const issues = useMemo(() => validatePreset(document), [document]);
  const errors = issues.filter((issue) => issue.level === "error");
  const selected =
    document.rooms.find((room) => room.id === selectedId) ?? null;
  const selectedOpenings = selected ? roomOpenings(selected) : [];

  /**
   * The same rooms the drawing holds, measured by the engines that price a
   * published plan. This is the proof the editor is not a picture: the floor
   * area and wall areas below come from the takeoff schedule, not from the page.
   */
  const engineTotals = useMemo(() => {
    if (document.rooms.length === 0) return null;
    try {
      const schedule = draftsToSchedule(
        documentToRoomDrafts(document),
        "meters",
        {
          label: document.name,
          marketCode,
        },
      );
      return scheduleTotals(schedule);
    } catch {
      return null;
    }
  }, [document, marketCode]);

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
    () => planCost(document, marketCode),
    [document, marketCode],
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

  /** Choose a plot, or none. */
  const choosePlot = (key: string) => {
    if (key === "none") {
      commit((current) => ({ ...current, plot: null }));
      return;
    }
    const preset = PLOT_PRESETS.find((entry) => entry.key === key);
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

  /** Change one field of the plot in force. */
  const setPlotField = (field: keyof PresetPlot, value: number) => {
    commit((current) => {
      const inForce = plotOf(current) ?? {
        widthM: 15.24,
        depthM: 30.48,
        ...DEFAULT_SETBACKS,
      };
      return { ...current, plot: { ...inForce, [field]: Math.max(0, value) } };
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
    writeLibrary(next);
    setStatus(`Saved "${document.name}" in this browser.`);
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

  const importJson = async (file: File) => {
    const text = await file.text();
    const parsed = parsePreset(text);
    if (!parsed) {
      setStatus(
        "That file is not a preset. Import a JSON file this page exported.",
      );
      return;
    }
    commit(parsed);
    setSelectedId(null);
    setStatus(`Imported "${parsed.name}".`);
  };

  const startFromType = (typeKey: string) => {
    const type = BUILDING_TYPE_CATALOGUE.find((entry) => entry.key === typeKey);
    if (!type) return;
    const plan = buildPlanSpecifications(type, marketCode)[0];
    commit(documentFromPlan(plan));
    setSelectedId(null);
    setStatus(`Started from ${type.label}, ${plan.name}.`);
  };

  const patchSelected = (patch: Partial<Omit<PresetRoom, "id">>) => {
    if (!selected) return;
    commit((current) => updateRoom(current, selected.id, patch));
  };

  useEffect(() => {
    if (floor > floors - 1) setFloor(floors - 1);
  }, [floor, floors]);

  return (
    <div className="min-h-screen bg-background pb-16">
      <PageHeader
        title="Plan Studio"
        subtitle="Draw a building plan preset room by room: add rooms, resize them, reshape the outline, and read the area, wall runs and schedule off the drawing itself."
        backTo="/design-plans"
        backLabel="Design plans"
      />

      <Container as="main" className="space-y-6 py-8">
        {/* The editor is a paid feature the admin can switch on. Until then the
            gate is inert and the studio renders exactly as it does today. */}
        <FeatureGate feature="plan_editor">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = addRoom(document, { spaceType: "bedroom" });
                commit(next);
                // The room just added is the one being worked on, so it opens
                // ready to name and to hang doors and windows on.
                const added = next.rooms[next.rooms.length - 1];
                if (added) {
                  setSelectedId(added.id);
                  setSelectedOpeningId(null);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add room
            </button>
            <button
              type="button"
              onClick={() => commit(emptyPreset("Untitled plan"))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
            >
              <Grid2x2 className="h-4 w-4" aria-hidden /> New blank preset
            </button>
            <button
              type="button"
              onClick={undo}
              disabled={history.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" aria-hidden /> Undo
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={future.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-40"
            >
              <Redo2 className="h-4 w-4" aria-hidden /> Redo
            </button>
            <button
              type="button"
              onClick={useInCalculators}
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
            <Link
              to="/design-plans"
              className="ml-auto text-sm font-medium text-primary hover:underline"
            >
              Browse the published plans
            </Link>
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
                        commit((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      className="ml-2 rounded border border-border bg-background px-2 py-1 text-sm font-medium normal-case tracking-normal text-foreground"
                      aria-label="Plan name"
                    />
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Drag a room to move it, a corner to resize it, a green
                    handle to move an outer wall. Everything snaps to{" "}
                    {PRESET_GRID_LABEL}.
                  </p>
                </div>
                {/* One floor per drawing. The tabs are the storeys, so a duplex
                  is edited as two plans rather than one plan with a number. */}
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
                  <button
                    type="button"
                    onClick={() => {
                      commit((current) => addFloor(current));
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
                        commit((current) => removeFloor(current, floor));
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

                <div className="h-[520px] overflow-hidden rounded-lg border border-border bg-white dark:bg-slate-950">
                  <PresetCanvas
                    floor={floor}
                    selectedOpeningId={selectedOpeningId}
                    onSelectOpening={(roomId, openingId) => {
                      setSelectedId(roomId);
                      setSelectedOpeningId(openingId);
                    }}
                    document={document}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onDragStart={startLiveEdit}
                    onDragEnd={endLiveEdit}
                    onMoveRoom={(roomId, x, y) =>
                      liveEdit((current) =>
                        setRoomRect(current, roomId, { x, y }),
                      )
                    }
                    onResizeRoom={(roomId, rect) =>
                      liveEdit((current) => setRoomRect(current, roomId, rect))
                    }
                    onMoveSegment={(segment, delta) =>
                      liveEdit((current) =>
                        moveOutlineSegment(current, segment, delta),
                      )
                    }
                  />
                </div>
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
                aria-label="Live cost of the drawing"
                className="rounded-xl border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    Live cost
                  </h2>
                  <span className="text-[11px] text-muted-foreground">
                    Priced by the Build-to-Roof engine, updated as you draw
                  </span>
                </div>
                {cost ? (
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    {[
                      ["Floor area", areaReadout(cost.floorAreaM2)],
                      ["Gross wall", areaReadout(cost.grossWallAreaM2)],
                      [
                        "Blocks",
                        cost.blocks === null
                          ? "—"
                          : `${cost.blocks.toLocaleString("en-GB")} pcs`,
                      ],
                      [
                        "Estimated cost",
                        formatMoney(
                          cost.grandTotal,
                          market?.currencyCode ?? "NGN",
                          {
                            decimals: 0,
                          },
                        ),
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
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {document.rooms.length === 0
                      ? "Add a room and the cost appears here."
                      : `This market has no price book of its own yet, so the drawing is measured but not priced. Switch market, or open the estimators for a local quote.`}
                  </p>
                )}
                {cost && (
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {cost.storeys > 1 ? `${cost.storeys} storeys, ` : ""}
                    {cost.blocks !== null
                      ? `${cost.blocks.toLocaleString("en-GB")} blocks across ${cost.blockLines.length} block ${cost.blockLines.length === 1 ? "line" : "lines"}; `
                      : ""}
                    the openings take {areaReadout(cost.openingsAreaM2)} out of
                    the walls.
                  </p>
                )}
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
              <section
                aria-label="Plot and walls"
                className="rounded-xl border border-border bg-card p-4"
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
                      {PLOT_PRESETS.map((preset) => (
                        <option key={preset.key} value={preset.key}>
                          {preset.label}
                        </option>
                      ))}
                      {plot && !plot.presetKey && (
                        <option value="custom">Custom plot</option>
                      )}
                    </select>
                  </label>

                  {plot && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ["widthM", "Plot width (m)"],
                            ["depthM", "Plot depth (m)"],
                          ] as const
                        ).map(([field, label]) => (
                          <label key={field} className="block">
                            <span className="text-[11px] uppercase text-muted-foreground">
                              {label}
                            </span>
                            <DraftNumberField
                              min={1}
                              max={200}
                              decimals={2}
                              value={plot[field]}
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
                              {label} (m)
                            </span>
                            <DraftNumberField
                              min={0}
                              max={30}
                              decimals={2}
                              value={plot[field]}
                              aria-label={`${label} setback`}
                              onCommit={(next) => setPlotField(field, next)}
                              className="w-full rounded border border-border bg-background px-2 py-1 text-sm tabular-nums"
                            />
                          </label>
                        ))}
                      </div>

                      {fit && !fit.fits && (
                        <p className="rounded border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
                          The building runs {fit.overhang.right.toFixed(2)} m
                          past the width and {fit.overhang.bottom.toFixed(2)} m
                          past the depth the setbacks allow.
                        </p>
                      )}
                      {buildable && fit?.fits && (
                        <p className="text-[11px] text-muted-foreground">
                          Fits with {fit.overhang.right.toFixed(2)} m of width
                          and {fit.overhang.bottom.toFixed(2)} m of depth to
                          spare.
                        </p>
                      )}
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
                    Defaults are a 225 mm outer wall and 150 mm partitions, the
                    9 inch and 6 inch blocks a Nigerian site builds with. The
                    block count follows the thickness you choose.
                  </p>
                </div>
              </section>

              <section className="rounded-xl border border-border bg-card p-4">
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
                          patchSelected({ name: event.target.value })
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
                            onCommit={(next) => {
                              // Typed in the visitor's unit, stored in metres
                              // on that unit's grid: the inch for feet, so
                              // 12 ft is stored as 12 ft and not 11.98.
                              const system = getStoredUnitSystem();
                              commit((current) =>
                                setRoomRect(
                                  current,
                                  selected.id,
                                  { [key]: typedToMetres(next, system) },
                                  presetGridFor(system),
                                ),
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
                    <label className="block">
                      <span className="text-xs text-muted-foreground">
                        Ceiling ({inputUnitLabel()})
                      </span>
                      <DraftNumberField
                        min={metresToInput(PRESET_MIN_CEILING_M)}
                        max={metresToInput(PRESET_MAX_CEILING_M)}
                        value={metresToInput(selected.ceilingM)}
                        aria-label={`Ceiling (${inputUnitLabel()})`}
                        onCommit={(next) =>
                          patchSelected({
                            ceilingM:
                              Math.round(
                                typedToMetres(next, getStoredUnitSystem()) *
                                  1000,
                              ) / 1000,
                          })
                        }
                        className="mt-1 w-full rounded border border-border bg-background px-2 py-1 tabular-nums"
                      />
                    </label>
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
                    <div className="space-y-2 rounded-lg border border-border p-2">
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
                                    onChange={(event) =>
                                      commit((current) =>
                                        updateOpening(
                                          current,
                                          selected.id,
                                          opening.id,
                                          {
                                            wall: event.target
                                              .value as PresetOpening["wall"],
                                          },
                                        ),
                                      )
                                    }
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
                                        commit((current) =>
                                          updateOpening(
                                            current,
                                            selected.id,
                                            opening.id,
                                            {
                                              [key]: Math.round(next),
                                            },
                                          ),
                                        )
                                      }
                                      className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs tabular-nums"
                                    />
                                  </label>
                                ))}
                              </div>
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
                        onClick={() =>
                          commit((current) => ({
                            ...current,
                            rooms: [
                              ...current.rooms,
                              {
                                ...selected,
                                id: `${selected.id}-copy-${Date.now().toString(36)}`,
                                name: `${selected.name} copy`,
                                x: snapToGrid(selected.x + selected.w),
                              },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-accent"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          commit((current) => removeRoom(current, selected.id));
                          setSelectedId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                        room
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Pick a room on the board to edit its name, use, position and
                    size.
                  </p>
                )}
              </section>

              <section className="rounded-xl border border-border bg-card p-4">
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

              <section className="rounded-xl border border-border bg-card p-4">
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
              <section className="rounded-xl border border-border bg-card p-4">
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
              <section className="rounded-xl border border-border bg-card p-4">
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
                          try {
                            const saved = await saveAccountPreset(
                              user.id,
                              document,
                              accountPresetId,
                            );
                            setAccountPresetId(saved.id);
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
                                commit(entry.document);
                                setAccountPresetId(entry.id);
                                setSelectedId(null);
                                setSelectedOpeningId(null);
                                setFloor(0);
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
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-border bg-card p-4">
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
                            commit(entry.document);
                            setSelectedId(null);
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
                            writeLibrary(next);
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
                  commit(emptyPreset());
                  setSelectedId(null);
                  setStatus("Board cleared.");
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                <RotateCcw className="h-4 w-4" aria-hidden /> Clear the board
              </button>
            </aside>
          </div>
        </FeatureGate>
      </Container>
    </div>
  );
}

/** The grid, written the way a drawing sheet states it. */
const PRESET_GRID_LABEL = "50 mm";
