/**
 * The plan drawer's second half: land, walls, openings and money (2026-12-10).
 *
 * These are behavioural, not structural: each test drives the controls a person
 * would use and then reads what the page says back. The point of every one is
 * that the drawing, the engine and the page agree.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import {
  BuildingSizeProvider,
  useBuildingSize,
} from "@/lib/measurement/building-size-context";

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

function SharedBuildingProbe() {
  const { building } = useBuildingSize();
  return (
    <p data-testid="shared-building">
      {building ? `${building.label}|${building.totals.floorAreaM2}` : "none"}
    </p>
  );
}

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
        <SharedBuildingProbe />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

/** The live cost panel, by its own accessible name. */
const costPanel = () =>
  screen.getByRole("region", { name: "Live cost of the drawing" });

/** The block figure the panel prints, as a number. */
const blockCount = (): number => {
  const label = within(costPanel()).getByText("Blocks");
  const value = label.nextElementSibling?.textContent ?? "";
  return Number(value.replace(/[^\d]/g, ""));
};

/** Start a plan with one room, so there is something to measure. */
const startWithRoom = () => {
  fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
};

describe("live cost", () => {
  beforeEach(() => window.localStorage.clear());

  it("prices the drawing as soon as there is a room, and updates as it grows", () => {
    renderStudio();
    expect(
      within(costPanel()).getByText(
        /Add a room or draw a wall and the quantities and cost appear here/,
      ),
    ).toBeDefined();

    startWithRoom();
    const firstBlocks = blockCount();
    expect(firstBlocks).toBeGreaterThan(0);

    // The cost is a real figure in the market's currency, not a placeholder.
    const costValue =
      within(costPanel()).getByTestId("studio-cost-total").textContent ?? "";
    expect(costValue).toMatch(/₦/);
    expect(Number(costValue.replace(/[^\d]/g, ""))).toBeGreaterThan(0);

    // A second room makes the building bigger, so it needs more blocks.
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    expect(blockCount()).toBeGreaterThan(firstBlocks);
  });

  it("says which lines the block count came from, and what the openings remove", () => {
    renderStudio();
    startWithRoom();
    expect(
      within(costPanel()).getByText(/blocks across \d+ lines?/),
    ).toBeDefined();
    expect(
      within(costPanel()).getByText(/Openings deduct .* from gross wall/),
    ).toBeDefined();
  });
});

describe("plot and setbacks", () => {
  beforeEach(() => window.localStorage.clear());

  it("starts with no plot, and says so", () => {
    renderStudio();
    expect(
      screen.getByText(/No plot chosen\. Pick one to check the plan/),
    ).toBeDefined();
  });

  it("takes a Nigerian plot preset and shows the buildable area", () => {
    renderStudio();
    startWithRoom();
    fireEvent.change(screen.getByLabelText("Plot size"), {
      target: { value: "50x100" },
    });
    // 15.24 m less 3 m each side is 9.24 m; 30.48 m less 6 m front and 3 m rear.
    expect(
      screen.getByText(/Buildable 9\.24 × 21\.48 m inside the setbacks/),
    ).toBeDefined();
    // The site plan is drawn, not merely described.
    expect(
      screen.getByRole("img", {
        name: /Site plan: a 15\.24 by 30\.48 metre plot/,
      }),
    ).toBeDefined();
  });

  it("fits a small house, and says how much room is to spare", () => {
    renderStudio();
    startWithRoom();
    fireEvent.change(screen.getByLabelText("Plot size"), {
      target: { value: "50x100" },
    });
    expect(screen.getByText(/The building fits\./)).toBeDefined();
    expect(screen.getByText(/to spare/)).toBeDefined();
  });

  it("refuses a plan that runs past a setback, and refuses to hand it over", () => {
    renderStudio();
    startWithRoom();
    fireEvent.change(screen.getByLabelText("Plot size"), {
      target: { value: "50x100" },
    });
    // Squeeze the land instead of growing the house: 2 m side setbacks on a
    // 15.24 m plot leave 11.24 m, and a 3.6 m room still fits, so narrow the
    // plot until the room cannot.
    fireEvent.change(screen.getByLabelText("Plot width (m)"), {
      target: { value: "8" },
    });
    expect(screen.getByText(/The building does not fit\./)).toBeDefined();
    expect(screen.getByText(/too wide for the buildable area/)).toBeDefined();

    fireEvent.click(
      screen.getByRole("button", { name: /Use in the calculators/ }),
    );
    expect(screen.getByText(/Fix the errors first/)).toBeDefined();
    expect(screen.getByTestId("shared-building").textContent).toBe("none");
  });

  it("stops checking when the plot is removed", () => {
    renderStudio();
    startWithRoom();
    fireEvent.change(screen.getByLabelText("Plot size"), {
      target: { value: "50x100" },
    });
    fireEvent.change(screen.getByLabelText("Plot size"), {
      target: { value: "none" },
    });
    expect(
      screen.getByText(/No plot chosen\. Pick one to check the plan/),
    ).toBeDefined();
  });
});

describe("wall thickness", () => {
  beforeEach(() => window.localStorage.clear());

  it("starts at the Nigerian 225 mm outer wall and 150 mm partitions", () => {
    renderStudio();
    const external = screen.getByLabelText(
      "External wall thickness",
    ) as HTMLSelectElement;
    const internal = screen.getByLabelText(
      "Internal wall thickness",
    ) as HTMLSelectElement;
    expect(external.value).toBe("225");
    expect(internal.value).toBe("150");
  });

  it("stores the thickness with the drawing, so it is still there after a save", () => {
    renderStudio();
    startWithRoom();
    fireEvent.change(screen.getByLabelText("Internal wall thickness"), {
      target: { value: "125" },
    });
    fireEvent.change(screen.getByLabelText("External wall thickness"), {
      target: { value: "225" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));

    // The thickness is part of the plan, not a page setting: it travels with the
    // document, which is what the engine reads on the next visit.
    const stored = JSON.parse(
      window.localStorage.getItem("frelux.preset-studio.v1") ?? "[]",
    ) as { document: { walls?: { internalThicknessMm: number } } }[];
    expect(stored.length).toBeGreaterThan(0);
    expect(stored[0].document.walls?.internalThicknessMm).toBe(125);
  });
});

describe("the opening palette", () => {
  beforeEach(() => window.localStorage.clear());

  it("places a named standard size on the chosen wall in one click", () => {
    renderStudio();
    startWithRoom();

    const deducted = (): number => {
      const line =
        within(costPanel()).getByText(/Openings deduct .* from gross wall/)
          .textContent ?? "";
      return Number(line.match(/deduct ([\d.]+) m²/)?.[1] ?? "0");
    };

    const before = deducted();
    fireEvent.click(
      screen.getByRole("button", { name: /Sliding window 1800 × 1200/ }),
    );

    // The 1800 x 1200 window is 2.16 m² of wall, and it is added to whatever the
    // room already had (its first placement carries the counted door and window
    // onto walls, so those are deducted too).
    // Within a hundredth of a square metre: both figures are printed rounded to
    // two decimals, so the difference is read from two rounded numbers.
    expect(Math.abs(deducted() - (before + 2.16))).toBeLessThan(0.02);
    // The size is on the drawing, in the room's own opening list.
    expect(screen.getByText(/1800/)).toBeDefined();
  });

  it("offers the security door at 1200 x 2100 as the owner asked", () => {
    renderStudio();
    startWithRoom();
    expect(
      screen.getByRole("button", { name: /Security door 1200 × 2100/ }),
    ).toBeDefined();
  });
});
