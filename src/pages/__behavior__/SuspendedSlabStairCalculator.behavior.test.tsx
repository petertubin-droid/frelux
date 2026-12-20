import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SuspendedSlabStairCalculator from "@/pages/SuspendedSlabStairCalculator";

const market = { code: "NG" };
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      ...actual.useMarket(),
      marketCode: market.code,
      isNigeria: market.code === "NG",
    }),
  };
});
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Suspended slab and stair, as a visitor uses it, against figures worked by
 * hand. Default: 12 × 10 m floor, one suspended floor, 3 m floor to floor,
 * 1 m stair, 4.5 m largest panel, 25 mm cover, 5% concrete and steel waste.
 *
 * Nigeria (BS / Approved Document K, private stair: rise 150–220, going
 * 220–300, 2R + G 550–700, pitch ≤ 42°):
 *   14 risers (3000 ÷ 220 → 14) = 214.3 mm, going 220 → pitch 44.3° > 42°;
 *   15 risers = 200 mm, going 625 − 400 = 225 mm → pitch 41.6°, 2R + G 625.
 *   Flights 8 + 7 risers, 7 + 6 treads; longer run 7 × 0.225 = 1.575 m;
 *   half landing 2 × 1 + 0.1 = 2.1 × 1 m; opening 2.1 × 1.575 = 3.31 m².
 *
 *   slab      3 × 3 panels of 4 × 3.333 m → 150 mm; net 120 − 3.31 = 116.69 m²
 *             × 0.15                                          = 17.50 m³
 *   stair     waists (√(1.575² + 1.6²) + √(1.35² + 1.4²)) = 4.190 m × 1 × 0.15
 *             = 0.629 + 13 × ½ × 0.2 × 0.225 = 0.293 + 2.1 × 1 × 0.15 = 0.315
 *                                                             = 1.24 m³
 *   order     18.74 × 1.05                                    = 19.68 m³
 *   cement    19.68 × 1.54 ÷ 5.5 × 1440 ÷ 50 = 158.7          → 159 bags
 *   formwork  slab 116.69 + (2 × 22 + 2 × 3.675) × 0.15       = 124.39 m²
 *             stair soffit 6.29 + risers 3.0 + strings 1.84 + landing 0.62
 *                                                             = 11.75 m²
 *   props     ceil(116.69 ÷ 1.44) = 82 + ceil(6.29 ÷ 1.44) = 5 = 87
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <SuspendedSlabStairCalculator />
    </MemoryRouter>,
  );
}

const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const summary = (i: number) => screen.getByTestId(`summary-${i}`);

/** The Quantity cell of a take-off row, by the start of its item name. */
function qty(item: string) {
  const row = screen
    .getAllByRole("row")
    .find((r) => r.querySelector("td")?.textContent?.startsWith(item));
  if (!row) throw new Error(`No take-off row "${item}"`);
  return within(row).getAllByRole("cell")[1];
}

/** A value in the "Slab and stair layout" card, by its term. */
function layout(term: string) {
  const dt = screen.getByText(term, { selector: "dt" });
  return dt.nextElementSibling as HTMLElement;
}

beforeEach(() => {
  market.code = "NG";
});

describe("Suspended Slab & Stair Takeoff, worked by hand", () => {
  it("lays out the default Nigerian stair and measures slab and stair", () => {
    renderPage();
    expect(summary(0)).toHaveTextContent("150");
    expect(summary(1)).toHaveTextContent("150");
    expect(summary(2)).toHaveTextContent("15");
    expect(summary(2).parentElement).toHaveTextContent("× 200 mm");
    expect(summary(3)).toHaveTextContent("19.68");
    expect(summary(6)).toHaveTextContent("87");

    expect(layout("Slab panels")).toHaveTextContent("3 × 3 at 4 × 3.333 m");
    expect(layout("Flights")).toHaveTextContent("8 + 7 risers, 7 + 6 treads");
    expect(layout("Riser × going")).toHaveTextContent(
      "200 × 225 mm, pitch 41.6°",
    );
    expect(layout("Half landing")).toHaveTextContent("2.1 × 1 m");
    expect(
      screen.getByText("Stair opening in each slab: 3.31 m²."),
    ).toBeInTheDocument();

    expect(qty("Suspended slab concrete, 150 mm")).toHaveTextContent("17.5");
    expect(qty("Stair concrete")).toHaveTextContent("1.24");
    expect(qty("Cement, 50 kg bags")).toHaveTextContent("159");
    expect(qty("Sand")).toHaveTextContent("8.26");
    expect(qty("Coarse aggregate")).toHaveTextContent("16.53");
    expect(qty("Formwork, slab soffit and edges")).toHaveTextContent("124.4");
    expect(qty("Formwork, stair soffit")).toHaveTextContent("11.75");
    expect(qty("Adjustable steel props")).toHaveTextContent("87");
    expect(screen.getByText(/Slab 82 \+ stair 5 at a 1\.2 m grid/)).toBeInTheDocument();
    // 10 mm: 1,529.2 m × 1.05 ÷ 12 = 133.8 → 134 lengths.
    expect(qty("10 mm bars, 12 m stock lengths")).toHaveTextContent("134");
    expect(screen.getByText("Step rule 2R + G")).toBeInTheDocument();
    expect(screen.queryByLabelText("Fail")).not.toBeInTheDocument();
  });

  it("two suspended floors double concrete and formwork but re-use the props", () => {
    renderPage();
    set(/Suspended floors/, "2");
    // 2 × 18.7395 = 37.479 × 1.05 = 39.35 m³; formwork 2 × 136.14 = 272.28 m².
    expect(summary(3)).toHaveTextContent("39.35");
    expect(summary(5)).toHaveTextContent("272.3");
    expect(summary(6)).toHaveTextContent("87");
    expect(qty("Suspended slab concrete, 150 mm")).toHaveTextContent("35.01");
    expect(qty("Stair concrete")).toHaveTextContent("2.47");
    expect(summary(2)).toHaveTextContent("15");
  });

  it("a 3.6 m storey needs 18 risers of 200 mm, split 9 + 9", () => {
    renderPage();
    set(/Floor-to-floor height/, "3.6");
    // 3600 ÷ 220 → 17 risers of 211.8 mm; going 625 − 423.5 = 201.5 → 220 mm
    // minimum, pitch 43.9° > 42°. 18 risers of 200 mm, going 225, 41.6°.
    expect(summary(2)).toHaveTextContent("18");
    expect(layout("Flights")).toHaveTextContent("9 + 9 risers, 8 + 8 treads");
    expect(layout("Riser × going")).toHaveTextContent(
      "200 × 225 mm, pitch 41.6°",
    );
  });

  it("follows the US code (IRC R311.7) and US bag and bar sizes", () => {
    market.code = "US";
    renderPage();
    // 3000 ÷ 196 → 16 risers of 187.5 mm; going ≥ 254 mm, rounded up to
    // 5 mm = 255 mm; pitch atan(187.5 / 255) = 36.3°.
    expect(summary(2)).toHaveTextContent("16");
    expect(layout("Flights")).toHaveTextContent("8 + 8 risers, 7 + 7 treads");
    expect(layout("Riser × going")).toHaveTextContent(
      "187.5 × 255 mm, pitch 36.3°",
    );
    expect(layout("Stair code")).toHaveTextContent("IRC R311.7");
    // Opening 2.1 × (7 × 0.255 = 1.785) = 3.75 m².
    expect(
      screen.getByText("Stair opening in each slab: 3.75 m²."),
    ).toBeInTheDocument();
    // 94 lb (42.6 kg) bags; 20 ft (6.1 m) bar stock.
    expect(qty("Cement, 42.6 kg bags")).toBeInTheDocument();
    expect(qty("10 mm bars, 6.1 m stock lengths")).toBeInTheDocument();
    // IRC has no step rule or pitch limit.
    expect(screen.queryByText("Step rule 2R + G")).not.toBeInTheDocument();
  });

  it("raises a stair narrower than the code minimum to 900 mm", () => {
    renderPage();
    set(/Clear stair width/, "0.7");
    // Width 0.9 m; landing 2 × 0.9 + 0.1 = 1.9 × 0.9 m; opening 1.9 × 1.575 = 2.99 m².
    expect(layout("Half landing")).toHaveTextContent("1.9 × 0.9 m");
    expect(
      screen.getByText("Stair opening in each slab: 2.99 m²."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Stair clear width", { selector: "strong" }).parentElement,
    ).toHaveTextContent("Stair clear width: 900 mm against a 900 mm minimum.");
  });

  it("names the box a visitor has to fix, and Reset restores the defaults", () => {
    renderPage();
    set(/Suspended floors/, "1.5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Suspended floors must be a whole number.",
    );
    expect(screen.queryByTestId("summary-0")).not.toBeInTheDocument();
    set(/Suspended floors/, "0");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Suspended floors must be between 1 and 20.",
    );
    set(/Suspended floors/, "1");
    set(/Clear stair width/, "0.5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Clear stair width must be between 0.6 and 3.",
    );
    set(/Clear stair width/, "1");
    set(/Floor-to-floor height/, "7");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Floor-to-floor height must be between 2 and 6.",
    );
    fireEvent.click(screen.getByRole("button", { name: /Reset/ }));
    expect(screen.getByLabelText(/Floor-to-floor height/)).toHaveValue(3);
    expect(summary(3)).toHaveTextContent("19.68");
  });
});
