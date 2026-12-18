/**
 * Foundation calculator (/foundation-calculator): a visitor sets the footing,
 * soil, load, depth and building size, presses "Calculate Foundation" and reads
 * the sizes and pressures. Hand-worked from src/lib/engineering/foundation-calculator.ts:
 *
 *   strip width  = 1.10 × wall load / allowable, rounded up to 50 mm, min 300 mm
 *   strip run    = 2 × (L + W); excavation = width × depth × run;
 *                  concrete = width × 0.225 × run (both to 0.1 m³)
 *   pad side     = √(1.10 × column load / allowable), rounded up to 100 mm
 *   raft         = 1.10 × wall load × 2(L + W) / (L × W)
 *   applied      = 1.10 × load / footing area; margin = allowable / applied
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

const market = { code: "NG", unit: "meters" as "meters" | "feet" };

vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      ...actual.useMarket(),
      marketCode: market.code,
      isNigeria: market.code === "NG",
      preferredLengthUnit: market.unit,
    }),
  };
});
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/subscription/SubscriptionGate", () => ({
  SubscriptionGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import FoundationCalculator from "@/pages/FoundationCalculator";

const open = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <FoundationCalculator />
      </ToastProvider>
    </MemoryRouter>,
  );

const field = (id: string) => document.getElementById(id) as HTMLInputElement;
const type = (id: string, value: string) =>
  fireEvent.change(field(id), { target: { value } });
const choose = (id: string, value: string) =>
  fireEvent.change(field(id), { target: { value } });
const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Calculate Foundation/ }));
const text = () => document.body.textContent ?? "";
const statCard = (label: string) =>
  screen.getAllByText(label)[0].parentElement?.textContent ?? "";

beforeEach(() => {
  market.code = "NG";
  market.unit = "meters";
});

describe("Foundation calculator — visitor flow", () => {
  it("strip on lateritic soil: 40 kN/m needs 176 mm, so the 300 mm minimum governs", () => {
    open();
    // NG default soil is lateritic (250 kN/m²), 40 kN/m, 0.9 m, 15 × 10 m.
    calculate();
    // 1.1 × 40 / 250 = 0.176 m → 200 mm → practical minimum 300 mm.
    expect(statCard("Footing Width")).toContain("300 mm");
    // 44 / 0.3 = 146.7 kN/m²; 250 / 146.67 = 1.70.
    expect(text()).toContain("Applied: 146.7 kN/m² ≤ Allowable: 250 kN/m²");
    expect(statCard("Factor of Safety")).toContain("1.7");
    // run 50 m: excavation 0.3 × 0.9 × 50 = 13.5; concrete 0.3 × 0.225 × 50 = 3.375 → 3.4.
    expect(text()).toContain("13.5 m³");
    expect(text()).toContain("3.4 m³");
  });

  it("strip on firm clay at 120 kN/m sizes 900 mm and only just passes", () => {
    open();
    choose("fnd-soil", "firm_clay");
    type("fnd-load", "120");
    calculate();
    // 1.1 × 120 / 150 = 0.88 m → 900 mm; 132 / 0.9 = 146.7; 150 / 146.67 = 1.02.
    expect(statCard("Footing Width")).toContain("900 mm");
    expect(text()).toContain("Applied: 146.7 kN/m² ≤ Allowable: 150 kN/m²");
    expect(statCard("Factor of Safety")).toContain("1.02");
  });

  it("pad for a 200 kN column on lateritic soil is 1000 × 1000 mm", () => {
    open();
    choose("fnd-shape", "pad");
    type("fnd-load", "200");
    type("fnd-col-width", "300");
    calculate();
    // 1.1 × 200 / 250 = 0.88 m² → √ = 938 mm → 1000 mm; 220 / 1.0 = 220 kN/m².
    expect(statCard("Pad Size")).toContain("1000 mm × 1000 mm");
    expect(text()).toContain("Applied: 220 kN/m²");
    expect(statCard("Factor of Safety")).toContain("1.14");
  });

  it("raft over a 15 × 10 m footprint spreads 40 kN/m to 14.7 kN/m²", () => {
    open();
    choose("fnd-shape", "raft");
    calculate();
    // 1.1 × 40 × 50 / 150 = 14.67 kN/m²; 250 / 14.667 = 17.05; concrete 150 × 0.3 = 45.
    expect(text()).toContain("Applied: 14.7 kN/m²");
    expect(statCard("Factor of Safety")).toContain("17.05");
    expect(text()).toContain("45 m³");
  });

  it("feet: a 3 ft deep strip under a 50 × 30 ft building", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /^ft$/ }));
    type("fnd-depth", "3");
    type("fnd-length", "50");
    type("fnd-width", "30");
    calculate();
    // run 2 × (15.24 + 9.144) = 48.768 m; excavation 0.3 × 0.9144 × 48.768 = 13.38 → 13.4 m³
    // = 473.22 ft³. Width 300 mm shows as 11 13/16 in.
    expect(text()).toContain("473.22 ft³");
    expect(statCard("Footing Width")).toContain("11.8125″");
  });

  it("switching to ft converts the column size, not just the lengths", () => {
    open();
    choose("fnd-shape", "pad");
    type("fnd-load", "200");
    type("fnd-col-width", "300");
    fireEvent.click(screen.getByRole("button", { name: /^ft$/ }));
    // 300 mm = 11.8 in; left at 300 it would be read as 300 in (7.6 m).
    expect(field("fnd-col-width").value).toBe("11.8");
    calculate();
    expect(statCard("Pad Size")).toContain("3′ 3.375″");
  });

  it("a US visitor opens in feet and lb/ft with real-world figures, not metric numbers", () => {
    market.code = "US";
    market.unit = "feet";
    open();
    // 40 kN/m is 2,741 lb/ft; 0.9 m deep is about 3 ft; 15 × 10 m ≈ 49 × 33 ft.
    expect(Number(field("fnd-load").value)).toBeGreaterThan(2000);
    expect(Number(field("fnd-depth").value)).toBeGreaterThanOrEqual(2.9);
    expect(Number(field("fnd-length").value)).toBeGreaterThan(40);
    calculate();
    // firm clay 150 kN/m² ≈ 3133 psf, and the stat card says so in psf.
    expect(statCard("Allowable Bearing")).toContain("psf");
  });

  it("a zero building width is named instead of calculated", () => {
    open();
    type("fnd-width", "0");
    calculate();
    expect(text()).toMatch(/Building width/);
    expect(screen.getAllByText(/Building width/).length).toBeGreaterThan(1);
  });
});
