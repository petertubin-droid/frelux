/**
 * High-risk edge cases for the construction unit converter: entries that a
 * loose parser silently misreads, and answers small enough to round away.
 *
 * Hand-worked:
 *   1,200 ft x 0.3048 = 365.76 m      (thousand separator is fine)
 *   "2,5" is a European decimal comma; reading it as 25 is 10x out, so it is
 *   refused with a hint instead of guessed either way.
 *   "0x1A" would be 26 to JavaScript; it is not a site measurement.
 *   1 mm = 0.000001 km                (used to print "0 km")
 *   1e3 ft = 1000 ft = 304.8 m
 *   -40 °C = -40 °F
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UnitConverter from "@/pages/UnitConverter";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
import { vi } from "vitest";
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function openLength() {
  render(
    <MemoryRouter>
      <UnitConverter />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("tab", { name: /^Length$/i }));
}

const amount = (value: string) =>
  fireEvent.change(screen.getByLabelText("Measurement"), {
    target: { value },
  });
const pick = (label: string, value: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: label }), {
    target: { value },
  });
const result = () => document.getElementById("length-result")!.textContent;

describe("UnitConverter: entries a loose parser misreads", () => {
  it("accepts a thousand separator and plain scientific notation", () => {
    openLength();
    amount("1,200");
    expect(result()).toBe("365.76 m");
    amount("  1e3 ");
    expect(result()).toBe("304.8 m");
  });

  it("refuses a decimal comma instead of reading 2,5 ft as 25 ft", () => {
    openLength();
    amount("2,5");
    expect(result()).toBe("Use a point for decimals, e.g. 2.5");
    expect(result()).not.toMatch(/7\.62/);
    amount("2.5");
    expect(result()).toBe("0.762 m");
  });

  it("refuses misplaced separators, hex, binary and words", () => {
    openLength();
    for (const bad of [
      "1,20,000",
      "0x1A",
      "0b11",
      "Infinity",
      "1.2.3",
      "12 ft",
      ".",
    ]) {
      amount(bad);
      expect(result(), bad).toBe("Not a number");
    }
  });

  it("still names a negative entry, written with or without separators", () => {
    openLength();
    amount("-1,200");
    expect(result()).toBe("Cannot be negative");
  });

  it("shows a small real answer instead of rounding it to 0", () => {
    openLength();
    pick("Convert from", "mm");
    pick("Convert to", "km");
    amount("1");
    expect(result()).toBe("0.000001 km");
    amount("0");
    expect(result()).toBe("0 km");
  });
});

describe("UnitConverter: temperature entries", () => {
  it("reads -40 the same on both scales and refuses a decimal comma", () => {
    render(
      <MemoryRouter>
        <UnitConverter />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("tab", { name: /^Temperature$/i }));
    const temp = (value: string) =>
      fireEvent.change(screen.getByLabelText(/^Temperature$/i), {
        target: { value },
      });
    const reading = () =>
      screen.getByText("°F", { selector: "span" }).parentElement!.textContent;

    temp("-40");
    expect(reading()).toBe("-40°F");
    temp("2,5");
    expect(screen.getByRole("alert")).toHaveTextContent(/not a number/i);
    temp("0x10");
    expect(screen.getByRole("alert")).toHaveTextContent(/not a number/i);
  });
});
