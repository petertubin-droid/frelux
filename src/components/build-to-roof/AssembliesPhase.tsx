import { newRowId, withRowIds } from "@/lib/ux/row-ids";
import {
  Building2,
  AlertTriangle,
  TrendingUp,
  Layers,
  Hammer,
  Settings,
} from "lucide-react";
import type {
  BuildToRoofInput,
  FoundationType,
  RoofType,
  BlockSize,
  RoofingMaterial,
  StructuralMemberInput,
} from "@/types/build-to-roof";
import { RoofViewPanel } from "@/components/roof-view/RoofViewPanel";
import { RoofGeometryEditor } from "@/components/roof-view/RoofGeometryEditor";
import type { RoofGeometry } from "@/lib/roof/geometry-types";
import { Button } from "@/components/ui/shadcn/button";
import {
  Field,
  SectionCard,
  SelectField,
} from "@/components/build-to-roof/fields";

import type { Dispatch, SetStateAction } from "react";

export interface AssembliesPhaseProps {
  BLOCK_SIZES: { value: BlockSize; label: string; description: string }[];
  FOUNDATION_TYPES: { value: FoundationType; label: string }[];
  ROOFING_MATERIALS: { value: RoofingMaterial; label: string }[];
  ROOF_TYPES: { value: RoofType; label: string }[];
  includedStages: { foundation: boolean; walls: boolean; roof: boolean };
  input: BuildToRoofInput;
  marketBlockNote: string | null;
  marketCode: string;
  marketUnitSizes: string[] | null;
  roofGeometry: RoofGeometry;
  setInput: Dispatch<SetStateAction<BuildToRoofInput>>;
  setRoofGeometry: Dispatch<SetStateAction<RoofGeometry>>;
  setWaste: (key: string, raw: string) => void;
  t: (key: string) => string;
  toggleStage: (stage: "foundation" | "walls" | "roof") => void;
  update: <K extends keyof BuildToRoofInput>(
    key: K,
    value: BuildToRoofInput[K],
  ) => void;
}

export function AssembliesPhase({
  BLOCK_SIZES,
  FOUNDATION_TYPES,
  ROOFING_MATERIALS,
  ROOF_TYPES,
  includedStages,
  input,
  marketBlockNote,
  marketCode,
  marketUnitSizes,
  roofGeometry,
  setInput,
  setRoofGeometry,
  setWaste,
  t,
  toggleStage,
  update,
}: AssembliesPhaseProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-foreground">
              {t("Modular Assemblies Configuration")}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Include or skip specific building stages. You can customize which
              assemblies to quantify (e.g. Roof only, Foundation only, or Full
              Build).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-brand-purple/10 px-2.5 py-1 text-xs font-semibold text-brand-purple">
              {
                [
                  includedStages.foundation,
                  includedStages.walls,
                  includedStages.roof,
                ].filter(Boolean).length
              }{" "}
              of 3 Assemblies Active
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {/* Foundation toggle */}
          <div
            role="button"
            tabIndex={0}
            aria-pressed={includedStages.foundation}
            onClick={() => toggleStage("foundation")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleStage("foundation");
              }
            }}
            className={`cursor-pointer rounded-xl border p-4 transition-all duration-200 ${
              includedStages.foundation
                ? "border-brand-purple/50 bg-brand-purple/5 shadow-xs"
                : "border-border/60 bg-muted/20 opacity-60 hover:opacity-80"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Layers
                  className={`w-4 h-4 ${
                    includedStages.foundation
                      ? "text-brand-purple"
                      : "text-muted-foreground"
                  }`}
                />
                <span className="text-sm font-bold text-foreground">
                  {t("Foundation")}
                </span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  includedStages.foundation
                    ? "bg-brand-purple text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {includedStages.foundation ? "Included" : "Skipped"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Excavation, footing concrete, blinding, hardcore fill & DPC.
            </p>
          </div>

          {/* Walls toggle */}
          <div
            role="button"
            tabIndex={0}
            aria-pressed={includedStages.walls}
            onClick={() => toggleStage("walls")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleStage("walls");
              }
            }}
            className={`cursor-pointer rounded-xl border p-4 transition-all duration-200 ${
              includedStages.walls
                ? "border-brand-purple/50 bg-brand-purple/5 shadow-xs"
                : "border-border/60 bg-muted/20 opacity-60 hover:opacity-80"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Settings
                  className={`w-4 h-4 ${
                    includedStages.walls
                      ? "text-brand-purple"
                      : "text-muted-foreground"
                  }`}
                />
                <span className="text-sm font-bold text-foreground">
                  {t("Superstructure Walls")}
                </span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  includedStages.walls
                    ? "bg-brand-purple text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {includedStages.walls ? "Included" : "Skipped"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              External & internal blockwork, mortar joints, lintels & window
              deductions.
            </p>
          </div>

          {/* Roof toggle */}
          <div
            role="button"
            tabIndex={0}
            aria-pressed={includedStages.roof}
            onClick={() => toggleStage("roof")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleStage("roof");
              }
            }}
            className={`cursor-pointer rounded-xl border p-4 transition-all duration-200 ${
              includedStages.roof
                ? "border-brand-purple/50 bg-brand-purple/5 shadow-xs"
                : "border-border/60 bg-muted/20 opacity-60 hover:opacity-80"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Building2
                  className={`w-4 h-4 ${
                    includedStages.roof
                      ? "text-brand-purple"
                      : "text-muted-foreground"
                  }`}
                />
                <span className="text-sm font-bold text-foreground">
                  {t("Roofing & Trusses")}
                </span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  includedStages.roof
                    ? "bg-brand-purple text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {includedStages.roof ? "Included" : "Skipped"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Timber trusses, rafters, purlins, facial boards & covering sheets.
            </p>
          </div>
        </div>
      </div>

      {includedStages.foundation ? (
        <SectionCard title={t("Foundation Details")} icon={Layers}>
          <div className="grid md:grid-cols-3 gap-4">
            <SelectField
              label="Foundation type"
              value={input.foundation_type}
              onChange={(v) => update("foundation_type", v as FoundationType)}
              options={FOUNDATION_TYPES}
            />
            {input.foundation_type !== "strip_footing" && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5">
                Quantities are modelled on continuous strip-footing geometry.
                For pad, raft or pile foundations, treat the excavation,
                concrete and blockwork figures as strip-footing equivalents,
                verify with your engineer.
              </p>
            )}
            <Field
              label="Foundation depth"
              unit={input.measurement_unit}
              value={input.foundation_depth}
              onChange={(v) => update("foundation_depth", parseFloat(v) || 0)}
              step="0.1"
            />
            <Field
              label="Foundation width"
              unit={input.measurement_unit}
              value={input.foundation_width}
              onChange={(v) => update("foundation_width", parseFloat(v) || 0)}
              step="0.025"
            />
            <Field
              label="Footing thickness"
              unit={input.measurement_unit}
              value={input.footing_thickness}
              onChange={(v) => update("footing_thickness", parseFloat(v) || 0)}
              step="0.025"
            />
            <Field
              label="Blinding thickness"
              unit={input.measurement_unit}
              value={input.blinding_thickness}
              onChange={(v) => update("blinding_thickness", parseFloat(v) || 0)}
              step="0.025"
            />
            <Field
              label="Hardcore thickness"
              unit={input.measurement_unit}
              value={input.hardcore_thickness}
              onChange={(v) => update("hardcore_thickness", parseFloat(v) || 0)}
              step="0.025"
            />
            <Field
              label="DPC length"
              unit={input.measurement_unit}
              value={input.dpc_length}
              onChange={(v) => update("dpc_length", parseFloat(v) || 0)}
            />
          </div>
        </SectionCard>
      ) : (
        <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 p-4 text-xs text-muted-foreground flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-muted-foreground" />
            <span>
              Foundation & Substructure is currently excluded from calculation.
            </span>
          </div>
          <button
            type="button"
            onClick={() => toggleStage("foundation")}
            className="font-semibold text-brand-purple hover:underline"
          >
            {t("Include Foundation")}
          </button>
        </div>
      )}

      {includedStages.walls ? (
        <div className="space-y-4">
          <SectionCard title={t("Block Specification")} icon={Settings}>
            <div
              data-testid="btr-block-tip"
              className="col-span-full -mt-2 mb-2 rounded-lg bg-blue-50 border border-blue-100 p-2.5 dark:bg-blue-950/30 dark:border-blue-900"
            >
              <p className="text-xs text-blue-600 dark:text-blue-400">
                <strong>Common block sizes in your market:</strong>{" "}
                {marketCode === "NG"
                  ? "9-inch (hollow), foundations & external load-bearing walls · 6-inch (hollow or solid), internal partitions · 5-inch (solid only), non-load-bearing partitions"
                  : marketUnitSizes && marketUnitSizes.length > 0
                    ? marketUnitSizes.join(" · ")
                    : `No verified masonry sizes for ${marketCode}. Enter your local block length, height and thickness below.`}
              </p>
              {marketBlockNote && (
                <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                  {marketBlockNote}
                </p>
              )}
            </div>
            <div className="grid md:grid-cols-4 gap-4">
              <SelectField
                label="Block size"
                value={input.block_size}
                onChange={(v) => {
                  const size = v as BlockSize;
                  const dims: Record<string, [number, number, number]> = {
                    "9inch": [18, 9, 9],
                    "6inch": [18, 9, 6],
                    "5inch": [18, 9, 5],
                  };
                  const d = dims[v] || [18, 9, 9];
                  setInput((prev) => ({
                    ...prev,
                    block_size: size,
                    block_length: d[0],
                    block_height: d[1],
                    block_width: d[2],
                  }));
                }}
                options={BLOCK_SIZES}
              />
              <Field
                label="Block length"
                unit="in"
                value={input.block_length}
                onChange={(v) => update("block_length", parseFloat(v) || 0)}
              />
              <Field
                label="Block height"
                unit="in"
                value={input.block_height}
                onChange={(v) => update("block_height", parseFloat(v) || 0)}
              />
              <Field
                label="Block width"
                unit="in"
                value={input.block_width}
                onChange={(v) => update("block_width", parseFloat(v) || 0)}
              />
            </div>
          </SectionCard>
          <SectionCard title={t("Concrete Mix Ratio")} icon={Settings}>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field
                label="Cement (parts)"
                value={input.concrete_mix_cement}
                onChange={(v) =>
                  update("concrete_mix_cement", parseFloat(v) || 1)
                }
              />
              <Field
                label="Sand (parts)"
                value={input.concrete_mix_sand}
                onChange={(v) =>
                  update("concrete_mix_sand", parseFloat(v) || 1)
                }
              />
              <Field
                label="Granite (parts)"
                value={input.concrete_mix_granite}
                onChange={(v) =>
                  update("concrete_mix_granite", parseFloat(v) || 1)
                }
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Current ratio: {input.concrete_mix_cement}:
              {input.concrete_mix_sand}:{input.concrete_mix_granite} (assumed
              budgeting mix, not a structural specification. Use the mix
              specified by your engineer's design).
            </p>
            <div className="mt-4 space-y-2">
              <p className="text-xs font-semibold text-foreground">
                {t("Blinding mix (lean)")}
              </p>
              <div className="grid grid-cols-3 gap-4">
                {(
                  [
                    ["blinding_mix_cement", "Cement", 1],
                    ["blinding_mix_sand", "Sand", 3],
                    ["blinding_mix_granite", "Granite", 6],
                  ] as const
                ).map(([key, label, fallback]) => (
                  <Field
                    key={key}
                    label={`Blinding ${label.toLowerCase()} (parts)`}
                    value={input[key] ?? fallback}
                    onChange={(v) => update(key, parseFloat(v) || 0)}
                  />
                ))}
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <input
                  type="checkbox"
                  data-testid="btr-frame-mix-toggle"
                  checked={input.frame_mix_cement !== undefined}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      frame_mix_cement: e.target.checked
                        ? prev.concrete_mix_cement
                        : undefined,
                      frame_mix_sand: e.target.checked
                        ? prev.concrete_mix_sand
                        : undefined,
                      frame_mix_granite: e.target.checked
                        ? prev.concrete_mix_granite
                        : undefined,
                    }))
                  }
                />
                {t("Separate mix for columns, beams and lintels")}
              </label>
              {input.frame_mix_cement !== undefined && (
                <div className="grid grid-cols-3 gap-4">
                  {(
                    [
                      ["frame_mix_cement", "Cement"],
                      ["frame_mix_sand", "Sand"],
                      ["frame_mix_granite", "Granite"],
                    ] as const
                  ).map(([key, label]) => (
                    <Field
                      key={key}
                      label={`Frame ${label.toLowerCase()} (parts)`}
                      value={input[key] ?? ""}
                      onChange={(v) => update(key, parseFloat(v) || 0)}
                    />
                  ))}
                </div>
              )}
            </div>
          </SectionCard>
          <SectionCard title={t("Mortar Mix Ratio")} icon={Settings}>
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Cement (parts)"
                value={input.mortar_mix_cement}
                onChange={(v) =>
                  update("mortar_mix_cement", parseFloat(v) || 1)
                }
              />
              <Field
                label="Sand (parts)"
                value={input.mortar_mix_sand}
                onChange={(v) => update("mortar_mix_sand", parseFloat(v) || 1)}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Current ratio: {input.mortar_mix_cement}:{input.mortar_mix_sand}{" "}
              (assumed budgeting mix, adjust to your site practice or engineer's
              specification).
            </p>
          </SectionCard>
          <SectionCard title={t("Wastage Allowances")} icon={TrendingUp}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Field
                label="Blocks"
                unit="%"
                value={input.wastage.blocks}
                onChange={(v) => setWaste("blocks", v)}
              />
              <Field
                label="Cement"
                unit="%"
                value={input.wastage.cement}
                onChange={(v) => setWaste("cement", v)}
              />
              <Field
                label="Sand"
                unit="%"
                value={input.wastage.sand}
                onChange={(v) => setWaste("sand", v)}
              />
              <Field
                label="Granite"
                unit="%"
                value={input.wastage.granite}
                onChange={(v) => setWaste("granite", v)}
              />
              <Field
                label="Reinforcement"
                unit="%"
                value={input.wastage.reinforcement}
                onChange={(v) => setWaste("reinforcement", v)}
              />
              <Field
                label="Timber"
                unit="%"
                value={input.wastage.timber}
                onChange={(v) => setWaste("timber", v)}
              />
              <Field
                label="Roofing sheets"
                unit="%"
                value={input.wastage.roofing_sheets}
                onChange={(v) => setWaste("roofing_sheets", v)}
              />
              <Field
                label="Hardcore"
                unit="%"
                value={input.wastage.hardcore}
                onChange={(v) => setWaste("hardcore", v)}
              />
            </div>
          </SectionCard>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 p-4 text-xs text-muted-foreground flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-muted-foreground" />
            <span>
              Superstructure Blockwork & Walls are currently excluded from
              calculation.
            </span>
          </div>
          <button
            type="button"
            onClick={() => toggleStage("walls")}
            className="font-semibold text-brand-purple hover:underline"
          >
            {t("Include Walls")}
          </button>
        </div>
      )}

      {includedStages.roof ? (
        <SectionCard title={t("Roof Configuration")} icon={Building2}>
          {/* Roof View, optional aerial imagery (Feature 2) */}
          <div className="mb-4">
            <RoofViewPanel />
          </div>
          {/* Roof Geometry Editor, editable tracing (Feature 3) */}
          <div className="mb-4">
            <p className="text-xs font-semibold text-muted-foreground mb-2">
              {t("Roof Geometry (trace your roof outline)")}
            </p>
            <RoofGeometryEditor
              geometry={roofGeometry}
              onChange={setRoofGeometry}
            />
            <p className="text-xs text-muted-foreground mt-2">
              Traced geometry is a visual reference only, estimates use the
              dimensions and roof type you enter below. Complex roof geometry
              (L-shaped, T-shaped, cross-gable, intersecting hips, multiple
              ridges or valleys) requires manual configuration or future
              support.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <SelectField
                label="Roof type"
                value={input.roof_type}
                onChange={(v) => update("roof_type", v as RoofType)}
                options={ROOF_TYPES}
              />
              {input.roof_type === "custom" && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5">
                  Custom roofs are estimated with the explicit gable-equivalent
                  model (2 planes, single ridge) at your entered pitch. Verify
                  quantities manually for non-rectangular or multi-ridge roofs.
                </p>
              )}
            </div>
            <Field
              label="Roof pitch"
              unit="°"
              value={input.roof_pitch_degrees}
              onChange={(v) => update("roof_pitch_degrees", parseFloat(v) || 0)}
            />
            <Field
              label="Overhang"
              unit={input.measurement_unit}
              value={input.roof_overhang}
              onChange={(v) => update("roof_overhang", parseFloat(v) || 0)}
              step="0.1"
            />
            <SelectField
              label="Roofing material"
              value={input.roofing_material}
              onChange={(v) => update("roofing_material", v as RoofingMaterial)}
              options={ROOFING_MATERIALS}
            />
          </div>
        </SectionCard>
      ) : (
        <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 p-4 text-xs text-muted-foreground flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-muted-foreground" />
            <span>
              Roofing & Trusses are currently excluded from calculation.
            </span>
          </div>
          <button
            type="button"
            onClick={() => toggleStage("roof")}
            className="font-semibold text-brand-purple hover:underline"
          >
            {t("Include Roof")}
          </button>
        </div>
      )}

      <div className="space-y-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-6 dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-amber-900 mb-1 dark:text-amber-100">
                {t("Structural Engineering Safety Boundary")}
              </h3>
              <p className="text-sm text-amber-800 dark:text-amber-200">
                FRELUX does NOT design or certify foundation sizes, column
                sizes, beam sizes, slab thicknesses, or reinforcement. If you
                have an engineer's structural schedule, enter the verified
                dimensions below for accurate material quantification. Without
                an engineer's schedule, structural quantities cannot be reliably
                determined and are marked as preliminary.
              </p>
            </div>
          </div>
        </div>
        <SectionCard
          title={t("Engineer-Supplied Structural Schedule")}
          icon={Hammer}
        >
          <label className="flex items-center gap-2 mb-4 cursor-pointer">
            <input
              type="checkbox"
              checked={input.has_engineer_schedule}
              onChange={(e) =>
                update("has_engineer_schedule", e.target.checked)
              }
              className="w-4 h-4 rounded border-border text-brand-purple focus:ring-brand-purple/20"
            />
            <span className="text-sm font-medium text-card-foreground">
              {t("I have an engineer-supplied structural schedule")}
            </span>
          </label>
          {input.has_engineer_schedule && (
            <div className="space-y-3">
              {input.structural_members.map((member, i) => (
                <div
                  key={member.id || `member-${i}`}
                  className="grid grid-cols-2 md:grid-cols-6 gap-2 sm:gap-3 items-end p-3 rounded-xl bg-muted/50 border border-border/50"
                >
                  <div>
                    <label
                      htmlFor={`member-type-${i}`}
                      className="text-xs font-medium text-muted-foreground mb-1 block"
                    >
                      {t("Type")}
                    </label>
                    <select
                      id={`member-type-${i}`}
                      aria-label={`Structural member ${i + 1} type`}
                      value={member.type}
                      onChange={(e) => {
                        const members = [...input.structural_members];
                        members[i] = {
                          ...member,
                          type: e.target.value as StructuralMemberInput["type"],
                        };
                        update("structural_members", members);
                      }}
                      className="w-full rounded-lg border border-border px-2 py-1.5 text-xs"
                    >
                      <option value="column">{t("Column")}</option>
                      <option value="ground_beam">{t("Ground Beam")}</option>
                      <option value="suspended_beam">
                        {t("Suspended Beam")}
                      </option>
                      <option value="ring_beam">{t("Ring Beam")}</option>
                      <option value="lintel">{t("Lintel")}</option>
                      <option value="slab">{t("Slab")}</option>
                      <option value="other">{t("Other")}</option>
                    </select>
                  </div>
                  <Field
                    label="Label"
                    value={member.label}
                    onChange={(v) => {
                      const members = [...input.structural_members];
                      members[i] = { ...member, label: v };
                      update("structural_members", members);
                    }}
                    type="text"
                  />
                  <Field
                    label={`L (${input.measurement_unit})`}
                    value={member.length}
                    onChange={(v) => {
                      const members = [...input.structural_members];
                      members[i] = {
                        ...member,
                        length: parseFloat(v) || 0,
                      };
                      update("structural_members", members);
                    }}
                    step="0.1"
                  />
                  <Field
                    label={`W (${input.measurement_unit})`}
                    value={member.width}
                    onChange={(v) => {
                      const members = [...input.structural_members];
                      members[i] = {
                        ...member,
                        width: parseFloat(v) || 0,
                      };
                      update("structural_members", members);
                    }}
                    step="0.025"
                  />
                  <Field
                    label={`D (${input.measurement_unit})`}
                    value={member.depth}
                    onChange={(v) => {
                      const members = [...input.structural_members];
                      members[i] = {
                        ...member,
                        depth: parseFloat(v) || 0,
                      };
                      update("structural_members", members);
                    }}
                    step="0.025"
                  />
                  <Field
                    label="Qty"
                    value={member.quantity}
                    onChange={(v) => {
                      const members = [...input.structural_members];
                      members[i] = {
                        ...member,
                        quantity: parseInt(v) || 1,
                      };
                      update("structural_members", members);
                    }}
                  />
                  <Button
                    variant="ghost"
                    onClick={() =>
                      update(
                        "structural_members",
                        withRowIds(
                          input.structural_members.filter(
                            (_, idx) => idx !== i,
                          ),
                        ),
                      )
                    }
                    className="col-span-2 md:col-span-6 text-xs text-red-500 hover:text-red-700 font-medium text-left"
                  >
                    {t("Remove member")}
                  </Button>
                </div>
              ))}
              <Button
                variant="ghost"
                onClick={() =>
                  update("structural_members", [
                    ...input.structural_members,
                    {
                      id: newRowId(),
                      type: "column",
                      label: "New Member",
                      length: 3,
                      width: 0.225,
                      depth: 0.225,
                      quantity: 1,
                    },
                  ])
                }
                className="text-sm text-brand-purple hover:text-brand-purple-dark font-medium"
              >
                + Add structural member
              </Button>
            </div>
          )}
          {!input.has_engineer_schedule && (
            <div className="rounded-lg bg-muted/50 border border-border/50 p-4">
              <p className="text-sm text-muted-foreground">
                No engineer's schedule provided. Structural concrete quantities
                will not be calculated. The estimate will be labeled as{" "}
                <span className="font-medium text-amber-600 dark:text-amber-400">
                  preliminary
                </span>{" "}
                for structural items.
              </p>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
