import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UsFramingTakeoff from "@/pages/UsFramingTakeoff";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function renderPage() {
  return render(
    <MemoryRouter>
      <UsFramingTakeoff />
    </MemoryRouter>,
  );
}

/** The field whose visible label starts with this text. */
const field = (label: RegExp) =>
  screen
    .getByText(label, { selector: "label > span" })
    .closest("label")!
    .querySelector("input, select") as HTMLInputElement | HTMLSelectElement;

const set = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });

/** Every figure printed under a result tile with this label, in page order. */
const stat = (label: string) =>
  screen
    .queryAllByText(label, { selector: "p" })
    .map((el) => el.nextElementSibling?.firstElementChild?.textContent ?? "");

/**
 * Behavioural tests: a US visitor types a wall and a roof and reads the
 * takeoff. Allowances are the engine's: 32 sqft per 4 × 8 sheet, 0.37 lf of
 * tape and 0.01 gal of compound per sqft of board, 32 screws a sheet; 3
 * bundles and 320 nails a square, 400 sqft of underlayment a roll, 20 lf of
 * ridge cap a bundle, 10% roof waste. Every figure is worked by hand below.
 */
describe("US framing takeoff, visitor behaviour", () => {
  it("frames a partition boarded on both faces at 24 in centres", () => {
    renderPage();
    set(/^Wall length/, "12");
    set(/^Wall height/, "8");
    set(/^Stud spacing/, "24");
    set(/^Board/, "2");
    set(/^Extra studs/, "3");

    // Face 12 × 8 = 96 sqft. Studs ceil(144 / 24) + 1 + 3 = 10.
    // Plates 3 × 12 = 36 lf. Board 96 × 2 = 192 sqft × 1.1 / 32 = 6.6 → 7.
    // Tape 192 × 0.37 = 71.04; compound 1.92 gal; screws 7 × 32 = 224.
    expect(stat("Face area")).toEqual(["96.00"]);
    expect(stat("Studs")).toEqual(["10"]);
    expect(stat("Plates")).toEqual(["36.0"]);
    expect(stat("Joint tape")).toEqual(["71.0"]);
    expect(stat("Compound")[0]).toBe("1.92");
    // The drywall panel is one face: 96 × 1.1 / 32 = 3.3 → 4 sheets, 128 screws.
    expect(stat("Sheets")).toEqual(["7", "4"]);
    expect(stat("Screws")).toEqual(["224", "128"]);
  });

  it("uses the visitor's waste allowance in both board panels", () => {
    renderPage();
    // Default 20 × 8 ft wall, one face, with no waste: 160 / 32 = 5 sheets
    // exactly, in the wall panel and the drywall panel alike.
    set(/^Waste/, "0");
    expect(stat("Sheets")).toEqual(["5", "5"]);
    expect(stat("Screws")).toEqual(["160", "160"]);
  });

  it("orders shingles for a roof with no ridge", () => {
    renderPage();
    set(/^Roof area/, "1000");
    set(/^Ridge and hip/, "0");
    // 1,000 × 1.1 = 1,100 sqft = 11 squares; 33 bundles; ceil(1,100 / 400)
    // = 3 rolls; 11 × 320 = 3,520 nails; no ridge, no ridge cap.
    expect(stat("Squares")).toEqual(["11.00"]);
    expect(stat("Bundles")).toEqual(["33"]);
    expect(stat("Underlayment")).toEqual(["3"]);
    expect(stat("Roof nails")).toEqual(["3520"]);
    expect(stat("Ridge cap")).toEqual(["0"]);
  });

  it("refuses a zero-length wall and a negative ridge without blanking the rest", () => {
    renderPage();
    set(/^Wall length/, "0");
    expect(
      screen.getByText("Wall length must be a positive number."),
    ).toBeInTheDocument();
    expect(stat("Studs")).toEqual([]);
    // The roof is still priced, but there is no complete takeoff to export.
    expect(stat("Bundles")).toEqual(["40"]);
    expect(screen.getByRole("button", { name: "Export PDF" })).toBeDisabled();

    set(/^Ridge and hip/, "-5");
    expect(
      screen.getByText("Ridge length cannot be negative."),
    ).toBeInTheDocument();
  });

  it("checks the ZIP code and falls back to the national labour rate", () => {
    renderPage();
    expect(screen.getByText(/Enter a ZIP code to check/)).toBeInTheDocument();

    set(/^ZIP code/, "123");
    expect(
      screen.getByText("Enter a five-digit US ZIP code."),
    ).toBeInTheDocument();

    // No approved local index yet: $65 × 1 (national baseline) = $65.
    set(/^ZIP code/, "10001");
    expect(stat("Rate used")).toEqual(["$65"]);
    expect(stat("Basis")).toEqual(["National"]);
    expect(screen.getByText(/national baseline is used/)).toBeInTheDocument();
  });

  it("restores the starting wall on Start over", () => {
    renderPage();
    set(/^Wall length/, "12");
    set(/^ZIP code/, "10001");
    expect(stat("Face area")).toEqual(["96.00"]);

    fireEvent.click(screen.getByRole("button", { name: /Start over/i }));
    expect(field(/^Wall length/).value).toBe("20");
    expect(field(/^ZIP code/).value).toBe("");
    expect(stat("Face area")).toEqual(["160.00"]);
    expect(stat("Rate used")).toEqual([]);
  });
});
