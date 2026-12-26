/**
 * Behavioral tests for the realistic, movable 2D architectural elevations:
 * all four cardinal facades, real opening projection (doors, windows, louvres,
 * archways), single/all switcher, pointer drag panning, zoom buttons/wheel,
 * keyboard controls, reset, and SVG export.
 */

import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import PlanElevations2D from "@/components/plans/PlanElevations2D";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { buildRoof } from "@/lib/plans/roof-model";

const doc = {
  ...emptyPreset("Courtyard House", "NG"),
  rooms: [
    {
      id: "living",
      name: "Living",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 6,
      h: 5,
      ceilingM: 3,
      doors: 1,
      windows: 2,
      floor: 0,
      openings: [
        {
          id: "ent",
          category: "entrance_door",
          wall: "south",
          offsetMm: 600,
          widthMm: 1100,
          heightMm: 2100,
          style: "double",
        },
        {
          id: "win-s",
          category: "window",
          wall: "south",
          offsetMm: 2600,
          widthMm: 1800,
          heightMm: 1400,
          sillMm: 900,
          style: "casement",
          panes: 3,
        },
        {
          id: "win-n",
          category: "window",
          wall: "north",
          offsetMm: 1500,
          widthMm: 1200,
          heightMm: 900,
          sillMm: 1400,
          style: "louvre",
        },
        {
          id: "arch-w",
          category: "internal_door",
          wall: "west",
          offsetMm: 1200,
          widthMm: 1200,
          heightMm: 2100,
          style: "archway",
        },
      ],
    },
    {
      id: "bed",
      name: "Bedroom",
      spaceType: "bedroom",
      x: 6,
      y: 0,
      w: 4,
      h: 5,
      ceilingM: 3,
      doors: 0,
      windows: 1,
      floor: 0,
      openings: [
        {
          id: "win-e",
          category: "window",
          wall: "east",
          offsetMm: 1600,
          widthMm: 1500,
          heightMm: 1200,
          sillMm: 900,
        },
      ],
    },
  ],
  roof: { style: "gable", pitchDeg: 25 },
} as unknown as PresetDocument;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PlanElevations2D realistic movable elevations", () => {
  const roof = buildRoof({ rooms: doc.rooms, roof: doc.roof! });

  it("renders all four cardinal elevations and projects real openings onto their matching facades", () => {
    render(<PlanElevations2D document={doc} roof={roof} />);

    expect(screen.getByTestId("elevation-front-walls")).toBeInTheDocument();
    expect(screen.getByTestId("elevation-rear-walls")).toBeInTheDocument();
    expect(screen.getByTestId("elevation-side-walls")).toBeInTheDocument();
    expect(screen.getByTestId("elevation-left-walls")).toBeInTheDocument();

    expect(
      screen.getByTestId("elevation-opening-living:ent"),
    ).toHaveAttribute("data-opening-kind", "door");
    expect(
      screen.getByTestId("elevation-opening-living:win-s"),
    ).toHaveAttribute("data-opening-kind", "window");
    expect(
      screen.getByTestId("elevation-opening-living:win-n"),
    ).toHaveAttribute("data-opening-kind", "window");
    expect(
      screen.getByTestId("elevation-opening-bed:win-e"),
    ).toHaveAttribute("data-opening-kind", "window");
    expect(
      screen.getByTestId("elevation-opening-living:arch-w"),
    ).toHaveAttribute("data-opening-kind", "archway");
  });

  it("switches cleanly between All 4 and any focused single elevation", () => {
    render(<PlanElevations2D document={doc} roof={roof} />);

    fireEvent.click(screen.getByRole("button", { name: "Front (S)" }));
    expect(screen.getByTestId("elevation-front-walls")).toBeInTheDocument();
    expect(screen.queryByTestId("elevation-rear-walls")).toBeNull();
    expect(screen.queryByTestId("elevation-side-walls")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Rear (N)" }));
    expect(screen.getByTestId("elevation-rear-walls")).toBeInTheDocument();
    expect(screen.queryByTestId("elevation-front-walls")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Left (W)" }));
    expect(screen.getByTestId("elevation-left-walls")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "All 4" }));
    expect(screen.getByTestId("elevation-front-walls")).toBeInTheDocument();
    expect(screen.getByTestId("elevation-left-walls")).toBeInTheDocument();
  });

  it("supports zooming, dragging to pan, keyboard navigation, and resetting", () => {
    render(<PlanElevations2D document={doc} roof={roof} />);
    const viewport = screen.getByTestId("elevation-viewport");
    const panLayer = screen.getByTestId("elevation-pan-layer");

    expect(screen.getByTestId("elevation-zoom")).toHaveTextContent("100%");
    fireEvent.click(screen.getByRole("button", { name: "Zoom in elevations" }));
    expect(screen.getByTestId("elevation-zoom")).toHaveTextContent("125%");
    fireEvent.click(screen.getByRole("button", { name: "Zoom out elevations" }));
    expect(screen.getByTestId("elevation-zoom")).toHaveTextContent("100%");

    fireEvent.pointerDown(viewport, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 160, clientY: 135 });
    fireEvent.pointerUp(viewport, { pointerId: 1, clientX: 160, clientY: 135 });
    expect(panLayer).toHaveAttribute("data-pan-x", "60");
    expect(panLayer).toHaveAttribute("data-pan-y", "35");

    fireEvent.keyDown(viewport, { key: "+" });
    expect(screen.getByTestId("elevation-zoom")).toHaveTextContent("125%");
    fireEvent.keyDown(viewport, { key: "ArrowRight" });
    expect(panLayer).toHaveAttribute("data-pan-x", "36");

    fireEvent.click(screen.getByRole("button", { name: "Reset 2D view" }));
    expect(screen.getByTestId("elevation-zoom")).toHaveTextContent("100%");
    expect(panLayer).toHaveAttribute("data-pan-x", "0");
    expect(panLayer).toHaveAttribute("data-pan-y", "0");

    // Wheel zoom + double-click reset.
    fireEvent.wheel(viewport, { deltaY: -120, ctrlKey: true });
    expect(screen.getByTestId("elevation-zoom")).toHaveTextContent("125%");
    fireEvent.doubleClick(viewport);
    expect(screen.getByTestId("elevation-zoom")).toHaveTextContent("100%");
  });

  it("exports the active elevation as an SVG file", () => {
    const createUrl = vi.fn(() => "blob:mock-svg");
    const revokeUrl = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      value: createUrl,
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeUrl,
      configurable: true,
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(<PlanElevations2D document={doc} roof={roof} />);
    fireEvent.click(screen.getByRole("button", { name: "Export SVG" }));

    expect(createUrl).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const link = clickSpy.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe("Courtyard-House-front-elevation.svg");
    expect(revokeUrl).toHaveBeenCalledWith("blob:mock-svg");
  });

  it("shows empty-state guidance when the plan has no rooms", () => {
    const empty = emptyPreset("Empty", "NG");
    const emptyRoof = buildRoof({ rooms: [], roof: { style: "gable", pitchDeg: 25 } });
    render(<PlanElevations2D document={empty} roof={emptyRoof} />);
    expect(screen.getByText("Add a room to see it in 3D.")).toBeInTheDocument();
  });
});
