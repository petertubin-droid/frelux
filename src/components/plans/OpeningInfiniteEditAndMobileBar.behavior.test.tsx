/**
 * Regression and behavioral tests for:
 * 1. Infinite repeated window/opening edit + move cycles without dropped
 *    pointer captures, wasted re-renders, stuck drags, or stuck live history.
 * 2. BoardSelectionBar docked outside the drawing board so it never collides
 *    with dragged rooms on mobile smartphones.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import { BoardSelectionBar } from "@/components/plans/studio/BoardSelectionBar";
import {
  addRoom,
  emptyPreset,
  updateOpening,
  type PresetDocument,
  type PresetOpening,
} from "@/lib/plans/preset-document";
import {
  createHistory,
  historyReducer,
  type StudioHistory,
} from "@/lib/plans/studio-history";

function sizeBoard() {
  const svg = document.querySelector('svg[role="group"]') as SVGSVGElement;
  svg.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: 600,
      height: 600,
      right: 600,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  const [vx, vy, vw, vh] = svg
    .getAttribute("viewBox")!
    .split(/\s+/)
    .map(Number);
  const scale = Math.max(vw / 600, vh / 600);
  const offsetX = (600 - vw / scale) / 2;
  const offsetY = (600 - vh / scale) / 2;
  return {
    svg,
    client: (x: number, y: number) => ({
      clientX: offsetX + (x - vx) / scale,
      clientY: offsetY + (y - vy) / scale,
    }),
  };
}

function makeRoomWithWindow(
  openingOverrides?: Partial<PresetOpening>,
): PresetDocument {
  let doc = emptyPreset("Window Stress");
  doc = addRoom(doc, {
    id: "room-1",
    name: "Living room",
    spaceType: "living_room",
    x: 0,
    y: 0,
    w: 6,
    h: 5,
    openings: [
      {
        id: "win-1",
        category: "window",
        wall: "north",
        widthMm: 1200,
        heightMm: 1200,
        count: 1,
        sillMm: 900,
        offsetMm: 1000,
        style: "casement",
        panes: 2,
        ...openingOverrides,
      },
    ],
  });
  return doc;
}

describe("updateOpening reference stability", () => {
  it("returns the exact same document reference on no-op patches", () => {
    const doc = makeRoomWithWindow();
    expect(updateOpening(doc, "room-1", "win-1", { offsetMm: 1000 })).toBe(doc);
    expect(
      updateOpening(doc, "room-1", "win-1", {
        widthMm: 1200,
        heightMm: 1200,
        sillMm: 900,
        style: "casement",
        panes: 2,
      }),
    ).toBe(doc);
    expect(updateOpening(doc, "room-1", "missing", { offsetMm: 500 })).toBe(
      doc,
    );
  });

  it("still updates when a field genuinely changes", () => {
    const doc = makeRoomWithWindow();
    const moved = updateOpening(doc, "room-1", "win-1", { offsetMm: 1500 });
    expect(moved).not.toBe(doc);
    expect(moved.rooms[0].openings?.[0].offsetMm).toBe(1500);
  });
});

describe("repeated opening edit and move lifecycle", () => {
  it("captures pointer events on the always-mounted SVG instead of child joinery", () => {
    const doc = makeRoomWithWindow();
    render(
      <PresetCanvas
        document={doc}
        selectedId="room-1"
        selectedOpeningId="win-1"
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
        onMoveOpening={() => {}}
      />,
    );
    const { svg, client } = sizeBoard();
    const svgCapture = vi.fn();
    (
      svg as unknown as { setPointerCapture: typeof svgCapture }
    ).setPointerCapture = svgCapture;
    const childLine = document.querySelector('[data-opening-id="win-1"] line')!;
    const childCapture = vi.fn();
    (
      childLine as unknown as { setPointerCapture: typeof childCapture }
    ).setPointerCapture = childCapture;

    const p = client(1.6, 0);
    fireEvent.pointerDown(childLine, { ...p, pointerId: 7 });

    expect(svgCapture).toHaveBeenCalledWith(7);
    expect(childCapture).not.toHaveBeenCalled();
  });

  it("deduplicates redundant sub-grid pointermove events during a window drag", () => {
    const doc = makeRoomWithWindow();
    const onMoveOpening = vi.fn();
    render(
      <PresetCanvas
        document={doc}
        selectedId="room-1"
        selectedOpeningId="win-1"
        magnet={false}
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
        onMoveOpening={onMoveOpening}
      />,
    );
    const { svg, client } = sizeBoard();
    const win = document.querySelector('[data-opening-id="win-1"]')!;
    const start = client(1.6, 0);
    fireEvent.pointerDown(win, { ...start, pointerId: 3 });

    // Twenty tiny movements that all snap to the same 50 mm grid step (1.20 m).
    const sameStep = client(1.8, 0);
    for (let i = 0; i < 20; i++) {
      fireEvent.pointerMove(svg, {
        clientX: sameStep.clientX + (i % 2) * 0.01,
        clientY: sameStep.clientY,
        pointerId: 3,
      });
    }
    fireEvent.pointerUp(svg, { ...sameStep, pointerId: 3 });

    expect(onMoveOpening).toHaveBeenCalledTimes(1);
    expect(onMoveOpening).toHaveBeenCalledWith("room-1", "win-1", 1200);
  });

  it("survives 40 consecutive window edit + drag + release cycles with balanced history", () => {
    const styles: NonNullable<PresetOpening["style"]>[] = [
      "casement",
      "sliding",
      "fixed",
    ];
    let latestHistory: StudioHistory<PresetDocument> =
      createHistory(makeRoomWithWindow());
    let dragStarts = 0;
    let dragEnds = 0;

    function Harness() {
      const [history, setHistory] = useState(latestHistory);
      const apply = (
        action: Parameters<typeof historyReducer<PresetDocument>>[1],
      ) => {
        setHistory((prev) => {
          const next = historyReducer(prev, action);
          latestHistory = next;
          return next;
        });
      };
      return (
        <div>
          <button
            type="button"
            onClick={() => {
              const current = history.present.rooms[0].openings![0];
              const idx = styles.indexOf(current.style ?? "casement");
              const nextStyle = styles[(idx + 1) % styles.length];
              apply({
                type: "commit",
                label: "edit window",
                value: (doc) =>
                  updateOpening(doc, "room-1", "win-1", {
                    style: nextStyle,
                    widthMm: nextStyle === "sliding" ? 1500 : 1200,
                    panes: nextStyle === "fixed" ? 1 : 2,
                  }),
              });
            }}
          >
            Cycle window
          </button>
          <PresetCanvas
            document={history.present}
            selectedId="room-1"
            selectedOpeningId="win-1"
            magnet={false}
            onSelect={() => {}}
            onMoveRoom={() => {}}
            onResizeRoom={() => {}}
            onMoveSegment={() => {}}
            onDragStart={() => {
              dragStarts++;
              apply({ type: "beginLive" });
            }}
            onDragEnd={() => {
              dragEnds++;
              apply({ type: "endLive", label: "slide window" });
            }}
            onDragCancel={() => {
              apply({ type: "cancelLive" });
            }}
            onMoveOpening={(roomId, openingId, offsetMm) =>
              apply({
                type: "live",
                value: (doc) =>
                  updateOpening(doc, roomId, openingId, { offsetMm }),
              })
            }
            onMoveOpeningToWall={(roomId, openingId, place) =>
              apply({
                type: "live",
                value: (doc) => updateOpening(doc, roomId, openingId, place),
              })
            }
          />
        </div>
      );
    }

    render(<Harness />);
    const { svg, client } = sizeBoard();
    const cycleBtn = screen.getByRole("button", { name: "Cycle window" });

    for (let cycle = 0; cycle < 40; cycle++) {
      // Edit window style/panes/width (replaces child SVG joinery nodes).
      fireEvent.click(cycleBtn);

      const opening = latestHistory.present.rooms[0].openings![0];
      const winEl = document.querySelector('[data-opening-id="win-1"]')!;
      const startX = opening.offsetMm / 1000 + opening.widthMm / 2000;
      const startPt = client(startX, 0);
      const targetOffsetM = 0.5 + (cycle % 5) * 0.5;
      const endPt = client(targetOffsetM + opening.widthMm / 2000, 0);

      fireEvent.pointerDown(winEl, { ...startPt, pointerId: 10 + cycle });
      fireEvent.pointerMove(svg, { ...endPt, pointerId: 10 + cycle });
      fireEvent.pointerUp(svg, { ...endPt, pointerId: 10 + cycle });

      expect(latestHistory.live).toBe(false);
    }

    expect(dragStarts).toBe(40);
    expect(dragEnds).toBe(40);
    expect(latestHistory.live).toBe(false);
    const finalOpening = latestHistory.present.rooms[0].openings![0];
    expect(finalOpening.offsetMm).toBe(2500);
  });

  it("ends a stuck drag cleanly on window blur, missing opening, and ignores unrelated lostpointercapture", () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();
    const doc = makeRoomWithWindow();
    const { rerender } = render(
      <PresetCanvas
        document={doc}
        selectedId="room-1"
        selectedOpeningId="win-1"
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onMoveOpening={() => {}}
      />,
    );
    const { svg, client } = sizeBoard();
    const win = document.querySelector('[data-opening-id="win-1"]')!;

    // 1. Secondary pointer losing capture does NOT kill active pointer 5.
    fireEvent.pointerDown(win, { ...client(1.6, 0), pointerId: 5 });
    fireEvent.lostPointerCapture(svg, { pointerId: 99 });
    expect(onDragEnd).not.toHaveBeenCalled();

    // 2. Window blur ends the active drag so future edits never freeze.
    fireEvent.blur(window);
    expect(onDragEnd).toHaveBeenCalledTimes(1);

    // 3. Removing the opening mid-drag ends the drag cleanly on next pointermove.
    fireEvent.pointerDown(win, { ...client(1.6, 0), pointerId: 6 });
    const withoutWindow: PresetDocument = {
      ...doc,
      rooms: [{ ...doc.rooms[0], openings: [] }],
    };
    rerender(
      <PresetCanvas
        document={withoutWindow}
        selectedId="room-1"
        selectedOpeningId={null}
        onSelect={() => {}}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onMoveOpening={() => {}}
      />,
    );
    fireEvent.pointerMove(svg, { ...client(2.0, 0), pointerId: 6 });
    expect(onDragEnd).toHaveBeenCalledTimes(2);
  });
});

describe("BoardSelectionBar non-overlapping mobile layout", () => {
  it("uses static docked styling instead of floating over the drawing surface", () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const onClear = vi.fn();
    render(
      <BoardSelectionBar
        selection={{
          kind: "opening",
          title: "Window",
          where: "Living room",
          lengthM: 1.2,
          group: "rooms",
          deletable: true,
        }}
        length="1.20 m"
        onEdit={onEdit}
        onDelete={onDelete}
        onClear={onClear}
      />,
    );
    const region = screen.getByRole("region", { name: /Window, Living room/i });
    expect(region.className).not.toContain("absolute");
    expect(region.className).not.toContain("-translate-x-1/2");
    expect(region.className).toContain("overflow-x-auto");

    fireEvent.click(within(region).getByRole("button", { name: /Edit/i }));
    fireEvent.click(within(region).getByRole("button", { name: /Delete/i }));
    fireEvent.click(
      within(region).getByRole("button", { name: /Clear the choice/i }),
    );
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
