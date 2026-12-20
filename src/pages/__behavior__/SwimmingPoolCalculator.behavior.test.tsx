import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SwimmingPoolCalculator from "@/pages/SwimmingPoolCalculator";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Swimming pool, as a visitor uses it, against figures worked by hand.
 *
 * Default: 10 × 5 m, water 1.0 m to 2.0 m (average 1.5 m), 0.15 m above the
 * water, 200 mm walls and floor, 50 mm blinding, 0.6 m working space,
 * 110 kg/m³, 10% tile waste, 0.3 m coping, 6 h turnover, 35 m³/h per m².
 *
 *   water        10 × 5 × 1.5                                  = 75 m³
 *   floor        5 × √(10² + 1²) = 5 × 10.05                   = 50.25 m²
 *   walls        2 × 10 × 1.65 + 5 × 1.15 + 5 × 2.15           = 49.5 m²
 *   wall conc.   2 × (10.2 + 5.2) = 30.8 m × 1.65 × 0.2        = 10.16 m³
 *   floor conc.  5.4 × √(10.4² + 1) × 0.2                      = 11.28 m³
 *   steel        21.45 m³ × 110                                 = 2,359.26 kg
 *   dig          11.6 × 6.6 m × (1.65 + 0.2 + 0.05 = 1.9 m)     = 145.46 m³
 *   backfill     145.46 − 10.4 × 5.4 × 1.85 − 3.83              = 37.74 m³
 *   tiles        (50.25 + 49.5) × 1.1                           = 109.72 m²
 *   coping       2 × (10 + 5) + 4 × 0.3                         = 31.2 m
 *   pump         75 ÷ 6 = 12.5 m³/h; filter 12.5 ÷ 35           = 0.36 m²
 *   suction      50 mm → 1.77 m/s > 1.5, 65 mm → 1.05 m/s
 *   return       50 mm → 1.77 m/s ≤ 2.0
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <SwimmingPoolCalculator />
    </MemoryRouter>,
  );
}

const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const summary = (i: number) => screen.getByTestId(`summary-${i}`);

/** The Quantity cell of a take-off row, by its item name. */
function qty(item: string) {
  const row = screen
    .getAllByRole("row")
    .find((r) => r.querySelector("td")?.textContent === item);
  if (!row) throw new Error(`No take-off row "${item}"`);
  return within(row).getAllByRole("cell")[1];
}

describe("Swimming Pool Calculator, worked by hand", () => {
  it("prices the default 10 × 5 m pool line by line", () => {
    renderPage();
    expect(summary(0)).toHaveTextContent("75");
    expect(summary(1)).toHaveTextContent("12.5");
    expect(summary(2)).toHaveTextContent("0.36");
    expect(summary(3)).toHaveTextContent("21.45");
    expect(summary(4)).toHaveTextContent("109.7");

    // The table shows one decimal from 100 and none from 1,000.
    expect(qty("Excavation")).toHaveTextContent("145.5");
    expect(qty("Blinding concrete")).toHaveTextContent("3.83");
    expect(qty("Shell floor concrete")).toHaveTextContent("11.28");
    expect(qty("Shell wall concrete")).toHaveTextContent("10.16");
    expect(qty("Reinforcement")).toHaveTextContent("2,359");
    expect(qty("Waterproofing (internal)")).toHaveTextContent("99.75");
    expect(qty("Pool tiles or mosaic")).toHaveTextContent("109.7");
    expect(qty("Waterline tile band")).toHaveTextContent("30");
    expect(qty("Coping")).toHaveTextContent("31.2");
    expect(qty("Backfill around shell")).toHaveTextContent("37.74");
    expect(qty("Water to fill")).toHaveTextContent("75");
    expect(
      screen.getByText(
        "11.6 × 6.6 m dig with 0.6 m working space, 1.9 m average depth",
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "65 mm bore carries 12.5 m³/h at 1.05 m/s, within 1.5 m/s.",
        {
          exact: false,
        },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "50 mm bore carries 12.5 m³/h at 1.77 m/s, within 2 m/s.",
        {
          exact: false,
        },
      ),
    ).toBeInTheDocument();
    // 1 m fall over 10 m is 1 in 10, steeper than 1 in 15, with 1.0 m water.
    expect(screen.getByText(/falls steeper than 1 in 15/)).toBeInTheDocument();
    expect(
      screen.queryByText(/mark the pool no diving/),
    ).not.toBeInTheDocument();
  });

  it("a flat 8 × 4 m plunge pool at 1.2 m: no slope warning, a no-diving warning", () => {
    renderPage();
    set(/^Length/, "8");
    set(/^Width/, "4");
    set(/Shallow end water depth/, "1.2");
    set(/Deep end water depth/, "1.2");
    set(/Turnover time/, "4");
    // 8 × 4 × 1.2 = 38.4 m³; 38.4 ÷ 4 = 9.6 m³/h → 50 mm at 1.36 m/s both ways.
    expect(summary(0)).toHaveTextContent("38.4");
    expect(summary(1)).toHaveTextContent("9.6");
    expect(summary(2)).toHaveTextContent("0.27");
    // Walls 2 × 8 × 1.35 + 2 × 4 × 1.35 = 32.4 m², floor 32 m².
    expect(qty("Waterproofing (internal)")).toHaveTextContent("64.4");
    // 2 × (8.2 + 4.2) = 24.8 m × 1.35 × 0.2 = 6.70; 4.4 × 8.4 × 0.2 = 7.39.
    expect(summary(3)).toHaveTextContent("14.09");
    expect(qty("Coping")).toHaveTextContent("25.2");
    expect(
      screen.getByText(
        "50 mm bore carries 9.6 m³/h at 1.36 m/s, within 1.5 m/s.",
        {
          exact: false,
        },
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/falls steeper than 1 in 15/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/The deep end is 1.2 m\..*no diving/),
    ).toBeInTheDocument();
  });

  it("a 2 h turnover triples the flow and moves both pipes up to 100 mm", () => {
    renderPage();
    set(/Turnover time/, "2");
    // 75 ÷ 2 = 37.5 m³/h; filter 37.5 ÷ 35 = 1.07 m².
    expect(summary(1)).toHaveTextContent("37.5");
    expect(summary(2)).toHaveTextContent("1.07");
    // 80 mm: 0.010417 ÷ 0.005027 = 2.07 m/s, over both limits; 100 mm 1.33 m/s.
    expect(
      screen.getAllByText("100 mm bore carries 37.5 m³/h at 1.33 m/s", {
        exact: false,
      }),
    ).toHaveLength(2);
    // Only 50 and 65 mm on sale: nothing keeps 37.5 m³/h under the limits.
    set(/Pipe bores on sale/, "65, 50");
    expect(
      screen.getByText(
        "No bore in the list keeps 37.5 m³/h under 1.5 m/s. Add a larger bore or split the suction.",
        { exact: false },
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByLabelText("Fail")).toHaveLength(2);
  });

  it("refuses a deep end shallower than the shallow end", () => {
    renderPage();
    set(/Deep end water depth/, "0.8");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The deep end must be at least as deep as the shallow end.",
    );
    expect(screen.queryByTestId("summary-0")).not.toBeInTheDocument();
  });

  it("names the box a visitor has to fix", () => {
    renderPage();
    set(/Wall above the water line/, "-0.1");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Wall above the water line",
    );
    set(/Wall above the water line/, "0.15");
    set(/Shallow end water depth/, "0.1");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Shallow end water depth must be between 0.3 and 5.",
    );
    set(/Shallow end water depth/, "1");
    set(/Working space round the shell/, "-1");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Working space round the shell",
    );
  });

  it("an unreadable bore list is named, and Reset brings back the default pool", () => {
    renderPage();
    set(/Pipe bores on sale/, "50, big");
    expect(screen.getByRole("alert")).toHaveTextContent(
      'Could not read the list "50, big"',
    );
    set(/^Length/, "12");
    fireEvent.click(screen.getByRole("button", { name: /Reset/ }));
    expect(screen.getByLabelText(/^Length/)).toHaveValue(10);
    expect(screen.getByLabelText(/Pipe bores on sale/)).toHaveValue("");
    expect(summary(0)).toHaveTextContent("75");
  });
});
