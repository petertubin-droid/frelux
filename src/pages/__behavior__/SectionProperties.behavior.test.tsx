/**
 * Behavioural tests for the section properties and column buckling page: a
 * visitor picks a section, types its sizes and a column length, and reads the
 * properties and the Euler load.
 *
 * Hand-worked (mm, N, kN; E 200,000 N/mm², pinned, 4,000 mm):
 *   Rectangle 150 x 300
 *     A = 45,000 mm², Ix = 150 x 300³ / 12 = 337,500,000 mm⁴
 *     Iy = 300 x 150³ / 12 = 84,375,000 mm⁴, Zy = Iy / 75 = 1,125,000 mm³
 *     ry = sqrt(84,375,000 / 45,000) = 43.30 mm, KL/r = 4,000 / 43.30 = 92.4
 *     Pcr = pi² x 200,000 x 84,375,000 / 4,000² = 10,409.3 kN, 231.3 N/mm²
 *     below 275 N/mm² yield, so buckling governs.
 *     (Before the fix the page used Ix: 41,637.4 kN at 925.3 N/mm² and said
 *     the column yields first, four times the load it can carry.)
 *   I section 150 x 300, tw 8, tf 12
 *     A = 5,808 mm², Iy = 2 x 12 x 150³ / 12 + 276 x 8³ / 12 = 6,761,776 mm⁴
 *     ry = 34.12 mm, KL/r = 117.2, Pcr = 834.2 kN, 143.6 N/mm²
 *     (13 times below the 10,944.1 kN the strong axis gives.)
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SectionProperties from "@/pages/SectionProperties";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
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

function stat(label: string): string {
  const tile = screen.getByText(label, { selector: "p" }).parentElement!;
  return within(tile).getAllByText(/.+/, { selector: "span" })[0].textContent!;
}

describe("section properties page, behaviour", () => {
  it("reports the minor axis of the default rectangle", () => {
    renderPage();
    expect(stat("Area")).toBe("45000");
    expect(stat("Second moment of area I")).toBe("337500000");
    expect(stat("Minor axis I")).toBe("84375000");
    expect(stat("Minor axis Z")).toBe("1125000");
    expect(stat("Minor axis r")).toBe("43.30");
  });

  it("buckles the default rectangle about its weak axis and says buckling governs", () => {
    renderPage();
    expect(stat("Buckles about")).toBe("Minor axis");
    expect(stat("Slenderness KL/r")).toBe("92.4");
    expect(stat("Euler critical load")).toBe("10409.3");
    expect(stat("Critical stress")).toBe("231.3");
    expect(screen.getByText(/buckling governs at this length/i)).toBeInTheDocument();
    expect(screen.queryByText(/so this column yields before it buckles/i)).not.toBeInTheDocument();
    expect(screen.queryByText("41637.4")).not.toBeInTheDocument();
  });

  it("gives an I section its flange-governed weak-axis load", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Section type"), {
      target: { value: "i_section" },
    });
    expect(stat("Area")).toBe("5808");
    expect(stat("Minor axis I")).toBe("6761776");
    expect(stat("Minor axis r")).toBe("34.12");
    expect(stat("Slenderness KL/r")).toBe("117.2");
    expect(stat("Euler critical load")).toBe("834.2");
    expect(stat("Critical stress")).toBe("143.6");
  });

  it("quadruples the weak-axis load when both ends are fixed", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("End condition"), {
      target: { value: "fixed_fixed" },
    });
    expect(stat("Effective length KL")).toBe("2000");
    expect(stat("Euler critical load")).toBe("41637.4");
  });

  it("says either axis for a square section", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Width B (mm)"), {
      target: { value: "300" },
    });
    expect(stat("Buckles about")).toBe("Either axis");
    expect(stat("Minor axis I")).toBe(stat("Second moment of area I"));
  });

  it("reads only the diameter for a circle, even after the width was blanked", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Width B (mm)"), {
      target: { value: "" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/Width must be a positive number/);
    fireEvent.change(screen.getByLabelText("Section type"), {
      target: { value: "circle" },
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(stat("Area")).toBe("31416");
    expect(stat("Minor axis r")).toBe("50.00");
  });

  it("asks for the yield strength instead of claiming buckling governs at 0", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Yield (N/mm²)"), {
      target: { value: "" },
    });
    expect(screen.getByText(/Enter the yield strength/)).toBeInTheDocument();
    expect(screen.queryByText(/0 N\/mm² yield strength/)).not.toBeInTheDocument();
  });

  it("states the Euler load is an elastic upper bound, not a design resistance", () => {
    renderPage();
    expect(screen.getByText(/elastic\s+upper bound, not a design resistance/)).toBeInTheDocument();
  });
});
