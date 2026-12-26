/**
 * The panels a visitor uses to reshape a wall and to place a door or window
 * on a tapped point, driven as a visitor drives them, with the drawing kept in
 * real state so every figure is the one the studio would save.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { WallInspector } from "./WallInspector";
import { OpeningPlacer } from "./OpeningPlacer";
import {
  shapeDraftWithPoint,
  startShapeDraft,
  type WallShapeDraft,
} from "./WallShapeTool";
import { addWall, wallLengthMm } from "@/lib/plans/partition-walls";
import { addRoom, emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { pickWallPoint } from "@/lib/plans/wall-pick";

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 3 });
  doc = { ...doc, rooms: [{ ...doc.rooms[0], doors: 0, windows: 0, openings: [] }] };
  return addWall(doc, { x: 0, y: 5 }, { x: 6, y: 5 });
}

let latest: PresetDocument = seed();
function Studio() {
  const [doc, setDoc] = useState(seed);
  const [selected, setSelected] = useState<string | null>("wall-1");
  const [draft, setDraft] = useState<WallShapeDraft | null>(null);
  latest = doc;
  return (
    <>
      <WallInspector
        document={doc}
        floor={0}
        selectedWallId={selected}
        onSelectWall={setSelected}
        commit={(next) => setDoc((current) => next(current))}
        shapeDraft={draft}
        onShapeDraftChange={setDraft}
      />
      <button
        type="button"
        onClick={() => setDraft((d) => (d ? shapeDraftWithPoint(d, 1000) : d))}
      >
        board tap at 1 m
      </button>
      <button
        type="button"
        onClick={() => setDraft((d) => (d ? shapeDraftWithPoint(d, 3000) : d))}
      >
        board tap at 3 m
      </button>
      <output data-testid="picking">{String(draft?.picking ?? "none")}</output>
    </>
  );
}
const totalLength = () =>
  (latest.partitions ?? []).reduce((sum, wall) => sum + wallLengthMm(wall), 0);

describe("reshaping a stretch of a wall", () => {
  it("A then B picked on the board, shifted 600 mm, applied, then straightened", () => {
    render(<Studio />);
    fireEvent.click(screen.getByRole("button", { name: "Shift a stretch of this wall" }));
    expect(screen.getByTestId("picking").textContent).toBe("true");
    expect(screen.getByText(/where the stretch starts \(A\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "board tap at 1 m" }));
    expect(screen.getByText(/where it ends \(B\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "board tap at 3 m" }));
    // B ends the picking, so the board moves things again.
    expect(screen.getByTestId("picking").textContent).toBe("false");
    // 2 m stretch, 5 pieces, 6 m + two 0.6 m returns = 7.2 m.
    expect(screen.getByText(/stretch ·/).textContent).toMatch(/2\.00 m stretch · 5 wall pieces · wall length 6\.00 m → 7\.20 m/);
    fireEvent.click(screen.getByRole("button", { name: "Apply shift" }));
    expect(latest.partitions).toHaveLength(5);
    expect(totalLength()).toBe(7200);
    expect(screen.getByText(/Part of a shift \(3 pieces\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Straighten" }));
    expect(latest.partitions).toHaveLength(1);
    expect(totalLength()).toBe(6000);
  });

  it("typed points and depth, the side switched, and a curve too deep refused", () => {
    render(<Studio />);
    fireEvent.click(screen.getByRole("button", { name: "Curve a stretch of this wall" }));
    const a = screen.getByLabelText("Stretch starts at");
    fireEvent.change(a, { target: { value: "1" } });
    fireEvent.blur(a);
    const b = screen.getByLabelText("Stretch ends at");
    fireEvent.change(b, { target: { value: "3" } });
    fireEvent.blur(b);
    const depth = screen.getByLabelText("Depth at the middle");
    fireEvent.change(depth, { target: { value: "1500" } });
    fireEvent.blur(depth);
    // A 2 m span bows at most 1 m (a half circle).
    expect(screen.getByRole("alert").textContent).toMatch(/at most 1000 mm deep/);
    expect((screen.getByRole("button", { name: "Apply curve" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "0.90 m" }));
    expect(screen.queryByRole("alert")).toBeNull();
    const side = screen.getByRole("button", { name: /^Push / });
    const before = side.textContent;
    fireEvent.click(side);
    expect(screen.getByRole("button", { name: /^Push / }).textContent).not.toBe(before);
    fireEvent.click(screen.getByRole("button", { name: "Apply curve" }));
    expect((latest.partitions ?? []).length).toBeGreaterThan(5);
    fireEvent.click(screen.getByRole("button", { name: "Straighten" }));
    expect(latest.partitions).toHaveLength(1);
  });

  it("cancel leaves the wall alone", () => {
    render(<Studio />);
    fireEvent.click(screen.getByRole("button", { name: "Bend a stretch of this wall" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(latest.partitions).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Bend a stretch of this wall" })).toBeTruthy();
  });

  it("a new draft starts with both points still to pick", () => {
    expect(startShapeDraft("wall-1", "bend")).toEqual({
      wallId: "wall-1",
      kind: "bend",
      fromMm: null,
      toMm: null,
      depthMm: 900,
      picking: true,
    });
  });
});

describe("placing a door or window on a tapped point", () => {
  const opts = (doc: PresetDocument) => ({
    mode: "opening" as const,
    rooms: doc.rooms,
    walls: doc.partitions ?? [],
    toleranceM: 0.3,
  });

  it("names the point, takes a sliding door, and widens it to a size that slides", () => {
    const doc = seed();
    const pick = pickWallPoint({ x: 2.03, y: 0 }, opts(doc))!;
    const onPlace = vi.fn();
    render(
      <OpeningPlacer pick={pick} document={doc} marketCode="NG" onPlace={onPlace} onCancel={() => {}} />,
    );
    expect(screen.getByText(/Living, north wall · 2\.05 m from the west/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Door" }));
    fireEvent.change(screen.getByLabelText("Door type"), { target: { value: "sliding" } });
    expect(screen.getByRole("button", { name: "1800 mm", pressed: true })).toBeTruthy();
    // A 900 mm slider is too narrow to offer.
    expect(within(screen.getByRole("group", { name: "Common widths" })).queryByRole("button", { name: "900 mm" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Place door here" }));
    expect(onPlace).toHaveBeenCalledTimes(1);
    const [result] = onPlace.mock.calls[0];
    const opening = result.document.rooms[0].openings.find((o: { id: string }) => o.id === result.openingId);
    // Centred on 2050: 2050 − 900 = 1150.
    expect(opening).toMatchObject({ category: "internal_door", style: "sliding", widthMm: 1800, heightMm: 2100, wall: "north", offsetMm: 1150 });
  });

  it("a window wider than the wall is refused with the reason, and nothing placed", () => {
    const doc = seed();
    const pick = pickWallPoint({ x: 4.05, y: 1.5 }, opts(doc))!;
    const onPlace = vi.fn();
    render(<OpeningPlacer pick={pick} document={doc} marketCode="NG" onPlace={onPlace} onCancel={() => {}} />);
    const width = screen.getByLabelText("Opening width");
    fireEvent.change(width, { target: { value: "3000" } });
    fireEvent.blur(width);
    fireEvent.change(screen.getByLabelText("Sill height"), { target: { value: "2000" } });
    fireEvent.blur(screen.getByLabelText("Sill height"));
    fireEvent.click(screen.getByRole("button", { name: "Place window here" }));
    expect(onPlace).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/3 m storey/);
  });

  it("a hand-drawn wall offers window and door, and the window keeps its sill", () => {
    const doc = seed();
    const pick = pickWallPoint({ x: 3, y: 5.1 }, opts(doc))!;
    const onPlace = vi.fn();
    render(<OpeningPlacer pick={pick} document={doc} marketCode="NG" onPlace={onPlace} onCancel={() => {}} />);
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Window", "Door"]);
    fireEvent.change(screen.getByLabelText("Window type"), { target: { value: "louvre" } });
    fireEvent.click(screen.getByRole("button", { name: "Place window here" }));
    const [result] = onPlace.mock.calls[0];
    expect(result.document.partitions[0].openings[0]).toMatchObject({
      category: "window",
      style: "louvre",
      widthMm: 1200,
      sillMm: 900,
      offsetMm: 2400,
      label: "Louvre window",
    });
  });
});
