/**
 * The roof card's indicative timber sizes, driven the way a visitor drives
 * them: the load box writes to the drawing with the other settings intact,
 * the sizes and their prices follow the load and the covering, and the card
 * always says an engineer must confirm the sizes.
 */
import { describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

vi.mock("@/lib/plans/roof-rates", () => ({
  resolveRoofTakeoffRates: async () => ({
    rates: { "timber:50x100": 1200 },
    missing: [],
    borrowed: [],
  }),
}));

const { default: RoofStudioPanel } = await import("./RoofStudioPanel");
import type { PresetDocument, PresetRoom } from "@/lib/plans/preset-document";

const room = (w: number, h: number): PresetRoom =>
  ({
    id: "a",
    name: "a",
    spaceType: "bedroom",
    x: 0,
    y: 0,
    w,
    h,
    ceilingM: 3,
    doors: 1,
    windows: 1,
    floor: 0,
  }) as PresetRoom;

const drawing = (
  roof: PresetDocument["roof"],
  w = 12,
  h = 10,
): PresetDocument =>
  ({
    id: "plan-1",
    name: "Sized",
    marketCode: "NG",
    rooms: [room(w, h)],
    walls: [],
    roof,
  }) as unknown as PresetDocument;

const tile = {
  style: "gable" as const,
  pitchDeg: 30,
  overhangMm: 600,
  material: "concrete-tile",
};

const sizeOf = (member: string) =>
  screen.getByTestId(`roof-size-${member}`).textContent ?? "";

describe("indicative timber sizes on the roof card", () => {
  it("lists each member's size and says an engineer must confirm them", () => {
    render(
      <RoofStudioPanel
        document={drawing(tile)}
        marketCode="NG"
        onRoofChange={vi.fn()}
      />,
    );
    const box = screen.getByTestId("roof-sizes");
    expect(
      within(box).getByText(/engineer must confirm the sizes/),
    ).toBeInTheDocument();
    expect(sizeOf("rafters")).toMatch(/50 × 150 mm/);
    expect(sizeOf("rafters")).toMatch(/m span/);
    expect(sizeOf("tie-beams")).toMatch(/50 × 200 mm/);
    expect(sizeOf("wall-plate")).toMatch(/50 × 100 mm · by rule/);
  });

  it("shows the default load and writes a new one with the other settings intact", () => {
    const onRoofChange = vi.fn();
    render(
      <RoofStudioPanel
        document={drawing(tile)}
        marketCode="NG"
        onRoofChange={onRoofChange}
      />,
    );
    const load = screen.getByLabelText("Roof load") as HTMLInputElement;
    expect(load.value).toBe("0.75");
    fireEvent.change(load, { target: { value: "2.5" } });
    expect(onRoofChange).toHaveBeenLastCalledWith({
      style: "gable",
      pitchDeg: 30,
      overhangMm: 600,
      material: "concrete-tile",
      loadKnM2: 2.5,
    });
  });

  it("ignores a cleared load box rather than writing zero", () => {
    const onRoofChange = vi.fn();
    render(
      <RoofStudioPanel
        document={drawing(tile)}
        marketCode="NG"
        onRoofChange={onRoofChange}
      />,
    );
    fireEvent.change(screen.getByLabelText("Roof load"), {
      target: { value: "" },
    });
    expect(onRoofChange).not.toHaveBeenCalled();
  });

  it("a snow load saved with the drawing deepens the rafters and raises their price", async () => {
    const { rerender } = render(
      <RoofStudioPanel
        document={drawing(tile)}
        marketCode="NG"
        onRoofChange={vi.fn()}
      />,
    );
    const amount = () =>
      screen.getByTestId("roof-line-rafters").querySelectorAll("td")[2]
        .textContent;
    // Wait for the price book so the amount is priced.
    await waitFor(() => expect(amount()).toMatch(/\d/));
    const before = amount();
    rerender(
      <RoofStudioPanel
        document={drawing({ ...tile, loadKnM2: 2.5 })}
        marketCode="NG"
        onRoofChange={vi.fn()}
      />,
    );
    expect(sizeOf("rafters")).toMatch(/50 × 200 mm/);
    expect(amount()).not.toBe(before);
    expect(screen.getByTestId("roof-line-rafters").textContent).toMatch(
      /indicative size/,
    );
  });

  it("flags a member no sawn section can carry", () => {
    render(
      <RoofStudioPanel
        document={drawing(
          {
            style: "hip",
            pitchDeg: 22,
            overhangMm: 600,
            material: "concrete-tile",
            loadKnM2: 6,
          },
          16,
          14,
        )}
        marketCode="NG"
        onRoofChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId("roof-sizes").textContent).toMatch(
      /needs an engineer-designed member/,
    );
  });
});
