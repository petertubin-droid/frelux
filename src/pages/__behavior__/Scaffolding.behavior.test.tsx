/**
 * Behavioural tests for the scaffolding page, against hand-worked figures:
 *   face = perimeter x height; lifts = ceil(H / lift); bays = ceil(P / bay)
 *   standards = 2 (bays + 1); ledgers = 2 x bays x lifts; transoms = (bays + 1) x lifts
 *   boards = lifts x bays x boards per bay; ties = ceil(P / tie) x ceil(H / tie)
 *   hire = face x rate x weeks
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Scaffolding from "@/pages/Scaffolding";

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
      <Scaffolding />
    </MemoryRouter>,
  );
}
const field = (label: RegExp) => screen.getByLabelText(label);
const set = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const value = (label: string) => {
  const card = screen.getByText(label, { selector: "p" }).parentElement as HTMLElement;
  return within(card).getAllByText(/./)[1].textContent ?? "";
};

describe("Scaffolding, as an estimator uses it", () => {
  it("shows the default 48 m x 6 m face worked by hand, with no hire until a rate is typed", () => {
    open();
    // 48 x 6 = 288; 6 / 2 = 3 lifts; 48 / 2.4 = 20 bays; 2 x 21 = 42; 2 x 20 x 3 = 120;
    // 21 x 3 = 63; 3 x 20 x 4 = 240; 12 x 2 = 24 ties
    expect(value("Face area")).toBe("288.00");
    expect(value("In square feet")).toBe("3100");
    expect(value("Lifts")).toBe("3");
    expect(value("Bays")).toBe("20");
    expect(value("Standards")).toBe("42");
    expect(value("Ledgers")).toBe("120");
    expect(value("Transoms")).toBe("63");
    expect(value("Boards")).toBe("240");
    expect(value("Ties")).toBe("24");
    expect(screen.queryByText("Hire", { selector: "p" })).not.toBeInTheDocument();
  });

  it("prices the hire on the face area", () => {
    open();
    set(/Hire rate per m2/i, "150");
    // 288 x 150 x 4 = 172,800
    expect(value("Hire")).toBe("₦172,800");
    set(/Hire period/i, "6");
    expect(value("Hire")).toBe("₦259,200");
  });

  it("a rate with no hire period says so instead of quietly leaving hire off", () => {
    open();
    set(/Hire rate per m2/i, "150");
    set(/Hire period/i, "");
    expect(screen.getByText("Enter the hire period to price the hire.")).toBeInTheDocument();
    expect(screen.queryByText("Hire", { selector: "p" })).not.toBeInTheDocument();
    expect(value("Face area")).toBe("288.00");
  });

  it("refuses a negative rate and part of a board", () => {
    open();
    set(/Hire rate per m2/i, "-5");
    expect(screen.getByRole("alert")).toHaveTextContent("The hire rate cannot be negative.");
    set(/Hire rate per m2/i, "");
    set(/Boards per bay/i, "4.5");
    expect(screen.getByRole("alert")).toHaveTextContent(/whole number/);
    set(/Boards per bay/i, "3");
    expect(value("Boards")).toBe("180"); // 3 x 20 x 3
  });

  it("names a cleared box", () => {
    open();
    set(/Lift height/i, "");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the lift height.");
    set(/Lift height/i, "1.5");
    // 6 / 1.5 = 4 lifts exactly, not 5
    expect(value("Lifts")).toBe("4");
  });

  it("a feet market measures in feet and prices hire per square foot", () => {
    where.length = "feet";
    where.currency = { code: "USD", symbol: "$" };
    open();
    expect(field(/^Units/i)).toHaveValue("ft");
    expect(field(/Perimeter \(ft\)/i)).toHaveValue(160);
    // 160 x 20 = 3,200 ft2 = 297.29 m2; 20 / 6.5 -> 4 lifts; 160 / 7 -> 23 bays;
    // 48 standards; 2 x 23 x 4 = 184; 24 x 4 = 96; 4 x 23 x 4 = 368; 13 x 2 = 26 ties
    expect(value("Face area")).toBe("3200");
    expect(value("In square metres")).toBe("297.29");
    expect(value("Lifts")).toBe("4");
    expect(value("Bays")).toBe("23");
    expect(value("Standards")).toBe("48");
    expect(value("Ledgers")).toBe("184");
    expect(value("Transoms")).toBe("96");
    expect(value("Boards")).toBe("368");
    expect(value("Ties")).toBe("26");
    set(/Hire rate per ft2/i, "1.5");
    // 3,200 x 1.50 x 4 = 19,200
    expect(value("Hire")).toBe("$19,200");
  });

  it("switching units converts the boxes and the rate, and back again", () => {
    open();
    set(/Hire rate per m2/i, "150");
    fireEvent.change(field(/^Units/i), { target: { value: "ft" } });
    expect(field(/Perimeter \(ft\)/i)).toHaveValue(157.48);
    expect(field(/^Height \(ft\)/i)).toHaveValue(19.685);
    expect(field(/Hire rate per ft2/i)).toHaveValue(13.9355);
    // the same scaffold: 20 bays, 3 lifts, 288 m2
    expect(value("In square metres")).toBe("288.00");
    expect(value("Bays")).toBe("20");
    expect(value("Lifts")).toBe("3");
    fireEvent.change(field(/^Units/i), { target: { value: "m" } });
    expect(field(/Perimeter \(m\)/i)).toHaveValue(48);
    expect(field(/Hire rate per m2/i)).toHaveValue(150);
    expect(value("Hire")).toBe("₦172,800");
  });
});
