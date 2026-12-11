import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BoltTorque from "@/pages/BoltTorque";
import CladdingSheets from "@/pages/CladdingSheets";
import DeckingTakeoff from "@/pages/DeckingTakeoff";
import WaterTankSizing from "@/pages/WaterTankSizing";
import SteelUnitConverter from "@/pages/SteelUnitConverter";
import RateAnalysis from "@/pages/RateAnalysis";

vi.mock("@/lib/auth", () => ({ useAuth: vi.fn(() => ({ user: null, loading: false })) }));

const renderPage = (page: React.ReactElement) => render(<MemoryRouter>{page}</MemoryRouter>);

function setNumber(labelText: RegExp, value: string) {
  const label = screen.getAllByText(labelText)[0].closest("label")!;
  const input = label.querySelector("input") as HTMLInputElement;
  fireEvent.change(input, { target: { value } });
}

describe("end to end: a changed input changes the figure", () => {
  it("bolt torque: M24 10.9 from the page inputs", () => {
    renderPage(<BoltTorque />);
    setNumber(/Diameter/, "24");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "10.9" } });
    // As = pi/4 (24 - 0.9382 x 3)^2 = 352.5; F = 352.5 x 830 = 292.6 kN
    // T = 0.2 x 292,575 x 24 / 1000 = 1404.4 N.m
    expect(screen.getAllByText(/292\.5[0-9]?|292\.6/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/1,?404\.[0-9]/).length).toBeGreaterThan(0);
  });

  it("cladding: halving the wall halves the sheets", () => {
    renderPage(<CladdingSheets />);
    setNumber(/Wall length/, "10");
    // 10 m / 1000 mm = 10 across, 1 row (a 3 m sheet covers 3 m), 10 sheets,
    // 11 with 10 percent; the full 20 m wall was 22
    expect(screen.getAllByText("11").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("22")).toHaveLength(0);
  });

  it("decking: a 3 m wide deck halves the rows and the boards", () => {
    renderPage(<DeckingTakeoff />);
    setNumber(/Deck width/, "3");
    // rows = ceil(3000 / 150) = 20, per row = 2, boards 40, with waste 44
    expect(screen.getAllByText("44").length).toBeGreaterThan(0);
  });

  it("tank: a cylindrical tank reports its own capacity", () => {
    renderPage(<WaterTankSizing />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "cylindrical" } });
    // pi/4 x 1.5^2 x 1 = 1.7671 m3 = 1,767 litres
    expect(screen.getAllByText(/1,?767/).length).toBeGreaterThan(0);
  });

  it("steel units: a 20 mm plate doubles the 10 mm figure", () => {
    renderPage(<SteelUnitConverter />);
    setNumber(/Plate thickness/, "20");
    // 20 mm x 7.85 = 157 kg/m2
    expect(screen.getAllByText(/157\.000/).length).toBeGreaterThan(0);
  });

  it("rate analysis: overheads follow the entered percentage", () => {
    renderPage(<RateAnalysis />);
    setNumber(/Overheads/, "20");
    // direct 1700, overhead 340, profit 10% of 2040 = 204, rate 2244
    expect(screen.getAllByText(/2,?244\.00/).length).toBeGreaterThan(0);
  });
});
