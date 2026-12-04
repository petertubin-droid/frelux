import { describe, it, expect, vi, beforeEach } from "vitest";
import { tileOpeningAreaDisplay } from "@/pages/TileCalculator";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
beforeEach(() => {
  vi.clearAllMocks();
});

describe("TileCalculator", () => {
  it("module exports something", async () => {
    const mod = await import("@/pages/TileCalculator");
    expect(mod).toBeDefined();
    expect(Object.keys(mod).length).toBeGreaterThan(0);
  });
});

describe("tile wall openings use the shared policy", () => {
  const door = {
    id: "d1",
    label: "Door",
    widthM: 0.9,
    heightM: 2.1,
    count: 1,
    category: "internal_door" as const,
  };

  it("deducts a door at 85%, not its full area", () => {
    // 0.9 x 2.1 = 1.89 m², so the finishing policy takes 1.607 m².
    expect(tileOpeningAreaDisplay([door], "meters")).toBeCloseTo(1.61, 2);
  });

  it("returns the same area in square feet, converted once", () => {
    const sqm = tileOpeningAreaDisplay([door], "meters");
    const sqft = tileOpeningAreaDisplay([door], "feet");
    expect(sqft).toBeCloseTo(sqm * 10.7639, 1);
  });

  it("deducts nothing when there are no openings", () => {
    expect(tileOpeningAreaDisplay([], "meters")).toBe(0);
  });
});
