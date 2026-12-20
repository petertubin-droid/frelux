/**
 * Behavioural tests for the beam analysis page.
 *
 * Hand-worked, E 200 GPa, 150 x 300 mm: I = 150 x 300³ / 12 = 337,500,000 mm⁴,
 * EI = 200,000 x 337,500,000 / 10⁹ = 67,500 kN·m².
 *   Simply supported 6 m, 12 kN/m + 20 kN at 3 m (defaults):
 *     R = 12 x 6 / 2 + 20 / 2 = 46 kN each end
 *     M = 12 x 6² / 8 + 20 x 6 / 4 = 54 + 30 = 84 kN·m at 3 m
 *     delta = 5 x 12 x 6⁴ / (384 EI) + 20 x 6³ / (48 EI) = 3.000 + 1.333 = 4.33 mm
 *     span/250 = 24.0 mm, passed
 *   20 kN at 2 m only: R = 20 x 4 / 6 = 13.33, 20 x 2 / 6 = 6.67;
 *     M = 20 x 2 x 4 / 6 = 26.67 kN·m at 2 m
 *   Cantilever 6 m, same loads: R = 72 + 20 = 92 kN,
 *     M = 12 x 36 / 2 + 20 x 3 = 276 kN·m hogging at the fixed end,
 *     tip = 12 x 6⁴ / (8 EI) + 20 x 3² x (18 - 3) / (6 EI) = 28.80 + 6.67 = 35.47 mm,
 *     span/180 = 33.3 mm, exceeded
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BeamAnalysis from "@/pages/BeamAnalysis";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <BeamAnalysis />
    </MemoryRouter>,
  );
}

function row(label: string | RegExp): string {
  const name = screen.getByText(label, { selector: "span" });
  return name.parentElement!.textContent!.replace(/\s+/g, " ").trim();
}

function set(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("beam analysis page, behaviour", () => {
  it("analyses the default simply supported beam to the hand figures", () => {
    renderPage();
    expect(row("Left reaction")).toBe("Left reaction46.00 kN");
    expect(row("Right reaction")).toBe("Right reaction46.00 kN");
    expect(row("Largest shear")).toBe("Largest shear46.00 kN at 0.00 m");
    expect(row("Largest moment")).toBe("Largest moment84.00 kN·m at 3.00 m");
    expect(row("Largest deflection")).toBe("Largest deflection4.33 mm at 3.00 m");
    expect(row("Span/250 guide")).toBe("Span/250 guide24.0 mm, passed");
    expect(screen.getByText(/EI = 67500 kN·m²/)).toBeInTheDocument();
  });

  it("shares an off-centre point load by the lever rule", () => {
    renderPage();
    set("Uniform load (kN/m)", "0");
    set("Point load at (m)", "2");
    expect(row("Left reaction")).toBe("Left reaction13.33 kN");
    expect(row("Right reaction")).toBe("Right reaction6.67 kN");
    expect(row("Largest moment")).toBe("Largest moment26.67 kN·m at 2.00 m");
  });

  it("fixes a cantilever, labels the moment hogging and flags the span/180 guide", () => {
    renderPage();
    set("Support", "cantilever");
    expect(row("Left reaction")).toBe("Left reaction92.00 kN");
    expect(row("Fixed-end moment")).toBe("Fixed-end moment276.00 kN·m");
    expect(row("Largest moment (hogging)")).toBe(
      "Largest moment (hogging)-276.00 kN·m at 0.00 m",
    );
    expect(row("Largest deflection")).toBe("Largest deflection35.47 mm at 6.00 m");
    expect(row("Span/180 guide")).toBe("Span/180 guide33.3 mm, exceeded");
  });

  it("refuses a negative uniform load instead of analysing it as zero", () => {
    renderPage();
    set("Uniform load (kN/m)", "-5");
    expect(screen.getByRole("alert")).toHaveTextContent(/uniform load of zero or more/i);
    expect(screen.queryByText("Left reaction")).not.toBeInTheDocument();
  });

  it("refuses a negative point load and a negative or blank position", () => {
    renderPage();
    set("Point load (kN)", "-20");
    expect(screen.getByRole("alert")).toHaveTextContent(/point load of zero or more/i);
    set("Point load (kN)", "20");
    set("Point load at (m)", "-1");
    expect(screen.getByRole("alert")).toHaveTextContent(/position as a distance/i);
    set("Point load at (m)", "");
    expect(screen.getByRole("alert")).toHaveTextContent(/position as a distance/i);
    set("Point load at (m)", "3");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("refuses a point load beyond the span", () => {
    renderPage();
    set("Point load at (m)", "7");
    expect(screen.getByRole("alert")).toHaveTextContent("beyond the 6 m span");
  });

  it("names the width or depth the visitor typed, not a second moment of area", () => {
    renderPage();
    set("Depth (mm)", "");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Enter a depth greater than zero.");
    expect(alert).not.toHaveTextContent(/second moment/i);
    set("Depth (mm)", "300");
    set("Width (mm)", "0");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a width greater than zero.");
  });

  it("treats a blank point load as no point load", () => {
    renderPage();
    set("Point load (kN)", "");
    // 12 kN/m only: R = 36 kN, M = 54 kN·m at 3 m, delta 3.00 mm
    expect(row("Left reaction")).toBe("Left reaction36.00 kN");
    expect(row("Largest moment")).toBe("Largest moment54.00 kN·m at 3.00 m");
    expect(row("Largest deflection")).toBe("Largest deflection3.00 mm at 3.00 m");
  });
});
