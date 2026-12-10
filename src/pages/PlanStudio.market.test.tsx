/**
 * Plan Studio outside Nigeria: a US visitor working in feet.
 *
 * The drawing must still be measured, the panel must not print a naira sum as
 * dollars, the Nigerian plot names must not appear, and the plot boxes must
 * read and write in feet.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: {
      marketCode: "US",
      currencyCode: "USD",
      countryName: "United States",
    },
    marketCode: "US",
  }),
  useSeoOfferCurrency: () => "USD",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "USD",
    projectCurrencySymbol: "$",
  }),
}));

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const costPanel = () =>
  screen.getByRole("region", { name: "Live cost of the drawing" });

describe("Plan Studio in a market without reference prices", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem("frelux_unit_system", "imperial");
  });

  it("measures the drawing but says plainly it is not priced", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    const panel = costPanel();
    expect(within(panel).getByTestId("studio-cost-total").textContent).toBe(
      "Not priced",
    );
    expect(
      within(panel).getByText(/not priced in United States/),
    ).toBeDefined();
    expect(panel.textContent).not.toMatch(/₦|NGN/);
    const blocks = within(panel).getByText("Blocks").nextElementSibling;
    expect(
      Number((blocks?.textContent ?? "").replace(/[^\d]/g, "")),
    ).toBeGreaterThan(0);
    expect(
      within(panel).getByRole("link", { name: /Enter local prices/ }),
    ).toBeDefined();
  });

  it("offers no Nigerian plot names, only the visitor's own plot", () => {
    renderStudio();
    const select = screen.getByLabelText("Plot size") as HTMLSelectElement;
    const labels = Array.from(select.options).map((o) => o.textContent ?? "");
    expect(labels.some((l) => /full plot|half plot|two plots/.test(l))).toBe(
      false,
    );
    expect(labels.some((l) => /My plot/.test(l))).toBe(true);
  });

  it("starts a plot the building fits, and edits it in feet", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.change(screen.getByLabelText("Plot size"), {
      target: { value: "custom" },
    });
    expect(screen.getByText(/to spare/)).toBeDefined();

    const width = screen.getByLabelText("Plot width (ft)");
    // 30 ft is 9.14 m: 3.14 m between the side setbacks, narrower than the room.
    fireEvent.change(width, { target: { value: "30" } });
    fireEvent.blur(width);
    expect(screen.getByText(/too wide for the buildable area/)).toBeDefined();
    expect((width as HTMLInputElement).value).toBe("30");

    // 10 ft is 3.05 m: the 3 m side setbacks take all of it.
    fireEvent.change(width, { target: { value: "10" } });
    fireEvent.blur(width);
    // Said in the plot panel and listed with the plan's errors.
    expect(
      screen.getAllByText(/The setbacks leave no buildable area on this plot\./)
        .length,
    ).toBeGreaterThanOrEqual(2);
    fireEvent.click(
      screen.getByRole("button", { name: /Use in the calculators/ }),
    );
    expect(screen.getByText(/Fix the errors first/)).toBeDefined();
  });
});
