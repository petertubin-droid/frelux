/**
 * Plan Studio is an international drawing board: a visitor in the United
 * States starts a US building, one in Britain a British building, one in
 * Nigeria a Nigerian building. The walls come from the market's engineering
 * wall profile and the roof from the market's usual house roof, and the roof
 * card, the take-off and the stored drawing all read the same roof.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

const market = vi.hoisted(() => ({ code: "US" }));
const resolveRoofTakeoffRates = vi.fn();

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/plans/roof-rates", () => ({
  resolveRoofTakeoffRates: (...args: unknown[]) =>
    resolveRoofTakeoffRates(...args),
}));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: market.code, currencyCode: "USD" },
    marketCode: market.code,
  }),
  useSeoOfferCurrency: () => "USD",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "USD",
    projectCurrencySymbol: "$",
  }),
}));

const studio = () => (
  <MemoryRouter initialEntries={["/plan-studio"]}>
    <BuildingSizeProvider>
      <PlanStudio />
    </BuildingSizeProvider>
  </MemoryRouter>
);

const openRoof = () =>
  fireEvent.click(screen.getByRole("button", { name: "Show roof" }));
const value = (label: string) =>
  (screen.getByLabelText(label) as HTMLInputElement | HTMLSelectElement).value;
const addRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
  resolveRoofTakeoffRates.mockResolvedValue({
    rates: {},
    missing: [],
    borrowed: [],
  });
});

describe("a new drawing is a building of the visitor's own country", () => {
  it("United States: CMU outer wall, a 6-in-12 gable in asphalt shingles", () => {
    market.code = "US";
    render(studio());
    expect(value("External wall thickness")).toBe("203");
    expect(value("Internal wall thickness")).toBe("102");
    openRoof();
    expect(value("Roof style")).toBe("gable");
    expect(value("Pitch")).toBe("27");
    expect(value("Eaves overhang")).toBe("450");
    expect(value("Roofing material")).toBe("asphalt-shingle");
  });

  it("United Kingdom: brick-and-block cavity wall, a 35° gable in concrete tiles", () => {
    market.code = "GB";
    render(studio());
    expect(value("External wall thickness")).toBe("275");
    expect(value("Internal wall thickness")).toBe("100");
    openRoof();
    expect(value("Roof style")).toBe("gable");
    expect(value("Pitch")).toBe("35");
    expect(value("Roofing material")).toBe("concrete-tile");
  });

  it("Canada: a 2x6 stud frame, not a Nigerian block", () => {
    market.code = "CA";
    render(studio());
    expect(value("External wall thickness")).toBe("140");
    expect(value("Internal wall thickness")).toBe("90");
  });

  it("Nigeria keeps its 9 inch block and longspan hip roof", () => {
    market.code = "NG";
    render(studio());
    expect(value("External wall thickness")).toBe("225");
    expect(value("Internal wall thickness")).toBe("150");
    openRoof();
    expect(value("Roof style")).toBe("hip");
    expect(value("Pitch")).toBe("25");
    expect(value("Roofing material")).toBe("longspan-045");
  });

  it("names the local wall in the wall list, so the visitor can see what it is", () => {
    market.code = "US";
    render(studio());
    const external = screen.getByLabelText("External wall thickness");
    expect(external).toHaveTextContent(/203 mm, 8-inch CMU/);
    // The common block sizes stay available for a visitor who builds in them.
    expect(external).toHaveTextContent(/9 inch \(225 mm\)/);
  });
});

describe("the market arriving after the first paint", () => {
  it("re-specifies a board nobody has drawn on", () => {
    market.code = "NG";
    const view = render(studio());
    expect(value("External wall thickness")).toBe("225");
    market.code = "US";
    view.rerender(studio());
    expect(value("External wall thickness")).toBe("203");
    openRoof();
    expect(value("Roofing material")).toBe("asphalt-shingle");
  });

  it("never rewrites a drawing the visitor has started", () => {
    market.code = "NG";
    const view = render(studio());
    addRoom();
    market.code = "US";
    view.rerender(studio());
    expect(value("External wall thickness")).toBe("225");
  });
});

describe("the plan and the roof work as one", () => {
  it("counts a US roof in shingle bundles, from the drawn rooms", () => {
    market.code = "US";
    render(studio());
    openRoof();
    addRoom();
    const summary = screen.getByTestId("roof-summary").textContent ?? "";
    expect(summary).toMatch(/m² of slope/);
    expect(document.body.textContent).toMatch(/Asphalt shingles, bundles/);
    expect(document.body.textContent).toMatch(
      /It needs \d+ bundles of covering/,
    );
    expect(document.body.textContent).not.toMatch(/Asphalt shingles, sheets/);
  });

  it("follows the roof card when the visitor changes the roof", () => {
    market.code = "GB";
    render(studio());
    openRoof();
    addRoom();
    const before = screen.getByTestId("roof-summary").textContent;
    fireEvent.change(screen.getByLabelText("Pitch"), {
      target: { value: "45" },
    });
    expect(value("Pitch")).toBe("45");
    expect(screen.getByTestId("roof-summary").textContent).not.toBe(before);
    fireEvent.change(screen.getByLabelText("Roofing material"), {
      target: { value: "natural-slate" },
    });
    expect(document.body.textContent).toMatch(/Natural slate, slates/);
    expect(document.body.textContent).toMatch(
      /It needs \d+ slates of covering/,
    );
  });

  it("undoes a roof change in one step, like any other edit", () => {
    market.code = "US";
    render(studio());
    openRoof();
    addRoom();
    fireEvent.change(screen.getByLabelText("Roof style"), {
      target: { value: "hip" },
    });
    expect(value("Roof style")).toBe("hip");
    fireEvent.click(screen.getAllByRole("button", { name: /^Undo/ })[0]);
    expect(value("Roof style")).toBe("gable");
  });
});

describe("the measuring system is the visitor's own", () => {
  it("a US visit, seeded in feet, draws on a 1 inch grid in feet", () => {
    market.code = "US";
    window.localStorage.setItem("frelux_length_unit", "feet");
    render(studio());
    expect(screen.getByTestId("studio-title-meta")).toHaveTextContent(
      "1 in grid",
    );
  });

  it("a Nigerian visit stays in metres", () => {
    market.code = "NG";
    window.localStorage.setItem("frelux_length_unit", "meters");
    render(studio());
    expect(screen.getByTestId("studio-title-meta")).not.toHaveTextContent(
      "1 in grid",
    );
  });

  it("the visitor's own switch to metres beats the market's feet", () => {
    market.code = "US";
    window.localStorage.setItem("frelux_length_unit", "feet");
    window.localStorage.setItem("frelux_unit_system", "metric");
    render(studio());
    expect(screen.getByTestId("studio-title-meta")).not.toHaveTextContent(
      "1 in grid",
    );
  });
});
