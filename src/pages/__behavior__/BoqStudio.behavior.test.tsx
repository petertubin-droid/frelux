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


/**
 * BOQ Studio behavioural tests (batch 70).
 *
 * Bug pinned: every line's amount includes its plant rate, but the line
 * editor had no Plant column, so imported or sample plant costs were
 * invisible and could not be edited (row 1.1 of the sample showed labour
 * 3,500 yet priced 48.5 m³ at 4,700). The line fields and Remove buttons
 * also had no accessible names.
 */
async function openSample() {
  const { default: Page } = await import("@/pages/BoqStudio");
  render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: /View Sample Verified BOQ/i }),
  );
  await screen.findByText("FLX-VRF-2026-3BR-NG");
}

const ROW = /^Plant rate: 1\.1 Excavate trench footings/;

describe("BoqStudio line editor", () => {
  it("shows the plant rate that the line amount already includes", async () => {
    await openSample();
    const plant = screen.getByRole("spinbutton", { name: ROW });
    expect(plant).toHaveValue(1200);
    const row = plant.closest("tr")!;
    // 48.5 m³ × (0 material + 3,500 labour + 1,200 plant) = 227,950
    expect(within(row).getByText(/227,950\.00/)).toBeInTheDocument();
    expect(within(row).getByText(/4,700\.00\/unit/)).toBeInTheDocument();
  });

  it("editing the plant rate re-prices the line", async () => {
    await openSample();
    const plant = screen.getByRole("spinbutton", { name: ROW });
    fireEvent.change(plant, { target: { value: "0" } });
    const row = screen.getByRole("spinbutton", { name: ROW }).closest("tr")!;
    // 48.5 × 3,500 = 169,750
    expect(within(row).getByText(/169,750\.00/)).toBeInTheDocument();
  });

  it("names every line field by its item so screen readers can tell rows apart", async () => {
    await openSample();
    for (const field of ["Item number", "Description", "Specification", "Unit", "Quantity", "Material rate", "Labour rate", "Plant rate"]) {
      expect(
        screen.getByLabelText(new RegExp(`^${field}: 1\\.1 Excavate trench footings`)),
      ).toBeInTheDocument();
    }
  });

  it("the Remove button names its row and removes only that row", async () => {
    await openSample();
    fireEvent.click(screen.getByRole("button", { name: /^Remove 1\.1 Excavate trench footings/ }));
    expect(screen.queryByRole("spinbutton", { name: ROW })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Quantity: 1\.2 Granular hardcore/)).toHaveValue(27);
  });

  it("a new blank line is announced as a new item", async () => {
    await openSample();
    fireEvent.click(screen.getAllByRole("button", { name: /^Add item$/i })[0]);
    expect(screen.getAllByLabelText(/^Plant rate: new item$/).length).toBeGreaterThan(0);
  });
});
