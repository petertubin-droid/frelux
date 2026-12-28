/**
 * The generator load list, as a visitor uses it.
 *
 * The estimator used to take a bracket on trust. Now the page can size the set
 * from the appliances, and the bracket it prices is the one that figure
 * recommends, so the two cannot disagree.
 *
 * The starting list is 20 bulbs at 20 W, 4 fans at 70 W, a 200 W fridge, two
 * 120 W televisions and a 750 W pump: 1,870 W running, with the pump the
 * largest motor at 3×, so 1,870 + 1,500 = 3,370 W at start. At 0.8 power
 * factor and a 20% margin that is 2.81 kVA running and 5.06 kVA at start, so
 * the 3.5 kVA set covers both (5.25 kVA momentary), and the bracket it maps to
 * on this page is 10 kVA.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import GeneratorEstimator from "@/pages/GeneratorEstimator";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <GeneratorEstimator />
    </MemoryRouter>,
  );
}

const sizing = () => screen.getByTestId("sizing-result");

describe("Generator load list", () => {
  it("sizes the starting list and states the running and surge figures", () => {
    renderPage();
    expect(
      within(sizing()).getByText("1.87 kW · 2.34 kVA"),
    ).toBeInTheDocument();
    expect(within(sizing()).getByText("4.21 kVA")).toBeInTheDocument();
    expect(within(sizing()).getByText("3.5 kVA")).toBeInTheDocument();
    expect(
      within(sizing()).getByText(/Continuous duty asked for: 2.81 kVA/),
    ).toBeInTheDocument();
  });

  it("sets the bracket the recommendation maps to", () => {
    renderPage();
    const select = screen.getByLabelText(/Generator size \(your choice\)/);
    fireEvent.change(select, { target: { value: "30kva" } });
    expect(select).toHaveValue("30kva");
    fireEvent.click(
      within(sizing()).getByRole("button", { name: /Use this size/ }),
    );
    expect(select).toHaveValue("10kva");
  });

  it("re-sizes when an appliance is added, and names the surge as the driver", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Add an appliance/ }));
    fireEvent.change(screen.getByLabelText("Appliance 6 name"), {
      target: { value: "Air conditioner" },
    });
    fireEvent.change(screen.getByLabelText("Appliance 6 watts"), {
      target: { value: "1500" },
    });
    fireEvent.change(screen.getByLabelText("Appliance 6 start factor"), {
      target: { value: "3" },
    });
    // 1,870 + 1,500 = 3,370 W running (4.21 kVA); surge 3,370 + 3,000 = 6,370 W
    // (7.96 kVA); × 1.2 = 9.56 kVA at start, so 1.5 × size ≥ 9.56 → 7.5 kVA.
    expect(within(sizing()).getByText(/7.96 kVA/)).toBeInTheDocument();
    expect(within(sizing()).getByText(/7.5 kVA/)).toBeInTheDocument();
    expect(
      within(sizing()).getByText(/starting surge, not the running load/),
    ).toBeInTheDocument();
  });

  it("removes a row and says which appliance is wrong when one is", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Remove appliance 5" }));
    expect(
      screen.queryByLabelText("Appliance 5 watts"),
    ).not.toBeInTheDocument();
    // Without the pump the surge no longer governs: 1,120 W running.
    expect(within(sizing()).getByText(/1.12 kW/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Appliance 1 watts"), {
      target: { value: "0" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/Light bulbs/);
  });
});
