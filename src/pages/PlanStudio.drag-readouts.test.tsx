/**
 * The readouts follow a drag (Plan Studio, 2026-12-24).
 *
 * The cost, plot and checks panels used to hold still for the whole of a drag
 * and only caught up once the pointer let go, so a room dragged onto another
 * room, or past a setback, said nothing until it was dropped. They now catch
 * up a few times a second while the drag runs (every 250 ms), and the board
 * between those ticks still follows the pointer on its own.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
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

const field = (label: RegExp | string) =>
  screen.getByLabelText(label) as HTMLInputElement;
const left = () => Number(field(/^Left \(/).value);
const width = () => Number(field(/^Width \(/).value);
const addRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
const select = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name: `Select ${name}` }));

/** The board's own box, as a browser would lay it out. */
function sizeBoard() {
  const svg = document.querySelector("svg[data-zoom]") as SVGSVGElement;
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
  return svg;
}

/** Where a plan coordinate lands on the board, from its own viewBox. */
function toClient(planX: number, planY: number) {
  const svg = document.querySelector("svg[data-zoom]") as SVGSVGElement;
  const [x, y, w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  const scale = Math.max(w / 600, h / 600);
  const offsetX = (600 - w / scale) / 2;
  const offsetY = (600 - h / scale) / 2;
  return {
    clientX: (planX - x) / scale + offsetX,
    clientY: (planY - y) / scale + offsetY,
  };
}

/** The last room drawn, which is the one a fresh pair of rooms leaves selected. */
const lastRoom = () =>
  Array.from(document.querySelectorAll("[data-room-id]")).slice(-1)[0];

const costPanel = () =>
  screen.getByRole("region", { name: "Live cost of the drawing" });
const blockCount = (): number => {
  const label = within(costPanel()).getByText("Blocks");
  return Number(
    (label.nextElementSibling?.textContent ?? "").replace(/[^\d]/g, ""),
  );
};

const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

const overlapWarnings = () =>
  screen.queryAllByText(/Room 1 and Room 2 overlap|Room 2 and Room 1 overlap/);

beforeEach(() => window.localStorage.clear());

describe("the readouts during a drag", () => {
  it("update the block count before the pointer lets go, within a tick", async () => {
    renderStudio();
    addRoom();
    addRoom();
    const before = blockCount();
    expect(before).toBeGreaterThan(0);

    const svg = sizeBoard();
    const moving = lastRoom().querySelector("rect") as Element;
    fireEvent.pointerDown(moving, { ...toClient(4, 1.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(9, 6), pointerId: 1 });
    // Straight after the step the panel has not been worked out yet...
    expect(blockCount()).toBe(before);
    // ...and a tick later it has, with the pointer still down.
    await wait(300);
    const during = blockCount();
    expect(during).toBeGreaterThan(0);
    expect(during).not.toBe(before);

    fireEvent.pointerUp(svg, { pointerId: 1 });
    await wait(50);
    // Letting go changes nothing the tick had not already shown.
    expect(blockCount()).toBe(during);
  });

  it("follow a drag that keeps going, not only its first step", async () => {
    renderStudio();
    addRoom();
    addRoom();
    const svg = sizeBoard();
    const moving = lastRoom().querySelector("rect") as Element;
    fireEvent.pointerDown(moving, { ...toClient(4, 1.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(9, 6), pointerId: 1 });
    await wait(300);
    const away = blockCount();
    // Back against the first room: the shared wall comes back.
    fireEvent.pointerMove(svg, { ...toClient(4, 1.5), pointerId: 1 });
    await wait(300);
    const back = blockCount();
    expect(back).not.toBe(away);
    fireEvent.pointerUp(svg, { pointerId: 1 });
    await wait(50);
    expect(blockCount()).toBe(back);
  });

  it("warn about an overlap while the room is still being dragged onto another", async () => {
    renderStudio();
    addRoom();
    addRoom();
    expect(overlapWarnings()).toHaveLength(0);
    const svg = sizeBoard();
    const moving = lastRoom().querySelector("rect") as Element;
    fireEvent.pointerDown(moving, { ...toClient(4, 1.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(2.5, 1.5), pointerId: 1 });
    await wait(300);
    expect(overlapWarnings().length).toBeGreaterThan(0);
    // Pulled clear again before letting go: the warning goes with it.
    fireEvent.pointerMove(svg, { ...toClient(9, 6), pointerId: 1 });
    await wait(300);
    expect(overlapWarnings()).toHaveLength(0);
    fireEvent.pointerUp(svg, { pointerId: 1 });
  });

  it("leave the whole drag as one undo", async () => {
    renderStudio();
    addRoom();
    addRoom();
    const svg = sizeBoard();
    const moving = lastRoom().querySelector("rect") as Element;
    const x = () => Number(lastRoom().querySelector("rect")!.getAttribute("x"));
    const start = x();
    fireEvent.pointerDown(moving, { ...toClient(4, 1.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(7, 4), pointerId: 1 });
    await wait(300);
    fireEvent.pointerMove(svg, { ...toClient(9, 6), pointerId: 1 });
    await wait(300);
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(x()).not.toBe(start);
    const history = screen.getByRole("group", { name: "History" });
    fireEvent.click(
      within(history).getByRole("button", { name: /^Undo move/ }),
    );
    expect(x()).toBe(start);
  });
});
