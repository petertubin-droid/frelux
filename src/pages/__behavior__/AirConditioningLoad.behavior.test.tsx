import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AirConditioningLoad from "@/pages/AirConditioningLoad";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Air conditioning load, as a visitor uses it, against figures worked by hand.
 * Site climate typed in: 35 °C and 20 g/kg outdoors; indoors 24 °C, 9.3 g/kg
 * → ΔT 11 K, Δw 10.7 g/kg. Fabric defaults: wall U 2.0 (+5 K sol-air), roof
 * U 1.0 (+15 K), glass U 5.8, SHGC 0.7, 0.5 ACH, 7.5 L/s per person, 8 W/m²
 * lighting, 75 W + 55 W per person, 10% margin.
 *
 * Living room 24 m² × 3 m, 10 m wall, 4 m² west glass (500 W/m²), shade 0.7:
 *   walls 2 × 26 × 16 = 832; roof 24 × 26 = 624; glass 5.8 × 4 × 11 = 255.2;
 *   sun 4 × 500 × 0.7 × 0.7 = 980; air 72 m³ × 0.5 ÷ 3.6 + 4 × 7.5 = 40 L/s,
 *   1.23 × 40 × 11 = 541.2; people 300; lights 192; equipment 300
 *   sensible 4,024.4 + latent 3.01 × 40 × 10.7 + 220 = 1,508.3
 *   × 1.1 = 6,086 W = 20,766 BTU/h → one 24,000 BTU/h unit
 * Bedroom 14 m² × 3 m, 7 m wall, 2 m² east glass (450 W/m²):
 *   608 + 364 + 127.6 + 441 + 281.9 + 150 + 112 + 100 = 2,184.5 sensible,
 *   670.96 + 110 latent, × 1.1 = 3,262 W = 11,130 BTU/h → one 12,000
 * House 9,348 W = 9.35 kW, 31,897 BTU/h, 2.66 tons, ÷ COP 3.2 = 2.92 kW.
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <AirConditioningLoad />
    </MemoryRouter>,
  );
}

const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillClimate() {
  set(/^Outdoor design temperature/, "35");
  set(/^Outdoor moisture content/, "20");
}

const summary = (i: number) => screen.getByTestId(`summary-${i}`);
const room = (name: string) => screen.getByRole("group", { name });

function qty(item: string) {
  const row = screen
    .getAllByRole("row")
    .find((r) => r.querySelector("td")?.textContent === item);
  if (!row) throw new Error(`No take-off row "${item}"`);
  return within(row).getAllByRole("cell")[1];
}

describe("Air Conditioning Load, worked by hand", () => {
  it("waits for the local climate before sizing anything", () => {
    renderPage();
    expect(screen.getByTestId("awaiting-site-data")).toHaveTextContent(
      /Outdoor design temperature/,
    );
    expect(screen.queryByTestId("summary-0")).toBeNull();
  });

  it("sizes the default living room and bedroom line by line", () => {
    renderPage();
    fillClimate();
    expect(summary(0)).toHaveTextContent("9.35");
    expect(summary(1)).toHaveTextContent("31,897");
    expect(summary(2)).toHaveTextContent("2.66");
    expect(summary(3)).toHaveTextContent("2.92");
    expect(qty("Living room: split unit 24,000 BTU/h")).toHaveTextContent("1");
    expect(qty("Bedroom: split unit 12,000 BTU/h")).toHaveTextContent("1");
    expect(qty("Refrigerant pipe and drain sets")).toHaveTextContent("2");
  });

  it("says which unit to buy in the horsepower the shop labels it", () => {
    renderPage();
    fillClimate();
    // Living room 24,000 BTU/h ÷ 9,000 = 2.5 HP; bedroom 12,000 = 1.5 HP.
    expect(screen.getByText("24,000 BTU/h · 2.5 HP")).toBeInTheDocument();
    expect(screen.getByText("12,000 BTU/h · 1.5 HP")).toBeInTheDocument();
    // And the take-off line prints the division that produced it.
    expect(
      screen.getByText(/24,000 BTU\/h ÷ 9,000 BTU\/h per HP = 2.5 HP/),
    ).toBeInTheDocument();
  });

  it("drops the bedroom's load when the visitor removes it", () => {
    renderPage();
    fillClimate();
    // Each Remove button names its room, so a screen reader can tell them apart.
    expect(
      screen.getByRole("button", { name: "Remove Living room" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Bedroom" }));
    expect(screen.queryByRole("group", { name: "Bedroom" })).toBeNull();
    expect(summary(0)).toHaveTextContent("6.09");
    expect(summary(1)).toHaveTextContent("20,766");
    expect(qty("Refrigerant pipe and drain sets")).toHaveTextContent("1");
  });

  it("counts two units when the room outgrows the sizes on sale", () => {
    renderPage();
    fillClimate();
    set(/^Unit sizes on sale/, "9000, 18000");
    // 20,766 BTU/h > 18,000 → ⌈20,766 ÷ 18,000⌉ = 2 units.
    expect(qty("Living room: split unit 18,000 BTU/h")).toHaveTextContent("2");
    expect(
      screen.getByText(/exceeds the largest unit size listed, so 2 units/),
    ).toBeInTheDocument();
  });

  it("refuses a window bigger than its wall and an outdoor temperature below the setpoint", () => {
    renderPage();
    fillClimate();
    fireEvent.change(
      within(room("Living room")).getByLabelText(/^Window area/),
      {
        target: { value: "31" },
      },
    );
    expect(
      screen.getByText(
        /Living room: the window area is larger than the exposed wall/,
      ),
    ).toBeInTheDocument();
    fireEvent.change(
      within(room("Living room")).getByLabelText(/^Window area/),
      {
        target: { value: "4" },
      },
    );
    set(/^Outdoor design temperature/, "22");
    expect(
      screen.getByText(/must be above the indoor setpoint/),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("summary-0")).toBeNull();
  });
});
