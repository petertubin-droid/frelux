/**
 * Behavioural tests for the borehole water system page: a visitor moves the
 * sliders and selects, and the tank, demand and market follow.
 *
 * Tank sizing, worked by hand from the engine: daily demand = occupants ×
 * the market's litres per person; the reserve is 1.5 days of it; the 2.5
 * m³/h pump covers the morning peak (2.8 × the hourly average) at these
 * sizes, so the tank is the next commercial size above the reserve.
 *   Nigeria, 6 × 150 = 900 L → 1350 L → 1,500 L tank.
 *   Nigeria, 20 × 250 = 5000 L → 7500 L → 7,500 L tank.
 *   United States, 6 × 300 = 1800 L → 2700 L → 3,000 L tank.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const marketState = vi.hoisted(() => ({ code: "NG" }));
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({ ...actual.useMarket(), marketCode: marketState.code }),
  };
});
vi.mock("@/components/tools/BoreholeWaterSystemAnimation", () => ({
  default: () => null,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import BoreholeWaterSystemEstimator from "@/pages/BoreholeWaterSystemEstimator";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";

const renderPage = () =>
  render(
    <MemoryRouter>
      <BoreholeWaterSystemEstimator />
    </MemoryRouter>,
  );
const slide = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
const pick = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
/** The litres on the "Overhead Tank" card. */
const tank = () => {
  const label = screen.getByText(/Overhead\s+Tank/, { selector: "span" });
  return label.nextElementSibling?.textContent?.replace(/\u00a0/g, " ").trim();
};
const optionText = (value: string) =>
  (
    document.querySelector(
      `#tier-select option[value="${value}"]`,
    ) as HTMLOptionElement
  ).textContent;

describe("Borehole water system: what a visitor sees", () => {
  beforeEach(() => {
    marketState.code = "NG";
    publishEntitlement({ isPaid: true, isAdmin: false });
  });
  afterEach(() => resetEntitlement());

  it("sizes the tank from the default household", () => {
    renderPage();
    expect(tank()).toBe("1,500 L");
  });

  it("grows the tank with occupants and consumption", () => {
    renderPage();
    slide("occupants-num", "20");
    pick("tier-select", "urban_high");
    expect(tank()).toBe("7,500 L");
  });

  it("starts on the visitor's own market, not Nigeria", () => {
    marketState.code = "US";
    renderPage();
    expect(
      (screen.getByLabelText("Stand market") as HTMLSelectElement).value,
    ).toBe("US");
    // US demand is 300 L a person, so six people need a 3,000 L tank.
    expect(tank()).toBe("3,000 L");
  });

  it("lists the market's own litres per person in the demand choices", () => {
    marketState.code = "US";
    renderPage();
    expect(optionText("rural_basic")).toBe(
      "Basic Residential / Rural (150 L/capita/day)",
    );
    expect(optionText("suburban_standard")).toBe(
      "Standard Suburban Household (300 L/capita/day)",
    );
    expect(optionText("urban_high")).toBe(
      "Luxury / High Consumption (400 L/capita/day)",
    );
  });

  it("keeps a visitor outside the listed markets on their own market", () => {
    marketState.code = "AU";
    renderPage();
    expect(
      (screen.getByLabelText("Stand market") as HTMLSelectElement).value,
    ).toBe("AU");
    expect(optionText("suburban_standard")).toBe(
      "Standard Suburban Household (200 L/capita/day)",
    );
  });

  it("re-sizes when the visitor switches the market by hand", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Stand market"), {
      target: { value: "US" },
    });
    expect(tank()).toBe("3,000 L");
  });

  it("keeps the static level above the bottom of a shallower well", () => {
    renderPage();
    // Default static level is 18 m; a 20 m well pulls it to 10 m.
    slide("depth-slider", "20");
    expect(
      (document.getElementById("static-level") as HTMLInputElement).value,
    ).toBe("10");
  });

  it("puts every input back on Start over", () => {
    marketState.code = "US";
    renderPage();
    slide("occupants-num", "20");
    slide("safe-yield", "6");
    fireEvent.change(screen.getByLabelText("Stand market"), {
      target: { value: "GB" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Start over" })[0]);
    expect(
      (document.getElementById("safe-yield") as HTMLInputElement).value,
    ).toBe("2.5");
    expect(
      (document.getElementById("occupants-num") as HTMLInputElement).value,
    ).toBe("6");
    expect(
      (screen.getByLabelText("Stand market") as HTMLSelectElement).value,
    ).toBe("US");
    expect(tank()).toBe("3,000 L");
  });
});

describe("Borehole water system: a free visitor", () => {
  beforeEach(() => {
    marketState.code = "NG";
  });
  afterEach(() => resetEntitlement());

  it("sees the sizing and the plan panel, with both CSV exports switched off", () => {
    publishEntitlement({ isPaid: false, isAdmin: false });
    renderPage();
    expect(tank()).toBe("1,500 L");
    expect(screen.getAllByText("What stays free").length).toBeGreaterThan(0);
    expect(
      screen.getByRole("button", { name: /Export BOQ CSV/ }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", {
        name: /Download Full Engineering Takeoff CSV/,
      }),
    ).toBeDisabled();
    expect(
      screen.getByText(/CSV export is part of a plan/),
    ).toBeInTheDocument();
  });

  it("gets both CSV exports on a plan", () => {
    publishEntitlement({ isPaid: true, isAdmin: false });
    renderPage();
    expect(screen.queryByText("What stays free")).toBeNull();
    expect(
      screen.getByRole("button", { name: /Export BOQ CSV/ }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", {
        name: /Download Full Engineering Takeoff CSV/,
      }),
    ).toBeEnabled();
  });
});
