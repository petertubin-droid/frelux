import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { PresetCanvas } from "./PresetCanvas";
import { BoardRuler } from "./studio/StudioChrome";
import PlanStudio from "@/pages/PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import type { BoardViewportInfo } from "@/lib/plans/board-grid-ruler";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  }),
}));

const parseViewBox = (svg: Element) => {
  const [x, y, w, h] = (svg.getAttribute("viewBox") ?? "")
    .trim()
    .split(/\s+/)
    .map(Number);
  return { x, y, w, h };
};

const makeDoc = (rooms: PresetDocument["rooms"]): PresetDocument => ({
  ...emptyPreset("Pinning test"),
  id: "test-pinning",
  rooms,
  partitions: [],
  furniture: [],
});

/** The handlers the board needs that these tests do not exercise. */
const noop = () => {};
const boardHandlers = {
  onMoveRoom: noop,
  onResizeRoom: noop,
  onMoveSegment: noop,
};

let resizeCallbacks: Array<() => void> = [];
let mockRect = { left: 0, top: 0, width: 800, height: 600 };

const OriginalResizeObserver = globalThis.ResizeObserver;
const OriginalGetBoundingClientRect = Element.prototype.getBoundingClientRect;

beforeEach(() => {
  resizeCallbacks = [];
  mockRect = { left: 0, top: 0, width: 800, height: 600 };
  globalThis.ResizeObserver = class MockResizeObserver {
    private cb: () => void;
    constructor(cb: ResizeObserverCallback) {
      this.cb = () => cb([], this as unknown as ResizeObserver);
      resizeCallbacks.push(this.cb);
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;

  Element.prototype.getBoundingClientRect = function () {
    if (
      this.tagName.toLowerCase() === "svg" &&
      this.hasAttribute("data-zoom")
    ) {
      return {
        ...mockRect,
        right: mockRect.left + mockRect.width,
        bottom: mockRect.top + mockRect.height,
        x: mockRect.left,
        y: mockRect.top,
        toJSON: () => ({}),
      } as DOMRect;
    }
    return OriginalGetBoundingClientRect.call(this);
  };
  window.localStorage.clear();
});

afterEach(() => {
  globalThis.ResizeObserver = OriginalResizeObserver;
  Element.prototype.getBoundingClientRect = OriginalGetBoundingClientRect;
});

describe("PresetCanvas auto pinning and full-board graph", () => {
  it("keeps a room moved far down (y = 10..13) pinned inside the board viewBox", () => {
    const doc = makeDoc([
      {
        id: "r1",
        name: "South room",
        spaceType: "bedroom",
        ceilingM: 3,
        doors: 0,
        windows: 0,
        x: 8,
        y: 10,
        w: 4,
        h: 3,
      },
    ]);
    render(
      <PresetCanvas
        document={doc}
        selectedId={null}
        onSelect={() => {}}
        {...boardHandlers}
      />,
    );
    const svg = document.querySelector("svg[data-zoom]")!;
    const box = parseViewBox(svg);
    expect(svg.getAttribute("preserveAspectRatio")).toBe("xMidYMid meet");
    // Room bounds [8..12] x [10..13] stay strictly inside viewBox with margin
    expect(box.x).toBeLessThanOrEqual(8 - 2.4 + 0.01);
    expect(box.x + box.w).toBeGreaterThanOrEqual(12 + 2.4 - 0.01);
    expect(box.y).toBeLessThanOrEqual(10 - 2.4 + 0.01);
    expect(box.y + box.h).toBeGreaterThanOrEqual(13 + 2.4 - 0.01);

    // Overall dimension lines follow the room instead of staying stranded at (0,0)
    const lines = Array.from(svg.querySelectorAll("line"));
    const hasTopDimAtRoom = lines.some(
      (line) =>
        Number(line.getAttribute("x1")) === 8 &&
        Number(line.getAttribute("x2")) === 12 &&
        Math.abs(Number(line.getAttribute("y1")) - (10 - 1.1)) < 0.05,
    );
    expect(hasTopDimAtRoom).toBe(true);
  });

  it("extends the graph grid across the full white SVG sheet on wide and tall rescales", () => {
    const doc = makeDoc([
      {
        id: "r1",
        name: "Living",
        spaceType: "living_room",
        ceilingM: 3,
        doors: 0,
        windows: 0,
        x: 0,
        y: 0,
        w: 4,
        h: 4,
      },
    ]);
    const viewports: BoardViewportInfo[] = [];
    render(
      <PresetCanvas
        document={doc}
        selectedId={null}
        onSelect={() => {}}
        {...boardHandlers}
        onViewportChange={(vp) => viewports.push(vp)}
      />,
    );

    const svg = document.querySelector("svg[data-zoom]")!;
    const graphRect = () => svg.querySelector('rect[data-board-graph="full"]')!;

    // Wide short board (1200 x 320): graph expands left & right beyond viewBox
    mockRect = { left: 0, top: 0, width: 1200, height: 320 };
    act(() => {
      for (const cb of resizeCallbacks) cb();
    });
    const wideBox = parseViewBox(svg);
    const wideLast = viewports[viewports.length - 1];
    expect(wideLast.boardWidth).toBe(1200);
    expect(wideLast.boardHeight).toBe(320);
    expect(Number(graphRect().getAttribute("x"))).toBeLessThan(wideBox.x);
    expect(
      Number(graphRect().getAttribute("x")) +
        Number(graphRect().getAttribute("width")),
    ).toBeGreaterThan(wideBox.x + wideBox.w);

    // Tall narrow board (360 x 800): graph expands top & bottom beyond viewBox
    mockRect = { left: 0, top: 0, width: 360, height: 800 };
    act(() => {
      for (const cb of resizeCallbacks) cb();
    });
    const tallBox = parseViewBox(svg);
    const tallLast = viewports[viewports.length - 1];
    expect(tallLast.boardWidth).toBe(360);
    expect(tallLast.boardHeight).toBe(800);
    expect(Number(graphRect().getAttribute("y"))).toBeLessThan(tallBox.y);
    expect(
      Number(graphRect().getAttribute("y")) +
        Number(graphRect().getAttribute("height")),
    ).toBeGreaterThan(tallBox.y + tallBox.h);
  });

  it("aligns the SVG graph pattern spacing with metric and imperial ruler units", () => {
    const doc = makeDoc([
      {
        id: "r1",
        name: "Hall",
        spaceType: "living_room",
        ceilingM: 3,
        doors: 0,
        windows: 0,
        x: 0,
        y: 0,
        w: 4,
        h: 4,
      },
    ]);
    const { rerender } = render(
      <PresetCanvas
        document={doc}
        selectedId={null}
        onSelect={() => {}}
        {...boardHandlers}
        rulerUnit="m"
      />,
    );
    const svg = document.querySelector("svg[data-zoom]")!;
    expect(
      Number(svg.querySelector("#preset-grid")?.getAttribute("width")),
    ).toBe(0.5);
    expect(
      Number(svg.querySelector("#preset-grid-major")?.getAttribute("width")),
    ).toBe(2);

    rerender(
      <PresetCanvas
        document={doc}
        selectedId={null}
        onSelect={() => {}}
        {...boardHandlers}
        rulerUnit="mm"
      />,
    );
    expect(
      Number(svg.querySelector("#preset-grid-major")?.getAttribute("width")),
    ).toBe(2);

    rerender(
      <PresetCanvas
        document={doc}
        selectedId={null}
        onSelect={() => {}}
        {...boardHandlers}
        rulerUnit="ft"
      />,
    );
    expect(
      Number(svg.querySelector("#preset-grid")?.getAttribute("width")),
    ).toBeCloseTo(0.3048, 3);
    expect(
      Number(svg.querySelector("#preset-grid-major")?.getAttribute("width")),
    ).toBeCloseTo(1.524, 3);
  });
});

describe("BoardRuler synced ticks and measurement labels", () => {
  it("numbers ticks according to m, cm, mm, and ft and aligns lines to pixel positions", () => {
    const { rerender } = render(
      <BoardRuler
        orientation="horizontal"
        viewport={{
          visibleStartM: 0,
          visibleEndM: 8,
          pxSpan: 800,
          unit: "m",
        }}
      />,
    );

    const ruler = () =>
      document.querySelector('[data-board-ruler="horizontal"]')!;
    expect(ruler().getAttribute("data-ruler-unit")).toBe("m");
    const labelsText = () =>
      Array.from(ruler().querySelectorAll("text")).map(
        (node) => node.textContent,
      );
    expect(labelsText()).toContain("2");
    expect(labelsText()).toContain("4");
    expect(labelsText()).toContain("6");

    // Check exact pixel alignment: world 4 m in [0..8] across 800 px = 400 px
    const fourTick = ruler().querySelector(`g[data-world-m="4"] line`)!;
    expect(Number(fourTick.getAttribute("x1"))).toBeCloseTo(400, 1);

    rerender(
      <BoardRuler
        orientation="horizontal"
        viewport={{
          visibleStartM: 0,
          visibleEndM: 8,
          pxSpan: 800,
          unit: "cm",
        }}
      />,
    );
    expect(labelsText()).toContain("200");
    expect(labelsText()).toContain("400");

    rerender(
      <BoardRuler
        orientation="vertical"
        viewport={{
          visibleStartM: 0,
          visibleEndM: 8,
          pxSpan: 800,
          unit: "mm",
        }}
      />,
    );
    const vRuler = document.querySelector('[data-board-ruler="vertical"]')!;
    const vLabels = Array.from(vRuler.querySelectorAll("text")).map(
      (node) => node.textContent,
    );
    expect(vLabels).toContain("2000");
    expect(vLabels).toContain("4000");
    const vFourLine = vRuler.querySelector(`g[data-world-m="4"] line`)!;
    expect(Number(vFourLine.getAttribute("y1"))).toBeCloseTo(400, 1);

    rerender(
      <BoardRuler
        orientation="horizontal"
        viewport={{
          visibleStartM: 0,
          visibleEndM: 8,
          pxSpan: 800,
          unit: "ft",
        }}
      />,
    );
    expect(ruler().getAttribute("data-ruler-unit")).toBe("ft");
    expect(labelsText().some((text) => text === "10" || text === "5")).toBe(
      true,
    );
  });
});

describe("PlanStudio ruler unit toggle integration", () => {
  it("cycles both rulers and the board grid between m, cm, mm, and ft", () => {
    Object.defineProperty(window, "innerWidth", {
      value: 1440,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 900,
      configurable: true,
      writable: true,
    });
    render(
      <MemoryRouter initialEntries={["/plan-studio"]}>
        <BuildingSizeProvider>
          <PlanStudio />
        </BuildingSizeProvider>
      </MemoryRouter>,
    );

    const toggle = screen.getByTestId("ruler-unit-toggle");
    const hRuler = () =>
      document.querySelector('[data-board-ruler="horizontal"]')!;
    const vRuler = () =>
      document.querySelector('[data-board-ruler="vertical"]')!;
    const boardSvg = () => document.querySelector("svg[data-zoom]")!;

    expect(toggle.textContent?.trim()).toBe("m");
    expect(hRuler().getAttribute("data-ruler-unit")).toBe("m");
    expect(vRuler().getAttribute("data-ruler-unit")).toBe("m");

    fireEvent.click(toggle);
    expect(toggle.textContent?.trim()).toBe("cm");
    expect(hRuler().getAttribute("data-ruler-unit")).toBe("cm");
    expect(vRuler().getAttribute("data-ruler-unit")).toBe("cm");

    fireEvent.click(toggle);
    expect(toggle.textContent?.trim()).toBe("mm");
    expect(hRuler().getAttribute("data-ruler-unit")).toBe("mm");
    expect(vRuler().getAttribute("data-ruler-unit")).toBe("mm");

    fireEvent.click(toggle);
    expect(toggle.textContent?.trim()).toBe("ft");
    expect(hRuler().getAttribute("data-ruler-unit")).toBe("ft");
    expect(vRuler().getAttribute("data-ruler-unit")).toBe("ft");
    expect(Number(boardSvg().getAttribute("data-grid-minor-step"))).toBeCloseTo(
      0.3048,
      3,
    );

    fireEvent.click(toggle);
    expect(toggle.textContent?.trim()).toBe("m");
  });
});
