/**
 * A signed-in owner typing a budget: the page follows every keystroke, but the
 * account gets one save once typing pauses, not one per keystroke. Nothing
 * typed is lost when the tab is hidden, a payment is saved, or the page closes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { BuildTracker } from "@/lib/build-tracker/build-tracker";

const h = vi.hoisted(() => ({
  auth: null as null | { user: { id: string } | null },
  account: [] as unknown[],
  saved: [] as BuildTracker[],
  deleted: 0,
}));

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    marketCode: "NG",
    market: { countryName: "Nigeria", currencyCode: "NGN" },
  }),
  useSeoOfferCurrency: () => "NGN",
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/auth", () => ({ useOptionalAuth: () => h.auth }));
vi.mock("@/lib/build-tracker/tracker-store", async (importActual) => {
  const actual =
    await importActual<typeof import("@/lib/build-tracker/tracker-store")>();
  return {
    ...actual,
    loadAccountTrackers: vi.fn(async () => structuredClone(h.account)),
    saveAccountTracker: vi.fn(async (_user: string, tracker: BuildTracker) => {
      h.saved.push(structuredClone(tracker));
    }),
    deleteAccountTracker: vi.fn(async () => {
      h.deleted += 1;
    }),
  };
});

import TrackMyBuild from "@/pages/TrackMyBuild";
import { trackerFromBudgets } from "@/lib/build-tracker/build-tracker";
import { loadLocalTrackers } from "@/lib/build-tracker/tracker-store";
import { SAVE_PAUSE_MS } from "@/components/build-tracker/useBuildTrackers";

const seed = () =>
  trackerFromBudgets(
    { foundation: 1_000_000, walls: 2_000_000 },
    {
      name: "Lekki bungalow",
      currencyCode: "NGN",
      marketCode: "NG",
      source: "manual",
      sourceLabel: "Budget typed in",
      contingency: 0,
    },
  );

const open = () =>
  render(
    <MemoryRouter initialEntries={["/track-my-build"]}>
      <TrackMyBuild />
    </MemoryRouter>,
  );

const budgetBox = () =>
  screen.getByLabelText("Foundation budget") as HTMLInputElement;

/** Types a number the way a person does: one more digit each keystroke. */
function typeSlowly(input: HTMLInputElement, digits: string) {
  fireEvent.focus(input);
  for (let i = 1; i <= digits.length; i++)
    fireEvent.change(input, { target: { value: digits.slice(0, i) } });
}

const figure = (label: string) =>
  screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent ??
  "";

const pause = (ms = SAVE_PAUSE_MS + 300) =>
  new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  h.auth = { user: { id: "user-1" } };
  h.account = [seed()];
  h.saved = [];
  h.deleted = 0;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Track My Build: typing a budget saves once, after a pause", () => {
  it("shows every keystroke at once but writes to the account once", async () => {
    open();
    await screen.findByRole("heading", { name: "Lekki bungalow" });
    typeSlowly(budgetBox(), "1250000");
    // The page follows the typing straight away...
    expect(figure("Budget")).toBe("₦3,250,000");
    expect(screen.getByText(/· Saving…/)).toBeInTheDocument();
    // ...but nothing has gone to the account yet.
    expect(h.saved).toHaveLength(0);
    await pause();
    await waitFor(() => expect(h.saved).toHaveLength(1));
    const stage = h.saved[0].stages.find((s) => s.stage === "foundation");
    expect(stage?.budget).toBe(1_250_000);
    expect(await screen.findByText(/· Saved$/)).toBeInTheDocument();
    // No late extra writes for the keystrokes that came before.
    await pause();
    expect(h.saved).toHaveLength(1);
  });

  it("counts the pause from the last keystroke, not the first", async () => {
    open();
    await screen.findByRole("heading", { name: "Lekki bungalow" });
    const box = budgetBox();
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "1" } });
    await pause(SAVE_PAUSE_MS - 300);
    fireEvent.change(box, { target: { value: "15" } });
    await pause(SAVE_PAUSE_MS - 300);
    expect(h.saved).toHaveLength(0);
    await pause(600);
    await waitFor(() => expect(h.saved).toHaveLength(1));
    expect(
      h.saved[0].stages.find((s) => s.stage === "foundation")?.budget,
    ).toBe(15);
  });

  it("writes a waiting change straight away when the tab is hidden or closed", async () => {
    open();
    await screen.findByRole("heading", { name: "Lekki bungalow" });
    typeSlowly(budgetBox(), "900000");
    expect(h.saved).toHaveLength(0);
    window.dispatchEvent(new Event("pagehide"));
    await waitFor(() => expect(h.saved).toHaveLength(1));
    expect(
      h.saved[0].stages.find((s) => s.stage === "foundation")?.budget,
    ).toBe(900_000);
    await pause();
    expect(h.saved).toHaveLength(1);
  });

  it("writes a waiting change when the page is left", async () => {
    const view = open();
    await screen.findByRole("heading", { name: "Lekki bungalow" });
    typeSlowly(budgetBox(), "700000");
    view.unmount();
    await waitFor(() => expect(h.saved).toHaveLength(1));
    expect(
      h.saved[0].stages.find((s) => s.stage === "foundation")?.budget,
    ).toBe(700_000);
  });

  it("a payment saved while a budget is waiting carries the budget, in one write", async () => {
    open();
    await screen.findByRole("heading", { name: "Lekki bungalow" });
    typeSlowly(budgetBox(), "1500000");
    fireEvent.blur(budgetBox());
    fireEvent.change(screen.getByLabelText("What it was for"), {
      target: { value: "Cement" },
    });
    fireEvent.change(screen.getByLabelText("Amount paid"), {
      target: { value: "50000" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Add payment/ }));
    await waitFor(() => expect(h.saved).toHaveLength(1));
    expect(h.saved[0].expenses).toHaveLength(1);
    expect(
      h.saved[0].stages.find((s) => s.stage === "foundation")?.budget,
    ).toBe(1_500_000);
    await pause();
    expect(h.saved).toHaveLength(1);
  });

  it("dragging a progress slider is also one write", async () => {
    open();
    await screen.findByRole("heading", { name: "Lekki bungalow" });
    const slider = screen.getByLabelText("Walls (blockwork) work done");
    for (const value of ["5", "10", "15", "20", "25", "30"])
      fireEvent.change(slider, { target: { value } });
    expect(h.saved).toHaveLength(0);
    await pause();
    await waitFor(() => expect(h.saved).toHaveLength(1));
    expect(h.saved[0].stages.find((s) => s.stage === "walls")?.progress).toBe(
      30,
    );
  });

  it("a build deleted while a change is waiting is not written back", async () => {
    open();
    await screen.findByRole("heading", { name: "Lekki bungalow" });
    typeSlowly(budgetBox(), "800000");
    fireEvent.click(screen.getByRole("button", { name: "Delete this build" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
    await waitFor(() => expect(h.deleted).toBe(1));
    await pause();
    expect(h.saved).toHaveLength(0);
  });

  it("signed out, every change still lands on this device at once", async () => {
    h.auth = null;
    open();
    await screen.findByRole("heading", { name: "Start tracking a build" });
    fireEvent.click(screen.getByLabelText(/I'll type the budget in/));
    fireEvent.change(screen.getByLabelText("Foundation"), {
      target: { value: "1000000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Start tracking" }));
    await screen.findByRole("heading", { name: "My build" });
    typeSlowly(budgetBox(), "1200000");
    // Written without waiting for a pause: there is no network to spare.
    await waitFor(() =>
      expect(
        loadLocalTrackers()[0]?.stages.find((s) => s.stage === "foundation")
          ?.budget,
      ).toBe(1_200_000),
    );
    expect(h.saved).toHaveLength(0);
  });
});
