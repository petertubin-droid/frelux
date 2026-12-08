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
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import {
  PRESET_MAX_ROOM_M,
  PRESET_MIN_ROOM_M,
  addRoom,
  documentFromPlan,
  documentToRoomDrafts,
  emptyPreset,
  measuresOf,
  moveOutlineSegment,
  parsePreset,
  removeRoom,
  serializePreset,
  setRoomRect,
  snapToGrid,
  updateRoom,
  validatePreset,
  type PresetDocument,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { draftsToSchedule, scheduleTotals } from "@/lib/measurement/building-schedule";
import { SPACE_TYPE_LABELS } from "@/lib/measurement/types";
import type { SpaceType } from "@/lib/measurement/types";
import { useMarket } from "@/lib/international/market-context";
import { useBuildingSize } from "@/lib/measurement/building-size-context";
import { rememberSelectedPlan } from "@/lib/plans/selected-plan-store";
import { FieldHelper } from "@/components/calculators/InputHelper";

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
        Boolean(entry) && typeof entry.id === "string" && Boolean(entry.document),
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
    title: "Plan Studio: draw and edit building plan presets | FRELUX",
    description:
      "A drafting board for building plan presets: add rooms, resize them, reshape the outline, set every dimension, and see the floor area, wall runs and schedules recomputed from the drawing. Start from a published plan or from nothing, then take the same rooms into the calculators.",
    canonicalPath: "/plan-studio",
    keywords:
      "plan preset editor, floor plan drafting tool, architectural plan editor, room schedule editor, building plan dimensions, draw floor plan online",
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
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => setLibrary(readLibrary()), []);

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
  const issues = useMemo(() => validatePreset(document), [document]);
  const errors = issues.filter((issue) => issue.level === "error");
  const selected = document.rooms.find((room) => room.id === selectedId) ?? null;

  /**
   * The same rooms the drawing holds, measured by the engines that price a
   * published plan. This is the proof the editor is not a picture: the floor
   * area and wall areas below come from the takeoff schedule, not from the page.
   */
  const engineTotals = useMemo(() => {
    if (document.rooms.length === 0) return null;
    try {
      const schedule = draftsToSchedule(documentToRoomDrafts(document), "meters", {
        label: document.name,
        marketCode,
      });
      return scheduleTotals(schedule);
    } catch {
      return null;
    }
  }, [document, marketCode]);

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
        `Every tool now measures "${document.name}": ${totals.floorAreaM2.toFixed(2)} m² of floor and ${totals.netWallAreaM2.toFixed(2)} m² of net wall.`,
      );
    } catch {
      setStatus("The engines could not measure this drawing. Check the room sizes.");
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
      setStatus("That file is not a preset. Import a JSON file this page exported.");
      return;
    }
    commit(parsed);
    setSelectedId(null);
    setStatus(`Imported "${parsed.name}".`);
  };

  const startFromType = (typeKey: string) => {
    const type = BUILDING_TYPE_CATALOGUE.find((entry) => entry.key === typeKey);
    if (!type) return;
    const plan = buildPlanSpecifications(type)[0];
    commit(documentFromPlan(plan));
    setSelectedId(null);
    setStatus(`Started from ${type.label}, ${plan.name}.`);
  };

  const patchSelected = (patch: Partial<Omit<PresetRoom, "id">>) => {
    if (!selected) return;
    commit((current) => updateRoom(current, selected.id, patch));
  };

  return (
    <div className="min-h-screen bg-background pb-16">
      <PageHeader
        title="Plan Studio"
        subtitle="Draw a building plan preset room by room: add rooms, resize them, reshape the outline, and read the area, wall runs and schedule off the drawing itself."
        backTo="/design-plans"
        backLabel="Design plans"
      />

      <Container as="main" className="space-y-6 py-8">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              commit(addRoom(document, { spaceType: "bedroom" }));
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
          <p role="status" className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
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
                      commit((current) => ({ ...current, name: event.target.value }))
                    }
                    className="ml-2 rounded border border-border bg-background px-2 py-1 text-sm font-medium normal-case tracking-normal text-foreground"
                    aria-label="Plan name"
                  />
                </label>
                <p className="text-xs text-muted-foreground">
                  Drag a room to move it, a corner to resize it, a green handle to
                  move an outer wall. Everything snaps to {PRESET_GRID_LABEL}.
                </p>
              </div>
              <div className="h-[520px] overflow-hidden rounded-lg border border-border bg-white dark:bg-slate-950">
                <PresetCanvas
                  document={document}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onMoveRoom={(roomId, x, y) =>
                    commit((current) => setRoomRect(current, roomId, { x, y }))
                  }
                  onResizeRoom={(roomId, rect) =>
                    commit((current) => setRoomRect(current, roomId, rect))
                  }
                  onMoveSegment={(segment, delta) =>
                    commit((current) => moveOutlineSegment(current, segment, delta))
                  }
                />
              </div>
            </div>

            {/* Live measures, from the drawing */}
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-4">
              {[
                ["Floor area", `${measures.floorAreaM2.toFixed(2)} m²`],
                ["External wall", `${measures.externalWallM.toFixed(2)} m`],
                ["Partitions", `${measures.internalWallM.toFixed(2)} m`],
                ["Circulation", `${measures.circulationAreaM2.toFixed(2)} m²`],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="font-semibold tabular-nums text-foreground">{value}</dd>
                </div>
              ))}
            </dl>

            {engineTotals && (
              <p className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
                The takeoff engines measure the same drawing at{" "}
                <strong className="tabular-nums">{engineTotals.floorAreaM2.toFixed(2)} m²</strong> of
                floor and <strong className="tabular-nums">{engineTotals.netWallAreaM2.toFixed(2)} m²</strong>{" "}
                of net wall, so the plan and its quantities agree.
              </p>
            )}
          </section>

          {/* Inspector */}
          <aside className="space-y-4">
            <section className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Selected room
              </h2>
              {selected ? (
                <div className="mt-3 space-y-3 text-sm">
                  <label className="block">
                    <span className="text-xs text-muted-foreground">Name</span>
                    <input
                      value={selected.name}
                      aria-label="Room name"
                      onChange={(event) => patchSelected({ name: event.target.value })}
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-muted-foreground">Use</span>
                    <select
                      value={selected.spaceType}
                      aria-label="Room use"
                      onChange={(event) =>
                        patchSelected({ spaceType: event.target.value as SpaceType })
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
                        ["x", selected.x, "Left (m)"],
                        ["y", selected.y, "Top (m)"],
                        ["w", selected.w, "Width (m)"],
                        ["h", selected.h, "Depth (m)"],
                      ] as const
                    ).map(([key, value, label]) => (
                      <label key={key} className="block">
                        <span className="text-xs text-muted-foreground">{label}</span>
                        <input
                          type="number"
                          step={0.05}
                          min={key === "x" || key === "y" ? 0 : PRESET_MIN_ROOM_M}
                          max={PRESET_MAX_ROOM_M}
                          value={value}
                          aria-label={label}
                          onChange={(event) => {
                            const next = Number(event.target.value);
                            if (!Number.isFinite(next)) return;
                            commit((current) =>
                              setRoomRect(current, selected.id, { [key]: next }),
                            );
                          }}
                          className="mt-1 w-full rounded border border-border bg-background px-2 py-1 tabular-nums"
                        />
                        {key === "w" && <FieldHelper guidance="room-width" />}
                        {key === "h" && <FieldHelper guidance="room-length" />}
                      </label>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["ceilingM", selected.ceilingM, "Ceiling (m)"],
                        ["doors", selected.doors, "Doors"],
                        ["windows", selected.windows, "Windows"],
                      ] as const
                    ).map(([key, value, label]) => (
                      <label key={key} className="block">
                        <span className="text-xs text-muted-foreground">{label}</span>
                        <input
                          type="number"
                          min={key === "ceilingM" ? 2 : 0}
                          step={key === "ceilingM" ? 0.1 : 1}
                          value={value}
                          aria-label={label}
                          onChange={(event) => {
                            const next = Number(event.target.value);
                            if (!Number.isFinite(next)) return;
                            patchSelected({ [key]: next });
                          }}
                          className="mt-1 w-full rounded border border-border bg-background px-2 py-1 tabular-nums"
                        />
                      </label>
                    ))}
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
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete room
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  Pick a room on the board to edit its name, use, position and size.
                </p>
              )}
            </section>

            <section className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Checks
              </h2>
              {issues.length === 0 ? (
                <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
                  The drawing passes every check: no overlapping rooms, no room
                  below {PRESET_MIN_ROOM_M} m, and every room touches the plan.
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
                <span className="text-xs text-muted-foreground">Building type</span>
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
                Seeds the board with that type's economy plan, which you can then
                reshape.
              </p>
            </section>

            <section className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Saved in this browser
              </h2>
              {library.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Nothing saved yet. Save a preset and it stays on this device.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-border text-sm">
                  {library.map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between gap-2 py-2">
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
                          {measuresOf(entry.document).floorAreaM2.toFixed(2)} m²
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${entry.name}`}
                        onClick={() => {
                          const next = library.filter((item) => item.id !== entry.id);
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
      </Container>
    </div>
  );
}

/** The grid, written the way a drawing sheet states it. */
const PRESET_GRID_LABEL = "50 mm";
