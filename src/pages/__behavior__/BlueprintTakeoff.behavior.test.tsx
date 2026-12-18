/**
 * Behavioural tests for the blueprint takeoff: a visitor restores a saved
 * markup session, enters a slab depth and builds the engine handoff. The
 * session is calibrated at 100 px per metre, so every figure can be worked
 * by hand:
 *   paving area 1000 × 500 px = 10 × 5 m = 50 m²
 *   wall run 1200 px = 12 m; one counted item
 *   slab 50 m² × 0.15 m = 7.5 m³ × 1.05 waste = 7.875 m³ × 1.54 dry = 12.13 m³
 *   cement 12.13 ÷ 7 = 1.73 m³ ÷ (50 / 1440) = 49.9 → 50 bags of 50 kg (NG)
 *                              ÷ (25 / 1440) = 99.8 → 100 bags of 25 kg (GB)
 *   sand 12.1275 × 2/7 = 3.465, shown as 3.46 m³, aggregate 12.13 × 4/7 = 6.93 m³
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  createTakeoffProjectExport,
  serializeTakeoffProject,
} from "@/lib/estimation/blueprint-takeoff-project";

const market = vi.hoisted(() => ({ code: "NG" }));
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      ...actual.useMarket(),
      marketCode: market.code,
      isNigeria: market.code === "NG",
    }),
  };
});
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isAdmin: false })),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const emptyChain: Record<string, unknown> = {};
for (const method of [
  "select",
  "eq",
  "order",
  "limit",
  "in",
  "is",
  "not",
  "match",
]) {
  emptyChain[method] = vi.fn(() => emptyChain);
}
emptyChain.then = (resolve: (value: unknown) => unknown) =>
  resolve({ data: [], error: null });
emptyChain.maybeSingle = vi.fn(() =>
  Promise.resolve({ data: null, error: null }),
);
emptyChain.single = vi.fn(() => Promise.resolve({ data: null, error: null }));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn(() => emptyChain),
    functions: {
      invoke: vi.fn(() => Promise.resolve({ data: null, error: null })),
    },
    auth: {
      getUser: vi.fn(() => Promise.resolve({ data: { user: null } })),
      getSession: vi.fn(() => Promise.resolve({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe() {} } },
      })),
    },
  },
}));
vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: vi.fn(() => Promise.resolve({ from: vi.fn(() => emptyChain) })),
  isSupabaseConfigured: false,
}));

import BlueprintTakeoff from "@/pages/BlueprintTakeoff";

const DRAFT_KEY = "frelux:blueprint_takeoff_draft";
const page = () => (document.body.textContent ?? "").replace(/\u00a0/g, " ");

function savedSession() {
  const project = createTakeoffProjectExport({
    sourceFileName: "ground-floor.pdf",
    marketCode: market.code,
    pageCount: 1,
    scalesByPage: { 1: 100 },
    marks: [
      {
        id: "yard",
        page: 1,
        type: "area",
        category: "paving",
        label: "Yard",
        points: [
          { x: 0, y: 0 },
          { x: 1000, y: 0 },
          { x: 1000, y: 500 },
          { x: 0, y: 500 },
        ],
        // A stale cached figure: the handoff must recompute from geometry.
        quantity: 999,
        unit: "m²",
        color: "#2563eb",
      },
      {
        id: "wall",
        page: 1,
        type: "linear",
        category: "masonry",
        label: "North wall",
        points: [
          { x: 0, y: 0 },
          { x: 1200, y: 0 },
        ],
        quantity: 12,
        unit: "m",
        color: "#16a34a",
      },
      {
        id: "door",
        page: 1,
        type: "count",
        category: "general",
        label: "Door",
        points: [{ x: 10, y: 10 }],
        quantity: 1,
        unit: "items",
        color: "#ea580c",
      },
    ],
  });
  localStorage.setItem(DRAFT_KEY, serializeTakeoffProject(project));
}

function restoreAndBuild(depth: string) {
  savedSession();
  render(
    <MemoryRouter>
      <BlueprintTakeoff />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Restore session/i }));
  fireEvent.change(screen.getByLabelText(/Slab depth \(m\)/), {
    target: { value: depth },
  });
  fireEvent.click(
    screen.getByRole("button", { name: /Build engine handoff/i }),
  );
}

describe("Blueprint takeoff: what a visitor sees", () => {
  afterEach(() => {
    localStorage.clear();
    market.code = "NG";
  });

  it("hands a restored paving area to the concrete engine at the chosen depth", () => {
    restoreAndBuild("0.15");
    expect(page()).toMatch(/Linear runs: 12\.00 m/);
    expect(page()).toMatch(/Counts: 1/);
    expect(page()).toMatch(/10\.00 x 5\.00 x 0\.15 m/);
    expect(page()).toMatch(/Concrete: 7\.50 m³ \(7\.88 m³ with\s*waste\)/);
    expect(page()).toMatch(
      /Cement: 50 bags · Sand: 3\.46 m³ · Aggregate: 6\.93 m³/,
    );
  });

  it("counts cement in the visitor's market bag size", () => {
    market.code = "GB";
    restoreAndBuild("0.15");
    // GB cement is sold in 25 kg bags: twice the 50 kg count.
    expect(page()).toMatch(/Cement: 100 bags/);
  });

  it("refuses to guess a slab depth", () => {
    restoreAndBuild("");
    expect(page()).toMatch(/Slab depth must be a positive number/);
    expect(page()).not.toMatch(/Cement: \d+ bags/);
  });
});
