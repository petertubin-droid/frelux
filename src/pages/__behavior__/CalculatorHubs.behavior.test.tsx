import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ComponentType } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { track } from "@/lib/analytics";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ui/WorkWeatherBanner", () => ({
  WorkWeatherBanner: () => null,
}));
vi.mock("@/lib/analytics", async (orig) => ({
  ...(await orig<typeof import("@/lib/analytics")>()),
  track: vi.fn(),
}));

// The hubs only choose which calculator to show; each calculator has its own
// behaviour file, so here they are stand-ins that name themselves.
const stub = (name: string) => ({
  default: () => <p data-testid="calculator">{name}</p>,
});
vi.mock("@/pages/FinishEstimator", () => stub("FinishEstimator"));
vi.mock("@/pages/TyroleneEstimator", () => stub("TyroleneEstimator"));
vi.mock("@/pages/MineralStoneCalculator", () => stub("MineralStoneCalculator"));
vi.mock("@/pages/StuccoCalculator", () => stub("StuccoCalculator"));
vi.mock("@/pages/MaintenancePlanner", () => stub("MaintenancePlanner"));
vi.mock("@/pages/PaintCalculator", () => stub("PaintCalculator"));
vi.mock("@/pages/CostEstimator", () => stub("CostEstimator"));
vi.mock("@/pages/PaintingEstimator", () => stub("PaintingEstimator"));
vi.mock("@/pages/ScreedingCalculator", () => stub("ScreedingCalculator"));
vi.mock("@/pages/ScreedingCostEstimator", () => stub("ScreedingCostEstimator"));
vi.mock("@/pages/PopCeilingCalculator", () => stub("PopCeilingCalculator"));
vi.mock("@/pages/PopCeilingCostEstimator", () => stub("PopCeilingCostEstimator"));
vi.mock("@/pages/TileCalculator", () => stub("TileCalculator"));
vi.mock("@/pages/TileCostEstimator", () => stub("TileCostEstimator"));

import FinishingCalculatorHub from "@/pages/FinishingCalculatorHub";
import PaintingCalculatorHub from "@/pages/PaintingCalculatorHub";
import ScreedingCalculatorHub from "@/pages/ScreedingCalculatorHub";
import PopCeilingCalculatorHub from "@/pages/PopCeilingCalculatorHub";
import TileCalculatorHub from "@/pages/TileCalculatorHub";

interface Hub {
  name: string;
  Page: ComponentType;
  key: string;
  /** default tab label and calculator */
  first: [string, string];
  /** another tab, its mode and calculator */
  other: [string, string, string];
}

const HUBS: Hub[] = [
  {
    name: "Finishing",
    Page: FinishingCalculatorHub,
    key: "finishing",
    first: ["Compare Finishes", "FinishEstimator"],
    other: ["Stucco", "stucco", "StuccoCalculator"],
  },
  {
    name: "Painting",
    Page: PaintingCalculatorHub,
    key: "painting",
    first: ["Paint Buckets", "PaintCalculator"],
    other: ["Project Estimate", "room-estimate", "PaintingEstimator"],
  },
  {
    name: "Screeding",
    Page: ScreedingCalculatorHub,
    key: "screeding",
    first: ["Quantity", "ScreedingCalculator"],
    other: ["Cost Estimate", "cost", "ScreedingCostEstimator"],
  },
  {
    name: "POP ceiling",
    Page: PopCeilingCalculatorHub,
    key: "pop",
    first: ["Material Quantity", "PopCeilingCalculator"],
    other: ["Cost Estimate", "cost", "PopCeilingCostEstimator"],
  },
  {
    name: "Tile",
    Page: TileCalculatorHub,
    key: "tile",
    first: ["Tile Quantity", "TileCalculator"],
    other: ["Cost Estimate", "cost", "TileCostEstimator"],
  },
];

let search = "";
function Where() {
  search = useLocation().search;
  return null;
}

function open(Page: ComponentType, url = "/") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Page />
      <Where />
    </MemoryRouter>,
  );
}

const tab = (label: string) =>
  screen.getByRole("tab", { name: new RegExp(`^${label}$`) });

beforeEach(() => vi.mocked(track).mockClear());

describe.each(HUBS)("$name calculator hub, as a visitor uses it", (hub) => {
  it("opens on its first calculator with that tab selected", async () => {
    open(hub.Page);
    expect(await screen.findByTestId("calculator")).toHaveTextContent(hub.first[1]);
    expect(tab(hub.first[0])).toHaveAttribute("aria-selected", "true");
  });

  it("switches calculator from a tab click and keeps it in the link", async () => {
    open(hub.Page);
    await screen.findByTestId("calculator");
    fireEvent.click(tab(hub.other[0]));
    expect(await screen.findByText(hub.other[2])).toBeInTheDocument();
    expect(tab(hub.other[0])).toHaveAttribute("aria-selected", "true");
    expect(search).toBe(`?mode=${hub.other[1]}`);
    expect(track).toHaveBeenCalledWith(
      "calculator_tab_change",
      expect.objectContaining({ mode: hub.other[1] }),
    );
  });

  it("opens the calculator a shared link names", async () => {
    open(hub.Page, `/?mode=${hub.other[1]}`);
    expect(await screen.findByTestId("calculator")).toHaveTextContent(hub.other[2]);
  });

  it("opens the first calculator for a mistyped or retired mode, not an empty panel", async () => {
    open(hub.Page, "/?mode=no-such-mode");
    expect(await screen.findByTestId("calculator")).toHaveTextContent(hub.first[1]);
    expect(tab(hub.first[0])).toHaveAttribute("aria-selected", "true");
  });
});
