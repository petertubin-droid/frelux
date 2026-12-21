import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

// Batch 57: the Wind tab of the Structural Calculator as a visitor uses it.
// The real wind-load engine runs; only the market is fixed.

const market = vi.hoisted(() => ({
  code: "NG",
  unit: "meters" as "meters" | "feet",
}));

vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => {
      const real = actual.useMarket();
      return {
        ...real,
        market: { ...(real.market ?? {}), marketCode: market.code },
        marketCode: market.code,
        isNigeria: market.code === "NG",
        preferredLengthUnit: market.unit,
      };
    },
  };
});
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/subscription/SubscriptionGate", () => ({
  SubscriptionGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import StructuralCalculator from "@/pages/StructuralCalculator";

function page() {
  return (
    <MemoryRouter>
      <ToastProvider>
        <StructuralCalculator />
      </ToastProvider>
    </MemoryRouter>
  );
}

async function openWindTab() {
  const view = render(page());
  const tab = (await screen.findAllByRole("button")).find(
    (b) => b.textContent?.trim() === "Wind",
  );
  fireEvent.click(tab!);
  await screen.findByRole("button", { name: /calculate wind/i });
  return view;
}

function detail(label: string) {
  // DetailItem: label then value in the same row.
  return screen.getByText(label).parentElement?.textContent ?? "";
}

function calculate() {
  fireEvent.click(screen.getByRole("button", { name: /calculate wind/i }));
}

function setNumber(label: string, value: string) {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

beforeEach(() => {
  market.code = "NG";
  market.unit = "meters";
});

describe("Structural Calculator: Wind tab", () => {
  it("NG opens on EN 1991-1-4 at 30 m/s, 10 m and gives qp = 1.32 kPa", async () => {
    await openWindTab();
    expect(screen.getByLabelText("Standard")).toHaveValue("EN_1991_1_4");
    expect(screen.getByLabelText("Basic wind speed V (m/s)")).toHaveValue(30);
    expect(screen.getByLabelText("Reference height z (m)")).toHaveValue(10);
    // Iv = 1/ln(10/0.05) = 0.1887; cr = 0.19·ln(200) = 1.0067
    // vm = 1.0067 × 30 = 30.20 m/s; qp = (1 + 7 × 0.1887) × 0.5 × 1.25 × 30.20²
    //    = 2.3212 × 570.0 = 1,323 N/m² → 1.32 kPa; ce = qp/qb = 1323/562.5 = 2.352
    expect(detail("Turbulence intensity Iv(z)")).toContain("0.189");
    expect(detail("Exposure factor ce(z)")).toContain("2.352");
    expect(detail("Peak velocity pressure qp(z)")).toContain("1.32 kPa");
    expect(screen.getByText(/indicative only/i)).toBeInTheDocument();
  });

  it("raises qp with height: 50 m gives 1.95 kPa, not the 1.13 kPa that dropped cr(z)", async () => {
    await openWindTab();
    setNumber("Reference height z (m)", "50");
    calculate();
    // Iv = 1/ln(1000) = 0.1448; cr = 0.19 × ln(1000) = 1.3125; vm = 39.37 m/s
    // qp = 2.0134 × 0.625 × 39.37² = 1,951 N/m² → 1.95 kPa; ce = 3.468
    expect(detail("Peak velocity pressure qp(z)")).toContain("1.95 kPa");
    expect(detail("Exposure factor ce(z)")).toContain("3.468");
  });

  it("US opens on ASCE 7-22 at 47 m/s, exposure C, corner panel of 2 m²", async () => {
    market.code = "US";
    await openWindTab();
    expect(screen.getByLabelText("Standard")).toHaveValue("ASCE_7_22");
    expect(screen.getByLabelText("Basic wind speed V (m/s)")).toHaveValue(47);
    // Kz = 2.41 × (10/749.81)^(2/9.8) = 0.999 (7-22 Table 26.11-1, C)
    // qz = 0.613 × 0.999 × 47² = 1,352 N/m² → 1.35 kPa. ASCE 7-22 §26.10.2
    // has no Kd in qz (the 7-16 form with Kd = 0.85 read 1.15 kPa).
    // Kd = 0.85 goes into the pressures, so they are unchanged:
    // corner uplift p = 1,352 × 0.85 × (−2.8 − 0.18) = −3,425 N/m² → −3.4x kPa
    // on 2 m² → −6.85 kN; windward wall 0.85 × 0.98 × qz = 1.13 kPa
    expect(detail("Exposure coefficient Kz")).toContain("0.999");
    expect(detail("Velocity pressure qz")).toContain("1.35 kPa");
    expect(detail("Roof uplift (corner)")).toContain("-3.43 kPa");
    expect(detail("Uplift force on panel")).toContain("-6.85 kN");
    expect(detail("Windward wall pressure")).toContain("1.13 kPa");
  });

  it("a 6 m eave in exposure C gets Kz 0.900, above the 15 ft value of 0.851", async () => {
    market.code = "US";
    await openWindTab();
    setNumber("Reference height z (m)", "6");
    calculate();
    // Kz = 2.41 × (6/749.81)^(2/9.8) = 0.900; qz = 0.613 × 0.900 × 47²
    //    = 1,219 N/m² → 1.22 kPa
    expect(detail("Exposure coefficient Kz")).toContain("0.900");
    expect(detail("Velocity pressure qz")).toContain("1.22 kPa");
  });

  it("a wind speed of 0 shows the warning instead of freezing the page, and 25 recovers", async () => {
    await openWindTab();
    setNumber("Basic wind speed V (m/s)", "0");
    calculate();
    expect(
      screen.getByText(/wind speed must be positive/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("Peak velocity pressure qp(z)")).toBeNull();
    setNumber("Basic wind speed V (m/s)", "25");
    calculate();
    expect(screen.queryByText(/wind speed must be positive/i)).toBeNull();
    // qp(10 m, 25 m/s) = 2.3212 × 0.625 × 25.167² = 918.9 N/m² → 0.92 kPa
    expect(detail("Peak velocity pressure qp(z)")).toContain("0.92 kPa");
  });

  it("when the market settles on US after opening, the result follows ASCE 7-22", async () => {
    const view = await openWindTab();
    expect(
      screen.getByText("Peak velocity pressure qp(z)"),
    ).toBeInTheDocument();
    market.code = "US";
    view.rerender(page());
    expect(await screen.findByText("Velocity pressure qz")).toBeInTheDocument();
    expect(screen.getByLabelText("Standard")).toHaveValue("ASCE_7_22");
    expect(screen.queryByText("Peak velocity pressure qp(z)")).toBeNull();
    expect(detail("Velocity pressure qz")).toContain("1.35 kPa");
  });

  it("the tributary area accepts half square metres (step 0.5)", async () => {
    market.code = "US";
    await openWindTab();
    expect(screen.getByLabelText("Panel tributary area (m²)")).toHaveAttribute(
      "step",
      "0.5",
    );
    expect(screen.getByLabelText("Basic wind speed V (m/s)")).toHaveAttribute(
      "step",
      "1",
    );
  });
});
