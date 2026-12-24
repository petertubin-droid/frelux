/**
 * Behavioural tests for the construction measurement converter.
 *
 * Hand-worked on exact definitions (1 ft = 0.3048 m, 1 in = 0.0254 m):
 *   12 ft x 0.3048 = 3.6576 m;  5 ft 6 in = 1.524 + 0.1524 = 1.6764 m
 *   20 t sharp sand at 1,600 kg/m³ = 20,000 / 1,600 = 12.5 m³; 50 kg bags = 400
 *   20 °C x 9/5 + 32 = 68 °F
 *   Paint: 50 m² x 2 coats / 10 m² per L = 10 L -> 1 x 20 L, 10 L spare;
 *          default 26 L -> 2 x 20 L, 14 L spare
 *   Roof: 100 m² plan / cos 30° = 115.47 m², 15.47 m² more than the plan
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UnitConverter from "@/pages/UnitConverter";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
import { vi } from "vitest";
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function renderPage() {
  return render(
    <MemoryRouter>
      <UnitConverter />
    </MemoryRouter>,
  );
}

function openTab(name: RegExp) {
  fireEvent.click(screen.getByRole("tab", { name }));
}

function type(label: RegExp | string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/** The value printed beside a result row label. */
function row(label: string): string {
  return screen.getByText(label, { selector: "span" }).nextElementSibling!
    .textContent!;
}

function universalResult(): string {
  return screen.getByText("Result", { selector: "label" }).nextElementSibling!
    .textContent!;
}

describe("UnitConverter behaviour", () => {
  it("all units: a cleared box asks for a number instead of claiming 0, and a negative is refused", () => {
    renderPage();
    type("Measurement", "");
    expect(universalResult()).toBe("Enter a number");
    expect(row("From")).toBe("Enter a number");
    expect(
      screen.getByText(/enter a measurement of 0 or more/i),
    ).toBeInTheDocument();

    type("Measurement", "-5");
    expect(universalResult()).toBe("Cannot be negative");
    expect(row("From")).toBe("Cannot be negative");
  });

  it("all units: 20 t to m³ uses the density on screen, and a cleared density stops the answer", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "20 t sand to m³" }));
    expect(universalResult()).toBe("12.5");
    expect(screen.getByText(/density used: 1600 kg\/m³/i)).toBeInTheDocument();

    type(/density \(kg per m³\)/i, "");
    expect(universalResult()).toBe("n/a");
    expect(
      screen.getByText("Add a density to convert between volume and weight."),
    ).toBeInTheDocument();
  });

  it("length: 12 ft is 3.6576 m, 5 ft 6 in is 1.6764 m, and bad entries are named", () => {
    renderPage();
    openTab(/^Length$/i);
    const result = () => document.getElementById("length-result")!.textContent;
    expect(result()).toBe("3.6576 m");
    expect(row("Metres")).toBe("1.6764 m");
    expect(row("Millimetres")).toBe("1676.4 mm");
    expect(row("Back to feet and inches")).toBe("5 ft 6 in");

    type("Measurement", "-3");
    expect(result()).toBe("Cannot be negative");
    type("Measurement", "abc");
    expect(result()).toBe("Not a number");
  });

  it("temperature: text is called not a number, not colder than absolute zero", () => {
    renderPage();
    openTab(/^Temperature$/i);
    const reading = () =>
      screen.getByText("°F", { selector: "span" }).parentElement!.textContent;
    expect(reading()).toBe("68°F");

    type(/^Temperature$/i, "abc");
    expect(screen.getByRole("alert")).toHaveTextContent(/not a number/i);
    expect(screen.queryByText(/absolute zero/i)).not.toBeInTheDocument();

    type(/^Temperature$/i, "-300");
    expect(screen.getByRole("alert")).toHaveTextContent(/absolute zero/i);
  });

  it("materials: 20 t of sharp sand is 12.5 m³ and 400 bags; a cleared density is named", () => {
    renderPage();
    openTab(/^Materials$/i);
    expect(row("Volume")).toBe("12.5 m³");
    expect(row("Bags at 50 kg")).toBe("400 bags");
    expect(row("Check: volume back to weight")).toBe("20000 kg");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    type(/density \(kg per m³\)/i, "");
    expect(row("Volume")).toBe("n/a");
    expect(screen.getByRole("alert")).toHaveTextContent(/density: enter a value above 0/i);
    // bags depend only on weight, so they still stand
    expect(row("Bags at 50 kg")).toBe("400 bags");
  });

  it("paint: litres come from the area once one is typed, and a cleared coverage stops the sum instead of reusing the litres box", () => {
    renderPage();
    openTab(/^Paint$/i);
    expect(row("Litres required")).toBe("26 L");
    expect(row("Best combination of buckets")).toBe("2 x 20 L");
    expect(row("Spare paint")).toBe("14 L");

    type(/wall and ceiling area/i, "50");
    expect(row("Litres required")).toBe("10 L");
    expect(row("Best combination of buckets")).toBe("1 x 20 L");
    expect(row("Spare paint")).toBe("10 L");

    type(/coverage \(m² per litre\)/i, "");
    expect(row("Litres required")).toBe("n/a");
    expect(screen.getByRole("alert")).toHaveTextContent(/enter a coverage above 0/i);

    type(/coverage \(m² per litre\)/i, "10");
    type(/^Coats$/i, "0");
    expect(row("Litres required")).toBe("n/a");
    expect(screen.getByRole("alert")).toHaveTextContent(/at least 1 coat/i);
  });

  it("roofing: 100 m² at 30° is 115.47 m²; a cleared pitch is not a flat roof, and 90° is refused", () => {
    renderPage();
    openTab(/^Roofing$/i);
    expect(row("Roof area at this pitch")).toBe("115.47 m²");
    expect(row("Extra area from the pitch")).toBe("15.47 m²");

    type(/pitch \(degrees\)/i, "");
    expect(row("Roof area at this pitch")).toBe("n/a");
    expect(screen.getByRole("alert")).toHaveTextContent("Pitch: enter a number.");

    type(/pitch \(degrees\)/i, "90");
    expect(screen.getByRole("alert")).toHaveTextContent(/below 90 degrees/i);

    // the same plan in square feet gives the same roof
    type(/pitch \(degrees\)/i, "30");
    type("Plan area", "1076.39104");
    fireEvent.change(screen.getByLabelText("Unit"), {
      target: { value: "ft2" },
    });
    expect(row("Roof area at this pitch")).toBe("115.47 m²");
  });
});
