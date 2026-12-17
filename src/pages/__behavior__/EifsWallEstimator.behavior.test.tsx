import { describe, it, expect, vi } from "vitest";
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

// Visitor-level behaviour of the EIFS wall estimator. Every expected figure
// is worked by hand from the page's stated rules:
//   gross = perimeter x height
//   net   = gross - openings + reveals (opening perimeter x reveal depth)
//   boards = ceil(net x (1 + waste) / 0.72), bundles of 6 at 50 mm, 4 at 61-100 mm
//   corner bead = corners x height + opening perimeters, in 3 m pieces.
// Defaults: 40 m x 3 m, four 1.5 x 1.2 windows and one 1.0 x 2.1 door, all
// with 100 mm reveals, 4 corners, 6% waste.
//   gross 120, openings 7.2 + 2.1 = 9.3, perimeters 21.6 + 6.2 = 27.8,
//   reveals 2.78, net 113.48, x1.06 = 120.29, boards ceil(167.07) = 168,
//   bundles 28, corner bead 12 + 27.8 = 39.8 m -> 14 pieces.

async function renderPage() {
  const { default: Page } = await import("@/pages/EifsWallEstimator");
  return render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const page = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const metric = (name: RegExp) => {
  const card = screen
    .getAllByText(name)
    .map((el) => el.closest("div.p-3, [class*='p-3']"))
    .find(Boolean);
  return (card?.textContent ?? "").replace(/\s+/g, " ");
};

describe("EIFS wall estimator — visitor behaviour", () => {
  it("takes off the default wall exactly as worked by hand", async () => {
    await renderPage();
    expect(page()).toMatch(/Openings Area: 9\.3 m²/);
    expect(page()).toMatch(/Perimeter: 27\.8 m/);
    expect(metric(/^Net Facade Area$/)).toMatch(
      /113\.48\s*m²\s*Gross:\s*120\s*m²/,
    );
    expect(metric(/^Insulation Boards$/)).toMatch(
      /168\s*boards\s*28\s*factory\s*bundles/,
    );
    expect(page()).toMatch(/Corner Beads with Mesh:\s*14 pcs/);
  });

  it("recalculates when the visitor changes the wall size and waste", async () => {
    await renderPage();
    // 50 x 4 = 200 gross; net 200 - 9.3 + 2.78 = 193.48; waste 10% -> 212.83
    // boards ceil(295.6) = 296; corner bead 16 + 27.8 = 43.8 -> 15 pieces.
    type(/Total Wall Perimeter/, "50");
    type(/^Wall Height/, "4");
    type(/Cutting & Waste Factor/, "10");
    expect(metric(/^Net Facade Area$/)).toMatch(
      /193\.48\s*m²\s*Gross:\s*200\s*m²/,
    );
    expect(metric(/^Insulation Boards$/)).toMatch(/296\s*boards/);
    expect(page()).toMatch(/Corner Beads with Mesh:\s*15 pcs/);
  });

  it("uses feet when Imperial is chosen", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Imperial/ }));
    // 100 ft x 10 ft = 30.48 x 3.048 = 92.90 m² gross.
    type(/Total Wall Perimeter \(feet\)/, "100");
    type(/^Wall Height \(feet\)/, "10");
    expect(metric(/^Net Facade Area$/)).toMatch(/Gross:\s*92\.9\s*m²/);
  });

  it("prices a custom board thickness everywhere it is shown", async () => {
    await renderPage();
    // 90 mm board: same 168 boards, but packed 4 per bundle -> 42 bundles.
    type(/Custom board thickness/, "90");
    expect(metric(/^Insulation Boards$/)).toMatch(
      /168\s*boards\s*42\s*factory\s*bundles/,
    );
    expect(page()).toMatch(/1200mm x 600mm x 90mm/);
    expect(page()).not.toMatch(/1200mm x 600mm x 50mm/);
  });

  it("removing the openings stops their deduction", async () => {
    await renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Front Windows" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove Entry Door" }));
    expect(page()).toMatch(/Total Openings Deducted: 0/);
    // No openings: net = gross = 120.
    expect(metric(/^Net Facade Area$/)).toMatch(/120\s*m²\s*Gross:\s*120\s*m²/);
  });

  it("explains a missing wall size instead of quoting boards", async () => {
    await renderPage();
    type(/^Wall Height/, "");
    expect(page()).toMatch(/Wall facade height must be greater than 0/);
  });

  it("Reset Defaults restores every input, custom thickness included", async () => {
    await renderPage();
    type(/Total Wall Perimeter/, "50");
    type(/Custom board thickness/, "90");
    fireEvent.click(screen.getByRole("button", { name: /Remove Entry Door/ }));
    fireEvent.click(screen.getByRole("button", { name: /Reset Defaults/ }));
    expect(screen.getByLabelText(/Custom board thickness/)).toHaveValue(null);
    expect(screen.getByLabelText(/Total Wall Perimeter/)).toHaveValue(40);
    expect(metric(/^Insulation Boards$/)).toMatch(
      /168\s*boards\s*28\s*factory\s*bundles/,
    );
    expect(page()).toMatch(/1200mm x 600mm x 50mm/);
  });

  it("a window-only wall keeps its full starter track", async () => {
    await renderPage();
    // Default: 40 m less the 1.0 m door = 39 m -> 13 pieces.
    expect(page()).toMatch(/PVC Starter Weep Track:\s*13 pcs/);
    fireEvent.click(screen.getByRole("button", { name: "Remove Entry Door" }));
    // Windows only: the full 40 m -> 14 pieces.
    expect(page()).toMatch(/PVC Starter Weep Track:\s*14 pcs/);
  });

  it("an opening count of 0 stays at 0 and deducts nothing", async () => {
    await renderPage();
    const windowsQty = screen.getAllByLabelText("Opening count")[0];
    fireEvent.change(windowsQty, { target: { value: "0" } });
    fireEvent.blur(windowsQty);
    expect(windowsQty).toHaveValue(0);
    // Only the door is left: 2.1 m² deducted, perimeter 6.2 m.
    expect(page()).toMatch(/Total Openings Deducted: 1/);
    expect(page()).toMatch(/Openings Area: 2\.1 m²/);
    expect(page()).toMatch(/Perimeter: 6\.2 m/);
  });
});
