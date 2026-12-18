// Behavioural tests for the ICF wall estimator: the visitor changes the wall
// and the tiles must match a hand calculation from the engine's published
// rules (1200 x 400 mm block face = 0.48 m², 4% cutting waste, one corner
// block per 400 mm course at each 90° corner, flat-form fill 0.985, 5% pump
// allowance). Default openings: 2 windows 1.8 x 1.2 m + 1 door 1.0 x 2.1 m
// = 6.42 m².

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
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

beforeEach(() => {
  vi.clearAllMocks();
});

// No market rates: the page must still give quantities.
vi.mock("@/lib/estimation/icf-eifs-market", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/estimation/icf-eifs-market")>();
  return {
    ...actual,
    resolveIcfPrices: vi.fn(() =>
      Promise.resolve({ prices: {}, provenance: [], unresolved: [] }),
    ),
  };
});

import IcfWallEstimator from "@/pages/IcfWallEstimator";

function renderPage() {
  render(
    <MemoryRouter>
      <IcfWallEstimator />
    </MemoryRouter>,
  );
}

/** Text of the result tile whose caption is `caption`. */
function tile(caption: string): string {
  const label = screen
    .getAllByText(caption, { selector: "p" })
    .find((p) => p.parentElement?.className.includes("rounded-xl"));
  if (!label?.parentElement) throw new Error(`no tile ${caption}`);
  return label.parentElement.textContent ?? "";
}

function setWall(length: string, height: string) {
  fireEvent.change(screen.getByLabelText(/total wall perimeter/i), {
    target: { value: length },
  });
  fireEvent.change(screen.getByLabelText(/^wall height/i), {
    target: { value: height },
  });
}

describe("ICF wall estimator — behaviour", () => {
  it("default 40 m × 3 m wall: net face, blocks and core concrete match a hand calculation", async () => {
    renderPage();
    await screen.findByLabelText(/total wall perimeter/i);
    // 120 − 6.42 = 113.58 m²; 113.58 ÷ 0.48 × 1.04 = 246.09 → 247 blocks;
    // ⌈3 ÷ 0.4⌉ = 8 courses × 4 corners = 32 corner blocks, 215 straight.
    expect(tile("Net Wall Area")).toContain("113.58");
    expect(tile("Total ICF Blocks")).toContain("247");
    expect(tile("Total ICF Blocks")).toContain("215 straight, 32 corner");
    // 113.58 × 0.15 × 0.985 = 16.78 m³ + 5% (0.84) = 17.62 m³.
    expect(tile("Concrete Core Volume")).toContain("17.62");
  });

  it("a shorter 20 m wall recounts the straight blocks but keeps the corner columns", async () => {
    renderPage();
    await screen.findByLabelText(/total wall perimeter/i);
    setWall("20", "3");
    // 60 − 6.42 = 53.58 m²; 53.58 ÷ 0.48 × 1.04 = 116.09 → 117 blocks.
    expect(tile("Net Wall Area")).toContain("53.58");
    expect(tile("Total ICF Blocks")).toContain("117");
    expect(tile("Total ICF Blocks")).toContain("85 straight, 32 corner");
  });

  it("imperial 100 ft × 10 ft converts to metres before the takeoff", async () => {
    renderPage();
    await screen.findByLabelText(/total wall perimeter/i);
    fireEvent.click(screen.getByRole("button", { name: /imperial/i }));
    expect(screen.getByLabelText(/total wall perimeter/i)).toBeTruthy();
    expect(
      within(screen.getByText(/total wall perimeter/i)).getByText(/ft/),
    ).toBeTruthy();
    setWall("100", "10");
    // 30.48 × 3.048 = 92.90 m² − 6.42 = 86.48 m²;
    // 86.48 ÷ 0.48 × 1.04 = 187.38 → 188; ⌈3.048 ÷ 0.4⌉ = 8 courses → 32 corner.
    expect(tile("Net Wall Area")).toContain("86.48");
    expect(tile("Total ICF Blocks")).toContain("188");
    expect(tile("Total ICF Blocks")).toContain("156 straight, 32 corner");
  });
});
