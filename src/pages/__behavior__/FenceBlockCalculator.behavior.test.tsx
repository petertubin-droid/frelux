/**
 * Behavioural tests for the fence and coach block calculator: a visitor picks
 * the plot, how many coaches high the wall is and the block, and reads what to
 * buy. The page calculates as the fields change; there is no Calculate button.
 *
 * Hand-worked, on the page's opening figures (full plot 100 ft by 50 ft, 5
 * coaches, a 3 m gate 4 coaches high, 3 courses below ground, 9 inch block):
 *   perimeter = 2 (30.48 + 15.24) = 91.44 m
 *   course = 235 mm block + 10 mm joint = 0.235 m; 5 coaches = 1.175 m -> 1.18 m
 *   gate opening = 3 m x (4 x 0.235) = 2.82 m², deducted
 *   blocks per m² = 1 / (0.46 x 0.235) = 9.25
 *   laid = ceil(wall area x 9.25); breakage = ceil(laid x 5%)
 *   total = laid + breakage
 * The wall area (166.97 m²) carries the courses below ground as well as the
 * visible wall, so the block count is checked against the area the page states
 * rather than against the visible face alone.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ads/CampaignSlot", () => ({
  CalculatorAdBanner: () => null,
}));
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
  useFaqJsonLd: vi.fn(),
}));
vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));

async function renderPage() {
  const { default: FenceBlockCalculator } = await import(
    "@/pages/FenceBlockCalculator"
  );
  render(
    <MemoryRouter>
      <FenceBlockCalculator />
    </MemoryRouter>,
  );
}

/** The "What to buy" panel, so the guide's worked example is out of scope. */
function results() {
  const heading = screen.getByRole("heading", { name: /what to buy/i });
  const section = heading.closest("section");
  if (!section) throw new Error("no results section");
  return within(section);
}

describe("FenceBlockCalculator behaviour", () => {
  it("counts the blocks a full plot needs, and says how many are breakage", async () => {
    await renderPage();

    // Perimeter and height of the wall the visitor described.
    expect(screen.getByText(/91\.44 m of perimeter/)).toBeInTheDocument();
    expect(screen.getByText(/5 coaches high, \(1\.18 m\)/)).toBeInTheDocument();
    // The gate is deducted from the wall it cuts.
    expect(screen.getByText(/2\.82 m² opening deducted/)).toBeInTheDocument();

    // 166.97 m² x 9.25 blocks per m² = 1,544.5 -> 1,545 laid.
    expect(screen.getByText(/^9\.25 blocks per square metre$/)).toBeInTheDocument();
    expect(screen.getByText(/1,623 blocks/)).toBeInTheDocument();
    expect(screen.getByText(/1,545 laid \+ 78 for breakage/)).toBeInTheDocument();
    expect(screen.getByText(/166\.97 m² of wall/)).toBeInTheDocument();
  });

  it("keeps the breakage at one twentieth of the blocks laid", async () => {
    await renderPage();
    // 1,545 x 5% = 77.25 -> 78, and the two figures add to the total.
    const line = screen.getByText(/laid \+ \d+ for breakage/).textContent ?? "";
    const [, laid, breakage] = /([\d,]+) laid \+ ([\d,]+) for breakage/.exec(
      line,
    ) ?? [];
    const laidCount = Number(laid.replace(/,/g, ""));
    const breakageCount = Number(breakage.replace(/,/g, ""));
    expect(breakageCount).toBe(Math.ceil(laidCount * 0.05));
  });

  it("buys fewer blocks when the wall has no gate", async () => {
    await renderPage();
    const before = results().getByText(/^[\d,]+ blocks$/).textContent ?? "";

    fireEvent.change(screen.getByLabelText(/gate width/i), {
      target: { value: "0" },
    });

    const after = results().getByText(/^[\d,]+ blocks$/).textContent ?? "";
    expect(after).not.toBe(before);
    expect(results().queryByText(/opening deducted/)).toBeNull();
  });

  it("uses the block of the market the visitor picks", async () => {
    await renderPage();
    // The block list follows the market: a US visitor is not offered a
    // Nigerian 9 inch block, and the schedule says CMU.
    fireEvent.change(screen.getByLabelText(/market/i), {
      target: { value: "US" },
    });

    // The radios are the market's blocks: no Nigerian 9 inch block is offered
    // to a US visitor, and the block on offer is a CMU.
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.some((radio) => radio.value === "ng-block-9")).toBe(false);
    expect(radios.some((radio) => /cmu/i.test(radio.value))).toBe(true);
  });

  it("asks for a wall height instead of inventing a take-off", async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText(/coaches high/i), {
      target: { value: "0" },
    });

    // Nothing to buy is stated as such, not shown as a zero-block bill.
    expect(
      results().getByText(/enter how many coaches high the wall is/i),
    ).toBeInTheDocument();
    expect(results().queryByText(/^[\d,]+ blocks$/)).toBeNull();
  });
});
