import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SoilBearingPileCapacity from "@/pages/SoilBearingPileCapacity";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

const market = vi.hoisted(() => ({ feet: false }));
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => {
      const real = actual.useMarket();
      return market.feet
        ? { ...real, marketCode: "US", preferredLengthUnit: "feet" }
        : real;
    },
  };
});

/**
 * Soil bearing & pile capacity, as a visitor uses it, against figures worked
 * by hand (γw 9.81 kN/m³).
 *
 * Pile: 0.5 m bored pile, 12 m long, water at 2 m, FOS 2.5.
 *   Layer 1 clay 6 m, γ 18, cu 40, α 0.5; Layer 2 sand 14 m, γ 19, β 0.3.
 *   clay shaft   0.5 × 40 × π × 0.5 × 6                       = 188.5 kN
 *   σ'v at 6 m   18 × 2 + (18 − 9.81) × 4                     = 68.76 kPa
 *   σ'v at 12 m  68.76 + (19 − 9.81) × 6                      = 123.90 kPa
 *   sand shaft   0.3 × (68.76 + 123.90)/2 × π × 0.5 × 6       = 272.4 kN
 *   shaft                                                     = 461 kN
 *   base         Nq 40 × 123.90 = 4,956 kPa, capped at 4,000
 *                4,000 × π × 0.5² ÷ 4                         = 785 kN
 *   allowable    (461 + 785) ÷ 2.5                            = 499 kN
 *   With a 25 kPa shaft limit the sand drops to 25 × π × 0.5 × 6 = 235.6:
 *   shaft 424 kN, allowable (424.1 + 785.4) ÷ 2.5 = 484 kN.
 *
 * Footing only, undrained clay: 1.5 × 3 m at 1 m, c 60 kPa, φ 0, γ 18, FOS 3.
 *   Nc π + 2 = 5.142; sc 1 + 0.5 ÷ 5.142 = 1.097; dc 1 + 0.4 × 1/1.5 = 1.267
 *   qult  60 × 5.142 × 1.097 × 1.267 + 18 × 1                 = 447 kPa
 *   net allowable (447 − 18) ÷ 3                              = 143 kPa
 *   500 kN column ÷ 4.5 m²                                    = 111 kPa ✓
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <SoilBearingPileCapacity />
    </MemoryRouter>,
  );
}

const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const layer = (n: number) => screen.getByRole("group", { name: new RegExp(`${n}$`) });

function setIn(group: HTMLElement, label: RegExp, value: string) {
  fireEvent.change(within(group).getByLabelText(label), { target: { value } });
}

function fillPile() {
  set(/^Check/, "pile");
  set(/^Pile diameter/, "0.5");
  set(/^Pile length/, "12");
  set(/^Water table depth at the pile/, "2");
  set(/^Pile factor of safety/, "2.5");
  const l1 = layer(1);
  setIn(l1, /^Thickness/, "6");
  setIn(l1, /^Unit weight/, "18");
  setIn(l1, /^Undrained strength/, "40");
  setIn(l1, /^Adhesion factor/, "0.5");
  const l2 = layer(2);
  setIn(l2, /^Thickness/, "14");
  setIn(l2, /^Unit weight/, "19");
  setIn(l2, /^Friction angle/, "32");
  setIn(l2, /^Shaft coefficient/, "0.3");
  set(/^Base bearing factor Nq/, "40");
  set(/^Base resistance limit/, "4000");
}

const summary = (i: number) => screen.getByTestId(`summary-${i}`);

describe("Soil Bearing & Pile Capacity, worked by hand", () => {
  it("adds clay α and sand β shaft friction and caps the sand base", () => {
    renderPage();
    fillPile();
    expect(screen.queryByTestId("awaiting-site-data")).toBeNull();
    expect(summary(0)).toHaveTextContent("461");
    expect(summary(1)).toHaveTextContent("785");
    expect(summary(2)).toHaveTextContent("499");
    expect(
      screen.getByText(/base resistance was capped at 4000 kPa/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/800 kN working load against 499 kN allowable/),
    ).toBeInTheDocument();
  });

  it("applies the shaft friction limit only where friction exceeds it", () => {
    renderPage();
    fillPile();
    set(/^Shaft friction limit/, "25");
    expect(summary(0)).toHaveTextContent("424");
    expect(summary(2)).toHaveTextContent("484");
    expect(
      screen.getByText(/capped at 25 kPa, the limit you entered/),
    ).toBeInTheDocument();
  });

  it("warns about dry ground when no water table is given", () => {
    renderPage();
    fillPile();
    set(/^Water table depth at the pile/, "");
    expect(
      screen.getByText(/No water table was entered for the pile/),
    ).toBeInTheDocument();
  });

  it("refuses a pile longer than the borehole log", () => {
    renderPage();
    fillPile();
    setIn(layer(2), /^Thickness/, "4");
    expect(
      screen.getByText(/layers reach 10 m but the pile is 12 m long/),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("summary-0")).toBeNull();
  });

  it("checks an undrained clay footing on its own", () => {
    renderPage();
    set(/^Check/, "footing");
    set(/^Footing width B/, "1.5");
    set(/^Footing length L/, "3");
    set(/^Founding depth/, "1");
    set(/^Effective cohesion/, "60");
    set(/^Effective friction angle/, "0");
    set(/^Soil unit weight/, "18");
    set(/^Footing factor of safety/, "3");
    set(/^Column load to check/, "500");
    expect(summary(0)).toHaveTextContent("447");
    expect(summary(1)).toHaveTextContent("143");
    expect(
      screen.getByText(/111 kPa applied against 143 kPa allowable net/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Pile length/)).toBeNull();
  });

  it("shows the allowable bearing in psf, not a thousandth of it, in feet markets", () => {
    market.feet = true;
    try {
      renderPage();
      set(/^Check/, "footing");
      set(/^Footing width B/, "1.5");
      set(/^Footing length L/, "3");
      set(/^Founding depth/, "1");
      set(/^Effective cohesion/, "60");
      set(/^Effective friction angle/, "0");
      set(/^Soil unit weight/, "18");
      set(/^Footing factor of safety/, "3");
      // 143 kPa × 20.885 = 2,986.5 psf (the old factor printed 2.99 psf).
      expect(summary(1).closest("div")!.textContent).toMatch(/2,98[67]\.?\d* psf/);
    } finally {
      market.feet = false;
    }
  });
});
