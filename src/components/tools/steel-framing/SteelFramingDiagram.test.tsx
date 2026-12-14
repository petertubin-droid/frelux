/**
 * The drawing beside the schedule (2026-12-14).
 *
 * The wall diagram is only useful if it agrees with the takeoff, so these tests
 * check it against the engine's own layout rules: the same stud count, the same
 * positions removed inside an opening, and the same king, jack and header
 * members the schedule counts. They also read the numbers in the units the
 * market draws in.
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import SteelFramingDiagram from "./SteelFramingDiagram";
import {
  commonStudsForRun,
  studsDisplacedByOpening,
  type WallInput,
} from "@/lib/engineering/steel-framing";

const wall = (patch: Partial<WallInput> = {}): WallInput => ({
  name: "Front wall",
  lengthMm: 12000,
  heightMm: 2700,
  role: "loadbearing",
  quantity: 1,
  openings: [],
  ...patch,
});

const draw = (w: WallInput, units: "metric" | "imperial" = "metric") =>
  render(
    <SteelFramingDiagram
      wall={w}
      studSpacingMm={600}
      headerType="box"
      units={units}
    />,
  );

const count = (role: string) =>
  document.querySelectorAll(`[data-member="${role}"]`).length;

describe("the wall diagram", () => {
  it("draws exactly the studs the layout rule counts", () => {
    draw(wall());
    expect(commonStudsForRun(12000, 600)).toBe(21);
    expect(count("common_stud")).toBe(21);
    expect(screen.getByTestId("steel-framing-diagram").dataset.studs).toBe(
      "21",
    );
  });

  it("keeps the stud positions the engine keeps", () => {
    // A run that is not a whole number of centres still ends on its far end,
    // and the drawing shows the count the layout rule gives for each spacing.
    for (const [length, spacing] of [
      [12000, 600],
      [3600, 400],
      [5000, 450],
      [2500, 610],
    ]) {
      const { unmount } = render(
        <SteelFramingDiagram
          wall={wall({ lengthMm: length })}
          studSpacingMm={spacing}
          headerType="box"
          units="metric"
        />,
      );
      expect(
        Number(screen.getByTestId("steel-framing-diagram").dataset.studs),
        `${length} mm at ${spacing} mm`,
      ).toBe(commonStudsForRun(length, spacing));
      unmount();
    }
  });

  it("replaces the positions inside an opening with its framing", () => {
    const opening = { widthMm: 1800, heightMm: 1200, sillMm: 900, count: 1 };
    const w = wall({ openings: [opening] });
    draw(w);

    // The layout rule puts a stud at each end and at each centre; the drawing
    // must show those, less exactly the ones the centred opening replaces, and
    // the schedule must count the same thing.
    const centres = commonStudsForRun(12000, 600);
    const displaced = studsDisplacedByOpening(1800, 600, 12000);
    expect(displaced).toBe(3);
    expect(count("common_stud")).toBe(centres - displaced);
    expect(count("king_stud")).toBe(2);

    // King studs either side, jack studs inside on a load-bearing wall, a box
    // header over the opening and a sill track under it.
    expect(count("king_stud")).toBe(2);
    expect(count("jack_stud")).toBe(2);
    expect(count("header")).toBe(1);
    expect(count("sill_track")).toBe(1);
  });

  it("draws a door at floor level with no sill", () => {
    draw(
      wall({
        openings: [{ widthMm: 900, heightMm: 2100, sillMm: 0, count: 1 }],
      }),
    );
    expect(count("clear_opening")).toBe(1);
    expect(count("sill_track")).toBe(0);
    expect(screen.getByTestId("steel-framing-diagram").dataset.openings).toBe(
      "1",
    );
  });

  it("gives a partition no jack studs, because nothing bears on its head", () => {
    draw(
      wall({
        role: "partition",
        openings: [{ widthMm: 900, heightMm: 2100, sillMm: 0, count: 1 }],
      }),
    );
    expect(count("king_stud")).toBe(2);
    expect(count("jack_stud")).toBe(0);
  });

  it("reads in the market's own units", () => {
    draw(wall({ lengthMm: 12192, heightMm: 2743 }), "imperial");
    const label = screen
      .getByTestId("steel-framing-diagram")
      .getAttribute("aria-label")!;
    expect(label).toContain("40′-0″");
    expect(label).toContain("9′-0″");
    expect(
      screen.getByText(/Feet and inches are the drawing's units/),
    ).toBeTruthy();
  });

  it("says what the picture contains, for a screen reader", () => {
    draw(
      wall({
        openings: [{ widthMm: 1800, heightMm: 1200, sillMm: 900, count: 1 }],
      }),
    );
    const label = screen
      .getByTestId("steel-framing-diagram")
      .getAttribute("aria-label")!;
    expect(label).toContain("Front wall");
    expect(label).toContain("12.00 m long");
    expect(label).toContain("2.70 m high");
    expect(label).toContain("600 mm centres");
    expect(label).toContain("1.80 m by 1.20 m opening");
    expect(label).toContain("sill is 900 mm above the floor");
    expect(label).toContain("box header");
  });
});
