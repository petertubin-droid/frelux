import { useMemo, useState, useEffect } from "react";
import { plansForProgramme } from "@/lib/plans/published-presets";
import { usePublishedPlanPresets } from "@/hooks/usePublishedPlanPresets";
import { Building2, Ruler, CheckCircle2, X } from "lucide-react";
import { useMarket } from "@/lib/international/market-context";
import {
  getBuildingPresets,
  findBuildingPreset,
  presetFootprint,
  type BuildingPreset,
  type PresetFootprint,
} from "@/lib/measurement/building-presets";
import { groupBuildingPresets } from "@/lib/measurement/building-type-catalogue";
import {
  derivedBuildingEnvelope,
  createAppliedBuildingFromPreset,
  type BuildingEnvelope,
} from "@/lib/measurement/building-schedule";
import { useBuildingSize } from "@/lib/measurement/building-size-context";
import { programmeForPreset } from "@/lib/plans/plan-preset-bridge";
import {
  PLAN_TIER_LABELS,
  type PlanSpecification,
} from "@/lib/plans/plan-presets";
import { Button } from "@/components/ui/shadcn/button";

export interface BuildingTemplateSelectorProps {
  marketCode?: string;
  selectedPresetId?: string;
  onSelectPreset: (preset: BuildingPreset, footprint: PresetFootprint) => void;
  onClear?: () => void;
  showMeasuredBuildingButton?: boolean;
  onApplyMeasuredBuilding?: (envelope: BuildingEnvelope) => void;
  className?: string;
  label?: string;
  unit?: "meters" | "feet";
  hideDetailsBadge?: boolean;
}

export function BuildingTemplateSelector({
  marketCode: propMarketCode,
  selectedPresetId,
  onSelectPreset,
  onClear,
  showMeasuredBuildingButton = true,
  onApplyMeasuredBuilding,
  className = "",
  label = "Website Building Template",
  unit = "meters",
  hideDetailsBadge = false,
}: BuildingTemplateSelectorProps) {
  const { market } = useMarket();
  const effectiveMarketCode = propMarketCode ?? market?.marketCode ?? "NG";
  const { building, setBuilding } = useBuildingSize();

  const presets = useMemo(
    () => getBuildingPresets(effectiveMarketCode),
    [effectiveMarketCode],
  );

  const groupedPresets = useMemo(
    () => groupBuildingPresets(presets),
    [presets],
  );

  const [activePresetId, setActivePresetId] = useState<string>(
    selectedPresetId ?? "",
  );

  useEffect(() => {
    if (selectedPresetId !== undefined) {
      setActivePresetId(selectedPresetId);
    }
  }, [selectedPresetId]);

  const activePreset = useMemo(
    () =>
      activePresetId
        ? findBuildingPreset(effectiveMarketCode, activePresetId)
        : undefined,
    [effectiveMarketCode, activePresetId],
  );

  const activeFootprint = useMemo(
    () => (activePreset ? presetFootprint(activePreset) : undefined),
    [activePreset],
  );

  // The six design plans of the chosen template. A template is a market's
  // version of a building type, so the plans are resolved through the bridge
  // rather than by id, which differs between the two.
  // Admin-published plans join the catalogue's six for the same type.
  const publishedVersion = usePublishedPlanPresets();
  const plans = useMemo<PlanSpecification[]>(() => {
    if (!activePreset) return [];
    const programme = programmeForPreset(activePreset);
    return programme ? plansForProgramme(programme, effectiveMarketCode) : [];
  }, [activePreset, effectiveMarketCode, publishedVersion]);

  const PLAN_STORAGE_KEY = "frelux.plan-id.v1";
  const [activePlanId, setActivePlanId] = useState<string>(() => {
    try {
      return window.localStorage.getItem(PLAN_STORAGE_KEY) ?? "";
    } catch {
      return "";
    }
  });

  const applyPlan = (plan: PlanSpecification) => {
    setActivePlanId(plan.id);
    try {
      window.localStorage.setItem(PLAN_STORAGE_KEY, plan.id);
    } catch {
      // Storage disabled: the plan still applies for this visit.
    }
    setBuilding(createAppliedBuildingFromPreset(plan.preset, unit));
    // The plan's own preset carries the footprint the engines read, so the
    // footprint handed to the page comes from the same function as a template.
    onSelectPreset(plan.preset, presetFootprint(plan.preset));
  };

  const handleSelectChange = (presetId: string) => {
    setActivePlanId("");
    setActivePresetId(presetId);
    if (!presetId) {
      onClear?.();
      return;
    }
    const found = findBuildingPreset(effectiveMarketCode, presetId);
    if (found) {
      const footprint = presetFootprint(found);
      // Synchronize with shared building context
      const applied = createAppliedBuildingFromPreset(found, unit);
      setBuilding(applied);
      onSelectPreset(found, footprint);
    }
  };

  const handleApplyMeasured = () => {
    if (!building) return;
    const envelope = derivedBuildingEnvelope(building);
    if (!("reason" in envelope)) {
      onApplyMeasuredBuilding?.(envelope);
    }
  };

  return (
    <div
      className={`rounded-xl border border-border/70 bg-card/50 p-3.5 backdrop-blur-md shadow-xs ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <label
          htmlFor="building-template-select"
          className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          <Building2 className="h-4 w-4 text-primary" aria-hidden />
          <span>{label}</span>
        </label>

        {showMeasuredBuildingButton && building && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleApplyMeasured}
            className="h-7 px-2.5 text-xs gap-1.5 font-medium border-primary/30 text-primary hover:bg-primary/10"
            title={`Apply measurements from ${building.label}`}
          >
            <Ruler className="h-3.5 w-3.5" />
            <span>Use measured ({building.label})</span>
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <select
            id="building-template-select"
            value={activePresetId}
            onChange={(e) => handleSelectChange(e.target.value)}
            className="w-full rounded-lg border border-border bg-background/90 px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 shadow-xs"
          >
            <option value="">
              Select a building template to auto-fill ({presets.length}{" "}
              available)...
            </option>
            {groupedPresets.map((group) => (
              <optgroup key={group.category} label={group.label}>
                {group.presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} · {preset.rooms.length} room types · ~
                    {Math.round(presetFootprint(preset).floorAreaM2)} m²
                    {preset.storeys && preset.storeys > 1
                      ? ` · ${preset.storeys} floors`
                      : ""}
                    {preset.units && preset.units > 1
                      ? ` · ${preset.units} flats`
                      : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {activePresetId && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleSelectChange("")}
            className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
            title="Clear template selection"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {plans.length > 0 && (
        <div className="mt-2.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Ruler className="h-3.5 w-3.5 text-primary" aria-hidden />
            Design plans for this template
          </p>
          <div className="flex flex-wrap gap-1.5">
            {plans.map((plan) => {
              const chosen = plan.id === activePlanId;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => applyPlan(plan)}
                  aria-pressed={chosen}
                  title={`${plan.name}: ${plan.summary}`}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                    chosen
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border/70 bg-background/70 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {PLAN_TIER_LABELS[plan.tier]} {plan.variantLabel ?? plan.variant} ·{" "}
                  {Math.round(plan.floorAreaM2)} m²
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!hideDetailsBadge && activePreset && activeFootprint && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1 font-medium text-foreground">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
            {activePreset.label}
          </span>
          <span>
            {activeFootprint.storeys} floor
            {activeFootprint.storeys > 1 ? "s" : ""}
          </span>
          <span>
            ~{activeFootprint.lengthM}m × {activeFootprint.widthM}m
          </span>
          <span>{Math.round(activeFootprint.floorAreaM2)} m² floor</span>
          <span>{activePreset.rooms.length} rooms</span>
          <span className="capitalize">{activeFootprint.roofType} roof</span>
        </div>
      )}
    </div>
  );
}

export default BuildingTemplateSelector;
