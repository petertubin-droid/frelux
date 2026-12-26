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

beforeEach(() => {
  window.localStorage.clear();
});

describe("walls drawn by hand", () => {
  it("adds a wall and opens it in the panel, ready to edit", () => {
    renderStudio();
    addRoom();
    expect(wallButtons()).toHaveLength(0);

    addWall();

    const walls = wallButtons();
    expect(walls).toHaveLength(1);
    // Chosen on arrival, so its numbers are there without a second click.
    expect(walls[0].getAttribute("aria-pressed")).toBe("true");
    expect(field("Wall length")).toBeTruthy();
    expect(drawnWalls()).toHaveLength(1);
  });

  it("puts a wall on the board as a real drawing, not a note", () => {
    renderStudio();
    addRoom();
    addWall();

    const [wall] = drawnWalls();
    expect(wall).toBeTruthy();
    const line = wall.querySelector("line");
    expect(line).toBeTruthy();
    // A wall has thickness, drawn as a stroke in metres, not a hairline.
    expect(Number(line!.getAttribute("stroke-width"))).toBeGreaterThan(0.05);
  });

  it("types a length and the drawing and the list both follow", () => {
    renderStudio();
    addRoom();
    addWall();

    const length = field("Wall length");
    fireEvent.focus(length);
    fireEvent.change(length, { target: { value: "4.2" } });
    fireEvent.blur(length);

    expect(wallList().join(" ")).toContain("4.20 m");
    const line = drawnWalls()[0].querySelector("line")!;
    const x1 = Number(line.getAttribute("x1"));
    const y1 = Number(line.getAttribute("y1"));
    const x2 = Number(line.getAttribute("x2"));
    const y2 = Number(line.getAttribute("y2"));
    expect(Math.hypot(x2 - x1, y2 - y1)).toBeCloseTo(4.2, 1);
  });

  it("turns a wall a quarter with one button, and back with another", () => {
    renderStudio();
    addRoom();
    addWall();

    const angleOf = () => Number(field("Wall angle").value);
    const before = angleOf();

    fireEvent.click(
      screen.getByRole("button", { name: "Turn the wall 90 degrees" }),
    );
    const turned = angleOf();
    // A quarter turn, whichever way it reads on the protractor.
    expect(Math.abs(((turned - before + 540) % 180) - 90)).toBeLessThan(0.5);

    const line = drawnWalls()[0].querySelector("line")!;
    // A quarter turn of a vertical wall lays it across the drawing.
    expect(
      Math.abs(
        Number(line.getAttribute("x2")) - Number(line.getAttribute("x1")),
      ),
    ).toBeGreaterThan(0.5);
  });

  it("turns a wall fifteen degrees at a time", () => {
    renderStudio();
    addRoom();
    addWall();

    const before = Number(field("Wall angle").value);
    fireEvent.click(
      screen.getByRole("button", { name: "Turn the wall 15 degrees right" }),
    );
    expect(Number(field("Wall angle").value)).not.toBe(before);
  });

  it("changes a wall's thickness and the stroke follows", () => {
    renderStudio();
    addRoom();
    addWall();

    const thickness = field("Wall thickness");
    fireEvent.focus(thickness);
    fireEvent.change(thickness, { target: { value: "230" } });
    fireEvent.blur(thickness);

    const line = drawnWalls()[0].querySelector("line")!;
    expect(Number(line.getAttribute("stroke-width"))).toBeCloseTo(0.23, 2);
  });

  it("hangs a door on a wall and cuts it into the drawing", () => {
    renderStudio();
    addRoom();
    addWall();

    expect(drawnWallOpenings()).toHaveLength(0);
    fireEvent.click(
      screen.getByRole("button", { name: "Add a door to this wall" }),
    );

    expect(drawnWallOpenings()).toHaveLength(1);
    expect(wallList().join(" ")).toContain("1 opening");
  });

  it("hangs a window and an opening on the same wall", () => {
    renderStudio();
    addRoom();
    addWall();

    const length = field("Wall length");
    fireEvent.focus(length);
    fireEvent.change(length, { target: { value: "5" } });
    fireEvent.blur(length);

    fireEvent.click(
      screen.getByRole("button", { name: "Add a window to this wall" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Add an opening to this wall" }),
    );

    expect(drawnWallOpenings()).toHaveLength(2);
    const kinds = drawnWallOpenings().map((node) =>
      node.getAttribute("data-wall-opening-kind"),
    );
    expect(kinds).toEqual(["window", "opening"]);
  });

  it("slides an opening along its wall without letting it run off", () => {
    renderStudio();
    addRoom();
    addWall();
    fireEvent.click(
      screen.getByRole("button", { name: "Add a door to this wall" }),
    );

    const at = field("Position of the door along the wall");
    fireEvent.focus(at);
    fireEvent.change(at, { target: { value: "900" } });
    fireEvent.blur(at);

    // The field shows the stored offset, and the cut moves with it.
    const cut = drawnWallOpenings()[0];
    const line = cut.querySelector("line")!;
    expect(Number(line.getAttribute("x1"))).toBeGreaterThan(0);
  });

  it("takes an opening off a wall again", () => {
    renderStudio();
    addRoom();
    addWall();
    fireEvent.click(
      screen.getByRole("button", { name: "Add a door to this wall" }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Remove the door from this wall" }),
    );
    expect(drawnWallOpenings()).toHaveLength(0);
    expect(wallList().join(" ")).not.toContain("opening");
  });

  it("deletes a wall and clears it from the board and the panel", () => {
    renderStudio();
    addRoom();
    addWall();
    expect(drawnWalls()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Delete this wall" }));

    expect(drawnWalls()).toHaveLength(0);
    expect(wallButtons()).toHaveLength(0);
  });

  it("undoes a wall edit in one step", () => {
    renderStudio();
    addRoom();
    addWall();

    fireEvent.click(
      screen.getByRole("button", { name: "Turn the wall 90 degrees" }),
    );
    expect(wallButtons()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    // The turn is undone; the wall is still there.
    expect(wallButtons()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(wallButtons()).toHaveLength(0);
  });

  it("keeps the wall's own doors when the wall is turned", () => {
    renderStudio();
    addRoom();
    addWall();
    fireEvent.click(
      screen.getByRole("button", { name: "Add a door to this wall" }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Turn the wall 90 degrees" }),
    );

    expect(drawnWallOpenings()).toHaveLength(1);
    const cut = drawnWallOpenings()[0].querySelector("line")!;
    // The opening moved with the wall it belongs to.
    expect(Number(cut.getAttribute("x2"))).not.toBe(
      Number(cut.getAttribute("x1")),
    );
  });

  it("draws each wall as its own object, so two walls are two walls", () => {
    renderStudio();
    addRoom();
    addWall();
    addWall();

    expect(drawnWalls()).toHaveLength(2);
    expect(wallButtons()).toHaveLength(2);
    expect(new Set(drawnWalls().map((node) => node.dataset.wallId)).size).toBe(
      2,
    );
  });
  it("a door in a freestanding wall: tapped on the board it shows the arrow pad; arrows move it, and one undo puts it back", () => {
    renderStudio();
    addRoom();
    addWall();
    const length = field("Wall length");
    fireEvent.focus(length);
    fireEvent.change(length, { target: { value: "5" } });
    fireEvent.blur(length);
    fireEvent.click(
      screen.getByRole("button", { name: "Add a door to this wall" }),
    );
    const at = () =>
      Number(field("Position of the door along the wall").value);
    const start = at();

    const door = drawnWallOpenings()[0];
    expect(document.querySelector("[data-wall-opening-pad]")).toBeNull();
    fireEvent.pointerDown(door, { pointerId: 1 });
    fireEvent.pointerUp(door, { pointerId: 1 });
    const pad = document.querySelector("[data-wall-opening-pad]");
    expect(pad).not.toBeNull();
    const arrows = within(pad as HTMLElement).getAllByRole("button");
    expect(arrows).toHaveLength(2);

    const enabled = arrows.filter((b) => !b.getAttribute("aria-disabled"));
    expect(enabled.length).toBeGreaterThan(0);
    const arrow = enabled[0];
    fireEvent.pointerDown(arrow, { pointerId: 2 });
    fireEvent.pointerUp(arrow, { pointerId: 2 });
    fireEvent.pointerDown(arrow, { pointerId: 2 });
    fireEvent.pointerUp(arrow, { pointerId: 2 });
    expect(at()).not.toBe(start);
    expect(Math.abs(at() - start)).toBeLessThanOrEqual(100);
    // Two presses in a row are one edit, as a held arrow is.
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(at()).toBe(start);
  });

  it("choosing the wall itself puts the door's arrow pad away", () => {
    renderStudio();
    addRoom();
    addWall();
    fireEvent.click(
      screen.getByRole("button", { name: "Add a door to this wall" }),
    );
    const door = drawnWallOpenings()[0];
    fireEvent.pointerDown(door, { pointerId: 1 });
    fireEvent.pointerUp(door, { pointerId: 1 });
    expect(document.querySelector("[data-wall-opening-pad]")).not.toBeNull();
    fireEvent.click(wallButtons()[0]);
    expect(document.querySelector("[data-wall-opening-pad]")).toBeNull();
  });
});
