/**
 * Behavioural tests for the wall screeding calculator: a visitor adds a room,
 * types its length, width and height, records doors and windows, presses
 * Calculate and reads the area the page shows. Expected figures are worked by
 * hand: the four walls of the room minus a door at 0.8 × 2.4 m and a window at
 * 1.2 × 1.2 m, the fixed sizes the page tells the visitor it deducts.
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/useTemplates", () => ({
  useUserTemplates: vi.fn(() => ({ templates: [], loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import ScreedingCalculator from "@/pages/ScreedingCalculator";

function renderPage() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <ScreedingCalculator />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const type = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });

function addRoom(length: string, width: string, height: string) {
  fireEvent.click(screen.getByRole("button", { name: /Add Another Room/i }));
  type(screen.getByLabelText(/^Length \(m\)/), length);
  type(screen.getByLabelText(/^Width \(m\)/), width);
  type(screen.getByLabelText(/^Height \(m\)/), height);
}

function setOpenings(doors: number, windows: number) {
  const counts = screen.getAllByLabelText("Opening count");
  type(counts[0], String(doors));
  type(counts[1], String(windows));
}

const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Calculate .* Area/i }));

/**
 * The big total the result card prints, read back in square metres. The card
 * shows the visitor's area unit (m² or sq ft), so a sq ft figure is converted
 * once here and the hand-worked m² answers hold either way.
 */
function shownTotal(): number {
  const label = screen.getByText(/^Total .* Area$/);
  const text = label.nextElementSibling!.textContent ?? "";
  const value = Number(text.replace(/[^\d.]/g, "").replace(/\.$/, ""));
  return /sq ft/.test(text) ? value / 10.7639104 : value;
}

describe("Screeding calculator: what a visitor sees", () => {
  it("measures the four walls of a plain room", () => {
    renderPage();
    addRoom("4", "3", "3");
    calculate();
    // (4 + 3) × 2 × 3 = 42 m²
    expect(shownTotal()).toBeCloseTo(42, 1);
  });

  it("takes a door and a window off at the sizes it states", () => {
    renderPage();
    addRoom("4", "3", "3");
    setOpenings(1, 1);
    calculate();
    // 42 − 0.8 × 2.4 − 1.2 × 1.2 = 42 − 1.92 − 1.44 = 38.64 m²
    expect(shownTotal()).toBeCloseTo(38.64, 1);
  });

  it("doubles the area for two identical rooms", () => {
    renderPage();
    addRoom("4", "3", "3");
    type(screen.getByLabelText(/Quantity \(identical units\)/), "2");
    calculate();
    expect(shownTotal()).toBeCloseTo(84, 1);
  });

  it("says what is missing instead of showing a result", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Add Another Room/i }));
    type(screen.getByLabelText(/^Width \(m\)/), "3");
    type(screen.getByLabelText(/^Height \(m\)/), "3");
    calculate();
    expect(screen.queryByText(/^Total .* Area$/)).toBeNull();
    expect(screen.getAllByText(/length/i).length).toBeGreaterThan(1);
  });

  it("goes back to an empty form on Start Over", () => {
    renderPage();
    addRoom("4", "3", "3");
    calculate();
    expect(shownTotal()).toBeCloseTo(42, 1);
    fireEvent.click(screen.getByRole("button", { name: /Start Over/i }));
    expect(screen.queryByText(/^Total .* Area$/)).toBeNull();
    expect(
      screen.getByRole("button", { name: /Calculate .* Area/i }),
    ).toBeTruthy();
  });
});
