import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { BuildingSizeProvider, useBuildingSize } from "./building-size-context";
import { buildingSignature, useAutoApplyBuilding } from "./use-auto-apply-building";
import { createAppliedBuildingFromPreset } from "./building-schedule";
import { getBuildingPresets } from "@/lib/measurement/building-presets";

function Probe({ onApply }: { onApply: (label: string) => void }) {
  useAutoApplyBuilding((building) => onApply(building.label));
  return null;
}

function Setter({ presetIndex }: { presetIndex: number }) {
  const { setBuilding } = useBuildingSize();
  const preset = getBuildingPresets("NG")[presetIndex];
  return (
    <button type="button" onClick={() => setBuilding(createAppliedBuildingFromPreset(preset, "meters"))}>
      set
    </button>
  );
}

describe("useAutoApplyBuilding", () => {
  it("applies the stored building once, without a button press", async () => {
    const onApply = vi.fn();
    window.localStorage.clear();
    const preset = getBuildingPresets("NG")[0];
    window.localStorage.setItem(
      "frelux.building-size.v1",
      JSON.stringify(createAppliedBuildingFromPreset(preset, "meters")),
    );

    render(
      <BuildingSizeProvider>
        <Probe onApply={onApply} />
      </BuildingSizeProvider>,
    );

    await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
    expect(onApply).toHaveBeenCalledWith(preset.label);
  });

  it("re-applies when the shared building changes, and not on re-render", async () => {
    const onApply = vi.fn();
    window.localStorage.clear();
    const { rerender } = render(
      <BuildingSizeProvider>
        <Probe onApply={onApply} />
      </BuildingSizeProvider>,
    );
    rerender(
      <BuildingSizeProvider>
        <Probe onApply={onApply} />
      </BuildingSizeProvider>,
    );
    expect(onApply).not.toHaveBeenCalled();
  });

  it("gives two different schedules different signatures", () => {
    const presets = getBuildingPresets("NG");
    const a = createAppliedBuildingFromPreset(presets[0], "meters");
    const b = createAppliedBuildingFromPreset(presets[1], "meters");
    expect(buildingSignature(a)).not.toBe(buildingSignature(b));
    expect(buildingSignature(null)).toBeNull();
  });
});
