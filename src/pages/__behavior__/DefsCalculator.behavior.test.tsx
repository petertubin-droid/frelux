import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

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

vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));

import DefsCalculator from "@/pages/DefsCalculator";

/**
 * A visitor sizes a DEFS facade (metric market, 1200 × 2400 mm board = 2.88 m²).
 *
 * Defaults: 40 m × 3.0 m facade, two 1.2 × 1.2 m openings, 10% allowance.
 *   net area   = 120 − 2 × 1.44 = 117.12 m²
 *   board buy  = 117.12 × 1.10 = 128.832 → 128.8 m²
 *   boards     = ⌈128.8 / 2.88⌉ = ⌈44.72⌉ = 45
 *   screws     = max(45 × 20 = 900, ⌈128.8 × 7⌉ = 902) = 902
 *   seam tape  = 128.8 × 1.15 = 148.12 → 148.1 m
 */
const page = () =>
  render(
    <MemoryRouter>
      <DefsCalculator />
    </MemoryRouter>,
  );

function tile(label: string): string {
  const heading = screen
    .getAllByText(label)
    .find(
      (node) => node.tagName === "P" && node.className.includes("uppercase"),
    );
  if (!heading) throw new Error(`no result tile "${label}"`);
  return heading.nextElementSibling?.textContent ?? "";
}

const fields = () => screen.getAllByRole("spinbutton") as HTMLInputElement[];
const setField = (index: number, value: string) =>
  fireEvent.change(fields()[index], { target: { value } });

describe("DEFS calculator: a visitor sizes a facade", () => {
  it("default facade matches the hand-worked board, screw and tape schedule", () => {
    page();
    expect(tile("Net wall area")).toBe("117.12 m²");
    expect(tile("Sheathing boards")).toBe("45");
    expect(tile("Board screws")).toBe("902");
    expect(tile("Seam tape")).toBe("148.1 m");
  });

  it("follows a shorter facade with no allowance", () => {
    page();
    // 20 × 3 − 2.88 = 57.12 m²; buy 57.1 m²; ⌈57.1 / 2.88⌉ = 20 boards;
    // screws max(20 × 20 = 400, ⌈57.1 × 7 = 399.7⌉ = 400) = 400.
    setField(0, "20");
    setField(2, "0");
    expect(tile("Net wall area")).toBe("57.12 m²");
    expect(tile("Sheathing boards")).toBe("20");
    expect(tile("Board screws")).toBe("400");
  });

  it("masonry needs no board, screws or tape", () => {
    page();
    fireEvent.click(
      screen.getByRole("radio", { name: /Concrete block \/ masonry/ }),
    );
    expect(tile("Sheathing board")).toBe("Masonry: none");
    expect(tile("Board screws")).toBe("Masonry: none");
    expect(tile("Seam tape")).toBe("Masonry: none");
    // The coats still cover the same 117.12 m² of wall.
    expect(tile("Net wall area")).toBe("117.12 m²");
  });

  it("shows no quantities for a facade with no length", () => {
    page();
    setField(0, "0");
    expect(screen.queryByText("Net wall area")).toBeNull();
  });
});
