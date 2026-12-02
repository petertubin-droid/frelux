import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SectionProperties from "@/pages/SectionProperties";

/**
 * Hand arithmetic for the default 150 x 300 rectangle, 4000 mm pinned column,
 * E 200 GPa, yield 275 N/mm^2:
 *
 *   A = 150 x 300 = 45,000 mm^2
 *   I = 150 x 300^3 / 12 = 337,500,000 mm^4
 *   Z = I / 150 = 2,250,000 mm^3
 *   r = sqrt(I/A) = sqrt(7,500) = 86.60 mm
 *   Pcr = pi^2 x 200,000 x 337,500,000 / 4000^2 = 41,637,446 N = 41,637.4 kN
 *   stress = 41,637,446 / 45,000 = 925.3 N/mm^2, above yield, so it squashes
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <SectionProperties />
    </MemoryRouter>,
  );
}

describe("section properties page", () => {
  it("shows the hand calculated properties for the default rectangle", () => {
    renderPage();
    expect(screen.getByText("45000")).toBeInTheDocument();
    expect(screen.getByText("337500000")).toBeInTheDocument();
    expect(screen.getByText("2250000")).toBeInTheDocument();
    expect(screen.getByText("86.60")).toBeInTheDocument();
  });

  it("reports the Euler load and says the stocky column yields first", () => {
    renderPage();
    expect(screen.getByText("41637.4")).toBeInTheDocument();
    expect(screen.getByText("925.3")).toBeInTheDocument();
    expect(
      screen.getAllByText(/yields before it buckles/i).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("switches to a circle and uses pi d^4 over 64", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Section type"), {
      target: { value: "circle" },
    });
    fireEvent.change(screen.getByLabelText("Diameter (mm)"), {
      target: { value: "200" },
    });
    // A = 31,416 mm^2, I = 78,539,816 mm^4, r = 50.00 mm
    expect(screen.getByText("31416")).toBeInTheDocument();
    expect(screen.getByText("78539816")).toBeInTheDocument();
    expect(screen.getByText("50.00")).toBeInTheDocument();
  });

  it("halves the effective length when both ends are fixed", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("End condition"), {
      target: { value: "fixed_fixed" },
    });
    expect(screen.getByText("2000")).toBeInTheDocument();
    // Four times the critical load of the pinned case.
    expect(screen.getByText("166549.6")).toBeInTheDocument();
  });

  it("rejects a dimension that cannot form a section", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Depth H (mm)"), {
      target: { value: "0" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/positive number/i);
  });
});
