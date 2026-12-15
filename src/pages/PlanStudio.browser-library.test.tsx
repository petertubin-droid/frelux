/**
 * Regressions for plans saved in this browser.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { emptyPreset } from "@/lib/plans/preset-document";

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

const STORAGE_KEY = "frelux.preset-studio.v1";

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const goodPlan = {
  ...emptyPreset("Good bungalow"),
  rooms: [
    {
      id: "living",
      name: "Living",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 5,
      h: 4,
      ceilingM: 3,
      doors: 1,
      windows: 1,
      floor: 0,
    },
  ],
};

beforeEach(() => window.localStorage.clear());

describe("Plan Studio: plans saved in this browser", () => {
  // Regression: a damaged saved entry reached the list and the page crashed
  // reading its room count, taking every other saved plan with it.
  it("skips a damaged saved plan and still lists the good ones", () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: "broken", name: "Broken plan", document: { rooms: "nope" } },
        { id: "half", name: "Half plan", document: {} },
        {
          id: "good",
          name: "Good bungalow",
          savedAt: "2026-12-01T00:00:00.000Z",
          document: goodPlan,
        },
      ]),
    );
    renderStudio();
    expect(screen.getByText("Good bungalow")).toBeDefined();
    expect(screen.queryByText("Broken plan")).toBeNull();
    expect(screen.queryByText("Half plan")).toBeNull();
  });

  // Regression: a refused write (storage full or blocked) still said "Saved".
  it("says the plan was not saved when the browser refuses the write", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    const storage = window.localStorage;
    const original = storage.setItem;
    storage.setItem = (key: string, value: string) => {
      if (key === STORAGE_KEY) {
        throw new DOMException("full", "QuotaExceededError");
      }
      original.call(storage, key, value);
    };
    try {
      fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    } finally {
      storage.setItem = original;
    }
    expect(screen.getByText(/Not saved: this browser's storage/)).toBeDefined();
    expect(screen.queryByText(/in this browser\.$/)).toBeNull();
  });

  it("still confirms a save the browser accepted", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    expect(
      screen.getAllByText(/Saved ".*" in this browser\./).length,
    ).toBeGreaterThan(0);
  });
});
