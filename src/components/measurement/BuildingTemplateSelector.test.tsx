import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BuildingTemplateSelector } from "./BuildingTemplateSelector";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <BuildingSizeProvider>{ui}</BuildingSizeProvider>,
  );
}

describe("BuildingTemplateSelector", () => {
  it("renders building template options grouped by category", () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <BuildingTemplateSelector marketCode="NG" onSelectPreset={onSelect} />,
    );

    const select = screen.getByLabelText(/Website Building Template/i);
    expect(select).toBeDefined();

    // Check that options exist
    const options = screen.getAllByRole("option");
    expect(options.length).toBeGreaterThan(15);
  });

  it("calls onSelectPreset with preset and derived footprint when an option is selected", () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <BuildingTemplateSelector marketCode="NG" onSelectPreset={onSelect} />,
    );

    const select = screen.getByLabelText(/Website Building Template/i);
    fireEvent.change(select, { target: { value: "wa-3br-bungalow" } });

    expect(onSelect).toHaveBeenCalledTimes(1);
    const [preset, footprint] = onSelect.mock.calls[0];
    expect(preset.id).toBe("wa-3br-bungalow");
    expect(footprint.buildingType).toBe("bungalow");
    expect(footprint.lengthM).toBeGreaterThan(0);
    expect(footprint.widthM).toBeGreaterThan(0);
    expect(footprint.storeys).toBe(1);
  });
});
