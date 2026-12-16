/**
 * Behavioural tests for the tile calculator: a visitor types a floor, a tile
 * size, tiles per box and a box price, presses Calculate Tiles and reads the
 * estimate. Expected figures are worked by hand from the page's own formula:
 * tiles = ceil(area × (1 + waste) ÷ tile area), boxes = ceil(tiles ÷ per box).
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

import TileCalculator from "@/pages/TileCalculator";

async function renderPage() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <TileCalculator />
      </ToastProvider>
    </MemoryRouter>,
  );
  await screen.findByLabelText(/^Floor length/);
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function floor(length: string, width: string, pricePerBox = "10000") {
  type(/^Floor length/, length);
  type(/^Floor width/, width);
  type(/^Price per box/, pricePerBox);
  fireEvent.click(screen.getByRole("button", { name: /^Calculate Tiles$/ }));
}

/** The figure printed beside a result line, as a number. */
function line(name: string): number {
  const label = screen.getAllByText(name, { exact: true })[0];
  const text = label.parentElement!.textContent ?? "";
  const m = text.slice(name.length).match(/[\d,]+(?:\.\d+)?/);
  if (!m) throw new Error(`no figure beside ${name}: ${text}`);
  return Number(m[0].replace(/,/g, ""));
}

describe("Tile calculator: what a visitor sees", () => {
  it("counts tiles and boxes for a 4 × 3 m floor with 300 mm tiles", async () => {
    await renderPage();
    floor("4", "3");
    await screen.findByText("Your Tile Estimate");
    // 12 m² × 1.10 ÷ 0.09 m² = 146.7 → 147 tiles; 147 ÷ 11 = 13.4 → 14 boxes
    expect(line("Gross area")).toBe(12);
    expect(line("Tiles needed")).toBe(147);
    expect(line("Boxes needed")).toBe(14);
    expect(line("Tile cost")).toBe(140000);
  });

  it("keeps the tiles in the grand total when other prices are blank", async () => {
    await renderPage();
    floor("4", "3");
    await screen.findByText("Your Tile Estimate");
    // Adhesive, grout and spacer prices are left empty: they are excluded,
    // not allowed to wipe the 14 × ₦10,000 of tiles out of the total.
    expect(line("Grand total")).toBe(140000);
  });

  it("scales with identical surfaces", async () => {
    await renderPage();
    type(/^Number of identical surfaces/, "3");
    floor("4", "3");
    await screen.findByText("Your Tile Estimate");
    // 36 m² × 1.10 ÷ 0.09 = 440 tiles → 40 boxes
    expect(line("Gross area")).toBe(36);
    expect(line("Tiles needed")).toBe(440);
    expect(line("Boxes needed")).toBe(40);
  });

  it("shows no estimate until the floor is measured", async () => {
    await renderPage();
    type(/^Price per box/, "10000");
    fireEvent.click(screen.getByRole("button", { name: /^Calculate Tiles$/ }));
    expect(screen.queryByText("Your Tile Estimate")).toBeNull();
  });
});
