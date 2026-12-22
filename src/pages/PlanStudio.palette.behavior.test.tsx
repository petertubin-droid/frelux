/**
 * Adding the spaces a house is made of without renaming anything: a toilet &
 * bath, a walk-in wardrobe, a corridor are one press each, a door or window
 * goes on the chosen room's wall in one press, and the board stays clean.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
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

const press = (name: RegExp | string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const lastRoom = () =>
  [...document.querySelectorAll("[data-room-id]")].slice(-1)[0] as Element;
const roomTexts = (room: Element) =>
  [...room.querySelectorAll("text")].map((t) => t.textContent);
const status = () =>
  screen
    .getAllByRole("status")
    .map((s) => s.textContent)
    .join(" ");
const openingsOf = (room: Element) =>
  document.querySelectorAll(
    `[data-room-openings="${room.getAttribute("data-room-id")}"] [data-opening-id]`,
  );
const countedOf = (room: Element) =>
  document.querySelectorAll(
    `[data-room-openings="${room.getAttribute("data-room-id")}"] [data-counted-opening]`,
  );

describe("Plan Studio: one press per space", () => {
  beforeEach(() => window.localStorage.clear());

  it("adds a toilet & bath already named, used and sized", () => {
    renderStudio();
    press("Add a toilet & bath");
    expect((screen.getByLabelText("Room name") as HTMLInputElement).value).toBe(
      "Toilet & bath",
    );
    expect((screen.getByLabelText("Room use") as HTMLSelectElement).value).toBe(
      "bathroom",
    );
    // 1.8 × 2.4 = 4.32 m², shown in full on the chosen room.
    expect(roomTexts(lastRoom())).toEqual([
      "Toilet & bath",
      "1.80 × 2.40 · 4.3 m²",
    ]);
    expect(status()).toMatch(/Toilet & bath added at 1\.80 m × 2\.40 m/);
  });

  it("numbers the second one rather than repeating the name", () => {
    renderStudio();
    press("Add a toilet & bath");
    press("Add a toilet & bath");
    expect((screen.getByLabelText("Room name") as HTMLInputElement).value).toBe(
      "Toilet & bath 2",
    );
    expect(document.querySelectorAll("[data-room-id]")).toHaveLength(2);
  });

  it("adds a walk-in wardrobe with a door and no window", () => {
    renderStudio();
    press("Add a walk-in wardrobe");
    const room = lastRoom();
    expect(roomTexts(room)[0]).toBe("Walk-in wardrobe");
    const kinds = [...countedOf(room)].map((m) =>
      m.getAttribute("data-category"),
    );
    expect(kinds).toHaveLength(1);
    expect(kinds[0]).not.toBe("window");
  });

  it("adds a corridor with no doors or windows of its own", () => {
    renderStudio();
    press("Add a corridor");
    const room = lastRoom();
    expect(roomTexts(room)[0]).toBe("Corridor");
    expect((screen.getByLabelText("Room use") as HTMLSelectElement).value).toBe(
      "corridor",
    );
    expect(countedOf(room)).toHaveLength(0);
  });
});

describe("Plan Studio: doors and windows on a wall", () => {
  beforeEach(() => window.localStorage.clear());

  it("asks for a room first when none is chosen", () => {
    renderStudio();
    press("Door on a wall");
    expect(status()).toMatch(/Choose a room on the board first/);
    expect(document.querySelectorAll("[data-opening-id]")).toHaveLength(0);
  });

  it("puts a window on the chosen room's outside wall, drawn as glass", () => {
    renderStudio();
    press("Add a corridor");
    const room = lastRoom();
    press("Window on a wall");
    const placed = [...openingsOf(room)];
    expect(placed).toHaveLength(1);
    expect(placed[0].getAttribute("data-category")).toBe("window");
    expect(placed[0].querySelector("[data-opening-glass]")).not.toBeNull();
    expect(status()).toMatch(/Window added on the north wall of Corridor/);
  });

  it("gives a room standing alone an entrance door", () => {
    renderStudio();
    press("Add a store");
    const room = lastRoom();
    press("Door on a wall");
    const doors = [...openingsOf(room)].map((o) =>
      o.getAttribute("data-category"),
    );
    expect(doors).toContain("entrance_door");
    // The store's counted door already holds most of its 1.5 m south wall, so
    // the entrance door goes on the next wall with room, and says which.
    expect(status()).toMatch(
      /Entrance door added on the (south|west|east|north) wall of Store/,
    );
  });

  it("undoes a placed door in one step", () => {
    renderStudio();
    press("Add a corridor");
    const room = lastRoom();
    press("Door on a wall");
    expect(openingsOf(room)).toHaveLength(1);
    fireEvent.click(
      screen.getAllByRole("button", {
        name: /^Undo add a door to Corridor/,
      })[0],
    );
    expect(openingsOf(lastRoom())).toHaveLength(0);
  });
});

describe("Plan Studio: a clean board", () => {
  beforeEach(() => window.localStorage.clear());

  it("writes names and areas, and sizes only on the chosen room until asked", () => {
    renderStudio();
    press("Add a bedroom");
    press("Add a kitchen");
    const [bedroom, kitchen] = [...document.querySelectorAll("[data-room-id]")];
    // The kitchen is chosen; the bedroom (3.6 × 3.6 = 12.96 m²) is not.
    expect(roomTexts(bedroom)).toEqual(["Bedroom", "12.96 m²"]);
    expect(roomTexts(kitchen)).toEqual(["Kitchen", "3.00 × 3.60 · 10.8 m²"]);
    expect(document.querySelectorAll("[data-segment-label]")).toHaveLength(0);

    press(/Room sizes off/);
    expect(roomTexts(bedroom)).toEqual(["Bedroom", "3.60 × 3.60 · 13.0 m²"]);
    expect(
      document.querySelectorAll("[data-segment-label]").length,
    ).toBeGreaterThan(0);
    press(/Room sizes on/);
    expect(roomTexts(bedroom)).toEqual(["Bedroom", "12.96 m²"]);
  });
});
