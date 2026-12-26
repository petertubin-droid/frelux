/** A curved wall on the board is drawn as its true arc, and a straight one as a line. */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import { addRoom, emptyPreset } from "@/lib/plans/preset-document";
import { addWall } from "@/lib/plans/partition-walls";
import { reshapeWallSection } from "@/lib/plans/wall-shape";

function curvedDoc() {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 3 });
  doc = addWall(doc, { x: 0, y: 5 }, { x: 6, y: 5 });
  const result = reshapeWallSection(doc, {
    wallId: doc.partitions![0].id,
    fromMm: 1000,
    toMm: 5000,
    kind: "curve",
    depthMm: 1000,
  });
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function board(
  doc: ReturnType<typeof curvedDoc>["document"],
  selectedWallId?: string,
) {
  return render(
    <PresetCanvas
      document={doc}
      selectedId={null}
      onSelect={() => {}}
      onMoveRoom={() => {}}
      onResizeRoom={() => {}}
      onMoveSegment={() => {}}
      walls={doc.partitions ?? []}
      selectedWallId={selectedWallId}
    />,
  );
}

describe("curved walls on the board", () => {
  it("draws each curve piece as an SVG arc of radius 2.5 m and the straight ends as lines", () => {
    const { document: doc, group } = curvedDoc();
    const { container } = board(doc);
    const curvedIds = doc
      .partitions!.filter((p) => p.shape?.group === group)
      .map((p) => p.id);
    const arcs = container.querySelectorAll("path[data-wall-arc]");
    expect(arcs.length).toBe(curvedIds.length);
    for (const arc of Array.from(arcs)) {
      const d = arc.getAttribute("d")!;
      const radius = Number(d.split(" A ")[1].split(" ")[0]);
      expect(radius).toBeCloseTo(2.5, 2);
    }
    // The two straight ends stay lines.
    const straightRuns = container.querySelectorAll("line[data-wall-run]");
    expect(straightRuns.length).toBe(2);
  });

  it("a chosen curve piece is drawn in the selection colour", () => {
    const { document: doc, wallIds } = curvedDoc();
    const { container } = board(doc, wallIds[1]);
    const chosen = container.querySelector(
      `[data-wall-id="${wallIds[1]}"] path[data-wall-arc]`,
    )!;
    expect(chosen.getAttribute("stroke")).toBe("#0f766e");
  });
});
