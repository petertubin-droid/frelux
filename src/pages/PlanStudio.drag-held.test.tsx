/**
 * Plan Studio drag cost (2026-12-25). Every pointer step of a room drag
 * re-rendered the whole "Rooms & openings" inspector, which on a phone sits
 * below the board, out of sight. It is now held during the drag and brought
 * up to date on the studio's periodic readout tick and on release, while the
 * board itself follows every step.
 */
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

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

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );


const left = () => screen.getByLabelText(/^Left \(/) as HTMLInputElement;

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

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("the room inspector during a drag", () => {
  it("is held between readout ticks, catches up on the tick, and is exact on release", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    const before = Number(left().value);
    const { svg, client } = sizeBoard();
    const body = document.querySelector("[data-room-id] > rect") as Element;
    const roomEl = body.parentElement!;
    const x = Number(body.getAttribute("x")) + 0.5;
    const y = Number(body.getAttribute("y")) + 0.5;
    fireEvent.pointerDown(body, { ...client(x, y), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...client(x + 0.5, y), pointerId: 1 });
    // The step that starts the drag still shows; after it the drag is held.
    const atStart = Number(left().value);
    fireEvent.pointerMove(svg, { ...client(x + 0.75, y), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...client(x + 1, y), pointerId: 1 });
    // The board follows the finger at once...
    const moved = document.querySelector(
      `[data-room-id="${roomEl.getAttribute("data-room-id")}"] > rect`,
    )!;
    expect(Number(moved.getAttribute("x"))).toBeCloseTo(before + 1, 1);
    // ...the inspector out of sight does not redraw on every step...
    expect(Number(left().value)).toBe(atStart);
    // ...but catches up on the readout tick, mid-drag...
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(Number(left().value)).toBeCloseTo(before + 1, 1);
    fireEvent.pointerMove(svg, { ...client(x + 1.5, y), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    // ...and is exact the moment the finger lifts.
    expect(Number(left().value)).toBeCloseTo(before + 1.5, 1);
  });
});
