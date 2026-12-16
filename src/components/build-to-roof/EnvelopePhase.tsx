import type { WallMethodologyProfile } from "@/lib/engineering/wall-methodology";
import type { ConstructionTypology } from "@/lib/estimation/construction-typologies";
import { BuildingTemplateSelector } from "@/components/measurement/BuildingTemplateSelector";
import type { OpeningGroup } from "@/lib/estimation/openings";
import { newRowId, withRowIds } from "@/lib/ux/row-ids";
import { ConstructionExtractionPanel } from "@/components/estimation/ConstructionExtractionPanel";
import { resolveDefaultTypology } from "@/lib/estimation/construction-typologies";
import {
  Upload,
  CheckCircle2,
  Info,
  Home,
  Ruler,
  FolderOpen,
} from "lucide-react";
import { convertBuildToRoofUnits } from "@/lib/estimation/build-to-roof-engine";
import type {
  BuildToRoofInput,
  BuildingType,
  StructuralTypologyType,
} from "@/types/build-to-roof";
import { Button } from "@/components/ui/shadcn/button";
import {
  Field,
  SectionCard,
  SelectField,
} from "@/components/build-to-roof/fields";

import type { Dispatch, SetStateAction } from "react";

export interface EnvelopePhaseProps {
  BUILDING_TYPES: { value: BuildingType; label: string }[];
  applyExtractionPatch: (
    patch: Partial<BuildToRoofInput>,
    meta: { appliedCount: number; fileName?: string | undefined },
  ) => void;
  extractionApplied: number;
  input: BuildToRoofInput;
  marketCode: string;
  selectedPresetId: string;
  setInput: Dispatch<SetStateAction<BuildToRoofInput>>;
  setSelectedPresetId: Dispatch<SetStateAction<string>>;
  t: (key: string) => string;
  typology: ConstructionTypology;
  update: <K extends keyof BuildToRoofInput>(
    key: K,
    value: BuildToRoofInput[K],
  ) => void;
  wallMethodology: WallMethodologyProfile;
}

export function EnvelopePhase({
  BUILDING_TYPES,
  applyExtractionPatch,
  extractionApplied,
  input,
  marketCode,
  selectedPresetId,
  setInput,
  setSelectedPresetId,
  t,
  typology,
  update,
  wallMethodology,
}: EnvelopePhaseProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <SectionCard title={t("Project Information")} icon={Home}>
          <div className="grid md:grid-cols-2 gap-4">
            {/* Regional Construction Typology banner */}
            <div
              className="md:col-span-2 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm"
              data-testid="regional-construction-typology"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">
                  Regional Structural Typology: {typology.name}
                </p>
                <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  {typology.applicableStandards}
                </span>
              </div>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2 text-xs text-muted-foreground">
                <div>
                  <span className="font-medium text-foreground">
                    Structural System:
                  </span>{" "}
                  {typology.primaryStructuralSystem}
                </div>
                <div>
                  <span className="font-medium text-foreground">
                    Wall Assembly:
                  </span>{" "}
                  {typology.wallTypology}
                </div>
                <div>
                  <span className="font-medium text-foreground">
                    Foundation Typology:
                  </span>{" "}
                  {typology.foundationTypology}
                </div>
                <div>
                  <span className="font-medium text-foreground">
                    Roof System:
                  </span>{" "}
                  {typology.roofTypology}
                </div>
              </div>
              {/* Wall Methodology Details */}
              <div className="mt-3 border-t border-primary/15 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="font-semibold text-foreground">
                    Wall Construction Methodology ({wallMethodology.marketCode})
                  </p>
                  <span className="text-[11px] text-muted-foreground font-mono">
                    {wallMethodology.source}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {wallMethodology.methodSummary}
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-3 text-xs text-muted-foreground">
                  <div className="rounded bg-background/60 p-2 border border-border/40">
                    <span className="block font-medium text-foreground">
                      Foundation Wall:
                    </span>
                    <span>
                      {wallMethodology.foundationWall.description} (
                      {wallMethodology.foundationWall.thicknessMm} mm)
                    </span>
                  </div>
                  <div className="rounded bg-background/60 p-2 border border-border/40">
                    <span className="block font-medium text-foreground">
                      External Wall:
                    </span>
                    <span>
                      {wallMethodology.externalWall.description} (
                      {wallMethodology.externalWall.thicknessMm} mm)
                    </span>
                  </div>
                  <div className="rounded bg-background/60 p-2 border border-border/40">
                    <span className="block font-medium text-foreground">
                      Partition Wall:
                    </span>
                    <span>
                      {wallMethodology.partitionWall.description} (
                      {wallMethodology.partitionWall.thicknessMm} mm)
                    </span>
                  </div>
                </div>
                {wallMethodology.framingNote && (
                  <div className="mt-2 text-[11px] text-muted-foreground">
                    <span className="font-medium text-foreground">
                      Framing Note:
                    </span>{" "}
                    {wallMethodology.framingNote}
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-xs italic text-muted-foreground">
                {typology.disclaimer}
              </p>
            </div>
            <Field
              label="Project name"
              type="text"
              value={input.project_name}
              onChange={(v) => update("project_name", v)}
              placeholder="e.g. 3-Bedroom Bungalow"
            />
            <Field
              label="Location"
              type="text"
              value={input.location}
              onChange={(v) => update("location", v)}
              placeholder="e.g. Your City"
            />
            <div className="md:col-span-2">
              <BuildingTemplateSelector
                marketCode={marketCode}
                selectedPresetId={selectedPresetId}
                unit={input.measurement_unit === "ft" ? "feet" : "meters"}
                onSelectPreset={(preset, footprint) => {
                  setSelectedPresetId(preset.id);
                  const perUnit =
                    input.measurement_unit === "ft" ? 1 / 0.3048 : 1;
                  setInput((prev) => ({
                    ...prev,
                    project_name: prev.project_name || preset.label,
                    building_type: footprint.buildingType as BuildingType,
                    building_length: parseFloat(
                      (footprint.lengthM * perUnit).toFixed(1),
                    ),
                    building_width: parseFloat(
                      (footprint.widthM * perUnit).toFixed(1),
                    ),
                    number_of_floors: footprint.storeys,
                    floor_to_floor_height: parseFloat(
                      (footprint.wallHeightM * perUnit).toFixed(1),
                    ),
                    wall_thickness: parseFloat(
                      (footprint.wallThicknessM * perUnit).toFixed(3),
                    ),
                    roof_pitch_degrees: footprint.roofPitchDeg,
                    roof_type: footprint.roofType,
                  }));
                }}
                onClear={() => setSelectedPresetId("")}
                onApplyMeasuredBuilding={(envelope) => {
                  const perUnit =
                    input.measurement_unit === "ft" ? 1 / 0.3048 : 1;
                  setInput((prev) => ({
                    ...prev,
                    building_length: parseFloat(
                      (envelope.lengthM * perUnit).toFixed(1),
                    ),
                    building_width: parseFloat(
                      (envelope.widthM * perUnit).toFixed(1),
                    ),
                    ...(envelope.heightM !== null
                      ? {
                          floor_to_floor_height: parseFloat(
                            (envelope.heightM * perUnit).toFixed(1),
                          ),
                        }
                      : {}),
                  }));
                }}
              />
            </div>
            <SelectField
              label="Building type"
              value={input.building_type}
              onChange={(v) => update("building_type", v as BuildingType)}
              options={BUILDING_TYPES}
            />
            <SelectField
              label="Takeoff assembly"
              value={
                input.structural_typology ?? resolveDefaultTypology(marketCode)
              }
              onChange={(v) =>
                update("structural_typology", v as StructuralTypologyType)
              }
              options={[
                {
                  value: "rc_frame_block_infill",
                  label: "RC frame + block infill",
                },
                {
                  value: "north_american_timber",
                  label: "Light-frame timber",
                },
                {
                  value: "light_gauge_steel",
                  label: "Light-gauge steel",
                },
                {
                  value: "european_cavity_wall",
                  label: "Insulated cavity wall",
                },
              ]}
              hint="Regional default is only a starting point. Confirm the actual drawing assembly."
            />
            <Field
              label="Number of floors"
              help="floors"
              type="number"
              value={input.number_of_floors}
              onChange={(v) => update("number_of_floors", parseInt(v) || 1)}
            />
          </div>
        </SectionCard>
      </div>
      <SectionCard title={t("Building Dimensions")} icon={Ruler}>
        <div className="flex items-center gap-2 mb-4">
          <span className="text-sm font-medium text-muted-foreground">
            Measurement unit:
          </span>
          <div className="inline-flex rounded-lg border border-border overflow-hidden">
            <Button
              variant="ghost"
              onClick={() => {
                if (input.measurement_unit === "ft") {
                  // Convert EVERY ft-mappable field to m, the
                  // engine reads all of them in the active unit.
                  setInput((prev) => ({
                    ...convertBuildToRoofUnits(prev, 0.3048),
                    measurement_unit: "m" as const,
                  }));
                }
              }}
              className={`px-3 py-1.5 text-sm font-medium ${input.measurement_unit === "m" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/50"}`}
            >
              {t("Meters (m)")}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (input.measurement_unit === "m") {
                  // Convert EVERY ft-mappable field to ft, the
                  // engine reads all of them in the active unit.
                  setInput((prev) => ({
                    ...convertBuildToRoofUnits(prev, 1 / 0.3048),
                    measurement_unit: "ft" as const,
                  }));
                }
              }}
              className={`px-3 py-1.5 text-sm font-medium ${input.measurement_unit === "ft" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/50"}`}
            >
              {t("Feet (ft)")}
            </Button>
          </div>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          <Field
            label="Building length"
            unit={input.measurement_unit}
            value={input.building_length}
            onChange={(v) => update("building_length", parseFloat(v) || 0)}
            step="0.1"
          />
          <Field
            label="Building width"
            unit={input.measurement_unit}
            value={input.building_width}
            onChange={(v) => update("building_width", parseFloat(v) || 0)}
            step="0.1"
          />
          <Field
            label="Floor-to-floor height"
            help="floor-to-floor-height"
            unit={input.measurement_unit}
            value={input.floor_to_floor_height}
            onChange={(v) =>
              update("floor_to_floor_height", parseFloat(v) || 0)
            }
            step="0.1"
          />
          <Field
            label="External wall thickness"
            help="wall-thickness"
            unit={input.measurement_unit}
            value={input.wall_thickness}
            onChange={(v) => update("wall_thickness", parseFloat(v) || 0)}
            step="0.025"
          />
          <Field
            label="Internal wall total length"
            unit={input.measurement_unit}
            value={input.internal_wall_length}
            onChange={(v) => update("internal_wall_length", parseFloat(v) || 0)}
            step="0.5"
          />
          <Field
            label="Internal wall thickness"
            unit={input.measurement_unit}
            value={input.internal_wall_thickness}
            onChange={(v) =>
              update("internal_wall_thickness", parseFloat(v) || 0)
            }
            step="0.025"
          />
        </div>
        <div className="mt-4 rounded-xl bg-blue-50 border border-blue-100 p-3 sm:p-4 flex items-start gap-2 dark:bg-blue-950/30 dark:border-blue-900">
          <Info
            aria-hidden="true"
            className="w-4 h-4 text-blue-500 mt-0.5 shrink-0"
          />
          <p className="text-xs text-blue-700 dark:text-blue-300">
            Enter the total length of all internal partition walls combined.
            This is used for block and mortar calculations.
          </p>
        </div>
      </SectionCard>
      <SectionCard title={t("Door & Window Openings")} icon={FolderOpen}>
        <p className="text-sm text-muted-foreground mb-4">
          Openings are used only as wall deductions. Door/window purchase and
          installation costs are NOT included in the Build-to-Roof total.
        </p>
        <div className="space-y-4">
          {(
            [
              { key: "window", label: "Windows" },
              {
                key: "internal_door",
                label: "Internal doors",
              },
              {
                key: "entrance_door",
                label: "Entrance / security doors",
              },
            ] as const
          ).map(({ key, label }) => {
            const groups = input.openingGroups ?? [];
            const rows = groups
              .map((g, idx) => ({ g, idx }))
              .filter((r) => r.g.category === key);
            const count = rows.reduce((t, r) => t + (r.g.count || 0), 0);
            const area = rows.reduce(
              (t, r) =>
                t + ((r.g.widthMm * r.g.heightMm) / 1e6) * (r.g.count || 0),
              0,
            );
            const setAt = (idx: number, patch: Partial<OpeningGroup>) => {
              update(
                "openingGroups",
                groups.map((g, i) => (i === idx ? { ...g, ...patch } : g)),
              );
            };
            return (
              <div
                key={key}
                className="rounded-xl border border-border/50 bg-muted/30 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-foreground">
                    {t(label)}
                  </h4>
                  <span className="text-xs text-muted-foreground">
                    {count} total, {area.toFixed(2)} m²
                  </span>
                </div>
                {rows.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    None entered yet.
                  </p>
                )}
                {rows.map(({ g, idx }) => (
                  <div
                    key={g.id ?? `row-${idx}`}
                    className="grid grid-cols-2 md:grid-cols-5 gap-2 sm:gap-3 items-end"
                  >
                    <Field
                      label={t("Label")}
                      value={g.label ?? ""}
                      onChange={(v) => setAt(idx, { label: v })}
                    />
                    <Field
                      label="Width (mm)"
                      value={g.widthMm}
                      onChange={(v) =>
                        setAt(idx, {
                          widthMm: parseFloat(v) || 0,
                        })
                      }
                    />
                    <Field
                      label="Height (mm)"
                      value={g.heightMm}
                      onChange={(v) =>
                        setAt(idx, {
                          heightMm: parseFloat(v) || 0,
                        })
                      }
                    />
                    <Field
                      label={t("Count")}
                      value={g.count}
                      onChange={(v) =>
                        setAt(idx, {
                          count: parseInt(v) || 0,
                        })
                      }
                    />
                    <Button
                      variant="ghost"
                      onClick={() =>
                        update(
                          "openingGroups",
                          // Every remaining row gets a fixed
                          // id, so its fields keep their own
                          // values after the deletion.
                          withRowIds(groups.filter((_, i) => i !== idx)),
                        )
                      }
                      className="text-sm text-red-500 hover:text-red-700 font-medium"
                    >
                      {t("Remove")}
                    </Button>
                  </div>
                ))}
                <Button
                  variant="ghost"
                  onClick={() =>
                    update("openingGroups", [
                      ...groups,
                      {
                        id: newRowId(),
                        category: key,
                        label: "",
                        widthMm:
                          key === "window"
                            ? 1200
                            : key === "internal_door"
                              ? 900
                              : 1000,
                        heightMm: key === "window" ? 1200 : 2100,
                        count: 1,
                      },
                    ])
                  }
                  className="text-sm text-brand-purple hover:text-brand-purple-dark font-medium flex items-center gap-1"
                >
                  + {t("Add size")}
                </Button>
              </div>
            );
          })}
        </div>
      </SectionCard>
      <SectionCard
        title={t("Upload Architectural Drawing (Optional)")}
        icon={Upload}
      >
        <ConstructionExtractionPanel
          currentOpenings={input.openings}
          onApply={applyExtractionPatch}
        />
        {extractionApplied > 0 && (
          <div className="mt-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900 p-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            <span className="text-sm text-emerald-700 dark:text-emerald-300">
              {extractionApplied} confirmed value
              {extractionApplied === 1 ? "" : "s"} added to your estimate.
              Review and adjust them in the next steps, or calculate now.
            </span>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
