/**
 * The magnet in the studio itself (2026-12-12).
 *
 * The board's own tests prove the guide and the position it holds. These prove
 * the page does not undo that work on the way to the document: a room dropped on
 * a neighbour's centre has to be at that centre in the drawing, not one grid
 * step away from it, because the guide line said it was aligned. They also pin
 * that a magnet drag is still one undo, and that the figures the page derives
 * from the drawing catch up once the pointer is released.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

beforeEach(() => window.localStorage.clear());

describe("the magnet in the studio", () => {
  it("lands a room exactly on a neighbour's centre, not one grid step off it", () => {
    renderStudio();
    addRoom();
    addRoom();

    // A 3.55 m room has its centre at 1.775 m, which is half a grid step off
    // the 50 mm grid. A 2 m room centred on it starts at 0.775 m.
    select("Room 1");
    fireEvent.change(field(/^Width \(/), { target: { value: "3.55" } });
    select("Room 2");
    fireEvent.change(field(/^Width \(/), { target: { value: "2" } });
    expect(width()).toBe(2);

    const svg = sizeBoard();
    const moving = lastRoom().querySelector("rect") as Element;

    // The grab point is inside Room 2 at x = 4; the room's left edge is at 3.6.
    // Moving the pointer to 1.18 carries that edge to 0.78, which is a hair off
    // the 0.775 m centre the magnet should hold.
    fireEvent.pointerDown(moving, { ...toClient(4, 1.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(1.18, 1.5), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });

    // Read back from the drawing itself. The inspector prints metres to two
    // decimals, so it would show 0.78 for a room the drawing holds at 0.775.
    const placed = lastRoom().querySelector("rect")!;
    expect(Number(placed.getAttribute("x"))).toBe(0.775);
    select("Room 2");
    expect(left()).toBe(0.78);
  });

  it("is one undo, however far the magnet pulled the room", () => {
    renderStudio();
    addRoom();
    addRoom();
    select("Room 2");
    const before = left();

    const svg = sizeBoard();
    const moving = lastRoom().querySelector("rect") as Element;
    fireEvent.pointerDown(moving, { ...toClient(4, 1.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(1.18, 1.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(1.02, 1.5), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(left()).not.toBe(before);

    const history = screen.getByRole("group", { name: "History" });
    fireEvent.click(
      within(history).getByRole("button", { name: /^Undo move/ }),
    );
    expect(left()).toBe(before);
  });

  it("brings the derived figures up to date once the pointer is released", () => {
    renderStudio();
    addRoom();
    addRoom();
    const before = blockCount();
    expect(before).toBeGreaterThan(0);

    const svg = sizeBoard();
    const moving = lastRoom().querySelector("rect") as Element;
    // Drag the second room away from the first, so the outline changes.
    fireEvent.pointerDown(moving, { ...toClient(4, 1.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...toClient(9, 6), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });

    // The block count is read from the drawing through the engines, which are
    // deferred during a drag and settle afterwards.
    expect(blockCount()).toBeGreaterThan(0);
    expect(blockCount()).not.toBe(before);
  });
});
