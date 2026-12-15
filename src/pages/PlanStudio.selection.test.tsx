/**
 * Regressions for selections that outlived what they pointed at.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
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

const board = () =>
  document.querySelector('[data-tutorial="board"]') as HTMLElement;
const wallLine = () =>
  document.querySelector("[data-wall-id] line")!.getAttribute("x1");

beforeEach(() => {
  window.localStorage.clear();
});

describe("Plan Studio selections", () => {
  // Regression: adding (and so choosing) a room after a hand-drawn wall had
  // been chosen left the wall holding the keyboard, so the arrow keys moved
  // the wall instead of the new room.
  it("hands the arrow keys to a room chosen after a wall", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add a wall" }));
    expect(document.querySelector("[data-wall-selected]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    expect(document.querySelector("[data-wall-selected]")).toBeNull();

    const before = wallLine();
    fireEvent.keyDown(board(), { key: "ArrowRight" });
    expect(wallLine()).toBe(before);
  });
});
