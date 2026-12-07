/**
 * The template and design-plan picker, inline on a calculator page.
 *
 * The bar in the layout already carries this control, but a visitor who is
 * looking at a foundation page should not have to open "Set building size" in a
 * strip above the header to find the plans for their house. The same component
 * is mounted here, so there is one picker implementation and two places to reach
 * it, and choosing a plan calls back with the applied building so the page can
 * fill its own dimensions in the same click.
 */

import { BuildingTemplateSelector } from "./BuildingTemplateSelector";
import { createAppliedBuildingFromPreset } from "@/lib/measurement/building-schedule";
import { rememberSelectedPlan } from "@/lib/plans/selected-plan-store";
import { useBuildingSize } from "@/lib/measurement/building-size-context";
import type { AppliedBuilding } from "@/lib/measurement/building-schedule";
import type { BuildingPreset } from "@/lib/measurement/building-presets";

export interface InlinePlanPickerProps {
  marketCode?: string;
  selectedPresetId?: string;
  unit?: "meters" | "feet";
  label?: string;
  /** Called with the building the choice produced, so the page can react now. */
  onBuildingApplied?: (building: AppliedBuilding) => void;
  className?: string;
}

export function InlinePlanPicker({
  marketCode,
  selectedPresetId,
  unit = "meters",
  label = "Building template and design plan",
  onBuildingApplied,
  className,
}: InlinePlanPickerProps) {
  const { setBuilding } = useBuildingSize();

  return (
    <BuildingTemplateSelector
      marketCode={marketCode}
      selectedPresetId={selectedPresetId}
      unit={unit}
      label={label}
      className={className}
      // No "Use measured" button: the page reacts to the shared building on its
      // own, so a second click would only be a second way to do the same thing.
      showMeasuredBuildingButton={false}
      onSelectPreset={(preset: BuildingPreset) => {
        const applied = createAppliedBuildingFromPreset(preset, unit);
        setBuilding(applied);
        rememberSelectedPlan({
          planId: preset.id,
          typeKey: preset.id.replace(/^[a-z]{2,3}-/, ""),
          label: preset.label,
        });
        onBuildingApplied?.(applied);
      }}
    />
  );
}

export default InlinePlanPicker;
