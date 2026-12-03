import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

/**
 * End-to-end wiring for the parapet and fascia page.
 *
 * The engine has its own suite with hand-worked numbers. What this pins is that
 * the page a visitor lands on actually reaches that engine: it renders through
 * the shared tool shell, shows the geometry it is about to price, and prints
 * the material lines after one click.
 */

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
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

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
    rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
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

async function renderPage() {
  const { default: Page } = await import("@/pages/ParapetFasciaCalculator");
  render(
    <MemoryRouter initialEntries={["/parapet-fascia-calculator"]}>
      <Page />
    </MemoryRouter>,
  );
  await screen.findAllByRole("heading");
}

const bodyText = () => (document.body.textContent || "").replace(/\s+/g, " ");

describe("ParapetFasciaCalculator", () => {
  it("presents the tool through the shared page shell", async () => {
    await renderPage();
    expect(bodyText()).toContain("Parapet & Concrete Fascia");
    // The shell supplies the catalogue copy, not the page.
    expect(bodyText()).toContain("Measure a parapet run");
  });

  it("shows the geometry it is about to price, before any click", async () => {
    await renderPage();
    // 10 m run x 1 m high = 10 m² face, 20 m² both faces.
    expect(bodyText()).toContain("Geometry this estimate is built on");
    expect(bodyText()).toContain(
      "Face area: 10 m² on one side, 20 m² both faces",
    );
    // The standard for the visitor's market is named, not implied.
    expect(bodyText()).toMatch(
      /Standard cited: (BS 5628-3|EN 1996-1-1|TMS 402\/602|AS 3700)/,
    );
  });

  it("takes off the materials when Calculate is pressed", async () => {
    await renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: /calculate materials/i }),
    );
    // The label appears in the result list and again in the copy/quote view,
    // so presence is asserted on all matches rather than one node.
    await waitFor(() =>
      expect(
        screen.getAllByText(/Blocks \(9 inch block\)/).length,
      ).toBeGreaterThan(0),
    );
    // Every line is present, priced or not.
    expect(screen.getAllByText(/Damp proof course/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Cement \(50 kg bags\)/).length).toBeGreaterThan(
      0,
    );
  });

  it("switches the bill of quantities when the typology changes", async () => {
    await renderPage();
    const select = screen.getByLabelText(/How is the parapet built\?/i);
    fireEvent.change(select, {
      target: { value: "reinforced_concrete" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /calculate materials/i }),
    );
    await waitFor(() =>
      expect(
        screen.getAllByText(/Reinforcement, 12 mm bar/).length,
      ).toBeGreaterThan(0),
    );
    // A cast parapet does not buy blocks.
    expect(screen.queryAllByText(/Blocks \(9 inch block\)/)).toHaveLength(0);
  });

  it("says a takeoff is not a structural design", async () => {
    await renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: /calculate materials/i }),
    );
    await waitFor(() => expect(bodyText()).toMatch(/not a structural design/i));
  });
});
