/**
 * Behavioural tests for the POP ceiling calculator: a visitor types the room,
 * picks the options and waste margin, presses Calculate and reads the bill.
 * The material book is mocked with round figures so every line can be worked
 * by hand:
 *   POP cement 2 m² per 1-bag pack at 3,500; cornice 4 m² per 1-m pack at 1,000
 *   (decorative); PVC trim 10 m² per pack at 2,000 (optional).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const { mat } = vi.hoisted(() => ({
  mat: (o: Record<string, unknown>) => ({
    id: String(o.name),
    workflow: "nigeria",
    category: "primary",
    description: null,
    unit: "bag",
    coverage_unit: "m²",
    package_size: 1,
    package_unit: "bag",
    labour_rate_per_sqm: 0,
    is_optional: false,
    is_active: true,
    quantity_basis: "area",
    sort_order: 0,
    ...o,
  }),
}));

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
// Partial mock: the result view also reads other queries (rewarded access).
vi.mock("@/lib/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/queries")>()),
  fetchPopMaterials: vi.fn().mockResolvedValue({
    data: [
      mat({ name: "POP cement", coverage_rate: 2, unit_price: 3500 }),
      mat({
        name: "Cornice",
        category: "decorative",
        coverage_rate: 4,
        package_unit: "m",
        unit_price: 1000,
        sort_order: 1,
      }),
      mat({
        name: "PVC trim",
        category: "finishing",
        coverage_rate: 10,
        package_unit: "pack",
        unit_price: 2000,
        is_optional: true,
        sort_order: 2,
      }),
    ],
  }),
  fetchPopWorkflows: vi.fn().mockResolvedValue({
    data: [
      {
        id: "wf-ng",
        workflow_type: "nigeria",
        name: "Nigeria",
        description: "POP cement",
      },
    ],
  }),
  fetchSiteSettings: vi.fn().mockResolvedValue({ data: null }),
  logAnalyticsEvent: vi.fn(),
  saveUserProject: vi.fn(),
}));

import PopCeilingCalculator from "@/pages/PopCeilingCalculator";
import { fetchPopMaterials } from "@/lib/queries";

const page = () => document.body.textContent ?? "";
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const calculate = () =>
  fireEvent.click(
    screen.getByRole("button", { name: /Calculate POP Ceiling/ }),
  );

async function renderPage(unit: "Metres" | "Feet" = "Metres") {
  render(
    <MemoryRouter>
      <PopCeilingCalculator />
    </MemoryRouter>,
  );
  await waitFor(() => expect(fetchPopMaterials).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 0));
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`^${unit}$`, "i") }),
  );
}

describe("POP ceiling calculator: what a visitor sees", () => {
  afterEach(() => vi.clearAllMocks());

  it("bills POP cement for a 4 × 5 m room with 10% waste", async () => {
    await renderPage();
    type(/Room length/, "4");
    type(/Room width/, "5");
    fireEvent.click(screen.getByRole("button", { name: "10%" }));
    calculate();
    // 20 m² × 1.10 = 22 m² ÷ 2 m²/bag = 11 bags × 3,500 = 38,500
    expect(page()).toMatch(/Your POP Ceiling Estimate/);
    expect(page()).toMatch(/20 m²/);
    expect(page()).toMatch(/11 bag/);
    expect(page()).toMatch(/38,500/);
    expect(page()).toMatch(/Waste allowance2 m²/);
    // Decorative and optional lines stay out until asked for.
    expect(page()).not.toMatch(/Cornice/);
    expect(page()).not.toMatch(/PVC trim/);
    // The result names only the margin the visitor chose.
    expect(page()).toMatch(/10% waste margin/);
    expect(page()).not.toMatch(/\(fallback\)/);
  });

  it("adds decorative and optional lines when switched on", async () => {
    await renderPage();
    type(/Room length/, "4");
    type(/Room width/, "5");
    fireEvent.click(screen.getByRole("button", { name: "0%" }));
    fireEvent.click(
      screen.getByRole("switch", { name: /Include decorative components/ }),
    );
    fireEvent.click(
      screen.getByRole("switch", { name: /Include optional items/ }),
    );
    calculate();
    // 20 ÷ 2 = 10 bags (35,000); 20 ÷ 4 = 5 m cornice (5,000);
    // 20 ÷ 10 = 2 packs trim (4,000) → 44,000
    expect(page()).toMatch(/10 bag/);
    expect(page()).toMatch(/Cornice/);
    expect(page()).toMatch(/PVC trim/);
    expect(page()).toMatch(/44,000/);
  });

  it("reads a room typed in feet", async () => {
    await renderPage("Feet");
    type(/Room length/, "20");
    type(/Room width/, "10");
    fireEvent.click(screen.getByRole("button", { name: "0%" }));
    calculate();
    expect(page()).toMatch(/0% waste margin/);
    expect(page()).not.toMatch(/Using 10% waste/);
    // 20 × 10 ft = 6.096 × 3.048 = 18.58 m² ÷ 2 = 9.29 bags, bought as 10 (35,000)
    expect(page()).toMatch(/200 sq ft/);
    expect(page()).toMatch(/9\.29 bag/);
    expect(page()).toMatch(/35,000/);
  });

  it("asks for the room size instead of billing an empty ceiling", async () => {
    await renderPage();
    type(/Room length/, "4");
    calculate();
    expect(screen.getByRole("alert").textContent).toMatch(/valid width/);
    expect(page()).not.toMatch(/Your POP Ceiling Estimate/);
  });
});
