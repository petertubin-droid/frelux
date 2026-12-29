/**
 * UI behavioral & regression tests for:
 * 1. Auto-saving an empty board when the user deletes all rooms/walls.
 * 2. Walls added/promoted along a room wall staying visible and editable after
 *    tapping another part of the board.
 * 3. Standalone walls shown and costed cleanly when no rooms exist.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "@/pages/PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import { LiveCostSection } from "@/components/plans/studio/LiveCostSection";
import { addRoom, emptyPreset } from "@/lib/plans/preset-document";
import { addWall } from "@/lib/plans/partition-walls";
import { planCost } from "@/lib/plans/plan-costing";
import { AUTOSAVE_STORAGE_KEY } from "@/lib/plans/studio-autosave";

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

describe("empty board auto-save in Plan Studio", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("auto-saves an empty board after deleting the last room and restores it empty on reload", () => {
    const first = renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    act(() => {
      vi.advanceTimersByTime(450);
    });
    const beforeRaw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    expect(beforeRaw).not.toBeNull();
    expect(JSON.parse(beforeRaw!).document.rooms.length).toBeGreaterThanOrEqual(
      1,
    );

    // Delete the room so the board is empty.
    const deleteBtn = screen.getByRole("button", {
      name: /Remove room|Delete room|Remove/i,
    });
    fireEvent.click(deleteBtn);
    act(() => {
      vi.advanceTimersByTime(450);
    });

    const afterRaw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    expect(afterRaw).not.toBeNull();
    const saved = JSON.parse(afterRaw!);
    expect(saved.allowEmpty).toBe(true);
    expect(saved.document.rooms).toHaveLength(0);
    expect(screen.getByTestId("studio-autosave-state")).toHaveAttribute(
      "data-autosave-state",
      "saved",
    );

    // Reload: board stays empty rather than resurrecting the deleted room.
    first.unmount();
    renderStudio();
    expect(document.querySelectorAll("[data-room-id]")).toHaveLength(0);
    expect(screen.getByTestId("studio-autosave-state")).toHaveAttribute(
      "data-autosave-state",
      "saved",
    );
  });
});

describe("walls along rooms persist visually and standalone walls are editable and costed", () => {
  it("keeps a wall along a room edge visible and clickable after tapping elsewhere", () => {
    let doc = emptyPreset("Shared Wall");
    doc = addRoom(doc, {
      id: "r1",
      name: "Living",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 6,
      h: 5,
    });
    // Wall placed exactly along the north edge of Living (100% shared span).
    doc = addWall(doc, { x: 0, y: 0 }, { x: 6, y: 0 }, { floor: 0 });
    const wallId = doc.partitions![0].id;
    const onSelectWall = vi.fn();
    const { rerender } = render(
      <PresetCanvas
        document={doc}
        selectedId={null}
        walls={doc.partitions!}
        selectedWallId={wallId}
        onSelect={() => {}}
        onSelectWall={onSelectWall}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
      />,
    );
    expect(
      document.querySelectorAll(`[data-wall-id="${wallId}"] [data-wall-run]`),
    ).toHaveLength(1);

    // User taps another part of the board: wall is deselected, MUST remain visible.
    rerender(
      <PresetCanvas
        document={doc}
        selectedId="r1"
        walls={doc.partitions!}
        selectedWallId={null}
        onSelect={() => {}}
        onSelectWall={onSelectWall}
        onMoveRoom={() => {}}
        onResizeRoom={() => {}}
        onMoveSegment={() => {}}
      />,
    );
    const sharedRun = document.querySelector(
      `[data-wall-id="${wallId}"] [data-wall-run="shared"]`,
    );
    expect(sharedRun).not.toBeNull();

    // Clicking the wall's hit line selects it again for editing.
    const hit = document.querySelector(
      `[data-wall-id="${wallId}"] line[stroke="transparent"]`,
    )!;
    fireEvent.click(hit);
    expect(onSelectWall).toHaveBeenCalledWith(wallId);
  });

  it("shows standalone wall cost in LiveCostSection when no rooms exist", () => {
    let doc = emptyPreset("Standalone Wall");
    doc = addWall(doc, { x: 0, y: 0 }, { x: 5, y: 0 }, { floor: 0 });
    const cost = planCost(doc, "NG");
    expect(cost).not.toBeNull();
    render(
      <MemoryRouter>
        <LiveCostSection
          cost={cost}
          document={doc}
          market={
            {
              marketCode: "NG",
              currencyCode: "NGN",
              countryName: "Nigeria",
            } as never
          }
          marketCode="NG"
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("studio-cost-total").textContent).not.toBe(
      "Not priced",
    );
    expect(screen.getByText(/standalone wall works/i)).toBeInTheDocument();
  });
});
