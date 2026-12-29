/**
 * The board rulers follow the board's viewport through a small store
 * (2026-12-29). Holding the viewport in Plan Studio's own state redrew the
 * whole studio a second time after every add, because adding a room re-fits
 * the board and the board reports its new view. These pin the store and the
 * ruler reading it, so a view change reaches the rulers on its own.
 */
import { describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import {
  createBoardViewportStore,
  rulerSpanForViewport,
  type BoardViewportInfo,
} from "@/lib/plans/board-grid-ruler";
import { StudioBoardRuler } from "./StudioChrome";

const viewport = (x: number, w: number): BoardViewportInfo => ({
  view: { x, y: 0, w, h: 10 },
  visibleRect: { x, y: -2, w, h: 12, scale: 30, offsetX: 0, offsetY: 0 },
  boardWidth: 600,
  boardHeight: 400,
  svgOffsetTop: 3,
  svgOffsetLeft: 5,
});

describe("board viewport store", () => {
  it("tells its listeners about a new view and keeps quiet about the same one", () => {
    const store = createBoardViewportStore();
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    expect(store.get()).toBeNull();
    store.set(viewport(0, 20));
    expect(heard).toHaveBeenCalledTimes(1);
    store.set(viewport(0, 20));
    expect(heard).toHaveBeenCalledTimes(1);
    store.set(viewport(4, 20));
    expect(heard).toHaveBeenCalledTimes(2);
    expect(store.get()?.visibleRect.x).toBe(4);
    stop();
    store.set(viewport(8, 20));
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("gives each ruler the span along its own axis, offset by the frame edge", () => {
    expect(rulerSpanForViewport(null, "horizontal", "m", 1)).toBeNull();
    expect(rulerSpanForViewport(viewport(2, 20), "horizontal", "m", 1)).toEqual(
      {
        visibleStartM: 2,
        visibleEndM: 22,
        pxSpan: 600,
        unit: "m",
        offsetPx: 6,
      },
    );
    expect(rulerSpanForViewport(viewport(2, 20), "vertical", "ft", 0)).toEqual({
      visibleStartM: -2,
      visibleEndM: 10,
      pxSpan: 400,
      unit: "ft",
      offsetPx: 3,
    });
    expect(
      rulerSpanForViewport(
        { ...viewport(0, 20), boardWidth: 0 },
        "horizontal",
        "m",
        1,
      ),
    ).toBeNull();
  });
});

describe("studio board ruler", () => {
  it("draws nothing calibrated until the board reports, then follows each new view", () => {
    const store = createBoardViewportStore();
    const { container } = render(
      <StudioBoardRuler
        store={store}
        orientation="horizontal"
        unit="m"
        edgePx={1}
      />,
    );
    const ruler = () =>
      container.querySelector<SVGElement>('[data-board-ruler="horizontal"]');
    expect(ruler()?.getAttribute("data-ruler-unit")).toBeFalsy();

    act(() => store.set(viewport(0, 20)));
    expect(ruler()?.getAttribute("data-ruler-unit")).toBe("m");
    expect(ruler()?.style.width).toBe("600px");
    expect(ruler()?.style.marginLeft).toBe("6px");
    const firstTicks = ruler()?.querySelectorAll("[data-world-m]").length;
    expect(firstTicks).toBeGreaterThan(0);

    act(() => store.set(viewport(100, 20)));
    const worlds = Array.from(
      ruler()?.querySelectorAll("[data-world-m]") ?? [],
    ).map((tick) => Number(tick.getAttribute("data-world-m")));
    expect(Math.min(...worlds)).toBeGreaterThanOrEqual(99);
  });
});
