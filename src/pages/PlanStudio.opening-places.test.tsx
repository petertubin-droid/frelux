/**
 * Places on a wall, and the magnet (Plan Studio, 2026-12-12).
 *
 * Reported from use: an opening could only be positioned by typing a distance
 * from a corner, so "put the door in the middle of the south wall" meant working
 * out 1350 mm and hoping the wall did not change. These drive the buttons a
 * person drives and read the millimetres the document holds.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

/**
 * The market the page is rendered in. Mutable, so one file can prove that a
 * place on a wall is the same place in Lagos and in Houston: the studio prints
 * lengths in the visitor's unit, and a centre is a centre in any unit.
 */
const market = vi.hoisted(() => ({
  code: "NG",
  currency: "NGN",
  symbol: "₦",
}));

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: market.code, currencyCode: market.currency },
    marketCode: market.code,
  }),
  useSeoOfferCurrency: () => market.currency,
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: market.currency,
    projectCurrencySymbol: market.symbol,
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

const startWithRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /Add room/ }));

/** The openings the inspector lists, by the id their fields are labelled with. */
const openingIds = (): string[] =>
  screen
    .queryAllByLabelText(/^At mm of /)
    .map((input) => input.getAttribute("aria-label")!.replace("At mm of ", ""));

/**
 * The opening the chip just placed. Openings are appended, so the newest is the
 * last card, and placing the first one also carries the room's counted doors and
 * windows onto walls: those come first in the list.
 */
const placedId = () => openingIds().slice(-1)[0];

/** The inspector's card for one opening, so its buttons are the right ones. */
const rowOf = (id: string) =>
  screen.getByLabelText(`At mm of ${id}`).closest("li") as HTMLElement;

const pressInRow = (id: string, name: string) =>
  fireEvent.click(within(rowOf(id)).getByRole("button", { name }));

const numberAt = (label: string): number =>
  Number((screen.getByLabelText(label) as HTMLInputElement).value);

const offsetOf = (id: string) => numberAt(`At mm of ${id}`);
const widthOf = (id: string) => numberAt(`W mm of ${id}`);

beforeEach(() => {
  window.localStorage.clear();
  market.code = "NG";
  market.currency = "NGN";
  market.symbol = "₦";
});

describe("places on a wall", () => {
  it("puts a chosen opening in the middle of a wall in one click", () => {
    renderStudio();
    startWithRoom();
    const before = openingIds().length;

    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    const ids = openingIds();
    expect(ids.length).toBeGreaterThan(before);

    // The room is 3.6 m wide, so the opening the chip placed sits at half of
    // what the wall leaves once its own width is taken out, and the card says
    // it is on the centre.
    const id = placedId();
    expect(offsetOf(id)).toBe(Math.round((3600 - widthOf(id)) / 2));
    expect(
      within(rowOf(id))
        .getByRole("button", { name: "Centre of the south wall" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("moves an opening to a corner and back to the middle", () => {
    renderStudio();
    startWithRoom();
    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    const id = placedId();
    const width = widthOf(id);

    pressInRow(id, "Start of the south wall");
    expect(offsetOf(id)).toBe(0);

    pressInRow(id, "End of the south wall");
    expect(offsetOf(id)).toBe(3600 - width);

    pressInRow(id, "Centre of the south wall");
    expect(offsetOf(id)).toBe(Math.round((3600 - width) / 2));
  });

  it("says which corner the distances run from", () => {
    renderStudio();
    startWithRoom();
    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    expect(
      screen.getAllByText(/Measured from the west corner/).length,
    ).toBeGreaterThan(0);
  });

  it("keeps a centred opening centred when it moves to another wall", () => {
    renderStudio();
    startWithRoom();
    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    const id = placedId();
    const width = widthOf(id);
    expect(offsetOf(id)).toBe(Math.round((3600 - width) / 2));

    // The room is 3.0 m deep, so the east wall is 3000 mm: centred on it is a
    // different distance, and the place is what travels, not the number.
    fireEvent.change(screen.getByLabelText(`Wall of ${id}`), {
      target: { value: "east" },
    });
    expect(offsetOf(id)).toBe(Math.round((3000 - width) / 2));
    expect(
      within(rowOf(id))
        .getByRole("button", { name: "Centre of the east wall" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});

describe("the magnet switch", () => {
  it("is on to begin with and says what it holds", () => {
    renderStudio();
    const toggle = screen.getByRole("button", { name: /^Magnet on/ });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(toggle.getAttribute("aria-label")).toMatch(
      /snap to the lines beside them/,
    );
  });

  it("switches off, so a drawing can be nudged freehand", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Magnet on/ }));
    const toggle = screen.getByRole("button", { name: /^Magnet off/ });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    // And back on again.
    fireEvent.click(toggle);
    expect(
      screen
        .getByRole("button", { name: /^Magnet on/ })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});

describe("every market", () => {
  it("centres an opening the same way in a market that measures in feet", () => {
    market.code = "US";
    market.currency = "USD";
    market.symbol = "$";
    // The unit the page prints in is the visitor's own choice, kept in the
    // browser, so a US visitor who asked for feet gets feet.
    window.localStorage.setItem("frelux_unit_system", "imperial");
    renderStudio();
    startWithRoom();

    // The studio is drawing in feet: 3.6 m is 11.81 ft, and that is what the
    // room's own width field says.
    expect(
      Number((screen.getByLabelText(/^Width \(/) as HTMLInputElement).value),
    ).toBeCloseTo(11.81, 2);

    // The place is still the place: a 900 mm door centred on a 3.6 m wall is
    // 1350 mm from the corner, whatever unit the page prints.
    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    const ids = openingIds();
    const centred = ids.find((id) => {
      const width = widthOf(id);
      return (
        offsetOf(id) === Math.round((3600 - width) / 2) &&
        within(rowOf(id))
          .getByRole("button", { name: "Centre of the south wall" })
          .getAttribute("aria-pressed") === "true"
      );
    });
    expect(centred).toBeDefined();
  });

  it("offers the places on a window as well as a door", () => {
    renderStudio();
    startWithRoom();
    fireEvent.change(screen.getByLabelText("New opening type"), {
      target: { value: "window" },
    });
    fireEvent.click(screen.getByRole("button", { name: "east centre" }));
    const id = placedId();
    // The placed opening is a window on the east wall, and it is centred there.
    expect(
      (screen.getByLabelText(`Wall of ${id}`) as HTMLSelectElement).value,
    ).toBe("east");
    expect(
      (screen.getByLabelText(`Type of ${id}`) as HTMLSelectElement).value,
    ).toBe("window");
    // The room is 3.0 m deep, so the east wall centres a window at half of what
    // its own width leaves.
    expect(offsetOf(id)).toBe(Math.round((3000 - widthOf(id)) / 2));
    expect(
      within(rowOf(id))
        .getByRole("button", { name: "Centre of the east wall" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});

describe("keys on a focused opening", () => {
  // Audit 2026-12-15, item 28: Delete on a focused door bubbled to the board
  // and deleted the whole room behind it.
  it("leaves the room alone when Delete is pressed on a door", () => {
    renderStudio();
    startWithRoom();
    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    const id = placedId();
    const mark = document.querySelector(
      `[data-opening-id="${id}"]`,
    ) as SVGGElement;
    expect(mark).not.toBeNull();
    const rooms = document.querySelectorAll("[data-room-id]").length;
    mark.focus();
    fireEvent.keyDown(mark, { key: "Delete" });
    expect(document.querySelectorAll("[data-room-id]").length).toBe(rooms);
    expect(document.querySelector(`[data-opening-id="${id}"]`)).not.toBeNull();
  });
});
