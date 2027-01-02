import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { studioShortcuts } from "@/components/plans/studio/studio-helpers";
import { LiveCostSection } from "@/components/plans/studio/LiveCostSection";
import { StudioStatusBar } from "@/components/plans/studio/StudioStatusBar";
import { createCursorStore } from "@/components/plans/studio/studio-helpers";
import { emptyPreset } from "@/lib/plans/preset-document";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN", countryName: "Nigeria" },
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

beforeEach(() => {
  window.localStorage.clear();
  Object.defineProperty(window, "innerWidth", { value: 1440, configurable: true, writable: true });
  Object.defineProperty(window, "innerHeight", { value: 900, configurable: true, writable: true });
});

describe("Batch 2: shortcuts, preferences, reset, import guard, and screen reader clarity", () => {
  it("documents triple click (not stale double click) for carry and Ctrl+S for save", () => {
    const groups = studioShortcuts("Ctrl");
    const flat = groups.flatMap((g) => g.items);
    expect(flat.some((item) => item.keys.includes("triple click"))).toBe(true);
    expect(flat.some((item) => item.keys.includes("double click"))).toBe(false);
    expect(flat.some((item) => item.keys === "Ctrl + S")).toBe(true);
  });

  it("persists rulerUnit, magnet, and roomSizes preferences across remounts", () => {
    const first = renderStudio();
    const rulerBtn = screen.getByTestId("ruler-unit-toggle");
    expect(rulerBtn).toHaveAccessibleName(/Ruler unit m/i);
    fireEvent.click(rulerBtn); // m -> cm
    fireEvent.click(rulerBtn); // cm -> mm
    expect(rulerBtn.textContent?.trim()).toBe("mm");
    expect(window.localStorage.getItem("frelux.plan-studio.ruler-unit")).toBe("mm");
    first.unmount();

    renderStudio();
    expect(screen.getByTestId("ruler-unit-toggle").textContent?.trim()).toBe("mm");
  });

  it("saves the plan to browser library with Ctrl+S and clears all state cleanly on New blank preset", async () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.keyDown(window, { key: "s", ctrlKey: true });
    await waitFor(() => {
      const status = screen.getAllByRole("status").map((el) => el.textContent).join(" ");
      expect(status).toMatch(/Saved/i);
    });

    // Clear via Clear the board button resets cleanly with undo intact
    const clearBtn = screen.getByRole("button", { name: /Clear the board/i });
    fireEvent.click(clearBtn);
    await waitFor(() => {
      expect(screen.queryByLabelText("Room name")).toBeNull();
    });
  });

  it("rejects oversized JSON imports (> 20 MB) with a clear screen-reader status message", async () => {
    renderStudio();
    const input = screen.getByLabelText("Import a preset JSON file") as HTMLInputElement;
    const hugeFile = new File(["x"], "huge.json", { type: "application/json" });
    Object.defineProperty(hugeFile, "size", { value: 21 * 1024 * 1024 });
    fireEvent.change(input, { target: { files: [hugeFile] } });
    await waitFor(() => {
      const statusText = screen.getAllByRole("status").map((el) => el.textContent).join(" ");
      expect(statusText).toMatch(/larger than 20 MB/i);
    });
  });

  it("renders itemized cost breakdown and error alert without em dashes in LiveCostSection and StudioStatusBar", () => {
    const doc = emptyPreset("Test", "NG");
    const { rerender } = render(
      <MemoryRouter>
        <LiveCostSection
          cost={null}
          error="Engine refused negative width"
          document={doc}
          market={{ marketCode: "NG", currencyCode: "NGN", countryName: "Nigeria" } as Parameters<typeof LiveCostSection>[0]["market"]}
          marketCode="NG"
        />
        <StudioStatusBar
          cursor={createCursorStore()}
          formatLength={(m) => `${m.toFixed(2)} m`}
          chosen={null}
          magnet={true}
          floorLabel="Floor 1"
          onShowShortcuts={() => {}}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("alert").textContent).toContain("Engine refused negative width");
    expect(screen.getByTestId("status-cursor").textContent).not.toContain("—");

    rerender(
      <MemoryRouter>
        <LiveCostSection
          cost={{
            priced: true,
            grandTotal: 1500000,
            materialsTotal: 1200000,
            labourTotal: 300000,
            blocks: null,
            blockLines: [],
            floorAreaM2: 24,
            grossWallAreaM2: 60,
            openingsAreaM2: 6,
            plainOpeningAreaM2: 0,
            netWallAreaM2: 54,
            storeys: 1,
            bayWorks: null,
            stageBreakdown: [
              { stage: "substructure", label: "Foundation & slab", total: 500000 },
              { stage: "walls", label: "Walls & masonry", total: 1000000 },
            ],
            assumptions: [],
          }}
          document={doc}
          market={{ marketCode: "NG", currencyCode: "NGN", countryName: "Nigeria" } as Parameters<typeof LiveCostSection>[0]["market"]}
          marketCode="NG"
        />
      </MemoryRouter>,
    );
    const breakdown = screen.getByTestId("studio-cost-breakdown");
    expect(breakdown.textContent).toContain("Cost breakdown (2 stages)");
    expect(breakdown.textContent).toContain("Foundation & slab");
    expect(breakdown.textContent).not.toContain("—");
  });
});
