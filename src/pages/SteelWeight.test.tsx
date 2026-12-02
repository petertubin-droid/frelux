import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SteelWeight from "@/pages/SteelWeight";

/**
 * Defaults are a 1 m square of 10 mm plate at 7,850 kg/m3:
 *   area = 10,000 mm^2, volume = 0.01 m^3, mass = 78.5 kg, 78.5 kg per metre.
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <SteelWeight />
    </MemoryRouter>,
  );
}

describe("steel weight page", () => {
  it("weighs a square metre of 10 mm plate at 78.5 kg", () => {
    renderPage();
    expect(screen.getAllByText("78.500").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("10000.00")).toBeInTheDocument();
    expect(screen.getByText("0.010000")).toBeInTheDocument();
  });

  it("switches to a round bar and uses pi d squared over four", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Shape"), {
      target: { value: "round_bar" },
    });
    fireEvent.change(screen.getByLabelText("Diameter (mm)"), {
      target: { value: "20" },
    });
    fireEvent.change(screen.getByLabelText("Length (mm)"), {
      target: { value: "1000" },
    });
    // area 314.16 mm^2, mass 2.466 kg for one metre
    expect(screen.getByText("314.16")).toBeInTheDocument();
    // Mass and mass per metre are both 2.466 kg for a one metre bar.
    expect(screen.getAllByText("2.466").length).toBeGreaterThanOrEqual(2);
  });

  it("refuses a pipe wall thicker than its radius", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Shape"), {
      target: { value: "pipe" },
    });
    fireEvent.change(screen.getByLabelText("Wall thickness (mm)"), {
      target: { value: "60" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/less than half/i);
  });

  it("converts inches to millimetres on the exact definition", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Length value"), {
      target: { value: "2" },
    });
    // The first From and To pair belongs to the length converter.
    fireEvent.change(screen.getAllByLabelText("From")[0], {
      target: { value: "inch" },
    });
    fireEvent.change(screen.getAllByLabelText("To")[0], {
      target: { value: "mm" },
    });
    expect(screen.getByText("50.800")).toBeInTheDocument();
  });
});
