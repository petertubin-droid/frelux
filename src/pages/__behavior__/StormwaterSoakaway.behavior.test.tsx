import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StormwaterSoakaway from "@/pages/StormwaterSoakaway";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Stormwater & soakaway, as a visitor uses it, against figures worked by hand.
 *
 * Default: roof 200 m² at C 0.95 and paved yard 100 m² at C 0.8, uPVC
 * n 0.010 at 1 in 100, 40 m run, 0.6 × 0.9 m trench, 100 mm bed, gully per
 * 50 m², chambers every 45 m; soakaway 1.5 m deep, crates at 0.95 porosity,
 * 60 min storm. Site figures (typed in, never shipped): 75 mm/h, 40 mm,
 * infiltration 1 × 10⁻⁵ m/s.
 *
 *   effective area  200 × 0.95 + 100 × 0.8                  = 270 m²
 *   design flow     270 × 75 ÷ 3,600,000                     = 5.625 L/s
 *   100 mm full     A·(D/4)^⅔·√(0.01) ÷ 0.010                = 6.72 L/s ✓, 0.85 m/s
 *   pipe lengths    40 × 1.05 ÷ 6 = 7                        ; gullies 300 ÷ 50 = 6
 *   chambers        ⌈40 ÷ 45⌉ + 1                             = 2
 *   excavation      40 × 0.6 × 0.9                           = 21.6 m³
 *   bedding         40 × (0.6 × (0.2 + 0.1) − π·0.1²/4)      = 6.89 m³
 *   backfill        21.6 − 6.89 − 0.31                       = 14.4 m³
 *   soakaway        inflow 270 × 0.04 = 10.8 m³; outflow through the sides
 *                   at half depth 2·L·1.5·1e-5·3600; smallest L in 0.1 m
 *                   steps with L²·1.5·0.95 ≥ inflow − outflow: L = 2.8 m
 *                   (11.17 m³ held against 10.5 m³), pit 11.76 m³,
 *                   geotextile 2·2.8² + 4·2.8·1.5 = 32.48 m²,
 *                   half empty 0.5 × 10.4976 ÷ (2·2.8·1.5·1e-5) = 17.4 h
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <StormwaterSoakaway />
    </MemoryRouter>,
  );
}

const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillSite() {
  set(/Design rainfall intensity/, "75");
  set(/Infiltration rate/, "0.00001");
  set(/Rainfall depth for that storm/, "40");
}

const summary = (i: number) => screen.getByTestId(`summary-${i}`);

function qty(item: string) {
  const row = screen
    .getAllByRole("row")
    .find((r) => r.querySelector("td")?.textContent === item);
  if (!row) throw new Error(`No take-off row "${item}"`);
  return within(row).getAllByRole("cell")[1];
}

describe("Stormwater & Soakaway, worked by hand", () => {
  it("sizes the default yard pipe, trench and soakaway line by line", () => {
    renderPage();
    fillSite();
    expect(summary(0)).toHaveTextContent("300");
    expect(summary(1)).toHaveTextContent("270");
    expect(summary(2)).toHaveTextContent("5.63");
    expect(summary(3)).toHaveTextContent("100");
    expect(summary(4)).toHaveTextContent("6.72");
    expect(summary(5)).toHaveTextContent("2.8");

    expect(qty("100 mm drainage pipe")).toHaveTextContent("40");
    expect(qty("100 mm pipe, 6 m lengths")).toHaveTextContent("7");
    expect(qty("Yard gullies / rainwater shoes")).toHaveTextContent("6");
    expect(qty("Inspection chambers")).toHaveTextContent("2");
    expect(qty("Trench excavation")).toHaveTextContent("21.6");
    expect(qty("Granular bed and surround")).toHaveTextContent("6.89");
    expect(qty("Selected backfill")).toHaveTextContent("14.4");
    expect(qty("Soakaway excavation")).toHaveTextContent("11.76");
    expect(qty("Soakaway crate volume")).toHaveTextContent("11.76");
    expect(qty("Geotextile wrap")).toHaveTextContent("32.48");

    expect(
      screen.getByText(
        "100 mm at 1 in 100 carries 6.72 L/s full bore against 5.63 L/s.",
        { exact: false },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Full-bore velocity 0.85 m/s", { exact: false }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "2.8 m × 2.8 m × 1.5 m pit holds 11.17 m³ against 10.5 m³ to store.",
        { exact: false },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Half the stored water drains in about 17.4 h", {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(screen.queryAllByLabelText("Fail")).toHaveLength(0);
  });

  it("moves to 150 mm when the storm reaches 200 mm/h", () => {
    renderPage();
    fillSite();
    set(/Design rainfall intensity/, "200");
    // 270 × 200 ÷ 3.6e6 = 15 L/s > 6.72; 150 mm carries 19.8 L/s at 1.12 m/s.
    expect(summary(2)).toHaveTextContent("15");
    expect(summary(3)).toHaveTextContent("150");
    expect(summary(4)).toHaveTextContent("19.8");
    // Bed 0.6 × 0.35 − π·0.15²/4 = 0.1923 m²/m → 7.69 m³; backfill 13.2 m³.
    expect(qty("Granular bed and surround")).toHaveTextContent("7.69");
    expect(qty("Selected backfill")).toHaveTextContent("13.2");
    // The soakaway follows the storm depth, not the intensity.
    expect(summary(5)).toHaveTextContent("2.8");
  });

  it("warns when the only bore on sale cannot carry the flow", () => {
    renderPage();
    fillSite();
    set(/Design rainfall intensity/, "200");
    set(/Bores you can buy/, "100");
    expect(summary(3)).toHaveTextContent("100");
    expect(screen.getAllByLabelText("Fail").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/No bore in your list carries 15 L\/s at 1 in 100/),
    ).toBeInTheDocument();
  });

  it("flags slow ground: the pit fills but takes 357 h to half empty", () => {
    renderPage();
    fillSite();
    set(/Infiltration rate/, "0.0000005");
    expect(summary(5)).toHaveTextContent("2.8");
    expect(
      screen.getByText("Half the stored water drains in about 356.6 h", {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByLabelText("Fail")).toHaveLength(1);
    expect(
      screen.getByText(/too slow for a soakaway\. Plan an attenuation tank/),
    ).toBeInTheDocument();
  });

  it("adds a third surface into the area, gullies and soakaway", () => {
    renderPage();
    fillSite();
    fireEvent.click(screen.getByRole("button", { name: /Add surface/ }));
    // New row opens at 50 m², C 0.8: 350 m², 310 m² effective, 6.46 L/s.
    expect(summary(0)).toHaveTextContent("350");
    expect(summary(1)).toHaveTextContent("310");
    expect(summary(2)).toHaveTextContent("6.46");
    expect(summary(3)).toHaveTextContent("100");
    expect(qty("Yard gullies / rainwater shoes")).toHaveTextContent("7");
    // Inflow 12.4 m³: 3.0 m is the first side whose 12.83 m³ beats 12.08 m³.
    expect(summary(5)).toHaveTextContent("3");
    expect(
      screen.getByText("against 12.08 m³ to store", { exact: false }),
    ).toBeInTheDocument();
  });

  it.each([
    [
      /Average trench depth/,
      "0",
      "Average trench depth must be a number greater than zero.",
    ],
    [
      /Bed and surround/,
      "-10",
      "Bed and surround must be zero or a positive number.",
    ],
    [
      /Pipe gradient/,
      "0",
      "Pipe gradient, 1 in must be a number greater than zero.",
    ],
    [
      /Rainfall depth for that storm/,
      "0",
      "Rainfall depth for that storm must be a number greater than zero.",
    ],
    [
      /Effective depth below inlet/,
      "0",
      "Effective depth below inlet must be a number greater than zero.",
    ],
    [/Manning n/, "0.5", "Manning n must be between 0.008 and 0.03."],
  ])(
    "names the box the visitor sees when %s is %s",
    (label, value, message) => {
      renderPage();
      fillSite();
      set(label, value);
      expect(screen.getByRole("alert")).toHaveTextContent(message);
      expect(
        screen.queryByRole("heading", { name: "Bill of quantities" }),
      ).toBeNull();
    },
  );

  it("sizes the pit for the critical storm of those entered (BRE 365)", () => {
    renderPage();
    fillSite();
    // One storm only: the page says the duration was not searched.
    expect(
      screen.getByText(/Pit sized for the one storm you entered/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Add storm/ }));
    // A new storm asks for its own local depth before anything is sized.
    expect(screen.getByTestId("awaiting-site-data")).toHaveTextContent(
      "Storm 1: Rainfall depth",
    );
    const durations = () => screen.getAllByLabelText(/^Duration/);
    const depths = () => screen.getAllByLabelText(/^Rainfall depth(?! for)/);

    // 15 min, 25 mm: 6.75 m³ in, L = 2.2 m stores it, so 60 min stays critical.
    fireEvent.change(durations()[0], { target: { value: "15" } });
    fireEvent.change(depths()[0], { target: { value: "25" } });
    expect(summary(5)).toHaveTextContent("2.8");
    expect(summary(6)).toHaveTextContent("60");

    // 240 min, 60 mm: 16.2 m³ in, less 2·L·1.5·1e-5·14,400 out; L = 3.3 m
    // holds 15.52 m³ against 14.77 m³ and half empties in 20.7 h.
    fireEvent.click(screen.getByRole("button", { name: /Add storm/ }));
    fireEvent.change(durations()[1], { target: { value: "240" } });
    fireEvent.change(depths()[1], { target: { value: "60" } });
    expect(summary(5)).toHaveTextContent("3.3");
    expect(summary(6)).toHaveTextContent("240");
    expect(qty("Soakaway excavation")).toHaveTextContent("16.33");
    expect(
      screen.getByText(
        "against 14.77 m³ to store in the critical 240 min, 60 mm storm.",
        { exact: false },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Half the stored water drains in about 20.7 h", {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Pit sized for the critical storm of the 3 you entered/),
    ).toBeInTheDocument();

    // A storm with no duration is refused by name.
    fireEvent.change(durations()[1], { target: { value: "0" } });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Storm 2: Duration must be a number greater than zero.",
    );

    // Removing both extra storms returns to the one-storm pit.
    screen
      .getAllByRole("button", { name: /Remove/ })
      .slice(-2)
      .reverse()
      .forEach((b) => fireEvent.click(b));
    expect(summary(5)).toHaveTextContent("2.8");
    expect(screen.queryByTestId("summary-6")).toBeNull();
  });

  it("Reset clears the typed site figures and asks for them again", () => {
    renderPage();
    fillSite();
    set(/Pipe run length/, "90");
    expect(qty("Inspection chambers")).toHaveTextContent("3");
    fireEvent.click(screen.getByRole("button", { name: /Reset/ }));
    expect(screen.getByLabelText(/Pipe run length/)).toHaveValue(40);
    expect(screen.getByLabelText(/Design rainfall intensity/)).toHaveValue(
      null,
    );
    expect(screen.getByTestId("awaiting-site-data")).toHaveTextContent(
      /Design rainfall intensity/,
    );
    expect(
      screen.queryByRole("heading", { name: "Bill of quantities" }),
    ).toBeNull();
  });
});
