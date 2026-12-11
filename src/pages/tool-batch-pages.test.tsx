import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BoltTorque from "@/pages/BoltTorque";
import CladdingSheets from "@/pages/CladdingSheets";
import DeckingTakeoff from "@/pages/DeckingTakeoff";
import WaterTankSizing from "@/pages/WaterTankSizing";
import SteelUnitConverter from "@/pages/SteelUnitConverter";
import RateAnalysis from "@/pages/RateAnalysis";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage(page: React.ReactElement) {
  return render(<MemoryRouter>{page}</MemoryRouter>);
}

/**
 * Each page opens on figures whose arithmetic is pinned in the engine tests, so
 * a page that renders but computes nothing fails here.
 */
describe("batch tool pages", () => {
  it("shows the M20 8.8 torque on the bolt page", () => {
    renderPage(<BoltTorque />);
    expect(screen.getAllByText(/567\.9/).length).toBeGreaterThan(0);
  });

  it("shows 22 sheets on the cladding page", () => {
    // A 3 m wall in 3 m sheets is one row: 20 sheets, 22 with 10% waste.
    renderPage(<CladdingSheets />);
    expect(screen.getAllByText("22").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("44")).toHaveLength(0);
  });

  it("shows 60 boards on the decking page", () => {
    renderPage(<DeckingTakeoff />);
    expect(screen.getAllByText("60").length).toBeGreaterThan(0);
    // 27 rows x (14 joists + 1 butt joint) x 2 = 810 screws, 891 with waste.
    expect(screen.getAllByText("891").length).toBeGreaterThan(0);
  });

  it("shows 3,000 litres on the tank page", () => {
    renderPage(<WaterTankSizing />);
    expect(screen.getAllByText(/3,?000/).length).toBeGreaterThan(0);
  });

  it("shows the 10 mm plate at 78.500 kg per square metre", () => {
    renderPage(<SteelUnitConverter />);
    expect(screen.getAllByText(/78\.500/).length).toBeGreaterThan(0);
  });

  it("shows the 2,057 rate on the rate analysis page", () => {
    renderPage(<RateAnalysis />);
    expect(screen.getAllByText(/2,?057\.00/).length).toBeGreaterThan(0);
  });
});
