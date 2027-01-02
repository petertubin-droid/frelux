/**
 * The selected room: its name, type, size, position, turn, walls, doors and windows. Moved out of src/pages/PlanStudio.tsx.
 */
import type * as React from "react";
import { startTransition, useEffect, useRef, useState } from "react";
import { drawerSectionClass } from "@/lib/plans/board-view";
import { type SpaceType, SPACE_TYPE_LABELS } from "@/lib/measurement/types";
import {
  SPACE_TYPES,
  typedToMetres,
  roomLabel,
  lengthReadout,
  areaReadout,
} from "@/components/plans/studio/studio-helpers";
import {
  inputUnitLabel,
  metresToInput,
  getStoredUnitSystem,
} from "@/lib/international/units-display";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import { useLanguage } from "@/lib/i18n";
import { fill } from "@/lib/diaspora/display";
import {
  minSideForRoom,
  PLAN_EDIT_MAX_ROOM_M,
  PRESET_MAX_ROOM_M,
  PRESET_GRID_M,
  setRoomRect,
  presetGridFor,
  setRoomRotation,
  roomRotationDeg,
  PRESET_MIN_CEILING_M,
  PRESET_MAX_CEILING_M,
  floorOf,
  setRoomFloor,
  isStair,
  stairFlightFrom,
  alignStairAbove,
  promoteCountedOpening,
  removeOpening,
  updateOpening,
  type PresetOpening,
  PRESET_WALLS,
  PRESET_WALL_LABELS,
  placeOpening,
  type NewOpening,
  type PresetDocument,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import { FieldHelper } from "@/components/calculators/InputHelper";
import { setCeilingOnFloor } from "@/lib/plans/room-edit";
import {
  OPENING_CATEGORY_LABELS,
  type OpeningCategory,
  openingDefaultsForMarket,
  type OpeningWall,
} from "@/lib/estimation/openings";
import { Trash2, Copy, Plus, Expand, RotateCcw } from "lucide-react";
import {
  hasCustomPolygon,
  resetRoomShape,
  type StretchMode,
} from "@/lib/plans/elastic-stretch";
import {
  offsetOnAnotherWall,
  OPENING_POSITIONS,
  openingPositionOf,
  OPENING_POSITION_LABELS,
  openingOffsetFor,
  OPENING_WALL_START_CORNER,
} from "@/lib/plans/opening-position";
import {
  openingStyleOf,
  type OpeningStyle,
  widthForStyleChange,
  sizeForStyleChange,
  styleOptionsFor,
  styleHasPaneChoice,
  panesOf,
  MAX_PANES,
  isProjectingStyle,
  bayProjectionMm,
  BAY_MIN_PROJECTION_MM,
  BAY_MAX_PROJECTION_MM,
} from "@/lib/plans/opening-styles";
import { type BoardView } from "@/lib/plans/use-board-view";

export interface SelectedRoomSectionProps {
  addRoomAndSelect: () => void;
  boardView: BoardView;
  commit: (
    next: PresetDocument | ((current: PresetDocument) => PresetDocument),
    coalesceKey?: string | undefined,
    label?: string | undefined,
  ) => void;
  deleteSelected: () => void;
  document: PresetDocument;
  duplicateSelected: () => void;
  floors: number;
  marketCode: string;
  openingCategory: OpeningCategory;
  openingPalette: {
    key: string;
    label: string;
    category: OpeningCategory;
    widthMm: number;
    heightMm: number;
  }[];
  openingWall: OpeningWall;
  patchSelected: (
    patch: Partial<Omit<PresetRoom, "id">>,
    coalesceKey?: string | undefined,
  ) => void;
  roomsOnBoard: PresetRoom[];
  selected: PresetRoom | null;
  selectedOpeningId: string | null;
  selectedOpenings: PresetOpening[];
  setOpeningCategory: React.Dispatch<React.SetStateAction<OpeningCategory>>;
  setOpeningWall: React.Dispatch<React.SetStateAction<OpeningWall>>;
  setSelectedOpeningId: React.Dispatch<React.SetStateAction<string | null>>;
  setStatus: React.Dispatch<React.SetStateAction<string | null>>;
  stretchingRoom?: boolean;
  stretchMode?: StretchMode;
  onToggleStretchRoom?: () => void;
  onStretchModeChange?: (mode: StretchMode) => void;
}

export function SelectedRoomSection({
  addRoomAndSelect,
  boardView,
  commit,
  deleteSelected,
  document,
  duplicateSelected,
  floors,
  marketCode,
  openingCategory,
  openingPalette,
  openingWall,
  patchSelected,
  roomsOnBoard,
  selected,
  selectedOpeningId,
  selectedOpenings,
  setOpeningCategory,
  setOpeningWall,
  setSelectedOpeningId,
  setStatus,
  stretchingRoom = false,
  stretchMode = "area",
  onToggleStretchRoom,
  onStretchModeChange,
}: SelectedRoomSectionProps) {
  const { t, language } = useLanguage();
  /** A type name inside a sentence: lower case, except German nouns. */
  const inline = (label: string) =>
    language === "de" ? t(label) : t(label).toLocaleLowerCase();
  /**
   * Place a door or window on the selected room and say where it went when
   * that is not where it was asked for. A full wall used to take it at 0 mm,
   * on top of what was there, so the count rose and nothing new showed.
   */
  const placeAndReport = (opening: NewOpening, label?: string) => {
    if (!selected) return;
    const result = placeOpening(document, selected.id, opening, marketCode);
    const kind = t(opening.category === "window" ? "window" : "door");
    if (!result.placed) {
      const widthMm =
        opening.widthMm ??
        openingDefaultsForMarket(marketCode)[opening.category].widthMm;
      setStatus(
        fill(
          t(
            "No wall of {room} has a {width} mm gap left for another {kind}. Remove or narrow an opening, or make the room bigger.",
          ),
          { room: selected.name, width: widthMm, kind },
        ),
      );
      return;
    }
    commit(() => result.document, undefined, label);
    if (result.movedWall) {
      setStatus(
        fill(
          t(
            "The {wall} wall of {room} is full, so the {kind} went on the {placed} wall.",
          ),
          {
            wall: t(opening.wall),
            room: selected.name,
            kind,
            placed: t(result.placed.wall),
          },
        ),
      );
    } else if (result.slid) {
      setStatus(
        fill(
          t(
            "That spot on the {wall} wall is taken, so the {kind} went in the first gap, at {offset} mm.",
          ),
          {
            wall: t(result.placed.wall),
            kind,
            offset: result.placed.offsetMm,
          },
        ),
      );
    }
  };
  return (
    <section
      data-tutorial="selected-room"
      className={drawerSectionClass(boardView.viewport)}
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {t("Selected room")}
      </h2>
      {selected ? (
        <div className="mt-3 space-y-3 text-sm">
          <label className="block">
            <span className="text-xs text-muted-foreground">{t("Name")}</span>
            <RoomNameField
              roomId={selected.id}
              name={selected.name}
              onRename={(name) =>
                patchSelected({ name }, `room-name:${selected.id}`)
              }
            />
          </label>
          <label className="block">
            <span className="text-xs text-muted-foreground">{t("Use")}</span>
            <select
              value={selected.spaceType}
              aria-label={t("Room use")}
              onChange={(event) =>
                patchSelected({
                  spaceType: event.target.value as SpaceType,
                })
              }
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1"
            >
              {SPACE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(SPACE_TYPE_LABELS[type])}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                [
                  "x",
                  selected.x,
                  fill(t("Left ({unit})"), { unit: inputUnitLabel() }),
                ],
                [
                  "y",
                  selected.y,
                  fill(t("Top ({unit})"), { unit: inputUnitLabel() }),
                ],
                [
                  "w",
                  selected.w,
                  fill(t("Width ({unit})"), { unit: inputUnitLabel() }),
                ],
                [
                  "h",
                  selected.h,
                  fill(t("Depth ({unit})"), { unit: inputUnitLabel() }),
                ],
              ] as ["x" | "y" | "w" | "h", number, string][]
            ).map(([key, metres, label]) => (
              <label key={key} className="block">
                <span className="text-xs text-muted-foreground">{label}</span>
                <DraftNumberField
                  min={
                    key === "x" || key === "y"
                      ? 0
                      : metresToInput(minSideForRoom(selected))
                  }
                  max={metresToInput(
                    key === "x" || key === "y"
                      ? PLAN_EDIT_MAX_ROOM_M * 10
                      : PLAN_EDIT_MAX_ROOM_M,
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
                {key === "h" && <FieldHelper guidance="room-length" />}
              </label>
            ))}
            <div className="col-span-2">
              <span className="text-xs text-muted-foreground">
                {t("Drawn size")}
              </span>
              <p
                className="mt-1 tabular-nums text-foreground"
                aria-label={t("Drawn size")}
              >
                {lengthReadout(selected.w)} × {lengthReadout(selected.h)} ·{" "}
                {areaReadout(selected.w * selected.h)}
              </p>
            </div>
          </div>

          <div className="block">
            <span className="text-xs text-muted-foreground">
              {t("Rotation")}
            </span>
            <div className="mt-1 flex items-center gap-1">
              <button
                type="button"
                aria-label={t("Turn this room 15 degrees anticlockwise")}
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
                aria-label={t("Rotation in degrees")}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (!Number.isFinite(next)) return;
                  commit(
                    (current) => setRoomRotation(current, selected.id, next),
                    `rotate ${roomLabel(selected)}`,
                  );
                }}
                className="w-full rounded border border-border bg-background px-2 py-1 text-center tabular-nums"
              />
              <button
                type="button"
                aria-label={t("Turn this room 15 degrees clockwise")}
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
                aria-label={t("Square this room to the drawing")}
                className="rounded border border-border px-2 py-1 text-sm"
                onClick={() =>
                  commit(
                    (current) => setRoomRotation(current, selected.id, 0),
                    `square ${roomLabel(selected)}`,
                  )
                }
              >
                0°
              </button>
            </div>
            <div
              className="mt-1.5 flex flex-wrap gap-1"
              role="group"
              aria-label={t("Room angle presets")}
            >
              {[
                { label: "0°", deg: 0 },
                { label: "15°", deg: 15 },
                { label: "30°", deg: 30 },
                { label: "45°", deg: 45 },
                { label: "60°", deg: 60 },
                { label: "−45°", deg: 315 },
              ].map((preset) => {
                const active =
                  Math.round(roomRotationDeg(selected)) % 360 === preset.deg;
                return (
                  <button
                    key={preset.deg}
                    type="button"
                    aria-pressed={active}
                    aria-label={fill(t("Set room angle to {degrees} degrees"), {
                      degrees: preset.deg,
                    })}
                    onClick={() =>
                      commit(
                        (current) =>
                          setRoomRotation(current, selected.id, preset.deg),
                        `rotate ${roomLabel(selected)}`,
                      )
                    }
                    className={`rounded border px-2 py-0.5 text-xs tabular-nums transition-colors ${
                      active
                        ? "border-primary bg-primary/10 font-semibold text-primary"
                        : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            {roomRotationDeg(selected) !== 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                {fill(
                  t(
                    "Turned {degrees}°. The area and the schedule do not change; the outline, wall runs and openings follow the drawing.",
                  ),
                  { degrees: Math.round(roomRotationDeg(selected)) },
                )}
              </p>
            )}
          </div>

          <div className="block">
            <label className="block">
              <span className="text-xs text-muted-foreground">
                {fill(t("Ceiling ({unit})"), { unit: inputUnitLabel() })}
              </span>
              <DraftNumberField
                min={metresToInput(PRESET_MIN_CEILING_M)}
                max={metresToInput(PRESET_MAX_CEILING_M)}
                value={metresToInput(selected.ceilingM)}
                aria-label={fill(t("Ceiling ({unit})"), {
                  unit: inputUnitLabel(),
                })}
                step={getStoredUnitSystem() === "imperial" ? 1 / 12 : 0.05}
                onCommit={(next) =>
                  patchSelected(
                    {
                      ceilingM:
                        Math.round(
                          typedToMetres(next, getStoredUnitSystem()) * 1000,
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
                    fill(
                      t("Every room on floor {n} now has a {height} ceiling."),
                      {
                        n: floorOf(selected) + 1,
                        height: lengthReadout(selected.ceilingM),
                      },
                    ),
                  );
                }}
                className="mt-1 text-[11px] font-medium text-primary hover:underline"
              >
                {fill(t("Use this ceiling for every room on floor {n}"), {
                  n: floorOf(selected) + 1,
                })}
              </button>
            )}
          </div>
          <label className="block">
            <span className="text-xs text-muted-foreground">{t("Floor")}</span>
            <select
              value={floorOf(selected)}
              aria-label={t("Room floor")}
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
                  {fill(t("Floor {n}"), { n: index + 1 })}
                </option>
              ))}
            </select>
          </label>
          {isStair(selected) &&
            (() => {
              const flight = stairFlightFrom(document, floorOf(selected));
              const upper = floorOf(selected) + 2;
              return (
                <div
                  role="group"
                  aria-label={t("Staircase")}
                  className="space-y-2 rounded-lg border border-border p-2 text-xs"
                >
                  <p className="font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("Staircase")}
                  </p>
                  <p
                    className="text-muted-foreground"
                    data-testid="stair-flight"
                  >
                    {fill(
                      t(
                        "Rises {rise} to floor {upper}: {risers} risers of about {riser} mm and {treads} treads of {going} mm. A straight flight needs {run}; a dog-leg fits in {w} × {h}. Planning figures, not a regulation check.",
                      ),
                      {
                        rise: lengthReadout(flight.riseMm / 1000),
                        upper,
                        risers: flight.risers,
                        riser: Math.round(flight.riserMm),
                        treads: flight.treads,
                        going: flight.goingMm,
                        run: lengthReadout(flight.straightRunM),
                        w: lengthReadout(flight.dogLeg.w),
                        h: lengthReadout(flight.dogLeg.h),
                      },
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      commit(
                        (current) => alignStairAbove(current, selected.id),
                        undefined,
                        `line up stairwell on floor ${upper}`,
                      );
                      setStatus(
                        fill(
                          t(
                            "The stairwell on floor {upper} now sits over this staircase.",
                          ),
                          { upper },
                        ),
                      );
                    }}
                    className="w-full rounded border border-border px-2 py-1 hover:bg-accent"
                  >
                    {fill(t("Line up floor {upper}"), { upper })}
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
                    ["doors", selected.doors, t("Doors")],
                    ["windows", selected.windows, t("Windows")],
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
                {t(
                  "Counted for now. Place one on a wall below to say where it goes; the counted openings are carried onto walls first, so none are lost.",
                )}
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
              {t("Doors and windows")}
            </p>
            {selectedOpenings.length === 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">
                  {fill(
                    t(
                      "None placed yet. The room is priced on its {doors} doors and {windows} windows; place one below to choose the wall.",
                    ),
                    { doors: selected.doors, windows: selected.windows },
                  )}
                </p>
                {selected.doors > 0 || selected.windows > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const result = promoteCountedOpening(
                        document,
                        selected.id,
                        null,
                        marketCode,
                      );
                      if (!result.opening) return;
                      commit(
                        result.document,
                        undefined,
                        "edit counted openings",
                      );
                      setSelectedOpeningId(result.opening.id);
                      setStatus(
                        `Placed ${selected.name}'s doors and windows on its walls so you can edit them.`,
                      );
                    }}
                    className="w-full rounded border border-border px-2 py-1 text-xs font-medium hover:bg-accent"
                  >
                    {t("Edit these on walls")}
                  </button>
                ) : null}
              </div>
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
                        {t(OPENING_CATEGORY_LABELS[opening.category])}
                      </span>
                      <button
                        type="button"
                        aria-label={fill(
                          t("Remove {type} on the {wall} wall"),
                          {
                            type: t(OPENING_CATEGORY_LABELS[opening.category]),
                            wall: t(opening.wall),
                          },
                        )}
                        onClick={() => {
                          commit((current) =>
                            removeOpening(current, selected.id, opening.id),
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
                          {t("Type")}
                        </span>
                        <select
                          value={opening.category}
                          aria-label={`Type of ${opening.id}`}
                          onChange={(event) =>
                            commit((current) =>
                              updateOpening(current, selected.id, opening.id, {
                                category: event.target.value as OpeningCategory,
                              }),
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
                              {t(OPENING_CATEGORY_LABELS[category])}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-[10px] uppercase text-muted-foreground">
                          {t("Wall")}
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
                          {t("Style")}
                        </span>
                        <select
                          value={openingStyleOf(opening)}
                          aria-label={`Style of ${opening.id}`}
                          onChange={(event) => {
                            const style = event.target.value as OpeningStyle;
                            const widthMm = widthForStyleChange(
                              opening,
                              style,
                              marketCode,
                              openingDefaultsForMarket(marketCode)[
                                opening.category
                              ].widthMm,
                            );
                            const categoryDefaults =
                              openingDefaultsForMarket(marketCode)[
                                opening.category
                              ];
                            const size = sizeForStyleChange(
                              opening,
                              style,
                              Math.round(selected.ceilingM * 1000),
                              {
                                heightMm: categoryDefaults.heightMm,
                                sillMm: opening.category === "window" ? 900 : 0,
                              },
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
                                    heightMm: size.heightMm,
                                    sillMm: size.sillMm,
                                  },
                                ),
                              undefined,
                              `make it a ${styleOptionsFor(opening.category)
                                .find((entry) => entry.value === style)
                                ?.label.toLowerCase()}`,
                            );
                          }}
                          className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs"
                        >
                          {styleOptionsFor(opening.category).map((entry) => (
                            <option key={entry.value} value={entry.value}>
                              {entry.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {styleHasPaneChoice(opening) ? (
                        <label className="block">
                          <span className="text-[10px] uppercase text-muted-foreground">
                            {t(
                              opening.category === "window"
                                ? "Panes"
                                : "Leaves",
                            )}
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
                                      panes: Number(event.target.value),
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
                                    (openingStyleOf(opening) === "sliding" ||
                                      openingStyleOf(opening) === "bifold") &&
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
                      {opening.category === "window" &&
                      isProjectingStyle(openingStyleOf(opening)) ? (
                        <label className="block">
                          <span className="text-[10px] uppercase text-muted-foreground">
                            {t("Stands out mm")}
                          </span>
                          <DraftNumberField
                            min={BAY_MIN_PROJECTION_MM}
                            max={BAY_MAX_PROJECTION_MM}
                            decimals={0}
                            value={bayProjectionMm(opening)}
                            aria-label={`Projection of ${opening.id}`}
                            onCommit={(next) =>
                              commit(
                                (current) =>
                                  updateOpening(
                                    current,
                                    selected.id,
                                    opening.id,
                                    {
                                      projectionMm: Math.round(next),
                                    },
                                  ),
                                `opening:${opening.id}:projection`,
                                "change how far the bay stands out",
                              )
                            }
                            className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs tabular-nums"
                          />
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
                        const at = openingPositionOf(selected, opening);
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
                            {t(OPENING_POSITION_LABELS[position])}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {fill(
                        t(
                          "Measured from the {corner}. On the board, drag it anywhere along a wall or onto another, or use the arrows round it (arrow keys too; Shift for 500 mm).",
                        ),
                        { corner: t(OPENING_WALL_START_CORNER[opening.wall]) },
                      )}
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
                            {t(label)}
                          </span>
                          <DraftNumberField
                            min={
                              key === "widthMm" || key === "heightMm" ? 100 : 0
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
                            {fill(t("Hinge: {end}"), {
                              end: t(
                                opening.hinge === "end"
                                  ? "far end"
                                  : "near end",
                              ),
                            })}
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
                                        opening.swing === "out" ? "in" : "out",
                                    },
                                  ),
                                undefined,
                                "flip door swing",
                              )
                            }
                            className="rounded border border-border px-1 py-0.5 text-[11px] hover:bg-accent"
                          >
                            {t(
                              opening.swing === "out"
                                ? "Opens outward"
                                : "Opens inward",
                            )}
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
                {fill(t("Standard sizes on the {wall} wall"), {
                  wall: t(openingWall),
                })}
              </span>
              <div className="flex flex-wrap gap-1">
                {openingPalette.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() =>
                      placeAndReport({
                        category: entry.category,
                        wall: openingWall,
                        widthMm: entry.widthMm,
                        heightMm: entry.heightMm,
                      })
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
                {fill(t("Place a {type} in the middle of"), {
                  type: inline(OPENING_CATEGORY_LABELS[openingCategory]),
                })}
              </span>
              <div
                role="group"
                aria-label={t("Place a new opening in the middle of a wall")}
                className="grid grid-cols-2 gap-1"
              >
                {PRESET_WALLS.map((wall) => (
                  <button
                    key={wall}
                    type="button"
                    onClick={() => {
                      // The width the market's own opening model gives this
                      // type, said explicitly so the centred offset is
                      // computed from the same number the opening is placed
                      // at. Reading the width back afterwards centred the
                      // wrong opening: placing the first opening on a room
                      // also carries its counted doors and windows onto
                      // walls, and the counted door was the first new one.
                      const widthMm =
                        openingDefaultsForMarket(marketCode)[openingCategory]
                          .widthMm;
                      placeAndReport(
                        {
                          category: openingCategory,
                          wall,
                          widthMm,
                          offsetMm: openingOffsetFor(
                            selected,
                            wall,
                            widthMm,
                            "centre",
                          ),
                        },
                        `place a ${OPENING_CATEGORY_LABELS[openingCategory].toLowerCase()} centred on the ${wall} wall`,
                      );
                      setOpeningWall(wall);
                    }}
                    className="rounded border border-border px-1.5 py-1 text-[11px] capitalize hover:border-primary/60 hover:bg-primary/10"
                  >
                    {fill(t("{wall} centre"), { wall: t(wall) })}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1">
              <label className="block">
                <span className="text-[10px] uppercase text-muted-foreground">
                  {t("Add a")}
                </span>
                <select
                  value={openingCategory}
                  aria-label={t("New opening type")}
                  onChange={(event) =>
                    setOpeningCategory(event.target.value as OpeningCategory)
                  }
                  className="w-full rounded border border-border bg-background px-1 py-1 text-xs"
                >
                  {(
                    Object.keys(OPENING_CATEGORY_LABELS) as OpeningCategory[]
                  ).map((category) => (
                    <option key={category} value={category}>
                      {t(OPENING_CATEGORY_LABELS[category])}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] uppercase text-muted-foreground">
                  {t("On the")}
                </span>
                <select
                  value={openingWall}
                  aria-label={t("New opening wall")}
                  onChange={(event) =>
                    setOpeningWall(event.target.value as PresetOpening["wall"])
                  }
                  className="w-full rounded border border-border bg-background px-1 py-1 text-xs"
                >
                  {PRESET_WALLS.map((wall) => (
                    <option key={wall} value={wall}>
                      {t(PRESET_WALL_LABELS[wall])}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              onClick={() =>
                placeAndReport({ category: openingCategory, wall: openingWall })
              }
              className="w-full rounded border border-border px-2 py-1 text-xs hover:bg-accent"
            >
              {t("Place opening")}
            </button>
          </div>

          {onToggleStretchRoom && (
            <div
              data-testid="room-stretch-section"
              className="space-y-2 rounded-lg border border-border bg-muted/20 p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {t("Elastic stretch")}
                </span>
                {hasCustomPolygon(selected) && (
                  <button
                    type="button"
                    data-testid="room-stretch-reset"
                    onClick={() => {
                      const name = roomLabel(selected);
                      commit(
                        (current) => resetRoomShape(current, selected.id),
                        undefined,
                        `reset ${name} shape`,
                      );
                      setStatus(
                        `Reset ${name} back to its bounding rectangle.`,
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-xs hover:bg-accent"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden />
                    {t("Reset shape")}
                  </button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {t(
                  "Stretch any wall or corner across a gap without moving nearby rooms. Works for rooms, porches, verandas, and corners with no double pricing.",
                )}
              </p>
              <button
                type="button"
                data-testid="room-stretch-toggle"
                aria-pressed={stretchingRoom}
                onClick={onToggleStretchRoom}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-xs font-semibold transition-colors ${
                  stretchingRoom
                    ? "border-teal-600 bg-teal-600 text-white hover:bg-teal-700"
                    : "border-border bg-background hover:bg-accent"
                }`}
              >
                <Expand className="h-3.5 w-3.5" aria-hidden />
                {stretchingRoom
                  ? t("Stop stretching")
                  : t("Stretch wall / corner")}
              </button>
              {stretchingRoom && onStretchModeChange && (
                <div
                  role="group"
                  aria-label={t("Stretch mode")}
                  className="grid grid-cols-2 gap-1.5"
                >
                  <button
                    type="button"
                    aria-pressed={stretchMode === "area"}
                    onClick={() => onStretchModeChange("area")}
                    className={`rounded border px-2 py-1 text-xs ${
                      stretchMode === "area"
                        ? "border-teal-600 bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                        : "border-border bg-background hover:bg-accent"
                    }`}
                  >
                    {t("Map gap (2 pts)")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={stretchMode === "corner"}
                    onClick={() => onStretchModeChange("corner")}
                    className={`rounded border px-2 py-1 text-xs ${
                      stretchMode === "corner"
                        ? "border-teal-600 bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                        : "border-border bg-background hover:bg-accent"
                    }`}
                  >
                    {t("Corner / angle")}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={duplicateSelected}
              className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-accent"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden /> {t("Duplicate")}
            </button>
            <button
              type="button"
              onClick={deleteSelected}
              className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> {t("Delete room")}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-muted-foreground">
            {t(
              "Click a room on the drawing, or pick one above, to edit its name, use, position, size, doors and windows.",
            )}
          </p>
          <button
            type="button"
            onClick={addRoomAndSelect}
            className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden /> {t("Add a room")}
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * The room name box. Each keystroke used to redraw the whole studio (board,
 * lists, totals) before the letter appeared, which made typing lag on a
 * phone. The box now shows the letter at once from its own copy and hands
 * the rename to React as a low-priority update, so the board catches up
 * without holding up the typing. Undo, redo or picking another room still
 * replaces the text, because the copy follows the room's saved name.
 */
export function RoomNameField({
  roomId,
  name,
  onRename,
}: {
  roomId: string;
  name: string;
  onRename: (name: string) => void;
}) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(name);
  const pending = useRef<string | null>(null);
  useEffect(() => {
    // A rename still on its way is not overwritten by the older saved name.
    if (pending.current !== null && pending.current !== name) return;
    pending.current = null;
    setDraft(name);
  }, [name, roomId]);
  useEffect(() => {
    pending.current = null;
    setDraft(name);
    // Only on switching rooms: the effect above follows the name itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);
  return (
    <input
      value={draft}
      aria-label={t("Room name")}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        pending.current = next;
        startTransition(() => onRename(next));
      }}
      className="mt-1 w-full rounded border border-border bg-background px-2 py-1"
    />
  );
}
