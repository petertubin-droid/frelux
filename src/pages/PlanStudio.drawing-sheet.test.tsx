/**
 * The studio's Drawing view: the plan on the board printed in the presets' hand.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ market: { marketCode: "NG", currencyCode: "NGN" }, marketCode: "NG" }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({ projectCurrencyCode: "NGN", projectCurrencySymbol: "₦" }),
}));

const renderStudio = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

// Each case starts from an empty browser. The studio autosaves on a timer, so on
// a slow run the first case's preset was still in storage when the second case
// opened /plan-studio, and the "nothing drawn" prompt never showed.
beforeEach(() => window.localStorage.clear());

describe("Plan Studio drawing sheet", () => {
  it("prints the loaded preset as an architectural sheet and returns to the board", { timeout: 30000 }, async () => {
    renderStudio("/plan-studio?type=2br-bungalow&plan=2br-bungalow-economy-a");
    await screen.findAllByRole("button", { name: /Bedroom/i });
    fireEvent.click(screen.getByRole("button", { name: "Drawing" }));
    const sheet = screen.getByTestId("studio-drawing-sheet");
    const svg = sheet.querySelector("svg");
    expect(svg).toBeTruthy();
    expect(svg!.innerHTML).toContain("SCALE 1:100");
    expect(sheet.querySelectorAll("[data-drawn-opening]").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Drawing" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Back to the board" }));
    expect(screen.queryByTestId("studio-drawing-sheet")).toBeNull();
    expect(document.querySelector("[data-board-size]")).toBeTruthy();
  });

  it("shows a prompt instead of a blank sheet when nothing is drawn", { timeout: 30000 }, () => {
    renderStudio("/plan-studio");
    fireEvent.click(screen.getByRole("button", { name: "Drawing" }));
    expect(screen.getByText(/Add a room on the board to see the drawing/)).toBeInTheDocument();
  });
});
