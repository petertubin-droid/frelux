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

const startWithRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /Add room/ }));

/** The openings the inspector lists, by the id their fields are labelled with. */
const openingIds = (): string[] =>
  screen
    .queryAllByLabelText(/^At mm of /)
    .map((input) => input.getAttribute("aria-label")!.replace("At mm of ", ""));

/** The inspector's card for one opening, so its buttons are the right ones. */
const rowOf = (id: string) =>
  screen.getByLabelText(`At mm of ${id}`).closest("li") as HTMLElement;

const pressInRow = (id: string, name: string) =>
  fireEvent.click(within(rowOf(id)).getByRole("button", { name }));

const numberAt = (label: string): number =>
  Number((screen.getByLabelText(label) as HTMLInputElement).value);

const offsetOf = (id: string) => numberAt(`At mm of ${id}`);
const widthOf = (id: string) => numberAt(`W mm of ${id}`);

beforeEach(() => window.localStorage.clear());

describe("places on a wall", () => {
  it("puts a chosen opening in the middle of a wall in one click", () => {
    renderStudio();
    startWithRoom();
    const before = openingIds().length;

    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    const ids = openingIds();
    expect(ids.length).toBeGreaterThan(before);

    // The room is 3.6 m wide, so the new opening sits at half of what the wall
    // leaves once its own width is taken out. Read from the row itself, so the
    // figure checked is the one the drawing holds.
    const placed = ids.find((id) => {
      const width = widthOf(id);
      return (
        offsetOf(id) === Math.round((3600 - width) / 2) &&
        within(rowOf(id))
          .getByRole("button", { name: "Centre of the south wall" })
          .getAttribute("aria-pressed") === "true"
      );
    });
    expect(placed).toBeDefined();
  });

  it("moves an opening to a corner and back to the middle", () => {
    renderStudio();
    startWithRoom();
    fireEvent.click(screen.getByRole("button", { name: "south centre" }));
    const id = openingIds()[0];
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
    const id = openingIds()[0];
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
