/**
 * Behavioural tests for the preliminaries build-up, against hand-worked figures:
 *   time-related = staff x rate x weeks + facilities x weeks + standing x weeks
 *   percentage   = works x (insurance % + bond %) / 100
 *   fixed        = cleaning and handover
 *   total        = time-related + percentage + fixed, shown as a share of works
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Preliminaries from "@/pages/Preliminaries";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const where = vi.hoisted(() => ({ currency: { code: "NGN", symbol: "₦" } }));
vi.mock("@/lib/international/currency-context", () => ({
  useDisplayCurrency: () => ({ ...where.currency }),
}));
afterEach(() => {
  where.currency = { code: "NGN", symbol: "₦" };
});

function open() {
  render(
    <MemoryRouter>
      <Preliminaries />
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
const row = (label: string) =>
  screen.getByText(label, { selector: "td" }).closest("tr") as HTMLElement;

describe("Preliminaries, as an estimator builds them up", () => {
  it("shows the naira example worked by hand, with each basis in naira", () => {
    open();
    // 2 x 180,000 x 24 = 8,640,000 + 45,000 x 24 = 1,080,000 -> 9,720,000
    // 25,000,000 x 0.5% = 125,000; handover 250,000; total 10,095,000 = 40.38%
    expect(value("Time-related")).toBe("₦9,720,000");
    expect(value("Percentage")).toBe("₦125,000");
    expect(value("Fixed")).toBe("₦250,000");
    expect(value("Total preliminaries")).toBe("₦10,095,000");
    expect(value("As a share of the works")).toBe("40.38");
    expect(row("Site staff")).toHaveTextContent("2 x ₦180,000 per week x 24 weeks");
    expect(row("Site staff")).toHaveTextContent("₦8,640,000");
    expect(row("Site facilities")).toHaveTextContent("₦45,000 per week x 24 weeks");
  });

  it("only the time-related items move when the programme moves", () => {
    open();
    set(/Programme \(weeks\)/i, "30");
    // 2 x 180,000 x 30 = 10,800,000 + 45,000 x 30 = 1,350,000 -> 12,150,000
    expect(value("Time-related")).toBe("₦12,150,000");
    expect(value("Fixed")).toBe("₦250,000");
    expect(value("Percentage")).toBe("₦125,000");
    expect(value("Total preliminaries")).toBe("₦12,525,000");
    expect(value("As a share of the works")).toBe("50.10");
  });

  it("a cleared programme box is named instead of dropping every weekly cost", () => {
    open();
    set(/Programme \(weeks\)/i, "");
    expect(screen.getByRole("alert")).toHaveTextContent(/Enter the programme in weeks/);
    expect(screen.queryByText("Total preliminaries")).not.toBeInTheDocument();
    set(/Programme \(weeks\)/i, "0");
    // nothing weekly; 125,000 + 250,000 = 375,000 = 1.50%
    expect(value("Time-related")).toBe("₦0");
    expect(value("Total preliminaries")).toBe("₦375,000");
    expect(value("As a share of the works")).toBe("1.50");
  });

  it("a performance bond is charged on the works", () => {
    open();
    set(/Performance bond/i, "10");
    // 25,000,000 x 10% = 2,500,000 + insurance 125,000
    expect(row("Performance bond")).toHaveTextContent("₦2,500,000");
    expect(value("Percentage")).toBe("₦2,625,000");
    expect(value("Total preliminaries")).toBe("₦12,595,000");
  });

  it("refuses negative figures", () => {
    open();
    set(/Site staff/i, "-1");
    expect(screen.getByRole("alert")).toHaveTextContent("Staff count cannot be negative.");
  });

  it("outside naira the money boxes start empty and ask for local figures", () => {
    where.currency = { code: "GHS", symbol: "GH₵" };
    open();
    expect(field(/Measured works/i)).toHaveValue(null);
    expect(field(/Cost per staff per week \(GH₵\)/i)).toHaveValue(null);
    const prompt = screen.getByRole("alert");
    expect(prompt).toHaveTextContent(/measured works/);
    expect(prompt).toHaveTextContent(/cleaning and handover/);
    expect(prompt).toHaveTextContent(/in GHS/);
    set(/Measured works/i, "1500000");
    set(/Cost per staff per week/i, "3000");
    set(/Facilities per week/i, "800");
    set(/Cleaning and handover/i, "5000");
    // 2 x 3,000 x 24 = 144,000 + 800 x 24 = 19,200 -> 163,200;
    // 1,500,000 x 0.5% = 7,500; 5,000; total 175,700 = 11.71%
    expect(value("Time-related")).toBe("GH₵163,200");
    expect(value("Percentage")).toBe("GH₵7,500");
    expect(value("Total preliminaries")).toBe("GH₵175,700");
    expect(value("As a share of the works")).toBe("11.71");
    expect(row("Site staff")).toHaveTextContent("2 x GH₵3,000 per week x 24 weeks");
  });
});
