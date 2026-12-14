/**
 * Walls between rooms, end to end (2026-12-14).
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

const roomWallPanel = () =>
  screen.getByRole("region", { name: "Walls between rooms" });
const roomWallButtons = () =>
  within(roomWallPanel())
    .queryAllByRole("button")
    .filter((b) => b.textContent?.includes("|"));
const boardNode = () =>
  document.querySelector('svg[role="group"]')!.closest("[tabindex]") ??
  document.querySelector('svg[role="group"]')!.parentElement!;
const roomCount = () =>
  document.querySelectorAll('[aria-label^="Select "]').length;

/** One room, divided down the middle: two rooms and a wall between them. */
function dividedRoom() {
  renderStudio();
  addRoom();
  const divide = within(roomWallPanel()).getByRole("button", {
    name: /with a wall down/,
  });
  fireEvent.click(divide);
}

describe("walls between rooms", () => {
  it("divides a room and opens the new wall, ready to move", () => {
    dividedRoom();
    const walls = roomWallButtons();
    expect(walls).toHaveLength(1);
    expect(walls[0].getAttribute("aria-pressed")).toBe("true");
    expect(field("Room wall position")).toBeTruthy();
    // The board draws it chosen, and it is live to the pointer.
    expect(document.querySelector("[data-room-wall-selected]")).not.toBeNull();
    expect(
      document.querySelectorAll("[data-room-wall-hit]").length,
    ).toBeGreaterThan(0);
  });

  it("slides the wall when a position is typed, both rooms following", () => {
    dividedRoom();
    const before = Number(field("Room wall position").value);
    fireEvent.focus(field("Room wall position"));
    fireEvent.change(field("Room wall position"), {
      target: { value: String(before + 0.25) },
    });
    fireEvent.blur(field("Room wall position"));
    expect(Number(field("Room wall position").value)).toBeCloseTo(
      before + 0.25,
      2,
    );
    // Still one wall between the same two rooms.
    expect(roomWallButtons()).toHaveLength(1);
  });

  it("stops before a room gets too small, however far it is typed", () => {
    dividedRoom();
    fireEvent.focus(field("Room wall position"));
    fireEvent.change(field("Room wall position"), { target: { value: "0" } });
    fireEvent.blur(field("Room wall position"));
    expect(Number(field("Room wall position").value)).toBeGreaterThanOrEqual(
      1.5,
    );
  });

  it("nudges with the arrow keys, and one undo puts it back", () => {
    dividedRoom();
    const before = Number(field("Room wall position").value);
    fireEvent.keyDown(boardNode(), { key: "ArrowRight" });
    fireEvent.keyDown(boardNode(), { key: "ArrowRight" });
    expect(Number(field("Room wall position").value)).toBeCloseTo(
      before + 0.1,
      2,
    );
    // Up and down do nothing to a wall running down the plan.
    fireEvent.keyDown(boardNode(), { key: "ArrowUp" });
    expect(Number(field("Room wall position").value)).toBeCloseTo(
      before + 0.1,
      2,
    );
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(Number(field("Room wall position").value)).toBeCloseTo(before, 2);
  });

  it("drags on the board, and coming back puts it back", () => {
    dividedRoom();
    const before = Number(field("Room wall position").value);
    const { svg, client } = sizeBoard();
    const hit = document.querySelector("[data-room-wall-hit]")!;
    const y = Number(hit.getAttribute("y1")) + 0.3;
    const start = client(before, y);
    fireEvent.pointerDown(hit, { ...start, pointerId: 1 });
    fireEvent.pointerMove(svg, { ...client(before + 0.25, y), pointerId: 1 });
    expect(Number(field("Room wall position").value)).toBeCloseTo(
      before + 0.25,
      2,
    );
    fireEvent.pointerMove(svg, { ...start, pointerId: 1 });
    expect(Number(field("Room wall position").value)).toBeCloseTo(before, 2);
    fireEvent.pointerMove(svg, { ...client(before - 0.2, y), pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(Number(field("Room wall position").value)).toBeCloseTo(
      before - 0.2,
      2,
    );
  });

  it("hangs a door in it, and the door leaves the wall's grip clear", () => {
    dividedRoom();
    const hitsBefore = document.querySelectorAll("[data-room-wall-hit]").length;
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add a door to the wall between rooms",
      }),
    );
    // The wall is now held either side of the door, not across it.
    expect(document.querySelectorAll("[data-room-wall-hit]").length).toBe(
      hitsBefore + 1,
    );
  });

  it("joins the two rooms again when the wall is taken away", () => {
    dividedRoom();
    const rooms = roomCount();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove the wall and join the rooms",
      }),
    );
    expect(roomCount()).toBe(rooms - 1);
    expect(roomWallButtons()).toHaveLength(0);
  });

  it("reads in feet for a visitor who measures in feet", () => {
    window.localStorage.setItem("frelux_unit_system", "imperial");
    dividedRoom();
    expect(screen.getByText(/Line, from the left \(ft\)/)).toBeTruthy();
    expect(roomWallButtons()[0].textContent).toMatch(/ ft$/);
  });
});
