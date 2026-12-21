/**
 * Behavioural tests for site clearance, against hand-worked figures:
 *   topsoil = area x strip; loose = topsoil x 1.3; loads = ceil(loose / truck)
 *   machine days = area / productivity (by vegetation class)
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SiteClearance from "@/pages/SiteClearance";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function open() {
  render(
    <MemoryRouter>
      <SiteClearance />
    </MemoryRouter>,
  );
}
const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const value = (label: string) => {
  const card = screen.getByText(label, { selector: "p" }).parentElement as HTMLElement;
  return within(card).getAllByText(/./)[1].textContent ?? "";
};

describe("Site clearance, as a visitor uses it", () => {
  it("shows the default 600 m² light-shrub site worked by hand", () => {
    open();
    // 600 x 0.15 = 90; x 1.3 = 117; 117 / 8 = 14.6 -> 15 loads; 600 / 1200 = 0.5 days
    expect(value("Cleared area")).toBe("600");
    expect(value("In square feet")).toBe("6458");
    expect(value("Topsoil stripped")).toBe("90.00");
    expect(value("Bulked spoil")).toBe("117.00");
    expect(value("Tipper loads")).toBe("15");
    expect(value("Clearing time")).toBe("0.5");
  });

  it("picking trees and stumps slows clearing to that class's rate", () => {
    open();
    fireEvent.change(screen.getByLabelText(/Vegetation/i), { target: { value: "heavy_trees" } });
    expect(screen.getByLabelText(/Productivity/i)).toHaveValue(300);
    expect(value("Clearing time")).toBe("2.0"); // 600 / 300
  });

  it("an exact number of loads is not rounded up to one more", () => {
    open();
    set(/Area to clear/i, "800");
    set(/Topsoil strip/i, "0.1");
    // 800 x 0.1 = 80; x 1.3 = 104; 104 / 8 = 13 exactly
    expect(value("Bulked spoil")).toBe("104.00");
    expect(value("Tipper loads")).toBe("13");
  });

  it("a strip of 0 clears without carting any topsoil", () => {
    open();
    set(/Topsoil strip/i, "0");
    expect(value("Topsoil stripped")).toBe("0.00");
    expect(value("Tipper loads")).toBe("0");
    expect(value("Clearing time")).toBe("0.5");
  });

  it("a cleared strip box asks for the depth instead of reading as 0", () => {
    open();
    set(/Topsoil strip/i, "");
    expect(screen.getByText(/Enter the topsoil strip depth/i)).toBeInTheDocument();
    expect(screen.queryByText("Tipper loads")).not.toBeInTheDocument();
  });

  it("a small plot shows under a tenth of a day, not 0.0 days", () => {
    open();
    set(/Area to clear/i, "40");
    fireEvent.change(screen.getByLabelText(/Vegetation/i), { target: { value: "grass" } });
    // 40 / 2000 = 0.02 machine days
    expect(value("Clearing time")).toBe("under 0.1");
  });

  it("refuses an empty area and a zero truck, then recovers", () => {
    open();
    set(/Area to clear/i, "");
    expect(screen.getByText("Area must be a positive number.")).toBeInTheDocument();
    set(/Area to clear/i, "600");
    set(/Truck capacity/i, "0");
    expect(screen.getByText("Truck capacity must be a positive number.")).toBeInTheDocument();
    set(/Truck capacity/i, "10");
    expect(value("Tipper loads")).toBe("12"); // 117 / 10 = 11.7
  });
});
