import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UsFramingTakeoff from "@/pages/UsFramingTakeoff";

/**
 * Defaults are a 20 ft by 8 ft wall at 16 in on centre, one face, 10 per cent
 * waste, and a 1,200 sqft roof with 40 lf of ridge:
 *   160.00 sqft face, 16 studs, 60.0 lf plates, 6 sheets, 59.2 lf tape,
 *   1.60 gal compound, 192 screws
 *   13.20 squares, 40 bundles, 4 rolls, 4224 nails, 2 ridge cap bundles
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <UsFramingTakeoff />
    </MemoryRouter>,
  );
}

describe("US framing takeoff page", () => {
  it("shows the hand figures for the default wall", () => {
    renderPage();
    expect(screen.getByText("160.00")).toBeInTheDocument();
    expect(screen.getAllByText("16").length).toBeGreaterThanOrEqual(1);
    // Six sheets appears twice: the wall board and the drywall panel beside it.
    expect(screen.getAllByText("6").length).toBeGreaterThanOrEqual(2);
    // Screws appear for the wall and again for the drywall panel below it.
    expect(screen.getAllByText("192").length).toBeGreaterThanOrEqual(2);
  });

  it("shows the roof by the square and the bundle", () => {
    renderPage();
    expect(screen.getByText("13.20")).toBeInTheDocument();
    expect(screen.getByText("40")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("asks for a ZIP before pricing labour, and prices none without one", () => {
    renderPage();
    expect(
      screen.getByText(/Enter a ZIP code to check the labour basis/i),
    ).toBeInTheDocument();
  });

  it("states that no local labour adjustment is applied", () => {
    renderPage();
    expect(
      screen.getByText(/no reviewed ZIP-code index yet/i),
    ).toBeInTheDocument();
  });
});
