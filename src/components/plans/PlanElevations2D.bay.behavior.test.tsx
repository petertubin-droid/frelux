/**
 * A bay window on the elevation sheets, as a person sees it: facets, low
 * wall and roof face on, and the bay end on past the side of the house.
 */
import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import PlanElevations2D from "@/components/plans/PlanElevations2D";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { buildRoof } from "@/lib/plans/roof-model";

const withStyle = (style: string) =>
  ({
    ...emptyPreset("Bay house", "NG"),
    rooms: [
      {
        id: "living",
        name: "Living",
        spaceType: "living_room",
        x: 0,
        y: 0,
        w: 5,
        h: 4,
        ceilingM: 3,
        doors: 0,
        windows: 1,
        floor: 0,
        openings: [
          {
            id: "bay",
            category: "window",
            wall: "south",
            offsetMm: 1000,
            widthMm: 2100,
            heightMm: 1200,
            sillMm: 900,
            style,
            projectionMm: 600,
            count: 1,
          },
        ],
      },
    ],
    roof: { style: "gable", pitchDeg: 25 },
  }) as unknown as PresetDocument;

const show = (document: PresetDocument) =>
  render(
    <PlanElevations2D
      document={document}
      roof={buildRoof({ rooms: document.rooms, roof: document.roof! })}
    />,
  );

describe("bay windows on the elevations", () => {
  it("draws a bay face on with three facets, a low wall under each and its roof", () => {
    show(withStyle("bay"));
    const bay = screen.getByTestId("elevation-opening-living:bay");
    expect(bay).toHaveAttribute("data-bay-shape", "bay");
    expect(bay).toHaveAttribute("data-bay-facets", "3");
    expect(bay).toHaveAttribute("data-bay-projection", "0.600");
    expect(bay.querySelectorAll('[data-bay-part="glass"]')).toHaveLength(3);
    expect(bay.querySelectorAll('[data-bay-part="riser"]')).toHaveLength(3);
    expect(bay.querySelector('[data-bay-part="roof"]')).not.toBeNull();
    // The cheeks read narrower than the front and are shaded.
    const facings = Array.from(bay.querySelectorAll('[data-bay-part="facet"]')).map((f) =>
      Number(f.getAttribute("data-facing")),
    );
    expect(facings).toEqual([0.707, 1, 0.707]);
  });

  it("shows the bay end on beside the house on both side elevations", () => {
    show(withStyle("bay"));
    expect(screen.getAllByTestId("elevation-bay-profile-living:bay")).toHaveLength(2);
  });

  it("draws a bow in six facets under a curved roof", () => {
    show(withStyle("bow"));
    const bow = screen.getByTestId("elevation-opening-living:bay");
    expect(bow).toHaveAttribute("data-bay-shape", "bow");
    expect(bow.querySelectorAll('[data-bay-part="glass"]')).toHaveLength(6);
    expect(bow.querySelector('[data-bay-part="roof"]')!.getAttribute("d")).toMatch(/ Q /);
  });

  it("keeps a flat window flat", () => {
    show(withStyle("casement"));
    const flat = screen.getByTestId("elevation-opening-living:bay");
    expect(flat).not.toHaveAttribute("data-bay-shape");
    expect(screen.queryByTestId("elevation-bay-profile-living:bay")).toBeNull();
  });
});
