/**
 * Adding or undoing a room redraws the studio once (2026-12-25).
 *
 * Each add redrew the whole studio twice (the second time a moment later, only
 * to bring the totals up to date) and each undo of a selected room three
 * times, so the tap felt slow on a phone. These count how often the studio
 * itself is drawn (through a hook it calls on every draw) and check the board
 * and the selection still follow the edit.
 */
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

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

let commits = 0;
vi.mock("@/lib/plans/use-board-view", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/plans/use-board-view")>();
  return {
    ...actual,
    useBoardView: (...args: Parameters<typeof actual.useBoardView>) => {
      commits += 1;
      return actual.useBoardView(...args);
    },
  };
});
const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const settle = () => act(async () => new Promise((r) => setTimeout(r, 50)));
const tap = async (element: HTMLElement) => {
  await settle();
  commits = 0;
  await act(async () => {
    fireEvent.click(element);
  });
  await settle();
  return commits;
};

describe("Plan Studio redraws", () => {
  it("draws the studio once for an add, and undoing it lets go of the room in one draw", async () => {
    renderStudio();
    const add = screen.getByRole("button", { name: /^Add room$/ });
    await tap(add);
    await tap(add);
    const roomsBefore = screen.getAllByRole("button", { name: /^Select / }).length;
    expect(await tap(add)).toBe(1);
    expect(screen.getAllByRole("button", { name: /^Select / })).toHaveLength(
      roomsBefore + 1,
    );
    // The new room is selected; undo takes it away and lets go of it.
    expect(screen.getByLabelText("Room name")).toBeInTheDocument();
    // Letting go of the undone room re-runs the studio once before anything
    // is drawn, so it can count twice here; it used to be a whole second draw.
    expect(
      await tap(screen.getByRole("button", { name: "Undo" })),
    ).toBeLessThanOrEqual(2);
    expect(screen.getAllByRole("button", { name: /^Select / })).toHaveLength(
      roomsBefore,
    );
    expect(screen.queryByLabelText("Room name")).toBeNull();
  });
});
