import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LiftTrafficCalculator from "@/pages/LiftTrafficCalculator";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Lift traffic, as a visitor uses it, against figures worked by hand with the
 * CIBSE Guide D up-peak round trip time method:
 *
 *   P = loading × capacity, S = N(1 − (1 − 1/N)^P), H = N − Σ(i/N)^P
 *   tv = floor height ÷ speed, ts = one-floor flight − tv + door close + open
 *   RTT = 2H·tv + (S + 1)·ts + 2P·tp, interval = RTT ÷ L,
 *   5-min capacity = 300·P·L ÷ RTT, AWT = (0.4 + (1.8·P/CC − 0.77)²) × interval
 *
 * Default office: 10 floors × 3.5 m × 80 people, 13-person cars at 80% →
 * P = 10.4, S = 6.66, H = 9.54. 1.6 m/s at 0.8 m/s² reaches rated speed in one
 * floor (3.5 ≥ 1.6²/0.8 = 3.2): flight = 3.5/1.6 + 1.6/0.8 = 4.1875 s,
 * tv = 2.1875 s, ts = 2 + 3 + 2 = 7 s.
 * RTT = 2 × 9.54 × 2.1875 + 7.66 × 7 + 2 × 10.4 × 1.2 = 120.3 s.
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <LiftTrafficCalculator />
    </MemoryRouter>,
  );
}

const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const summary = (i: number) => screen.getByTestId(`summary-${i}`);
/** The whole summary card: label, value and unit. */
const card = (i: number) => summary(i).closest("div") as HTMLElement;

describe("Lift Traffic Calculator, worked by hand", () => {
  it("the default office: 120.3 s round trip, 5 lifts needed, 4 just miss the interval", () => {
    renderPage();
    expect(summary(0)).toHaveTextContent("120.3");
    // 120.3 ÷ 5 = 24.1 s.
    expect(summary(1)).toHaveTextContent("24.1");
    // 300 × 10.4 × 5 ÷ 120.3 = 129.7 people = 16.2% of 800.
    expect(summary(2)).toHaveTextContent("16.2");
    // (0.4 + (1.44 − 0.77)²) × 24.06 = 0.8489 × 24.06 = 20.4 s.
    expect(summary(3)).toHaveTextContent("20.4");
    expect(card(4)).toHaveTextContent(/Lifts needed/);
    expect(summary(4)).toHaveTextContent("5");
    expect(
      screen.getByText(
        "5 lift(s) move 129.7 people in five minutes, 16.2% of 800, against 12% arriving.",
        { exact: false },
      ),
    ).toBeInTheDocument();
    // 5 lifts × 11 served floors; 10 × 3.5 m of travel.
    expect(
      screen.getByText("5 lift(s) × 11 served floors"),
    ).toBeInTheDocument();
    expect(screen.getByText("10 floors × 3.5 m")).toBeInTheDocument();

    // Four lifts: 120.3 ÷ 4 = 30.07 → 30.1 s, over the 30 s target, even
    // though 13.0% beats the 12% arriving.
    set(/Number of lifts/, "4");
    expect(summary(1)).toHaveTextContent("30.1");
    expect(summary(2)).toHaveTextContent("13");
    expect(
      screen.getByText(
        "A lift leaves the entrance every 30.1 s against your 30 s target.",
        { exact: false },
      ),
    ).toBeInTheDocument();
    // Still 5 needed whatever is entered.
    expect(summary(4)).toHaveTextContent("5");
  });

  it("a 2.5 m/s lift never reaches full speed in one floor, so 4 lifts are enough", () => {
    renderPage();
    set(/Rated speed/, "2.5");
    // 2.5²/0.8 = 7.81 m > 3.5 m: flight = 2√(3.5/0.8) = 4.183 s,
    // tv = 1.4 s, ts = 4.183 − 1.4 + 5 = 7.783 s.
    // RTT = 2 × 9.537 × 1.4 + 7.657 × 7.783 + 24.96 = 111.3 s.
    expect(summary(0)).toHaveTextContent("111.3");
    expect(summary(1)).toHaveTextContent("22.3");
    expect(summary(2)).toHaveTextContent("17.5");
    // 111.3 ÷ 4 = 27.8 s and 14.0%: both targets met with one lift fewer.
    expect(summary(4)).toHaveTextContent("4");
  });

  it("a residential block: 20 floors at 1 m/s with 8-person cars needs 6 lifts", () => {
    renderPage();
    set(/Floors above the entrance/, "20");
    set(/Population per floor/, "40");
    set(/Arrival rate/, "7");
    set(/Longest acceptable interval/, "50");
    set(/Number of lifts/, "3");
    set(/Rated car capacity/, "8");
    set(/Rated speed/, "1");
    // P = 6.4, S = 5.60, H = 17.77, flight = 3.5 + 1.25 = 4.75 s, tv = 3.5 s,
    // ts = 6.25 s: RTT = 2 × 17.77 × 3.5 + 6.60 × 6.25 + 15.36 = 181.0 s.
    expect(summary(0)).toHaveTextContent("181");
    expect(summary(1)).toHaveTextContent("60.3");
    // 300 × 6.4 × 3 ÷ 181 = 31.8 people = 4.0% of 800, short of 7%.
    expect(summary(2)).toHaveTextContent("4");
    expect(
      screen.getByText(
        "3 lift(s) move 31.8 people in five minutes, 4% of 800, against 7% arriving.",
        { exact: false },
      ),
    ).toBeInTheDocument();
    // Six lifts: 30.2 s and 8.0%.
    expect(summary(4)).toHaveTextContent("6");
  });

  it("a 30-floor tower that no group of 12 can serve says so and suggests what to change", () => {
    renderPage();
    set(/Floors above the entrance/, "30");
    set(/Population per floor/, "100");
    set(/Number of lifts/, "4");
    // P = 10.4, S = 8.91, H = 27.84: RTT = 121.8 + 69.4 + 25.0 = 216.2 s.
    expect(summary(0)).toHaveTextContent("216.2");
    expect(summary(1)).toHaveTextContent("54");
    expect(card(4)).toHaveTextContent(
      "Group sizes that meet both targets0 of 12",
    );
    expect(card(4)).not.toHaveTextContent("nr");
    expect(
      screen.getByText(
        /No group of up to 12 lifts of 13 persons at 1.6 m\/s meets both targets/,
      ),
    ).toBeInTheDocument();
    // 30 × 3.5 = 105 m of travel at 1.6 m/s.
    expect(
      screen.getByText(
        /The travel is 105 m\. Lifts this tall usually run at 2\.5 m\/s or more\./,
      ),
    ).toBeInTheDocument();
  });

  it("a car loading over 100% is refused in percent, not as a fraction", () => {
    renderPage();
    set(/Car loading at peak/, "120");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "Car loading at peak must be between 30 and 100%.",
    );
    expect(alert).not.toHaveTextContent("0.3 and 1");
    expect(screen.queryByTestId("summary-0")).not.toBeInTheDocument();
    // Back to 80%: the default result returns.
    set(/Car loading at peak/, "80");
    expect(summary(0)).toHaveTextContent("120.3");
  });

  it("half a lift or half a floor is refused rather than rounded", () => {
    renderPage();
    set(/Number of lifts/, "4.5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Number of lifts must be a whole number.",
    );
    expect(screen.queryByTestId("summary-0")).not.toBeInTheDocument();
    set(/Number of lifts/, "5");
    set(/Floors above the entrance/, "10.5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Floors above the entrance must be a whole number.",
    );
  });

  it("Reset brings back the default office after edits", () => {
    renderPage();
    set(/Floors above the entrance/, "30");
    set(/Rated speed/, "2.5");
    expect(summary(0)).not.toHaveTextContent("120.3");
    fireEvent.click(screen.getByRole("button", { name: /Reset/ }));
    expect(screen.getByLabelText(/Floors above the entrance/)).toHaveValue(10);
    expect(screen.getByLabelText(/Rated speed/)).toHaveValue(1.6);
    expect(summary(0)).toHaveTextContent("120.3");
  });
});
