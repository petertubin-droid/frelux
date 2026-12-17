import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

vi.clearAllMocks();

async function renderPage() {
  const { default: Page } = await import("@/pages/IncreteFlooringEstimator");
  return render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
}

const type = (label: RegExp, value: string, index = 0) =>
  fireEvent.change(screen.getAllByLabelText(label)[index], {
    target: { value },
  });
const pick = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const page = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
// The estimate table is the one headed "Packages"; the guide has its own.
const estimateTable = () =>
  screen
    .queryAllByRole("table")
    .find((t) => /Packages/.test(t.textContent ?? "")) ?? null;
const rows = () => within(estimateTable()!).getAllByRole("row");

/** One priced layer: coverage per package, coats, waste and price. */
function layer(
  index: number,
  coverage: string,
  coats: string,
  waste: string,
  price: string,
) {
  type(/^Coverage per package/, coverage, index);
  type(/^Coats/, coats, index);
  type(/^Waste allowance/, waste, index);
  type(/^Local price per package/, price, index);
}

/**
 * Behavioural tests: a decorative-concrete installer prices a stamped floor.
 * Engine rules, by hand: material = area × (1 + waste) × coats; packages =
 * ceil(material ÷ coverage per package); labour = area × rate; volume = area
 * × thickness.
 */
describe("Increte flooring estimator, visitor behaviour", () => {
  it("prices a 5 × 4 m stamped floor end to end", async () => {
    await renderPage();
    expect(estimateTable()).toBeNull();
    type(/^Length/, "5");
    type(/^Width/, "4");
    type(/^Concrete thickness/, "100");
    type(/^Local labour rate/, "15");
    layer(0, "9", "2", "10", "120");
    // 20 m² × 1.1 × 2 coats = 44 m² → ceil(44 / 9) = 5 packages × 120 = 600.
    // Labour 20 × 15 = 300, so the estimate is 900.
    expect(page()).toContain("20.00 m²");
    expect(page()).toContain("2.000 m³");
    const line = rows()[1].textContent ?? "";
    expect(line).toContain("44.00");
    expect(line).toContain("5 package");
    expect(line).toMatch(/600/);
    expect(page()).toMatch(/Estimate total\D*900(?![\d.,])/);
    expect(page()).not.toContain("Incomplete inputs");
  });

  it("reads feet and inches for imperial jobs", async () => {
    await renderPage();
    pick(/^Dimension unit/, "ft2");
    pick(/^Thickness unit/, "in");
    type(/^Length/, "20");
    type(/^Width/, "10");
    type(/^Concrete thickness/, "4");
    // 200 ft² = 18.58 m²; × 4 in (0.1016 m) = 1.888 m³.
    expect(page()).toContain("18.58 m²");
    expect(page()).toContain("1.888 m³");
  });

  it("holds the total back and names the gaps until prices are in", async () => {
    await renderPage();
    type(/^Length/, "5");
    type(/^Width/, "4");
    type(/^Coverage per package/, "10");
    // 20 m² ÷ 10 = 2 packages can be counted without a price.
    expect(rows()[1].textContent).toContain("2 package");
    expect(page()).toContain("Incomplete inputs");
    expect(page()).toContain(
      "Product 1: enter a local price or add an approved market-specific source.",
    );
    expect(page()).toContain("Labour excluded");
    expect(page()).not.toMatch(/(^|\s): enter a local price/);
  });

  it("adds a second layer to the total and drops it on Remove", async () => {
    await renderPage();
    type(/^Length/, "5");
    type(/^Width/, "4");
    type(/^Local labour rate/, "0");
    layer(0, "9", "2", "10", "120");
    fireEvent.click(screen.getByRole("button", { name: /Add product layer/ }));
    // Sealer: 20 m² × 1 coat, 0% waste, 25 m² a pail → 1 pail at 80.
    layer(1, "25", "1", "0", "80");
    expect(page()).toMatch(/Estimate total\D*680(?![\d.,])/);

    fireEvent.click(screen.getAllByRole("button", { name: /^Remove$/ })[1]);
    expect(page()).toMatch(/Estimate total\D*600(?![\d.,])/);
    expect(rows()).toHaveLength(2);
  });

  it("refuses a zero coat count instead of inventing an order", async () => {
    await renderPage();
    type(/^Length/, "5");
    type(/^Width/, "4");
    layer(0, "9", "0", "10", "120");
    expect(rows()[1].textContent).toContain("Missing");
    expect(page()).toContain("Product 1: verified coverage");
  });

  it("clears the floor and returns to metric units on Start over", async () => {
    await renderPage();
    pick(/^Dimension unit/, "ft2");
    pick(/^Thickness unit/, "in");
    type(/^Length/, "20");
    type(/^Width/, "10");
    expect(estimateTable()).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Start over/i }));
    expect(estimateTable()).toBeNull();
    expect(screen.getByLabelText(/^Length/)).toHaveValue(null);
    expect(screen.getByLabelText(/^Dimension unit/)).toHaveValue("m2");
    expect(screen.getByLabelText(/^Thickness unit/)).toHaveValue("mm");
    type(/^Length/, "5");
    type(/^Width/, "4");
    expect(page()).toContain("20.00 m²");
  });
});
