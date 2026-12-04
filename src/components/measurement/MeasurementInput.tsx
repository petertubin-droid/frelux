/**
 * FRELUX SHARED MEASUREMENT INPUT COMPONENT
 *
 * The shared UI component that all calculators use to collect measurements.
 * Dynamically exposes only the fields relevant to the selected calculator context.
 *
 * Supports:
 * - Single Room input
 * - House / Building (multi-room with space types)
 * - Exterior surfaces
 * - Fence with partitions
 * - Tiled surfaces with tile config
 * - Custom sections
 *
 * Uses the shared measurement model, no duplicate conversion logic.
 */

import { useState, useId, type ReactNode } from "react";
import { ValidationNote } from "@/components/measurement/ValidationNote";
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Home,
  Building2,
  Fence,
  Layers,
  Square,
} from "lucide-react";
import {
  type MeasurementProject,
  type MeasurementEntry,
  type SpaceType,
  type ProjectMode,
  type LengthUnit,
  type CalculatorContext,
  type ValidationResult,
  SPACE_TYPE_LABELS,
  DEFAULT_SPACE_TYPES,
  PROJECT_MODE_LABELS,
  lengthUnitLabel,
  lengthUnitShort,
  getAllowedUnits,
} from "@/lib/measurement";
import { convertEntryDimensions } from "@/lib/measurement/unit-sync";
import { fenceFaces } from "@/lib/measurement/geometry";
import {
  groupBuildingPresets,
  presetFloorAreaM2,
} from "@/lib/measurement/building-type-catalogue";
import {
  getBuildingPresets,
  type BuildingPreset,
} from "@/lib/measurement/building-presets";
import { Button } from "@/components/ui/shadcn/button";
import { NumericInput } from "@/components/ui/NumericInput";
import { useLanguage } from "@/lib/i18n";

// =========================================================
// Sub-components
// =========================================================

function UnitSelect({
  value,
  onChange,
  context,
}: {
  value: LengthUnit;
  onChange: (unit: LengthUnit) => void;
  context: CalculatorContext;
}) {
  const { t } = useLanguage();
  const allowed = getAllowedUnits(context);
  return (
    <select
      aria-label={t("Unit")}
      value={value}
      onChange={(e) => onChange(e.target.value as LengthUnit)}
      className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
    >
      {allowed.map((u) => (
        <option key={u} value={u}>
          {lengthUnitLabel(u)}
        </option>
      ))}
    </select>
  );
}

function DimensionInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-medium text-muted-foreground mb-1"
      >
        {label}
      </label>
      <NumericInput
        id={id}
        value={value}
        onValueChange={onChange}
        min={0}
        step="any"
        emptyWhenZero
        placeholder="Enter dimension"
        className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
      />
    </div>
  );
}

function EntryCard({
  entry,
  context,
  errors,
  onUpdate,
  onRemove,
  index,
  entryTitleLabel = `Measurement ${index + 1}`,
  showOpenings = true,
}: {
  entry: MeasurementEntry;
  context: CalculatorContext;
  errors?: string[];
  onUpdate: (updates: Partial<MeasurementEntry>) => void;
  onRemove?: () => void;
  index: number;
  entryTitleLabel?: string;
  /** False when the host page renders its own openings editor. */
  showOpenings?: boolean;
}) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(true);
  // Quantity field is clearable while editing: an empty or partial value
  // stays in a local draft instead of snapping back to a sticky "1".
  // The engine only receives committed values (integers >= 1); on blur
  // an unfinished draft falls back to the last valid quantity.
  const [quantityDraft, setQuantityDraft] = useState<string | null>(null);
  const isFence =
    entry.partitionCount !== undefined && entry.partitionCount > 0;
  const isTiling = context === "tiling";
  const needsHeight =
    entry.surfaceType === "wall" ||
    entry.surfaceType === "exterior" ||
    entry.surfaceType === "fence";
  const needsWidth =
    entry.surfaceType === "floor" ||
    entry.surfaceType === "ceiling" ||
    entry.surfaceType === "wall" ||
    isTiling;
  const unitShort = lengthUnitShort(entry.unit);

  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 text-sm font-medium text-foreground hover:text-primary"
        >
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          {entryTitleLabel}
          {entry.description ? `: ${entry.description}` : ""}
        </Button>
        {onRemove && (
          <Button
            variant="ghost"
            onClick={onRemove}
            className="text-muted-foreground hover:text-destructive transition-colors"
            aria-label={t("Remove measurement")}
          >
            <Trash2 size={16} />
          </Button>
        )}
      </div>

      {expanded && (
        <>
          {/* Space type (house/building mode) */}
          {entry.spaceType !== undefined && (
            <div>
              <label
                htmlFor={`space-type-${entry.id}`}
                className="block text-xs font-medium text-muted-foreground mb-1"
              >
                {t("Space Type")}
              </label>
              <select
                id={`space-type-${entry.id}`}
                value={entry.spaceType}
                onChange={(e) =>
                  onUpdate({ spaceType: e.target.value as SpaceType })
                }
                className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              >
                {DEFAULT_SPACE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {SPACE_TYPE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Dimensions grid */}
          <div className="grid grid-cols-2 gap-3">
            <DimensionInput
              label={
                isFence ||
                context === "fence_screeding" ||
                context === "fence_painting"
                  ? `Length per partition (${unitShort})`
                  : `Length (${unitShort})`
              }
              value={entry.length}
              onChange={(v) => onUpdate({ length: v })}
            />
            {needsWidth && (
              <DimensionInput
                label={`Width (${unitShort})`}
                value={entry.width ?? 0}
                onChange={(v) => onUpdate({ width: v })}
              />
            )}
            {needsHeight && (
              <DimensionInput
                label={`Height (${unitShort})`}
                value={entry.height ?? 0}
                onChange={(v) => onUpdate({ height: v })}
              />
            )}
          </div>

          {/* Unit selector */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              {t("Measurement Unit")}
            </label>
            <UnitSelect
              value={entry.unit}
              onChange={(unit) =>
                // Switching units rewrites the numbers so the wall measured
                // stays the same size. Without this a 20 ft room becomes a
                // 20 m room, which silently overstates every material.
                onUpdate(convertEntryDimensions(entry, unit))
              }
              context={context}
            />
          </div>

          {/* Fence: partition count */}
          {(context === "fence_screeding" ||
            context === "fence_painting" ||
            isFence) && (
            <div>
              <label
                htmlFor={`mi-partitions-${entry.id}`}
                className="block text-xs font-medium text-muted-foreground mb-1"
              >
                {t("Number of Partitions")}
              </label>
              <input
                id={`mi-partitions-${entry.id}`}
                type="number"
                value={entry.partitionCount ?? 1}
                min={1}
                onChange={(e) =>
                  onUpdate({ partitionCount: parseInt(e.target.value) || 1 })
                }
                className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              />
            </div>
          )}

          {/* Fence: faces finished (both sides by default) */}
          {(context === "fence_screeding" ||
            context === "fence_painting" ||
            isFence) && (
            <div>
              <label
                htmlFor={`mi-faces-${entry.id}`}
                className="block text-xs font-medium text-muted-foreground mb-1"
              >
                {t("Faces finished")}
              </label>
              <select
                id={`mi-faces-${entry.id}`}
                value={String(fenceFaces(entry.faces))}
                onChange={(e) =>
                  onUpdate({ faces: e.target.value === "1" ? 1 : 2 })
                }
                className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              >
                <option value="2">{t("Both sides")}</option>
                <option value="1">{t("One side only")}</option>
              </select>
            </div>
          )}

          {/* Quantity */}
          <div>
            <label
              htmlFor={`mi-quantity-${entry.id}`}
              className="block text-xs font-medium text-muted-foreground mb-1"
            >
              {t("Quantity (identical units)")}
            </label>
            <input
              id={`mi-quantity-${entry.id}`}
              type="number"
              value={quantityDraft ?? entry.quantity}
              min={1}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw.trim() === "") {
                  // Allow a cleared field; keep the last committed
                  // quantity until a new valid number is entered.
                  setQuantityDraft("");
                  return;
                }
                const parsed = parseInt(raw, 10);
                if (Number.isNaN(parsed) || parsed < 1) {
                  // Partial input ("-" or "0"): hold it locally so the
                  // user can keep typing; never force a sticky "1".
                  setQuantityDraft(raw);
                  return;
                }
                setQuantityDraft(null);
                if (parsed !== entry.quantity) onUpdate({ quantity: parsed });
              }}
              onBlur={() => setQuantityDraft(null)}
              className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </div>

          {/* Tile config (tiling context only) */}
          {isTiling && <TileConfigFields entry={entry} onUpdate={onUpdate} />}

          {/* Doors/windows (for wall surfaces) */}
          {showOpenings &&
            (entry.surfaceType === "wall" || needsHeight) &&
            !isFence &&
            !isTiling && (
              <div className="grid grid-cols-2 gap-3">
                <DimensionInput
                  label="Doors"
                  value={entry.doors ?? 0}
                  onChange={(v) => onUpdate({ doors: Math.floor(v) })}
                />
                <DimensionInput
                  label="Windows"
                  value={entry.windows ?? 0}
                  onChange={(v) => onUpdate({ windows: Math.floor(v) })}
                />
              </div>
            )}

          {/* Waste margin */}
          <div>
            <label
              htmlFor={`mi-waste-${entry.id}`}
              className="block text-xs font-medium text-muted-foreground mb-1"
            >
              Waste Allowance (%)
            </label>
            <NumericInput
              id={`mi-waste-${entry.id}`}
              value={entry.wasteMarginPercent ?? 0}
              min={0}
              max={100}
              step={0.5}
              placeholder="0"
              onValueChange={(n) =>
                onUpdate({
                  wasteMarginPercent: n,
                })
              }
              className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor={`mi-description-${entry.id}`}
              className="block text-xs font-medium text-muted-foreground mb-1"
            >
              {t("Description (optional)")}
            </label>
            <input
              id={`mi-description-${entry.id}`}
              type="text"
              value={entry.description ?? ""}
              onChange={(e) => onUpdate({ description: e.target.value })}
              className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
              placeholder="e.g., Master bedroom, Front wall, etc."
            />
          </div>

          {/* Validation errors */}
          {errors && errors.length > 0 && <ValidationNote errors={errors} />}
        </>
      )}
    </div>
  );
}

// =========================================================
// Tile Configuration Fields
// =========================================================

function TileConfigFields({
  entry,
  onUpdate,
}: {
  entry: MeasurementEntry;
  onUpdate: (updates: Partial<MeasurementEntry>) => void;
}) {
  const { t } = useLanguage();
  const tc = entry.tileConfig;
  if (!tc) {
    return (
      <Button
        variant="ghost"
        onClick={() =>
          onUpdate({
            tileConfig: {
              tileLength: 600,
              tileWidth: 600,
              tileUnit: "mm",
              packagingMethod: "tiles_per_carton" as const,
              tilesPerCarton: 1,
            },
          })
        }
        className="text-sm text-primary hover:underline"
      >
        + Configure tile size & packaging
      </Button>
    );
  }

  return (
    <div className="rounded-md border border-border p-3 space-y-3 bg-muted/30">
      <p className="text-xs font-medium text-muted-foreground">
        {t("Tile Configuration")}
      </p>

      {/* Tile size */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <DimensionInput
          label="Tile Length"
          value={tc.tileLength}
          onChange={(v) =>
            onUpdate({
              tileConfig: { ...tc, tileLength: v },
            })
          }
        />
        <DimensionInput
          label="Tile Width"
          value={tc.tileWidth}
          onChange={(v) =>
            onUpdate({
              tileConfig: { ...tc, tileWidth: v },
            })
          }
        />
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">
            {t("Unit")}
          </label>
          <select
            aria-label={t("Unit")}
            value={tc.tileUnit}
            onChange={(e) =>
              onUpdate({
                tileConfig: {
                  ...tc,
                  tileUnit: e.target.value as "mm" | "cm" | "m",
                },
              })
            }
            className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground"
          >
            <option value="mm">mm</option>
            <option value="cm">cm</option>
            <option value="m">m</option>
          </select>
        </div>
      </div>

      {/* Packaging method */}
      <div>
        <label
          htmlFor={`mi-packaging-${entry.id}`}
          className="block text-xs font-medium text-muted-foreground mb-1"
        >
          {t("Packaging Method")}
        </label>
        <select
          id={`mi-packaging-${entry.id}`}
          value={tc.packagingMethod}
          onChange={(e) =>
            onUpdate({
              tileConfig: {
                ...tc,
                packagingMethod: e.target.value as
                  "tiles_per_carton" | "carton_coverage",
              },
            })
          }
          className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground"
        >
          <option value="tiles_per_carton">{t("Tiles per carton")}</option>
          <option value="carton_coverage">Carton coverage (m²)</option>
        </select>
      </div>

      {/* Packaging value */}
      {tc.packagingMethod === "tiles_per_carton" ? (
        <DimensionInput
          label="Tiles per carton"
          value={tc.tilesPerCarton ?? 1}
          onChange={(v) =>
            onUpdate({
              tileConfig: { ...tc, tilesPerCarton: v },
            })
          }
        />
      ) : (
        <DimensionInput
          label="Carton coverage (m²)"
          value={tc.cartonCoverageM2 ?? 0}
          onChange={(v) =>
            onUpdate({
              tileConfig: { ...tc, cartonCoverageM2: v },
            })
          }
        />
      )}
    </div>
  );
}

// =========================================================
// Project Mode Selector
// =========================================================

const MODE_ICONS: Record<ProjectMode, ReactNode> = {
  single_room: <Home size={18} />,
  house_building: <Building2 size={18} />,
  exterior: <Square size={18} />,
  fence: <Fence size={18} />,
  custom_section: <Layers size={18} />,
};

const MODE_ORDER: ProjectMode[] = [
  "single_room",
  "house_building",
  "exterior",
  "fence",
  "custom_section",
];

export function ProjectModeSelector({
  value,
  onChange,
  context,
}: {
  value: ProjectMode;
  onChange: (mode: ProjectMode) => void;
  context: CalculatorContext;
}) {
  // For fence contexts, only show fence mode
  const availableModes: ProjectMode[] =
    context === "fence_screeding" || context === "fence_painting"
      ? ["fence"]
      : context === "grafitex"
        ? ["exterior", "custom_section"]
        : MODE_ORDER;

  return (
    <div>
      <label className="block text-sm font-medium text-foreground mb-2">
        What are you calculating?
      </label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {availableModes.map((mode) => (
          <Button
            variant="ghost"
            key={mode}
            onClick={() => onChange(mode)}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
              value === mode
                ? "border-primary bg-primary/10 text-primary font-medium"
                : "border-border bg-card text-muted-foreground hover:bg-muted/50"
            }`}
          >
            {MODE_ICONS[mode]}
            <span>{PROJECT_MODE_LABELS[mode]}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}

// =========================================================
// Calculation Breakdown Display
// =========================================================

export function CalculationBreakdown({
  steps,
}: {
  steps: { label: string; formula: string; value: string }[];
}) {
  const [expanded, setExpanded] = useState(false);

  if (steps.length === 0) return null;

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4">
      <Button
        variant="ghost"
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 text-sm font-medium text-foreground"
      >
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        How this was calculated
      </Button>
      {expanded && (
        <ol className="mt-3 space-y-2">
          {steps.map((step, i) => (
            <li key={i} className="flex flex-col gap-0.5 text-sm">
              <span className="font-medium text-foreground">{step.label}</span>
              {step.formula && (
                <span className="text-xs text-muted-foreground font-mono">
                  {step.formula}
                </span>
              )}
              <span className="text-sm text-primary font-medium">
                {step.value}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// =========================================================
// Validation Errors Display
// =========================================================

export function ValidationErrors({
  validation,
}: {
  validation: ValidationResult;
}) {
  if (validation.valid || validation.errors.length === 0) return null;

  return <ValidationNote errors={validation.errors} />;
}

// =========================================================
// Main Export: MeasurementInput
// =========================================================

/**
 * House / Building mode: market-aware house type presets
 * (2 Bedroom Bungalow, 5 Bedroom Apartment, Semi-Detached, BHK flat...)
 * that seed an editable room breakdown in one click.
 */
function BuildingPresetSelect({
  presets,
  onApplyPreset,
}: {
  presets: BuildingPreset[];
  onApplyPreset: (presetId: string) => void;
}) {
  const { t } = useLanguage();
  const selectId = useId();
  if (presets.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <label
        htmlFor={selectId}
        className="mb-1 block text-sm font-semibold text-foreground"
      >
        {t("House type")}
      </label>
      <select
        id={selectId}
        className="input-field"
        defaultValue=""
        onChange={(e) => {
          const v = e.target.value;
          if (v) onApplyPreset(v);
          e.currentTarget.value = v; // keep selection visible
        }}
      >
        <option value="">
          {t("Select a house type to load its rooms...")}
        </option>
        {groupBuildingPresets(presets).map((group) => (
          <optgroup key={group.category} label={group.label}>
            {group.presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} · {p.rooms.length} room types ·{" "}
                {Math.round(presetFloorAreaM2(p))} m²
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <p className="mt-1 text-xs text-muted-foreground">
        Loads a full room schedule you can edit: every room keeps its own
        length, width, height and count. {presets.length} building types are
        available in your market, residential and commercial.
      </p>
    </div>
  );
}

export interface MeasurementInputProps {
  project: MeasurementProject;
  context: CalculatorContext;
  validation: ValidationResult;
  onProjectModeChange: (mode: ProjectMode) => void;
  onAddMeasurement: (label: string, entry: Partial<MeasurementEntry>) => void;
  onUpdateMeasurement: (
    groupId: string,
    updates: Partial<MeasurementEntry>,
  ) => void;
  onRemoveMeasurement: (groupId: string) => void;
  /** Market code (e.g. "NG", "US") driving the house-type presets. */
  marketCode?: string;
  /** Set false when the host page renders its own openings editor
   *  (e.g. screeding's shared OpeningsEditor in locked mode), so the
   *  door/window fields are not shown twice. Defaults to true. */
  showOpenings?: boolean;
  /** House / Building mode: seed the room list from a preset. */
  onApplyPreset?: (presetId: string) => void;
  /** Id for the root, so a page can name this block in a missing-field notice. */
  containerId?: string;
  children?: ReactNode;
}

export function MeasurementInput({
  project,
  context,
  validation,
  onProjectModeChange,
  onAddMeasurement,
  onUpdateMeasurement,
  onRemoveMeasurement,
  marketCode = "NG",
  onApplyPreset,
  containerId,
  children,
  showOpenings = true,
}: MeasurementInputProps) {
  const { t } = useLanguage();
  // Use the first section (auto-created by the hook)
  const activeSection = project.sections[0];

  // Default entry based on mode
  function getDefaultEntry(): Partial<MeasurementEntry> {
    const base: Partial<MeasurementEntry> = {
      unit: project.preferredUnit,
      quantity: 1,
    };

    if (project.projectMode === "fence") {
      return {
        ...base,
        surfaceType: "fence",
        partitionCount: 1,
        faces: 2,
        length: 0,
        height: 0,
      };
    }
    if (project.projectMode === "exterior") {
      return { ...base, surfaceType: "exterior", length: 0, height: 0 };
    }
    if (project.projectMode === "house_building") {
      return {
        ...base,
        surfaceType: "wall",
        spaceType: "bedroom",
        length: 0,
        width: 0,
        height: 0,
      };
    }
    if (context === "tiling") {
      return { ...base, surfaceType: "floor", length: 0, width: 0 };
    }
    return { ...base, surfaceType: "wall", length: 0, width: 0, height: 0 };
  }

  const addButtonLabel =
    project.projectMode === "fence"
      ? "Add Fence Dimension"
      : project.projectMode === "house_building"
        ? "Add Room / Space"
        : project.projectMode === "exterior"
          ? "Add Surface"
          : "Add Another Room";

  return (
    <div id={containerId} className="space-y-4">
      <ProjectModeSelector
        value={project.projectMode}
        onChange={onProjectModeChange}
        context={context}
      />

      <ValidationErrors validation={validation} />

      {project.projectMode === "house_building" && onApplyPreset && (
        <BuildingPresetSelect
          presets={getBuildingPresets(marketCode)}
          onApplyPreset={onApplyPreset}
        />
      )}

      {children}

      {/* Entries */}
      {activeSection && (
        <div className="space-y-3">
          {activeSection.groups.map((group, idx) => (
            <EntryCard
              key={group.id}
              entry={group.entry}
              context={context}
              index={idx}
              showOpenings={showOpenings}
              entryTitleLabel={
                project.projectMode === "fence"
                  ? `Fence Dimension ${idx + 1}`
                  : project.projectMode === "house_building"
                    ? `Space ${idx + 1}`
                    : project.projectMode === "exterior"
                      ? `Surface ${idx + 1}`
                      : `Room ${idx + 1}`
              }
              onUpdate={(updates) => onUpdateMeasurement(group.id, updates)}
              onRemove={() => onRemoveMeasurement(group.id)}
              errors={
                validation.valid
                  ? undefined
                  : validation.errors.filter((e) => e.includes(group.label))
              }
            />
          ))}

          {activeSection.groups.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              {t("No measurements added yet. Click below to start.")}
            </p>
          )}
        </div>
      )}

      {/* Add button */}
      <Button
        variant="ghost"
        onClick={() => {
          const count = activeSection?.groups.length ?? 0;
          const label =
            project.projectMode === "fence"
              ? `Fence Dimension ${count + 1}`
              : project.projectMode === "house_building"
                ? `Space ${count + 1}`
                : project.projectMode === "exterior"
                  ? `Surface ${count + 1}`
                  : `Room ${count + 1}`;
          onAddMeasurement(label, getDefaultEntry());
        }}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-3 text-sm font-medium text-muted-foreground hover:border-primary hover:text-primary transition-colors"
      >
        <Plus size={18} />
        {addButtonLabel}
      </Button>
    </div>
  );
}
