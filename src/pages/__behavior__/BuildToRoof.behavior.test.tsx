/**
 * Behavioural tests for the Build-to-Roof estimator: a visitor sets the
 * building's size, chooses which assemblies to include, presses Generate
 * Summary BOQ and reads the quantities and totals the page shows. The engine
 * has its own unit tests; these pin what the page hands the engine and what it
 * shows back, worked by hand from the default 15 m × 10 m single-storey house.
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({
    user: null,
    isAdmin: false,
    isPaid: true,
    loading: false,
  })),
}));
vi.mock("@/components/subscription/SubscriptionGate", () => ({
  SubscriptionGate: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/rewards", () => ({ trackBuildToRoofRewards: vi.fn() }));
vi.mock("@/components/ui/Toast", () => ({
  useToast: vi.fn(() => ({ showToast: vi.fn() })),
}));

import BuildToRoofEstimator from "@/pages/BuildToRoofEstimator";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";

async function renderPage() {
  render(
    <MemoryRouter>
      <BuildToRoofEstimator />
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: "Building Dimensions" });
}

const field = (label: RegExp) =>
  screen.getByLabelText(label) as HTMLInputElement;
const type = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });

async function generate() {
  fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
  fireEvent.click(
    screen.getByRole("button", { name: /Generate Summary BOQ/i }),
  );
  await screen.findByText(/total floor area/i);
}

/** The quantity the takeoff prints beside a named line, as a number. */
function takeoffQty(name: string): number {
  const label = screen.getAllByText(name, { exact: true })[0];
  const row = label.parentElement!;
  const m = (row.textContent ?? "")
    .slice(name.length)
    .match(/-?[\d,]+(?:\.\d+)?/);
  if (!m) throw new Error(`no quantity next to ${name}: ${row.textContent}`);
  return Number(m[0].replace(/,/g, ""));
}

const naira = (s: string) => Number(s.replace(/[^\d]/g, ""));

function stageRows() {
  const table = screen
    .getByText("Cost Breakdown by Stage")
    .closest("div.rounded-2xl")!
    .querySelector("table")!;
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((r) =>
      within(r)
        .getAllByRole("cell")
        .map((c) => c.textContent ?? ""),
    );
}

const toggleAssembly = (name: string) =>
  fireEvent.click(screen.getByText(name).closest("[role='button']")!);

describe("Build-to-Roof estimator: what a visitor sees", () => {
  beforeEach(() => {
    localStorage.clear();
    window.confirm = vi.fn().mockReturnValue(true);
  });

  it("opens on a 15 m × 10 m single storey and measures it from those sizes", async () => {
    await renderPage();
    expect(field(/^Building length in m$/).value).toBe("15");
    expect(field(/^Building width in m$/).value).toBe("10");
    await generate();
    expect(
      screen.getByText(/150 m² \(1,614\.59 ft²\) total floor area/),
    ).toBeInTheDocument();
    // Perimeter 2 × (15 + 10) = 50 m, × 3 m wall × 1 floor.
    expect(takeoffQty("External wall gross area")).toBe(150);
    // The DPC runs the perimeter.
    expect(takeoffQty("DPC length")).toBe(50);
  });

  it("re-measures floor area and walls from the length the visitor types", async () => {
    await renderPage();
    type(field(/^Building length in m$/), "20");
    await generate();
    expect(screen.getByText(/200 m² .* total floor area/)).toBeInTheDocument();
    // Perimeter 2 × (20 + 10) = 60 m × 3 m.
    expect(takeoffQty("External wall gross area")).toBe(180);
  });

  it("doubles the floor area and the wall area for a second storey", async () => {
    await renderPage();
    type(field(/^Number of floors$/), "2");
    await generate();
    expect(screen.getByText(/300 m² .* total floor area/)).toBeInTheDocument();
    expect(takeoffQty("External wall gross area")).toBe(300);
  });

  it("keeps the same building when the visitor switches to feet", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Feet \(ft\)/ }));
    expect(Number(field(/^Building length in ft$/).value)).toBeCloseTo(
      49.21,
      1,
    );
    expect(Number(field(/^Building width in ft$/).value)).toBeCloseTo(32.81, 1);
    await generate();
    // 49.21 ft × 32.81 ft is still the 150 m² house, not a 1,614 m² one.
    expect(
      screen.getByText(/\b150(\.\d+)? m² .* total floor area/),
    ).toBeInTheDocument();
  });

  it("adds every stage, wastage and contingency into the headline total", async () => {
    await renderPage();
    await generate();
    const rows = stageRows();
    const totalRow = rows[rows.length - 1];
    const roleRow = rows.find((r) =>
      /^Supervision, day-rate trades/.test(r[0]),
    );
    const stages = rows.slice(0, -1).filter((r) => r !== roleRow);
    // Foreman, supervisor and the contractor's fee are labour too: the table
    // shows them as their own row so its labour column adds up.
    expect(roleRow).toBeDefined();
    expect(stages.map((r) => r[0])).toEqual([
      "Site & Foundation",
      "Ground Floor",
      "Wall Construction",
      expect.stringMatching(/^Structural Frame/),
      "Roofing",
    ]);
    // Each stage's total is its materials plus its labour (to the naira).
    for (const [, mat, lab, tot] of stages) {
      expect(
        Math.abs(naira(mat) + naira(lab) - naira(tot)),
      ).toBeLessThanOrEqual(1);
    }
    const sumStages =
      stages.reduce((s, r) => s + naira(r[3]), 0) + naira(roleRow![3]);
    const sumLabour =
      stages.reduce((s, r) => s + naira(r[2]), 0) + naira(roleRow![2]);
    expect(Math.abs(sumLabour - naira(totalRow[2]))).toBeLessThanOrEqual(
      stages.length + 1,
    );
    expect(Math.abs(sumStages - naira(totalRow[3]))).toBeLessThanOrEqual(
      stages.length + 1,
    );

    // The figure printed straight under each caption.
    const figure = (caption: string) =>
      naira(
        screen.getByText(caption, { exact: true }).nextElementSibling!
          .textContent!,
      );
    const grand = figure("Estimated Build-to-Roof Cost");
    const cont = figure("Contingency");
    expect(Math.abs(naira(totalRow[3]) + cont - grand)).toBeLessThanOrEqual(2);
  });

  it("buys whole 12 m stock lengths for the steel it measures", async () => {
    await renderPage();
    await generate();
    const table = screen
      .getByText("Reinforcement Breakdown")
      .closest("div.rounded-2xl")!
      .querySelector("table")!;
    const bars = within(table)
      .getAllByRole("row")
      .slice(1)
      .map((r) =>
        within(r)
          .queryAllByRole("cell")
          .map((c) => c.textContent ?? ""),
      )
      .filter((c) => /^\d+mm$/.test(c[1] ?? ""));
    expect(bars.length).toBeGreaterThan(0);
    for (const [, dia, length, lengths, weight] of bars) {
      const metres = Number(length.replace(/[^\d.]/g, ""));
      const count = Number(lengths.replace(/[^\d]/g, ""));
      expect(count).toBe(Math.ceil(metres / 12));
      // Nominal mass D²/162 kg/m.
      const d = Number(dia.replace("mm", ""));
      const tonnes = Number(weight.replace(/[^\d.]/g, ""));
      expect(tonnes).toBeCloseTo((metres * d * d) / 162 / 1000, 2);
    }
  });

  it("drops the roofing stage when the visitor switches the roof off", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));
    toggleAssembly("Roofing & Trusses");
    expect(screen.getByText("2 of 3 Assemblies Active")).toBeInTheDocument();
    await generate();
    const names = stageRows().map((r) => r[0]);
    expect(names).not.toContain("Roofing");
    expect(screen.queryByText("Roofing sheets")).toBeNull();
    expect(names).toContain("Wall Construction");
  });

  it("refuses to price a building with every assembly switched off", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));
    for (const a of [
      "Foundation",
      "Superstructure Walls",
      "Roofing & Trusses",
    ]) {
      toggleAssembly(a);
    }
    fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /Generate Summary BOQ/i }),
    );
    expect(await screen.findByTestId("btr-validation-errors")).toHaveAttribute(
      "role",
      "alert",
    );
    expect(screen.queryByText(/total floor area/i)).toBeNull();
  });

  it("will not move on from the envelope with a zero length", async () => {
    await renderPage();
    type(field(/^Building length in m$/), "0");
    expect(screen.getByTestId("btr-phase-missing")).toBeInTheDocument();
  });
});

describe("Build-to-Roof estimator: a free visitor", () => {
  beforeEach(() => {
    localStorage.clear();
    window.confirm = vi.fn().mockReturnValue(true);
  });
  afterEach(() => resetEntitlement());

  it("sees the summary and the plan panel, with no PDF or CSV export", async () => {
    publishEntitlement({ isPaid: false, isAdmin: false });
    await renderPage();
    await generate();
    expect(screen.getAllByText("What stays free").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: /Export quote \(PDF\)/ }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: /CSV/ })).toBeNull();
  });

  it("gets the PDF and CSV exports on a plan", async () => {
    publishEntitlement({ isPaid: true, isAdmin: false });
    await renderPage();
    await generate();
    expect(screen.queryByText("What stays free")).toBeNull();
    expect(
      screen.getByRole("button", { name: /Export quote \(PDF\)/ }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /CSV/ }).length,
    ).toBeGreaterThan(0);
  });
});
