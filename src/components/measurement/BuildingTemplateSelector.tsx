import { useMemo, useState, useEffect } from "react";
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

  const handleSelectChange = (presetId: string) => {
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
