import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TypologyAssemblyComparison from "@/pages/TypologyAssemblyComparison";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Building typology comparison, as a visitor uses it, worked by hand.
 * Default 12 × 10 m, 3 m floor-to-floor, 1 floor, 20 m² of openings:
 *   perimeter 2 × (12 + 10) = 44 m; gross wall 44 × 3 = 132 m²; net 112 m²
 *   thinnest light-gauge steel 114 mm → 44 × 0.114 = 5.02 m² of floor
 *   thickest cavity wall 316 mm      → 44 × 0.316 = 13.90 m²
 *   floor area saved 13.90 − 5.02 = 8.88 m²
 * Two floors: net 264 − 20 = 244 m²; 10.03 vs 27.81 m² → 17.78 m² saved.
 * Only RC frame (255 mm) and a 2×4 timber frame (113 mm):
 *   44 × 0.255 = 11.22; 44 × 0.113 = 4.97 → 6.25 m² saved.
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <TypologyAssemblyComparison />
    </MemoryRouter>,
  );
}

const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const toggle = (label: RegExp) => fireEvent.click(screen.getByLabelText(label));
const summary = (i: number) => screen.getByTestId(`summary-${i}`);
const card = (i: number) => summary(i).parentElement!.parentElement!;

describe("Building Typology Comparison, worked by hand", () => {
  it("compares the four systems on the default footprint", () => {
    renderPage();
    expect(summary(0)).toHaveTextContent("112");
    expect(summary(1)).toHaveTextContent("4");
    expect(card(2)).toHaveTextContent(/Light-gauge steel frame.*114/);
    expect(card(3)).toHaveTextContent(/Insulated cavity wall.*316/);
    expect(summary(4)).toHaveTextContent("8.88");
    expect(screen.getByText("13.9 m²")).toBeInTheDocument();
    expect(screen.getByText("5.02 m²")).toBeInTheDocument();
  });

  it("doubles the wall and the floor area lost for two floors", () => {
    renderPage();
    set(/^Floors/, "2");
    expect(summary(0)).toHaveTextContent("244");
    expect(summary(4)).toHaveTextContent("17.78");
  });

  it("narrows to RC frame against a 2×4 timber frame", () => {
    renderPage();
    toggle(/^Light-gauge steel frame/);
    toggle(/^Insulated cavity wall/);
    set(/^Timber stud size/, "2x4");
    expect(summary(1)).toHaveTextContent("2");
    expect(card(2)).toHaveTextContent(/Light timber frame.*113/);
    expect(card(3)).toHaveTextContent(/RC frame \+ block infill.*255/);
    expect(summary(4)).toHaveTextContent("6.25");
  });

  it("hides the stud choice once timber is not being compared", () => {
    renderPage();
    toggle(/^Light timber frame/);
    expect(screen.queryByLabelText(/^Timber stud size/)).toBeNull();
  });

  it("refuses one system on its own and a part floor", () => {
    renderPage();
    toggle(/^Light timber frame/);
    toggle(/^Light-gauge steel frame/);
    toggle(/^Insulated cavity wall/);
    expect(screen.getByText(/Choose at least two systems to compare/)).toBeInTheDocument();
    expect(screen.queryByTestId("summary-0")).toBeNull();
    toggle(/^Insulated cavity wall/);
    set(/^Floors/, "1.5");
    expect(screen.getByText(/Number of floors must be a whole number/)).toBeInTheDocument();
  });
});
