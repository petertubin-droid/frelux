/**
 * Walls drawn by hand, end to end (2026-12-13).
 *
 * The studio could size and move rooms, and hang doors and windows on the walls
 * a room schedule implies. It could not draw a wall of its own: a screen, a
 * store partitioned off a kitchen, a nib. Each case here drives the controls a
 * person drives (the panel, the board, the keys) and reads back what the page
 * shows, from adding a wall to turning it, sliding it, hanging a door on it and
 * taking it away again.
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

const addRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
const addWall = () =>
  fireEvent.click(screen.getByRole("button", { name: "Add a wall" }));

const wallList = () => {
  const panel = screen.getByRole("region", { name: "Walls" });
  return within(panel)
    .queryAllByRole("button")
    .map((button) => button.textContent ?? "");
};

const wallButtons = () => {
  const panel = screen.getByRole("region", { name: "Walls" });
  return within(panel)
    .queryAllByRole("button")
    .filter((button) => /^Wall \d+,/.test(button.textContent ?? ""));
};

const field = (label: RegExp | string) =>
  screen.getByLabelText(label) as HTMLInputElement;

/** The walls the board is drawing, by their own group. */
const drawnWalls = () =>
  Array.from(document.querySelectorAll("[data-wall-id]")) as SVGGElement[];

/** Every opening cut into a hand-drawn wall on the board. */
const drawnWallOpenings = () =>
  Array.from(
    document.querySelectorAll("[data-wall-opening-id]"),
  ) as SVGElement[];

/** The plan board, sized as a browser would, and the screen point of a plan point. */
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
});

describe("drawing a wall on the board", () => {
  it("draws a wall with a press, drag and release, and opens it for editing", () => {
    renderStudio();
    addRoom();
    const draw = screen.getByRole("button", {
      name: "Draw a wall on the board",
    });
    expect(draw.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(draw);
    expect(draw.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("status").textContent).toMatch(/drag/i);

    const { svg, client } = sizeBoard();
    const surface = screen.getByTestId("wall-draw-surface");
    fireEvent.pointerDown(surface, { ...client(0.5, 0.5), pointerId: 1 });
    fireEvent.pointerMove(svg, { ...client(2.5, 0.6), pointerId: 1 });
    fireEvent.pointerUp(svg, { ...client(2.5, 0.6), pointerId: 1 });

    const walls = wallButtons();
    expect(walls).toHaveLength(1);
    expect(walls[0].textContent).toMatch(/2\.00 m/);
    expect(walls[0].getAttribute("aria-pressed")).toBe("true");
    expect(drawnWalls()).toHaveLength(1);
    // One wall per press: draw mode lets go once the wall is down.
    expect(draw.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByTestId("wall-draw-surface")).toBeNull();
  });

  it("undoes a drawn wall in one step", () => {
    renderStudio();
    addRoom();
    fireEvent.click(
      screen.getByRole("button", { name: "Draw a wall on the board" }),
    );
    const { svg, client } = sizeBoard();
    fireEvent.pointerDown(screen.getByTestId("wall-draw-surface"), {
      ...client(0.5, 0.5),
      pointerId: 1,
    });
    fireEvent.pointerMove(svg, { ...client(0.5, 2.5), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(wallButtons()).toHaveLength(1);
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(wallButtons()).toHaveLength(0);
  });
});

describe("the wall panel's numbers", () => {
  it("sets a low wall's height, and typing the ceiling makes it full height again", () => {
    renderStudio();
    addRoom();
    addWall();
    const height = field("Wall height");
    const fullHeight = height.value;
    expect(screen.getByText(/Full height, up to the ceiling/)).toBeTruthy();
    fireEvent.focus(height);
    fireEvent.change(height, { target: { value: "1.2" } });
    fireEvent.blur(height);
    expect(Number(field("Wall height").value)).toBe(1.2);
    expect(screen.getByText(/A low wall: priced at this height/)).toBeTruthy();
    fireEvent.focus(field("Wall height"));
    fireEvent.change(field("Wall height"), { target: { value: fullHeight } });
    fireEvent.blur(field("Wall height"));
    expect(screen.getByText(/Full height, up to the ceiling/)).toBeTruthy();
  });

  it("widens a door typed into its width field, held inside the wall", () => {
    renderStudio();
    addRoom();
    addWall();
    fireEvent.click(
      screen.getByRole("button", { name: "Add a door to this wall" }),
    );
    const width = field("Width of the door");
    expect(width.value).toBe("900");
    fireEvent.focus(width);
    fireEvent.change(width, { target: { value: "1200" } });
    fireEvent.blur(width);
    expect(field("Width of the door").value).toBe("1200");
    const position = Number(field("Position of the door along the wall").value);
    const lengthMm = Number(field("Wall length").value) * 1000;
    expect(position).toBeGreaterThanOrEqual(50);
    expect(position + 1200).toBeLessThanOrEqual(lengthMm - 50);
  });

  it("speaks feet and inches to a visitor who measures in feet", () => {
    window.localStorage.setItem("frelux_unit_system", "imperial");
    renderStudio();
    addRoom();
    addWall();
    expect(screen.getByText("Length (ft)")).toBeTruthy();
    expect(screen.getByText("Thickness (in)")).toBeTruthy();
    expect(screen.getByText("Height (ft)")).toBeTruthy();
    expect(wallButtons()[0].textContent).toMatch(/ ft/);
    const length = field("Wall length");
    fireEvent.focus(length);
    fireEvent.change(length, { target: { value: "10" } });
    fireEvent.blur(length);
    // 10 ft is 3.048 m, held on the 50 mm grid: 3.05 m, shown as 10.01 ft.
    expect(Number(field("Wall length").value)).toBeCloseTo(10, 1);
  });
});
