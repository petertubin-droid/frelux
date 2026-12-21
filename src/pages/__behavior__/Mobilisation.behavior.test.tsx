/**
 * Behavioural tests for the mobilisation page: a visitor types their contract
 * and haulage figures and reads transport, establishment and total back.
 *   transport     = one-way km x 2 x trips x cost per km
 *   establishment = max(floor, contract x %)
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Mobilisation from "@/pages/Mobilisation";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const where = vi.hoisted(() => ({
  currency: { code: "NGN", symbol: "₦" },
  length: "meters" as "meters" | "feet",
}));
vi.mock("@/lib/international/currency-context", () => ({
  useDisplayCurrency: () => ({ ...where.currency }),
}));
vi.mock("@/lib/international/market-context", async (orig) => {
  const actual = await orig<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({ ...actual.useMarket(), preferredLengthUnit: where.length }),
  };
});
afterEach(() => {
  where.currency = { code: "NGN", symbol: "₦" };
  where.length = "meters";
});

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
    expect(screen.getByText(/Enter your contract sum and your haulier's rate per km in NGN/)).toBeInTheDocument();
    expect(screen.queryByText("Total mobilisation")).not.toBeInTheDocument();
    set(/Contract sum/i, "0");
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

  it("outside naira asks for the visitor's own money figures instead of naira-sized ones", () => {
    where.currency = { code: "GHS", symbol: "GH₵" };
    open();
    expect(field(/Contract sum \(GH₵\)/i)).toHaveValue(null);
    expect(field(/Cost per km \(GH₵\)/i)).toHaveValue(null);
    expect(screen.getByText(/Enter your contract sum and your haulier's rate per km in GHS/)).toBeInTheDocument();
    expect(screen.queryByText("Total mobilisation")).not.toBeInTheDocument();
    set(/Contract sum/i, "1500000");
    set(/Cost per km/i, "12");
    // 45 x 2 x 6 x 12 = 6,480; 1,500,000 x 2.5% = 37,500; total 43,980 = 2.93%
    expect(value("Transport")).toBe("GH₵6,480");
    expect(value("Establishment")).toBe("GH₵37,500");
    expect(value("As a share of the contract")).toBe("2.93");
  });

  it("a feet market works in miles and states the working in miles", () => {
    where.currency = { code: "USD", symbol: "$" };
    where.length = "feet";
    open();
    expect(screen.getByLabelText(/Distance unit/i)).toHaveValue("mi");
    expect(field(/Distance one way \(mi\)/i)).toHaveValue(28);
    set(/Contract sum/i, "800000");
    set(/Cost per mile/i, "4");
    // 28 x 2 x 6 x 4 = 1,344; 800,000 x 2.5% = 20,000; total 21,344
    expect(value("Transport")).toBe("$1,344");
    expect(value("Total mobilisation")).toBe("$21,344");
    expect(screen.getByText(/28 mi x 2 x 6 trip\(s\) x 4 per mi = 1344\.00/)).toBeInTheDocument();
  });

  it("switching km to miles keeps the same journey and the same haulage bill", () => {
    open();
    // default 45 km at 2,500 per km -> 1,350,000 transport
    fireEvent.change(screen.getByLabelText(/Distance unit/i), { target: { value: "mi" } });
    // 45 / 1.609344 = 27.96 mi; 2,500 x 1.609344 = 4,023.36 per mile
    expect(field(/Distance one way \(mi\)/i)).toHaveValue(27.96);
    expect(field(/Cost per mile/i)).toHaveValue(4023.36);
    // 27.96 x 2 x 6 x 4,023.36 = 1,349,917.75 (the boxes round to 2 decimals)
    expect(value("Transport")).toBe("₦1,349,917.75");
    fireEvent.change(screen.getByLabelText(/Distance unit/i), { target: { value: "km" } });
    expect(field(/Distance one way \(km\)/i)).toHaveValue(45);
    expect(field(/Cost per km/i)).toHaveValue(2500);
  });
});
