import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import PresetShell3D from "@/components/plans/PresetShell3D";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";

const plan = {
  ...emptyPreset("Roof test", "US"),
  rooms: [
    {
      id: "r1",
      name: "Living Room",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 10,
      h: 6,
      ceilingM: 3,
      doors: 1,
      windows: 1,
      floor: 0,
    },
  ],
} as PresetDocument;

describe("the 3D panel's roof and 2D elevations", () => {
  it("shows a gable roof by default and says so", () => {
    render(<PresetShell3D document={plan} marketCode="US" />);
    expect(screen.getByRole("button", { name: "Gable" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText(/Shell from the drawing:/)).toHaveTextContent(
      "Roof: Gable 25°, top 4.40 m",
    );
  });

  it("draws front and side elevations with the roof in 2D", () => {
    render(<PresetShell3D document={plan} marketCode="US" />);
    fireEvent.click(screen.getByRole("button", { name: "2D elevations" }));
    expect(screen.getByTestId("elevation-front-roof")).toBeInTheDocument();
    expect(screen.getByTestId("elevation-side-roof")).toBeInTheDocument();
    // The gable end is a triangle on the side elevation.
    const side = screen.getByTestId("elevation-side-roof");
    expect(side.getAttribute("points")!.trim().split(" ")).toHaveLength(3);
  });

  it("switches roof style and pitch, and saves through the plan", () => {
    const onRoofChange = vi.fn();
    const { rerender } = render(
      <PresetShell3D
        document={plan}
        marketCode="US"
        onRoofChange={onRoofChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Hip" }));
    expect(onRoofChange).toHaveBeenLastCalledWith({
      style: "hip",
      pitchDeg: 25,
    });
    rerender(
      <PresetShell3D
        document={{ ...plan, roof: { style: "hip", pitchDeg: 25 } }}
        marketCode="US"
        onRoofChange={onRoofChange}
      />,
    );
    fireEvent.change(screen.getByLabelText(/Roof pitch/), {
      target: { value: "35" },
    });
    expect(onRoofChange).toHaveBeenLastCalledWith({
      style: "hip",
      pitchDeg: 35,
    });
    rerender(
      <PresetShell3D
        document={{ ...plan, roof: { style: "flat", pitchDeg: 25 } }}
        marketCode="US"
        onRoofChange={onRoofChange}
      />,
    );
    expect(screen.queryByLabelText(/Roof pitch/)).not.toBeInTheDocument();
    expect(screen.getByText(/Shell from the drawing:/)).toHaveTextContent(
      "Roof: Flat, top 4.10 m",
    );
  });
});
