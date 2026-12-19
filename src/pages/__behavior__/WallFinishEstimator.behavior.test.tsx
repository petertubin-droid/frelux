import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WallFinishEstimator from "../WallFinishEstimator";

vi.mock("@/lib/analytics", async () => {
  const actual = await vi.importActual("@/lib/analytics");
  return { ...actual, track: vi.fn(), pushEvent: vi.fn() };
});
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useMarket: () => ({
    marketCode: "NG",
    currency: "NGN",
    region: "Lagos",
    market: { marketCode: "NG" },
  }),
}));
vi.mock("@/lib/wallfinishing/prices", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/wallfinishing/prices")
  >("@/lib/wallfinishing/prices");
  return {
    ...actual,
    resolveLayerPrice: vi.fn().mockResolvedValue({
      materialName: "Fixture",
      unitPrice: 1000,
      packUnits: null,
      purchaseLabel: null,
      currency: "NGN",
      resolvedMarket: "NG",
      priceSource: "test",
      scanSource: null,
      priceDate: "2026-12-19",
      isManualPrice: false,
      unpriced: false,
    }),
    resolveLabourRate: vi.fn().mockResolvedValue({
      taskKey: "wallfin_painting",
      method: "per-m2",
      rate: 100,
      currency: "NGN",
      outputPerWorkerDay: null,
      sourceReference: "test",
      effectiveDate: "2026-12-19",
      isEstimate: true,
    }),
  };
});
vi.mock("@/lib/supabase", () => ({ supabase: { from: vi.fn() } }));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const renderPage = () =>
  render(
    <MemoryRouter>
      <WallFinishEstimator />
    </MemoryRouter>,
  );
const calc = () =>
  fireEvent.click(
    screen.getByRole("button", { name: /Calculate finishing estimate/i }),
  );
const summary = () => screen.findByText(/Estimated cost summary/i);
/** The card for one wall, found by its heading. */
const wallCard = (label: string) =>
  screen.getByRole("heading", { name: label }).closest(".card") as HTMLElement;
/** A layer's row inside a wall card. */
const layerRow = (card: HTMLElement, layer: RegExp) =>
  within(card)
    .getByText(layer, { selector: "td > p.font-medium" })
    .closest("tr") as HTMLElement;
const summaryRow = (label: RegExp) =>
  screen.getByText(label).closest("div") as HTMLElement;
const field = (re: RegExp) => screen.getByLabelText(re) as HTMLInputElement;

// Fixture book: every material 1,000 NGN per purchase unit, every labour task
// 100 NGN per m², so a layer's labour cell is its finishing area × 100.
describe("Wall Finish Estimator, as a visitor uses it", () => {
  beforeEach(() => localStorage.clear());

  it("spreads the default room's door and window over two walls and bills each wall's net area", async () => {
    renderPage();
    calc();
    await summary();
    // 4 × 3.5 × 3 m room: walls A and C are 4 × 3 = 12 m², B and D 3.5 × 3 = 10.5 m².
    // Door 0.9 × 2.1 = 1.89 m² goes to the roomiest wall (A): 12 − 1.89 = 10.11.
    // Window 1.2 × 1.2 = 1.44 m² then goes to C: 12 − 1.44 = 10.56.
    const a = wallCard("Living room wall A");
    const c = wallCard("Living room wall C");
    const b = wallCard("Living room wall B");
    expect(a.textContent).toMatch(/12 m² gross → 10\.11 m² net/);
    expect(c.textContent).toMatch(/12 m² gross → 10\.56 m² net/);
    expect(b.textContent).toMatch(/10\.5 m² gross → 10\.5 m² net/);
    // Labour 10.11 × 100 = 1,011 on A, 10.56 × 100 = 1,056 on C, 1,050 on B.
    expect(
      within(layerRow(a, /Exterior acrylic emulsion/)).getByText("1,011"),
    ).toBeTruthy();
    expect(
      within(layerRow(c, /Interior emulsion/)).getByText("1,056"),
    ).toBeTruthy();
    expect(
      within(layerRow(b, /Interior emulsion/)).getByText("1,050"),
    ).toBeTruthy();
    // One exterior wall: A takes the exterior template, C the interior one.
    expect(
      within(a).queryByText(/Screeding putty skim/, {
        selector: "td > p.font-medium",
      }),
    ).toBeNull();
    expect(layerRow(c, /Screeding putty skim/)).toBeTruthy();
  });

  it("states the render as cubic metres of dry mortar and prices its cement and sand", async () => {
    renderPage();
    calc();
    await summary();
    // Wall A: 10.11 m² × 15 mm = 0.15165 m³ wet × 1.33 = 0.2017 m³ dry,
    // + 15% waste = 0.232 m³, bought in 0.1 m³ steps → 0.3 m³.
    // Before the fix this printed "0.5 m² at 15 mm" for a 10 m² wall.
    const row = layerRow(wallCard("Living room wall A"), /Cement-sand render/);
    expect(row.textContent).toContain("0.3 m³ dry mortar");
    expect(row.textContent).not.toMatch(/m² at 15 mm/);
    // Cement 0.2017 ÷ 5 parts = 0.0403 m³ ÷ (50 kg ÷ 1,440 kg/m³) = 1.162 bags
    // × 1.15 = 1.336 bags; sand 0.1614 m³ × 1.15 = 0.186 m³. At 1,000 each:
    // 1,336 + 186 = 1,522.
    expect(within(row).getByText("1,522")).toBeTruthy();
  });

  it("adds equipment and the visitor's contingency to the subtotal", async () => {
    renderPage();
    calc();
    await summary();
    // Fixture totals for the default room: 30,274 materials + 17,802 labour.
    expect(summaryRow(/^Subtotal$/).textContent).toContain("48,076");
    expect(summaryRow(/^Contingency \(10%\)$/).textContent).toContain(
      "4,807.6",
    );
    expect(
      screen.getByText(/Total \(estimate\)/).parentElement?.textContent,
    ).toContain("52,883.6");

    fireEvent.change(screen.getByPlaceholderText("0"), {
      target: { value: "5000" },
    });
    fireEvent.change(field(/Contingency/i), { target: { value: "20" } });
    calc();
    // 48,076 + 5,000 = 53,076; × 20% = 10,615.2; total 63,691.2.
    await waitFor(() =>
      expect(summaryRow(/^Subtotal$/).textContent).toContain("53,076"),
    );
    expect(summaryRow(/^Equipment \/ other$/).textContent).toContain("5,000");
    expect(summaryRow(/^Contingency \(20%\)$/).textContent).toContain(
      "10,615.2",
    );
    expect(
      screen.getByText(/Total \(estimate\)/).parentElement?.textContent,
    ).toContain("63,691.2");
  });

  it("keeps the same room when the visitor switches to feet", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /^Feet$/ }));
    // 4 m ÷ 0.3048 = 13.12 ft, 3.5 m = 11.48 ft, 3 m = 9.84 ft (was relabelled 4 ft).
    expect(field(/^Length \(ft\)/).value).toBe("13.12");
    expect(field(/^Width \(ft\)/).value).toBe("11.48");
    expect(field(/^Height \(ft\)/).value).toBe("9.84");
    calc();
    await summary();
    // 13.12 × 0.3048 = 3.999 m × 9.84 × 0.3048 = 2.999 m → 11.99 m².
    expect(wallCard("Living room wall A").textContent).toMatch(
      /11\.99 m² gross/,
    );
    fireEvent.click(screen.getByRole("button", { name: /^Metres$/ }));
    expect(field(/^Length \(m\)/).value).toBe("4");
  });

  it("names a blank height instead of quoting an empty project", async () => {
    renderPage();
    fireEvent.change(field(/^Height \(m\)/), { target: { value: "" } });
    calc();
    expect(await screen.findByText(/Living room Height/)).toBeTruthy();
    expect(screen.queryByText(/Estimated cost summary/i)).toBeNull();
  });

  it("finishes a room with no openings and no exterior walls on its full gross area", async () => {
    renderPage();
    fireEvent.change(field(/^Doors/i), { target: { value: "0" } });
    fireEvent.change(field(/^Windows/i), { target: { value: "0" } });
    fireEvent.change(field(/^Exterior walls/i), { target: { value: "0" } });
    calc();
    await summary();
    const a = wallCard("Living room wall A");
    expect(a.textContent).toMatch(/12 m² gross → 12 m² net/);
    // Interior template on every wall; labour 12 × 100 = 1,200.
    expect(
      within(layerRow(a, /Interior emulsion/)).getByText("1,200"),
    ).toBeTruthy();
    expect(
      screen.queryByText(/Exterior acrylic emulsion/, {
        selector: "td > p.font-medium",
      }),
    ).toBeNull();
  });

  it("Start over clears the estimate and returns to metres", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /^Feet$/ }));
    fireEvent.change(field(/^Length \(ft\)/), { target: { value: "30" } });
    calc();
    await summary();
    fireEvent.click(screen.getByRole("button", { name: /start over|reset/i }));
    await waitFor(() =>
      expect(screen.queryByText(/Estimated cost summary/i)).toBeNull(),
    );
    expect(field(/^Length \(m\)/).value).toBe("4");
    expect(
      screen
        .getByRole("button", { name: /^Metres$/ })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
