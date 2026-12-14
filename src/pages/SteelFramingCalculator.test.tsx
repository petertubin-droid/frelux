import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import {
  calculateSteelFraming,
  commonStudsForRun,
  defaultSteelFramingInput,
} from "@/lib/engineering/steel-framing";

/**
 * The page must show what the engine computes, in the market's own units, and
 * follow the visitor's edits. Expected figures come from the engine itself for
 * the same defaults, so the page cannot drift from the tested arithmetic.
 */

const market = vi.hoisted(() => ({ code: "GB" }));

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    marketCode: market.code,
    market: { currencySymbol: market.code === "US" ? "$" : "£" },
  }),
}));
vi.mock("@/lib/useTemplateLoader", () => ({
  useTemplateLoader: () => ({ templateData: null }),
}));
vi.mock("@/components/tools/ToolShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/templates/LoadTemplateButton", () => ({
  default: () => null,
}));
vi.mock("@/components/templates/SaveTemplateButton", () => ({
  default: () => null,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

import SteelFramingCalculator from "@/pages/SteelFramingCalculator";

const fmt = (v: number, dp = 0) =>
  v.toLocaleString(undefined, {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });

function renderPage() {
  return render(
    <MemoryRouter>
      <SteelFramingCalculator />
    </MemoryRouter>,
  );
}

function statValue(label: string) {
  const summary = screen.getByRole("region", { name: "Steel framing takeoff" });
  const tile = within(summary).getByText(label).parentElement!;
  return tile.querySelector("p:nth-of-type(2)")!.textContent;
}

describe("steel framing calculator page", () => {
  it("shows the engine's metric takeoff for the market defaults", () => {
    market.code = "GB";
    const expected = calculateSteelFraming(defaultSteelFramingInput("GB"));
    renderPage();
    expect(statValue("Steel mass")).toBe(
      `${fmt(expected.totals.steelMassWithAllowanceKg)} kg`,
    );
    expect(statValue("Anchors")).toBe(fmt(expected.totals.anchors));
    expect(statValue("Screws")).toBe(
      fmt(expected.totals.framingScrews + expected.totals.boardScrews),
    );
    expect(
      screen.getByRole("region", { name: "By section" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: /Member schedule/i }),
    ).toBeInTheDocument();
  });

  it("carries the engineer review badge and states it is a takeoff, not a design", () => {
    market.code = "GB";
    renderPage();
    const summary = screen.getByRole("region", {
      name: "Steel framing takeoff",
    });
    expect(
      within(summary).getByText(/Quantity takeoff only/i),
    ).toBeInTheDocument();
    expect(within(summary).getByText(/Engineer Review/i)).toBeInTheDocument();
  });

  it("recalculates when a wall gets longer", () => {
    market.code = "GB";
    const input = defaultSteelFramingInput("GB");
    renderPage();
    const field = screen.getAllByLabelText(/^Length/)[0] as HTMLInputElement;
    const longer = {
      ...input,
      walls: input.walls.map((w, i) =>
        i === 0 ? { ...w, lengthMm: w.lengthMm + 3000 } : w,
      ),
    };
    const expected = calculateSteelFraming(longer);
    fireEvent.change(field, {
      target: { value: String((input.walls[0].lengthMm + 3000) / 1000) },
    });
    expect(statValue("Steel mass")).toBe(
      `${fmt(expected.totals.steelMassWithAllowanceKg)} kg`,
    );
  });

  it("draws the first wall and follows an edit to it", () => {
    renderPage();
    const diagram = screen.getByTestId("steel-framing-diagram");
    const first = Number(diagram.dataset.studs);
    // The default first wall carries a window, so the drawing shows the studs
    // left after its opening is framed, not the bare layout count.
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(commonStudsForRun(12000, 600));

    const length = document.getElementById("sf-w0-l") as HTMLInputElement;
    fireEvent.change(length, { target: { value: "6" } });
    fireEvent.blur(length);

    const shorter = Number(
      screen.getByTestId("steel-framing-diagram").dataset.studs,
    );
    expect(shorter).toBeLessThan(first);
    expect(shorter).toBeLessThan(commonStudsForRun(6000, 600));
  });

  it("opens in imperial with SSMA sections for the United States", () => {
    market.code = "US";
    const expected = calculateSteelFraming(defaultSteelFramingInput("US"));
    renderPage();
    expect(statValue("Steel mass")).toBe(
      `${fmt(expected.totals.steelMassWithAllowanceKg / 0.45359237)} lb`,
    );
    expect(screen.getAllByText(/362S162/).length).toBeGreaterThan(0);
  });
});
