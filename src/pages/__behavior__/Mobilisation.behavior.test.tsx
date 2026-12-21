/**
 * Behavioural tests for the mobilisation page: a visitor types their contract
 * and haulage figures and reads transport, establishment and total back.
 *   transport     = one-way km x 2 x trips x cost per km
 *   establishment = max(floor, contract x %)
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Mobilisation from "@/pages/Mobilisation";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function open() {
  render(
    <MemoryRouter>
      <Mobilisation />
    </MemoryRouter>,
  );
}
const field = (label: RegExp) => screen.getByLabelText(label);
const set = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const stat = (label: string) =>
  screen.getByText(label, { selector: "p" }).parentElement as HTMLElement;
const value = (label: string) =>
  within(stat(label)).getAllByText(/./)[1].textContent ?? "";

describe("Mobilisation, as an estimator uses it", () => {
  it("recomputes from the visitor's own figures", () => {
    open();
    set(/Contract sum/i, "40000000");
    set(/Distance one way/i, "30");
    set(/Round trips/i, "4");
    set(/Cost per km/i, "3000");
    set(/Establishment \(%\)/i, "2");
    // 30 x 2 x 4 x 3,000 = 720,000; 40,000,000 x 2% = 800,000; total 1,520,000 = 3.80%
    expect(value("Transport")).toMatch(/720,000$/);
    expect(value("Establishment")).toMatch(/800,000$/);
    expect(value("Total mobilisation")).toMatch(/1,520,000$/);
    expect(value("As a share of the contract")).toBe("3.80");
    expect(screen.getByText(/30 km x 2 x 4 trip\(s\) x 3000 per km = 720000\.00/)).toBeInTheDocument();
  });

  it("applies the minimum fee when the percentage would give less", () => {
    open();
    set(/Contract sum/i, "2000000");
    set(/Distance one way/i, "0");
    set(/Minimum establishment fee/i, "150000");
    // 2,000,000 x 2.5% = 50,000 < 150,000 floor; no haulage
    expect(value("Establishment")).toMatch(/150,000$/);
    expect(value("Total mobilisation")).toMatch(/150,000$/);
    expect(value("As a share of the contract")).toBe("7.50");
  });

  it("keeps decimals in the haulage cost", () => {
    open();
    set(/Distance one way/i, "12.5");
    set(/Round trips/i, "3");
    set(/Cost per km/i, "1.75");
    // 12.5 x 2 x 3 x 1.75 = 131.25
    expect(value("Transport")).toMatch(/131\.25$/);
  });

  it("refuses a negative figure and an empty contract sum, then recovers", () => {
    open();
    set(/Round trips/i, "-1");
    expect(screen.getByText("Trips cannot be negative.")).toBeInTheDocument();
    expect(screen.queryByText("Total mobilisation")).not.toBeInTheDocument();
    set(/Round trips/i, "6");
    set(/Contract sum/i, "");
    expect(screen.getByText("Contract sum must be a positive number.")).toBeInTheDocument();
    set(/Contract sum/i, "25000000");
    expect(value("Total mobilisation")).toMatch(/1,975,000$/);
  });

  it("does not treat a cleared establishment percentage as zero", () => {
    open();
    set(/Establishment \(%\)/i, "");
    expect(screen.queryByText("Total mobilisation")).not.toBeInTheDocument();
    expect(screen.getByText(/Enter the establishment percentage/i)).toBeInTheDocument();
  });
});
