import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { distributeRoomOpenings } from "@/pages/WallFinishEstimator";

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

describe("WallFinishEstimator", () => {
  it("renders its heading for a signed-out visitor", async () => {
    const { default: Page } = await import("@/pages/WallFinishEstimator");
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    // Headings split their words across spans, so match the page text with
    // whitespace collapsed rather than a single text node.
    const normalise = (value: string) => value.replace(/\s+/g, " ").trim();
    await screen.findAllByRole("heading");
    expect(normalise(document.body.textContent || "")).toContain(
      "Wall Finish Estimator",
    );
  });
});

describe("room openings are spread across the walls", () => {
  // A 5 x 4 m room, 3 m high: walls A and C are 15 m², B and D are 12 m².
  const walls = [
    { lengthM: 5, heightM: 3 },
    { lengthM: 4, heightM: 3 },
    { lengthM: 5, heightM: 3 },
    { lengthM: 4, heightM: 3 },
  ];
  const door = { type: "door" as const, widthM: 0.9, heightM: 2.1 };
  const window_ = { type: "window" as const, widthM: 1.2, heightM: 1.2 };

  it("keeps every opening, and puts none of them on a wall that cannot hold it", () => {
    const byWall = distributeRoomOpenings(walls, [
      door,
      door,
      window_,
      window_,
      window_,
    ]);
    const total = byWall
      .flat()
      .reduce((sum, o) => sum + o.widthM * o.heightM * o.quantity, 0);
    expect(total).toBeCloseTo(2 * 0.9 * 2.1 + 3 * 1.2 * 1.2, 2);

    byWall.forEach((list, index) => {
      const opening = list.reduce(
        (sum, o) => sum + o.widthM * o.heightM * o.quantity,
        0,
      );
      const area = walls[index].lengthM * walls[index].heightM;
      expect(opening).toBeLessThanOrEqual(area + 1e-9);
    });
  });

  it("no longer loads everything onto the first wall", () => {
    const byWall = distributeRoomOpenings(walls, [
      door,
      window_,
      window_,
    ]);
    expect(byWall[0].length).toBeGreaterThan(0);
    // At least one other wall carries an opening.
    expect(byWall.slice(1).some((list) => list.length > 0)).toBe(true);
  });

  it("groups identical openings into one row with a count", () => {
    const byWall = distributeRoomOpenings(
      [{ lengthM: 5, heightM: 3 }],
      [door, door],
    );
    expect(byWall[0]).toHaveLength(1);
    expect(byWall[0][0].quantity).toBe(2);
    expect(byWall[0][0].deduct).toBe(true);
  });

  it("gives a room with no openings clean walls", () => {
    const byWall = distributeRoomOpenings(walls, []);
    expect(byWall).toEqual([[], [], [], []]);
  });

  it("still deducts when the openings exceed the whole room, rather than dropping them", () => {
    const byWall = distributeRoomOpenings(
      [{ lengthM: 1, heightM: 1 }],
      [door, door, door],
    );
    const total = byWall
      .flat()
      .reduce((sum, o) => sum + o.quantity, 0);
    expect(total).toBe(3);
  });
});
