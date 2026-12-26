/**
 * Behavioral tests for automatic drawing save and restore in Plan Studio:
 * debounced save as the user draws, immediate flush on pagehide/beforeunload,
 * restoration after refresh/remount, safe handling of corrupt JSON and storage
 * quota errors, ?plan= precedence, and clearing on blank/clear board.
 */

import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { emptyPreset } from "@/lib/plans/preset-document";
import { AUTOSAVE_STORAGE_KEY } from "@/lib/plans/studio-autosave";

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

const renderStudio = (initialPath = "/plan-studio") =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

describe("Plan Studio automatic save and restore", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("automatically saves edits after a short debounce without losing work", () => {
    renderStudio();
    expect(window.localStorage.getItem(AUTOSAVE_STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.change(screen.getByLabelText("Plan name"), {
      target: { value: "Oak Villa" },
    });

    act(() => {
      vi.advanceTimersByTime(450);
    });

    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const saved = JSON.parse(raw!);
    expect(saved.version).toBe(1);
    expect(saved.document.name).toBe("Oak Villa");
    expect(saved.document.rooms.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("studio-autosave-state")).toHaveAttribute(
      "data-autosave-state",
      "saved",
    );
  });

  it("flushes pending edits immediately on pagehide before debounce finishes", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.change(screen.getByLabelText("Plan name"), {
      target: { value: "Flash Save House" },
    });

    // No timer advance: user refreshes/exits immediately.
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });

    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!).document.name).toBe("Flash Save House");
  });

  it("restores the last autosaved drawing when the page reloads", () => {
    const savedDoc = {
      ...emptyPreset("Recovered Duplex", "NG"),
      rooms: [
        {
          id: "rec-living",
          name: "Recovered Lounge",
          spaceType: "living_room",
          x: 0,
          y: 0,
          w: 6,
          h: 5,
          ceilingM: 3,
          doors: 1,
          windows: 1,
          floor: 0,
        },
      ],
    };
    window.localStorage.setItem(
      AUTOSAVE_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: "2026-12-26T10:15:00.000Z",
        floor: 0,
        document: savedDoc,
      }),
    );

    renderStudio();

    expect(screen.getByLabelText("Plan name")).toHaveValue("Recovered Duplex");
    expect(screen.getByRole("status")).toHaveTextContent(
      /Restored your last drawing/i,
    );
    expect(screen.getByTestId("studio-autosave-state")).toHaveAttribute(
      "data-autosave-state",
      "saved",
    );
  });

  it("fails safely to a blank board when autosaved JSON is corrupted", () => {
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, "{not valid json");
    renderStudio();
    expect(screen.getByLabelText("Plan name")).toBeInTheDocument();
    expect(screen.queryByText(/Restored your last drawing/i)).toBeNull();
  });

  it("clears the autosaved draft when starting a new blank preset", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(window.localStorage.getItem(AUTOSAVE_STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByTitle("New blank preset"));
    expect(window.localStorage.getItem(AUTOSAVE_STORAGE_KEY)).toBeNull();
    expect(screen.queryByTestId("studio-autosave-state")).toBeNull();
  });

  it("shows Autosave off when localStorage refuses writes", () => {
    renderStudio();
    const storage = window.localStorage;
    const origSet = storage.setItem;
    storage.setItem = (key: string, value: string) => {
      if (key === AUTOSAVE_STORAGE_KEY) {
        throw new DOMException("full", "QuotaExceededError");
      }
      origSet.call(storage, key, value);
    };
    try {
      fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
      act(() => {
        vi.advanceTimersByTime(450);
      });
    } finally {
      storage.setItem = origSet;
    }
    expect(screen.getByTestId("studio-autosave-state")).toHaveAttribute(
      "data-autosave-state",
      "error",
    );
    expect(screen.getByTestId("studio-autosave-state")).toHaveTextContent(
      "Autosave off",
    );
  });
});
