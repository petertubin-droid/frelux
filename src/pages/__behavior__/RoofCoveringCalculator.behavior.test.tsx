import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RoofCoveringCalculator from "@/pages/RoofCoveringCalculator";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
// WebGL is not available in jsdom; the 3D view is not what is under test.
vi.mock("@/components/roof-view/RoofModel3D", () => ({
  default: () => null,
}));

/**
 * Roof covering, as a visitor uses it, against figures worked by hand.
 *
 * Default: 12 × 10 m building, 0.6 m overhang → eaves 13.2 × 11.2 m, gable
 * at 25° (cos 0.906308, tan 0.466308), long-span aluminium, 5% sheet waste.
 *
 *   planes      2 × 13.2 × 5.6 = 147.84 m² plan ÷ cos 25°          = 163.12 m²
 *   slope       5.6 ÷ cos 25°                                       = 6.18 m
 *   sheets      2 × ceil(13.2 ÷ 0.9 = 14.67) = 30; × 1.05 = 31.5    → 32 pcs
 *   metres      32 × 6.1789                                         = 197.72 m
 *   screws      32 × 0.9 × 6.1789 = 177.95 m² × 10/1.52 = 1,170.7 → 1,171;
 *               × 1.05 = 1,229.6                                    → 1,230
 *   ridge       13.2 m (+5% = 13.86); fascia 2 × 13.2 + 2 × 11.2 = 48.8 m (+5% = 51.24)
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <RoofCoveringCalculator />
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

describe("Roof Covering Calculator, worked by hand", () => {
  it("takes off the default 12 × 10 m gable in long-span", () => {
    renderPage();
    expect(summary(0)).toHaveTextContent("163.1");
    expect(summary(1)).toHaveTextContent("32");
    expect(summary(2)).toHaveTextContent("6.18");
    expect(summary(3)).toHaveTextContent("13.2");
    expect(summary(4)).toHaveTextContent("1,230");
    expect(summary(5)).toHaveTextContent("48.8");

    expect(qty("Long-span sheet linear metres")).toHaveTextContent("197.7");
    expect(qty("Ridge caps")).toHaveTextContent("13.86");
    expect(qty("Fascia board")).toHaveTextContent("51.24");
    expect(qty("Labour: lay roof covering")).toHaveTextContent("163.1");
    expect(
      screen.getByText(/2 slope\(s\) × ceil\(13\.2 m ÷ 0\.9 m cover\) = 30/),
    ).toBeInTheDocument();
  });

  it("counts stone-coated tiles on a hip roof by area, with hips worked out", () => {
    renderPage();
    set(/Roof type/, "hip");
    set(/Roofing material/, "stone_coated");
    // Hip planes: trapezoids (13.2 + 2) / 2 × 5.6 = 42.56 m² plan each,
    // triangles 11.2² / 4 = 31.36 m² each; 147.84 m² plan → 163.12 m² sloped.
    // Tiles: 163.12 × 1.05 ÷ 0.46 = 372.3 → 373.
    // Ridge |12 − 10| = 2 m; hips 4 × (5 + 0.6) × √(2 + tan² 25°) = 33.36 m.
    // Screws: 373 × 0.46 = 171.58 m² × 10/1.52 = 1,128.8 → 1,129; × 1.05 → 1,186.
    expect(summary(0)).toHaveTextContent("163.1");
    expect(summary(1)).toHaveTextContent("373");
    expect(summary(2)).toHaveTextContent("2");
    expect(summary(3)).toHaveTextContent("33.36");
    expect(summary(4)).toHaveTextContent("1,186");
    expect(qty("Hip accessories")).toHaveTextContent("35.02");
    expect(qty("Ridge caps")).toHaveTextContent("2.1");
    expect(screen.getAllByRole("row").map((r) => r.textContent)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Hip trapezoid plane 142\.5646\.96/),
        expect.stringMatching(/^Hip triangular end plane 131\.3634\.60/),
      ]),
    );
  });

  it("cuts long-span on a hip roof the same way whichever side is entered as the length", () => {
    // 10 × 12 m and 12 × 10 m are the same hip roof turned round. Eaves
    // 11 × 13 m (0.5 m overhang), 30°: the ridge runs along the 13 m side, so
    // 2 × ceil(13 ÷ 0.9 = 14.4) = 30 sheets + 2 × ceil(5.5 ÷ 0.9 = 6.1) = 14
    // hip-end sheets = 44; × 1.05 = 46.2 → 47, each 5.5 ÷ cos 30° = 6.35 m.
    // Counting along the 11 m side (the old count) gave 45 sheets of 7.51 m.
    renderPage();
    set(/Roof type/, "hip");
    set(/Roof pitch/, "30");
    set(/Eave overhang/, "0.5");
    set(/Building length/, "12");
    expect(summary(1)).toHaveTextContent("47");
    expect(summary(2)).toHaveTextContent("6.35");
    const longFirst = qty("Long-span sheet linear metres").textContent;

    set(/Building length/, "10");
    set(/Building width/, "12");
    expect(summary(1)).toHaveTextContent("47");
    expect(summary(2)).toHaveTextContent("6.35");
    // 47 × 6.3509 = 298.49 m either way round.
    expect(qty("Long-span sheet linear metres")).toHaveTextContent("298.5");
    expect(qty("Long-span sheet linear metres").textContent).toBe(longFirst);
  });

  it("flat roof hides the pitch and warns that long-span falls back to panels", () => {
    renderPage();
    set(/Roof type/, "flat");
    expect(screen.queryByLabelText(/Roof pitch/)).not.toBeInTheDocument();
    // 13.2 × 11.2 = 147.84 m²; 147.84 × 1.05 ÷ 1.5 = 103.5 → 104 panels.
    expect(summary(0)).toHaveTextContent("147.8");
    expect(summary(1)).toHaveTextContent("104");
    expect(
      screen.getByText(/A flat roof is not sheeted in long-span/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Ridge caps")).not.toBeInTheDocument();
  });

  it("uses the visitor's own cover area, and warns on shingles below 4:12", () => {
    renderPage();
    set(/Roofing material/, "custom");
    set(/Cover area per piece/, "2");
    // 163.12 × 1.05 ÷ 2 = 85.6 → 86.
    expect(summary(1)).toHaveTextContent("86");

    set(/Roofing material/, "shingle");
    expect(
      screen.queryByLabelText(/Cover area per piece/),
    ).not.toBeInTheDocument();
    set(/Roof pitch/, "15");
    // 147.84 ÷ cos 15° = 153.05 m²; × 1.05 ÷ 0.93 = 172.8 → 173.
    expect(summary(0)).toHaveTextContent("153.1");
    expect(summary(1)).toHaveTextContent("173");
    expect(
      screen.getByText(/at least a 4:12 \(18\.4°\) pitch/),
    ).toBeInTheDocument();
  });

  it("takes a roof measured as rise and run and states the pitch three ways", () => {
    renderPage();
    // A roofer measured 1.5 m of rise over 4 m of run: atan(0.375) = 20.56°,
    // 1 : 2.67, 4.5 in 12. Plan area 2 × 13.2 × 5.6 = 147.84 m² ÷ cos 20.56°
    // = 157.9 m², which is this roof at this pitch rather than the 25° default.
    set(/Roof pitch/, "");
    set(/^Rise/, "1.5");
    set(/^Run/, "4");
    expect(summary(0)).toHaveTextContent("157.9");
    expect(screen.getByText("20.6°")).toBeInTheDocument();
    expect(screen.getByText("1 : 2.67")).toBeInTheDocument();
    expect(screen.getByText("4.5 in 12")).toBeInTheDocument();
    expect(screen.getByText("37.5%")).toBeInTheDocument();
  });

  it("asks for the run when only the rise is given, instead of guessing", () => {
    renderPage();
    set(/Roof pitch/, "");
    set(/^Rise/, "1.5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      /both the rise and the run/,
    );
    expect(screen.queryByTestId("summary-0")).not.toBeInTheDocument();
  });

  it("names the box to fix, and Reset brings back the default roof", () => {
    renderPage();
    set(/Eave overhang/, "4");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Eave overhang must be 3 m or less.",
    );
    expect(screen.queryByTestId("summary-0")).not.toBeInTheDocument();
    set(/Eave overhang/, "0.6");
    set(/Roof pitch/, "80");
    expect(screen.getByRole("alert")).toHaveTextContent("Roof pitch");
    set(/Roof pitch/, "25");
    set(/Building length/, "");
    expect(screen.getByRole("alert")).toHaveTextContent("Building length");
    fireEvent.click(screen.getByRole("button", { name: /Reset/ }));
    expect(screen.getByLabelText(/Building length/)).toHaveValue(12);
    expect(summary(0)).toHaveTextContent("163.1");
  });
});
