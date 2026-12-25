/**
 * Outdoor spaces on the 2D board read as built (Plan Studio, 2026-12-25):
 * open sides dashed with no wall, posts where the 3D model stands them, a
 * balustrade round a balcony, a step in front of a porch.
 */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addRoom,
  emptyPreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";

function draw(doc: PresetDocument) {
  render(
    <PresetCanvas
      document={doc}
      selectedId={null}
      onSelect={() => {}}
      onMoveRoom={() => {}}
      onResizeRoom={() => {}}
      onMoveSegment={() => {}}
    />,
  );
}
const house = () =>
  addRoom(emptyPreset("Outdoor"), {
    id: "h",
    name: "Living Room",
    spaceType: "living_room",
    x: 0,
    y: 0,
    w: 6,
    h: 4,
  });
const marks = (type: string) =>
  document.querySelector(
    `[data-outdoor-marks="${type}"]`,
  ) as SVGGElement | null;

describe("outdoor spaces on the board", () => {
  it("draws a veranda's three open sides and its three posts", () => {
    draw(
      addRoom(house(), {
        id: "v",
        name: "Veranda",
        spaceType: "veranda",
        x: 0,
        y: 4,
        w: 6,
        h: 2,
      }),
    );
    const g = marks("veranda")!;
    expect(g).not.toBeNull();
    expect(g.querySelectorAll("line[stroke-dasharray]")).toHaveLength(3);
    expect(g.querySelectorAll("[data-outdoor-post]")).toHaveLength(3);
    expect(g.getAttribute("data-outdoor-rails")).toBe("0");
  });

  it("steps a porch down at its front and posts its free corners", () => {
    draw(
      addRoom(house(), {
        id: "p",
        name: "Porch",
        spaceType: "porch",
        x: 2,
        y: 4,
        w: 2,
        h: 1.5,
      }),
    );
    const g = marks("porch")!;
    expect(g.getAttribute("data-outdoor-step")).toBe("yes");
    const step = g.querySelector("[data-porch-step] rect")!;
    expect(Number(step.getAttribute("y"))).toBeCloseTo(5.5, 3);
    expect(Number(step.getAttribute("width"))).toBeCloseTo(2, 3);
    expect(g.querySelectorAll("[data-outdoor-post]")).toHaveLength(2);
  });

  it("rails a balcony and puts no posts on it", () => {
    draw(
      addRoom(house(), {
        id: "b",
        name: "Balcony",
        spaceType: "balcony",
        x: 0,
        y: 4,
        w: 6,
        h: 1.2,
      }),
    );
    const g = marks("balcony")!;
    expect(g.getAttribute("data-outdoor-rails")).toBe("3");
    expect(g.querySelectorAll("[data-outdoor-post]")).toHaveLength(0);
  });

  it("marks nothing on an ordinary room", () => {
    draw(house());
    expect(document.querySelector("[data-outdoor-marks]")).toBeNull();
  });
});
