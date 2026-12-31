/**
 * Behavioral, accessibility, and global-readiness tests for the pre-loaded
 * Nigerian house templates in Plan Studio.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "../PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

const marketState = vi.hoisted(() => ({
  code: "NG",
  countryName: "Nigeria",
  currencyCode: "NGN",
  currencySymbol: "₦",
}));

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: {
      marketCode: marketState.code,
      countryName: marketState.countryName,
      currencyCode: marketState.currencyCode,
    },
    marketCode: marketState.code,
  }),
  useSeoOfferCurrency: () => marketState.currencyCode,
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: marketState.currencyCode,
    projectCurrencySymbol: marketState.currencySymbol,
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

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", "/plan-studio");
  marketState.code = "NG";
  marketState.countryName = "Nigeria";
  marketState.currencyCode = "NGN";
  marketState.currencySymbol = "₦";
  Object.defineProperty(window, "innerWidth", {
    value: 1440,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, "innerHeight", {
    value: 900,
    configurable: true,
    writable: true,
  });
});

describe("Plan Studio pre-loaded Nigerian house templates", () => {
  it("shows 8 Nigerian house templates on the empty board and loads a 3BR Bungalow in one click", () => {
    renderStudio();

    const region = screen.getByTestId("empty-board-templates");
    expect(region).toHaveAttribute("role", "region");
    expect(region).toHaveAttribute("aria-label", "Nigerian house templates");
    expect(within(region).getAllByRole("button")).toHaveLength(8);
    expect(
      within(region).getByRole("button", { name: /3BR Bungalow/i }),
    ).toBeInTheDocument();
    expect(
      within(region).getByRole("button", { name: /Self-Contained \/ BQ/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("empty-template-3br-bungalow"));

    expect(screen.queryByTestId("empty-board-templates")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Plan name" })).toHaveValue(
      "3BR Bungalow (Starter)",
    );
    expect(
      screen.getByRole("button", { name: /Use in the calculators/i }),
    ).toBeEnabled();
  });

  it("also exposes the 8 templates in the Start, read & library drawer", () => {
    renderStudio();

    const section = screen.getByTestId("starter-templates-section");
    expect(within(section).getAllByRole("button")).toHaveLength(8);
    fireEvent.click(screen.getByTestId("starter-template-4br-duplex"));

    expect(screen.getByRole("textbox", { name: "Plan name" })).toHaveValue(
      "4BR Duplex (Starter)",
    );
  });

  it("uses neutral starter labels when opened in a non-NG market", () => {
    marketState.code = "GB";
    marketState.countryName = "United Kingdom";
    marketState.currencyCode = "GBP";
    marketState.currencySymbol = "£";

    renderStudio();

    const region = screen.getByTestId("empty-board-templates");
    expect(region).toHaveAttribute("aria-label", "Starter house templates");
    expect(
      within(region).queryByRole("button", { name: /Self-Contained \/ BQ/i }),
    ).not.toBeInTheDocument();
    expect(
      within(region).getByRole("button", { name: /Studio Unit/i }),
    ).toBeInTheDocument();
  });
});
