/**
 * Behavioural tests for the steel weight page.
 *
 * Hand-worked at 7,850 kg/m³:
 *   flat bar 50 x 6, 6 m: A 300 mm², V 0.0018 m³, 14.130 kg, 2.355 kg/m
 *   equal angle 50 x 50 x 5, 1 m: A = 2 x 50 x 5 - 5² = 475 mm², 3.729 kg/m
 *     (sharp-cornered; EN 10056 lists 3.77 kg/m with the root radius)
 *   pipe 114.3 OD x 6 wall: A = pi (114.3² - 102.3²) / 4 = 2,041.41 mm²,
 *     16.025 kg/m (EN 10220 table: 16.0)
 *   stainless plate 1 m² x 10 mm at 7,900: 79.000 kg
 *   conversion: 12 in = 1.000 ft, 100 lb = 45.359 kg
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SteelWeight from "@/pages/SteelWeight";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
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

function stat(label: string): string {
  const tile = screen.getByText(label, { selector: "p" }).parentElement!;
  return within(tile).getAllByText(/.+/, { selector: "span" })[0].textContent!;
}

function set(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("steel weight page, behaviour", () => {
  it("weighs a 6 m length of 50 x 6 flat bar", () => {
    renderPage();
    set("Shape", "flat_bar");
    set("Width (mm)", "50");
    set("Thickness (mm)", "6");
    set("Length (mm)", "6000");
    expect(stat("Cross section")).toBe("300.00");
    expect(stat("Volume")).toBe("0.001800");
    expect(stat("Mass")).toBe("14.130");
    expect(stat("Mass per metre")).toBe("2.355");
  });

  it("takes the corner out once for an equal angle", () => {
    renderPage();
    set("Shape", "angle");
    set("Leg (mm)", "50");
    set("Thickness (mm)", "5");
    expect(stat("Cross section")).toBe("475.00");
    expect(stat("Mass per metre")).toBe("3.729");
  });

  it("weighs 114.3 x 6 pipe at the tabulated 16.0 kg/m", () => {
    renderPage();
    set("Shape", "pipe");
    set("Outside diameter (mm)", "114.3");
    set("Wall thickness (mm)", "6");
    expect(stat("Cross section")).toBe("2041.41");
    expect(stat("Mass per metre")).toBe("16.025");
  });

  it("uses the density the visitor sets for stainless", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/^Density/), { target: { value: "7900" } });
    expect(stat("Mass")).toBe("79.000");
  });

  it("names a blank length and shows no weight", () => {
    renderPage();
    set("Length (mm)", "");
    expect(screen.getByRole("alert")).toHaveTextContent("Length must be a positive number.");
    expect(screen.queryByText("Mass per metre")).not.toBeInTheDocument();
  });

  it("names the side of a square bar when it is zero", () => {
    renderPage();
    set("Shape", "square_bar");
    set("Side (mm)", "0");
    expect(screen.getByRole("alert")).toHaveTextContent("Side must be a positive number.");
  });

  it("converts inches to feet and pounds to kilograms", () => {
    renderPage();
    set("Length value", "12");
    const [lengthFrom, massFrom] = screen.getAllByLabelText("From");
    const [lengthTo, massTo] = screen.getAllByLabelText("To");
    fireEvent.change(lengthFrom, { target: { value: "inch" } });
    fireEvent.change(lengthTo, { target: { value: "foot" } });
    expect(screen.getByText("1.000")).toBeInTheDocument();
    set("Mass value", "100");
    fireEvent.change(massFrom, { target: { value: "lb" } });
    fireEvent.change(massTo, { target: { value: "kg" } });
    expect(screen.getByText("45.359")).toBeInTheDocument();
  });

  it("asks for a number when a conversion box is blank instead of showing 0", () => {
    renderPage();
    set("Length value", "");
    set("Mass value", "");
    expect(screen.getAllByText("Enter a number")).toHaveLength(2);
    expect(screen.queryByText("0.000")).not.toBeInTheDocument();
  });
});
