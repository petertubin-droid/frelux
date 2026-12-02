import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BeamAnalysis from "@/pages/BeamAnalysis";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

/**
 * Hand arithmetic for the default case, so the page cannot drift from the
 * engine: 6 m simply supported, 12 kN/m over the whole span, 20 kN at midspan,
 * 150 x 300 mm section in 200 GPa steel.
 *
 *   I          = 150 x 300^3 / 12 = 3.375e8 mm^4
 *   RA = RB    = 12x6/2 + 20/2 = 46 kN
 *   Mmax       = 12x36/8 + 20x6/4 = 54 + 30 = 84 kNm
 *   deflection = 5x12x6000^4/(384EI) + 20000x6000^3/(48EI)
 *              = 3.000 + 1.333 = 4.33 mm
 */
function renderPage() {
  return render(
    <MemoryRouter>
      <BeamAnalysis />
    </MemoryRouter>,
  );
}

describe("beam analysis page", () => {
  it("reports reactions, shear, moment and deflection from the engine", () => {
    renderPage();
    expect(screen.getAllByText("46.00").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("84.00")).toBeInTheDocument();
    expect(screen.getByText("4.33")).toBeInTheDocument();
  });

  it("draws a diagram for shear, moment and deflection", () => {
    const { container } = renderPage();
    const charts = container.querySelectorAll("svg[aria-label]");
    expect(charts.length).toBe(3);
    const labels = Array.from(charts).map(
      (chart) => chart.getAttribute("aria-label") ?? "",
    );
    expect(labels.some((label) => /shear/i.test(label))).toBe(true);
    expect(labels.some((label) => /moment/i.test(label))).toBe(true);
    expect(labels.some((label) => /deflection/i.test(label))).toBe(true);
  });

  it("switches to a cantilever and reports the fixed-end moment", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/support/i), {
      target: { value: "cantilever" },
    });
    // 12x36/2 + 20x3 = 216 + 60 = 276 kNm at the fixed end
    expect(screen.getByText("276.00")).toBeInTheDocument();
  });

  it("recomputes when the span changes", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Span (m)"), {
      target: { value: "8" },
    });
    // RA = 12x8/2 + 20x5/8 = 48 + 12.5 = 60.5 kN
    // The left reaction and the largest shear are both 60.50 kN.
    expect(screen.getAllByText("60.50").length).toBeGreaterThanOrEqual(2);
  });
});
