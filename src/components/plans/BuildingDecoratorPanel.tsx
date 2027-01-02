/**
 * Collapsible Building Decorator studio panel for the 3D Plan Studio.
 *
 * Docked cleanly below the 3D toolbar (never floating over the canvas) so the
 * building stays unobstructed. Covers real-world architectural presets, walls,
 * cladding, foundation plinth, columns, roof materials, fascia, gutters,
 * soffits, windows, glazing, entry doors, balustrades, steps, interior floors,
 * boundary walls, driveway pavers, landscaping, exterior LEDs, and a copyable
 * Finish Schedule.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, Copy, RotateCcw, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import {
  ACCENT_COLOR_SWATCHES,
  CAR_COLOR_SWATCHES,
  CLADDING_OPTIONS,
  COLUMN_FINISH_OPTIONS,
  DECORATOR_PRESETS,
  DOOR_COLOR_SWATCHES,
  DRIVE_OPTIONS,
  FRAME_COLOR_SWATCHES,
  GLASS_TINT_SWATCHES,
  INTERIOR_FLOOR_SWATCHES,
  PLINTH_COLOR_SWATCHES,
  RAILING_STYLES,
  ROOF_COLOR_SWATCHES,
  ROOF_MATERIAL_OPTIONS,
  SOFFIT_COLOR_SWATCHES,
  STEP_FINISH_SWATCHES,
  TREE_OPTIONS,
  WALL_COLOR_SWATCHES,
  applyPresetDecoration,
  cssHexToNumber,
  decorationFinishSchedule,
  formatFinishScheduleText,
  hexNumberToCss,
  FINISH_SCHEDULE_NOTE,
  labelForSwatch,
  type BuildingDecoration,
  type FinishSwatch,
} from "@/lib/plans/building-decorator";

type DecoratorTab =
  "styles" | "walls" | "roof" | "openings" | "porch" | "compound" | "schedule";

const TABS: readonly { key: DecoratorTab; label: string }[] = [
  { key: "styles", label: "Real styles" },
  { key: "walls", label: "Walls & base" },
  { key: "roof", label: "Roof & trim" },
  { key: "openings", label: "Windows & doors" },
  { key: "porch", label: "Porch & floors" },
  { key: "compound", label: "Site & lights" },
  { key: "schedule", label: "Finish schedule" },
];

/** Wait this long after the last colour-picker movement before redrawing 3D. */
export const CUSTOM_COLOR_COMMIT_MS = 160;

/**
 * Native colour picker that previews locally and commits once the user pauses.
 * Dragging a picker fires dozens of change events a second; each commit
 * rebuilds the WebGL scene, so committing every event can exhaust a phone's
 * WebGL contexts. The pending colour is committed on blur and on unmount too,
 * so a choice is never lost.
 */
function CustomColorInput({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number;
  onCommit: (hex: number) => void;
}) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState<number | null>(null);
  const timer = useRef<number | null>(null);
  const pending = useRef<number | null>(null);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  const flush = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const next = pending.current;
    pending.current = null;
    setDraft(null);
    if (next !== null) commitRef.current(next);
  };

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      const next = pending.current;
      pending.current = null;
      if (next !== null) commitRef.current(next);
    },
    [],
  );

  return (
    <label
      className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-1.5 text-[10px] text-muted-foreground hover:text-foreground"
      title={t("Pick any custom colour")}
    >
      <input
        type="color"
        aria-label={`${t(label)}: ${t("Custom colour")}`}
        value={hexNumberToCss(draft ?? value)}
        onChange={(event) => {
          const next = cssHexToNumber(event.target.value);
          if (next === null) return;
          pending.current = next;
          setDraft(next);
          if (timer.current !== null) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(flush, CUSTOM_COLOR_COMMIT_MS);
        }}
        onBlur={flush}
        className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
      />
      {t("Custom")}
    </label>
  );
}

function SwatchRow({
  label,
  swatches,
  value,
  onChange,
  allowCustom = false,
}: {
  label: string;
  swatches: readonly FinishSwatch[];
  value: number;
  onChange: (hex: number) => void;
  allowCustom?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-foreground">
          {t(label)}
        </span>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {labelForSwatch(swatches, value, t)}
        </span>
      </div>
      <div
        role="group"
        aria-label={t(label)}
        className="flex flex-wrap items-center gap-1.5"
      >
        {swatches.map((swatch) => {
          const active = value === swatch.hex;
          return (
            <button
              key={swatch.key}
              type="button"
              aria-label={`${t(label)}: ${t(swatch.label)}`}
              aria-pressed={active}
              title={t(swatch.label)}
              onClick={() => onChange(swatch.hex)}
              className={`h-6 w-6 rounded-md border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "border-primary ring-2 ring-primary ring-offset-1 ring-offset-background"
                  : "border-border"
              }`}
              style={{ backgroundColor: hexNumberToCss(swatch.hex) }}
            />
          );
        })}
        {allowCustom && (
          <CustomColorInput label={label} value={value} onCommit={onChange} />
        )}
      </div>
    </div>
  );
}

function PillRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-semibold text-foreground">
        {t(label)}
      </span>
      <div
        role="group"
        aria-label={t(label)}
        className="flex flex-wrap gap-1.5"
      >
        {options.map((opt) => {
          const active = value === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.key)}
              className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(opt.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface BuildingDecoratorPanelProps {
  decoration: BuildingDecoration;
  onChange: (next: BuildingDecoration) => void;
  onReset: () => void;
}

export default function BuildingDecoratorPanel({
  decoration,
  onChange,
  onReset,
}: BuildingDecoratorPanelProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<DecoratorTab>("styles");

  const baseId = useId();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabId = (key: DecoratorTab) => `${baseId}-tab-${key}`;
  const panelId = (key: DecoratorTab) => `${baseId}-panel-${key}`;
  const panelProps = (key: DecoratorTab) => ({
    role: "tabpanel" as const,
    id: panelId(key),
    "aria-labelledby": tabId(key),
    tabIndex: 0,
  });

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.findIndex((item) => item.key === tab);
    // Arrow keys follow reading direction, so they flip in right-to-left languages.
    const rtl =
      typeof document !== "undefined" &&
      (event.currentTarget.closest("[dir]")?.getAttribute("dir") ??
        document.documentElement.dir) === "rtl";
    let next = index;
    if (event.key === "ArrowRight") next = index + (rtl ? -1 : 1);
    else if (event.key === "ArrowLeft") next = index + (rtl ? 1 : -1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;
    event.preventDefault();
    const wrapped = (next + TABS.length) % TABS.length;
    const key = TABS[wrapped].key;
    setTab(key);
    tabRefs.current[key]?.focus();
  };

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const copied = copyState === "copied";

  const patch = (partial: Partial<BuildingDecoration>) => {
    const next = { ...decoration, ...partial };
    // "Match wall" columns keep following the wall paint after it changes.
    if (
      partial.wallColor !== undefined &&
      next.columnFinish === "match-wall" &&
      partial.columnColor === undefined
    ) {
      next.columnColor = partial.wallColor;
    }
    onChange(next);
  };

  const schedule = decorationFinishSchedule(decoration, t);

  const copySchedule = async () => {
    const text = formatFinishScheduleText(decoration, t);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    window.setTimeout(() => setCopyState("idle"), 2400);
  };

  return (
    <section
      data-testid="building-decorator-panel"
      aria-label={t("Building design decorator")}
      className="mb-2 rounded-xl border border-border bg-card p-3 text-card-foreground shadow-sm"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-foreground">
            {t("Building Decorator")}
          </h3>
          <span className="text-[11px] text-muted-foreground">
            {t("Customize every exterior, roof, porch, and interior finish")}
          </span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          {t("Reset preset")}
        </button>
      </div>

      <div
        role="tablist"
        aria-label={t("Decorator sections")}
        className="mb-3 flex flex-wrap gap-1 border-b border-border pb-2"
      >
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={tabId(item.key)}
              aria-selected={active}
              aria-controls={panelId(item.key)}
              tabIndex={active ? 0 : -1}
              ref={(node) => {
                tabRefs.current[item.key] = node;
              }}
              onKeyDown={onTabKeyDown}
              onClick={() => setTab(item.key)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(item.label)}
            </button>
          );
        })}
      </div>

      {tab === "styles" && (
        <div
          {...panelProps("styles")}
          className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
        >
          {DECORATOR_PRESETS.map((preset) => {
            const active = decoration.presetKey === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                data-testid={`decorator-preset-${preset.key}`}
                aria-pressed={active}
                onClick={() => onChange(applyPresetDecoration(preset.key))}
                className={`flex flex-col items-start gap-1 rounded-lg border p-2.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? "border-primary bg-primary/10"
                    : "border-border bg-background hover:border-primary/50"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {t(preset.label)}
                  </span>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {t(preset.region)}
                  </span>
                </div>
                <div className="flex items-center gap-1" aria-hidden="true">
                  {[
                    preset.decoration.wallColor,
                    preset.decoration.roofColor,
                    preset.decoration.accentColor,
                    preset.decoration.frameColor,
                    preset.decoration.soffitColor,
                  ].map((hex, i) => (
                    <span
                      key={i}
                      className="h-3.5 w-5 rounded-sm border border-border/70"
                      style={{ backgroundColor: hexNumberToCss(hex) }}
                    />
                  ))}
                </div>
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {t(preset.summary)}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {tab === "walls" && (
        <div {...panelProps("walls")} className="grid gap-3 md:grid-cols-2">
          <PillRow
            label="Exterior wall cladding"
            options={CLADDING_OPTIONS}
            value={decoration.wallMaterial}
            onChange={(wallMaterial) => patch({ wallMaterial })}
          />
          <SwatchRow
            label="Exterior wall paint"
            swatches={WALL_COLOR_SWATCHES}
            value={decoration.wallColor}
            onChange={(wallColor) => patch({ wallColor })}
            allowCustom
          />
          <SwatchRow
            label="Accent band & coping"
            swatches={ACCENT_COLOR_SWATCHES}
            value={decoration.accentColor}
            onChange={(accentColor) => patch({ accentColor })}
            allowCustom
          />
          <PillRow
            label="Foundation plinth material"
            options={CLADDING_OPTIONS}
            value={decoration.plinthMaterial}
            onChange={(plinthMaterial) => patch({ plinthMaterial })}
          />
          <SwatchRow
            label="Foundation plinth color"
            swatches={PLINTH_COLOR_SWATCHES}
            value={decoration.plinthColor}
            onChange={(plinthColor) => patch({ plinthColor })}
            allowCustom
          />
          <PillRow
            label="Porch columns & piers"
            options={COLUMN_FINISH_OPTIONS}
            value={decoration.columnFinish}
            onChange={(columnFinish) => {
              const found = COLUMN_FINISH_OPTIONS.find(
                (c) => c.key === columnFinish,
              );
              patch({
                columnFinish,
                columnColor:
                  columnFinish === "match-wall"
                    ? decoration.wallColor
                    : (found?.color ?? decoration.columnColor),
              });
            }}
          />
        </div>
      )}

      {tab === "roof" && (
        <div {...panelProps("roof")} className="grid gap-3 md:grid-cols-2">
          <PillRow
            label="Roof material"
            options={ROOF_MATERIAL_OPTIONS}
            value={decoration.roofMaterial}
            onChange={(roofMaterial) => patch({ roofMaterial })}
          />
          <SwatchRow
            label="Roof color"
            swatches={ROOF_COLOR_SWATCHES}
            value={decoration.roofColor}
            onChange={(roofColor) => patch({ roofColor })}
            allowCustom
          />
          <SwatchRow
            label="Ridge cap color"
            swatches={ROOF_COLOR_SWATCHES}
            value={decoration.ridgeCapColor}
            onChange={(ridgeCapColor) => patch({ ridgeCapColor })}
            allowCustom
          />
          <SwatchRow
            label="Fascia board color"
            swatches={ACCENT_COLOR_SWATCHES}
            value={decoration.fasciaColor}
            onChange={(fasciaColor) => patch({ fasciaColor })}
            allowCustom
          />
          <SwatchRow
            label="Rain gutter color"
            swatches={ACCENT_COLOR_SWATCHES}
            value={decoration.gutterColor}
            onChange={(gutterColor) => patch({ gutterColor })}
            allowCustom
          />
          <SwatchRow
            label="Eaves soffit finish"
            swatches={SOFFIT_COLOR_SWATCHES}
            value={decoration.soffitColor}
            onChange={(soffitColor) => patch({ soffitColor })}
            allowCustom
          />
        </div>
      )}

      {tab === "openings" && (
        <div {...panelProps("openings")} className="grid gap-3 md:grid-cols-2">
          <SwatchRow
            label="Window & door frames"
            swatches={FRAME_COLOR_SWATCHES}
            value={decoration.frameColor}
            onChange={(frameColor) => patch({ frameColor })}
            allowCustom
          />
          <PillRow
            label="Window glazing tint"
            options={GLASS_TINT_SWATCHES}
            value={decoration.glassTint}
            onChange={(glassTint) =>
              patch({ glassTint: glassTint as BuildingDecoration["glassTint"] })
            }
          />
          <SwatchRow
            label="Entry door finish"
            swatches={DOOR_COLOR_SWATCHES}
            value={decoration.doorColor}
            onChange={(doorColor) => patch({ doorColor })}
            allowCustom
          />
          <SwatchRow
            label="Window sills & precast trim"
            swatches={PLINTH_COLOR_SWATCHES}
            value={decoration.sillColor}
            onChange={(sillColor) => patch({ sillColor })}
            allowCustom
          />
        </div>
      )}

      {tab === "porch" && (
        <div {...panelProps("porch")} className="grid gap-3 md:grid-cols-2">
          <PillRow
            label="Balcony & porch balustrade"
            options={RAILING_STYLES}
            value={decoration.railingStyle}
            onChange={(railingStyle) => {
              const found = RAILING_STYLES.find((r) => r.key === railingStyle);
              patch({
                railingStyle,
                railingColor: found?.color ?? decoration.railingColor,
              });
            }}
          />
          <SwatchRow
            label="Exterior steps & veranda treads"
            swatches={STEP_FINISH_SWATCHES}
            value={decoration.stepColor}
            onChange={(stepColor) => patch({ stepColor })}
            allowCustom
          />
          <SwatchRow
            label="Living & bedroom floors (Cutaway)"
            swatches={INTERIOR_FLOOR_SWATCHES}
            value={decoration.livingFloorColor}
            onChange={(livingFloorColor) => patch({ livingFloorColor })}
            allowCustom
          />
          <SwatchRow
            label="Kitchen & wet room tiles (Cutaway)"
            swatches={INTERIOR_FLOOR_SWATCHES}
            value={decoration.wetFloorColor}
            onChange={(wetFloorColor) => patch({ wetFloorColor })}
            allowCustom
          />
        </div>
      )}

      {tab === "compound" && (
        <div {...panelProps("compound")} className="grid gap-3 md:grid-cols-2">
          <PillRow
            label="Boundary wall cladding"
            options={CLADDING_OPTIONS}
            value={decoration.fenceMaterial}
            onChange={(fenceMaterial) => patch({ fenceMaterial })}
          />
          <SwatchRow
            label="Boundary wall color"
            swatches={WALL_COLOR_SWATCHES}
            value={decoration.fenceColor}
            onChange={(fenceColor) => patch({ fenceColor })}
            allowCustom
          />
          <PillRow
            label="Driveway surface"
            options={DRIVE_OPTIONS}
            value={decoration.driveSurface}
            onChange={(driveSurface) => patch({ driveSurface })}
          />
          <SwatchRow
            label="Driveway & walkway color"
            swatches={PLINTH_COLOR_SWATCHES}
            value={decoration.pavingColor}
            onChange={(pavingColor) => patch({ pavingColor })}
            allowCustom
          />
          <PillRow
            label="Garden trees"
            options={TREE_OPTIONS}
            value={decoration.treeStyle}
            onChange={(treeStyle) => patch({ treeStyle })}
          />
          <SwatchRow
            label="Sample car paint"
            swatches={CAR_COLOR_SWATCHES}
            value={decoration.carColor}
            onChange={(carColor) => patch({ carColor })}
            allowCustom
          />
          <div className="md:col-span-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                data-testid="decorator-exterior-lights"
                checked={decoration.exteriorLights}
                onChange={(event) =>
                  patch({ exteriorLights: event.target.checked })
                }
                className="h-4 w-4 accent-primary"
              />
              {t("Warm exterior soffit LED downlights & wall-washers")}
            </label>
          </div>
        </div>
      )}

      {tab === "schedule" && (
        <div {...panelProps("schedule")} className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-muted-foreground">
              {t(
                "Finish schedule for painters, roofers, tilers, and clients. Structural takeoff quantities stay unchanged with no double pricing.",
              )}{" "}
              {t(FINISH_SCHEDULE_NOTE)}
            </p>
            <button
              type="button"
              data-testid="copy-finish-schedule"
              onClick={() => void copySchedule()}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-accent"
            >
              {copied ? (
                <>
                  <Check
                    className="h-3 w-3 text-emerald-600"
                    aria-hidden="true"
                  />
                  {t("Copied")}
                </>
              ) : copyState === "failed" ? (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  {t("Copy failed, try again")}
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  {t("Copy schedule")}
                </>
              )}
            </button>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {copied
              ? t("Finish schedule copied")
              : copyState === "failed"
                ? t(
                    "Could not copy the finish schedule. Select the text and copy it instead.",
                  )
                : ""}
          </p>
          <dl className="grid gap-1.5 sm:grid-cols-2">
            {schedule.map((item) => (
              <div
                key={item.element}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-[11px]"
              >
                <dt className="font-semibold text-foreground">
                  {item.element}
                </dt>
                <dd className="flex items-center gap-1.5 text-end text-muted-foreground">
                  {item.hex && (
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 shrink-0 rounded-sm border border-border"
                      style={{ backgroundColor: item.hex }}
                    />
                  )}
                  <span>{item.specification}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
