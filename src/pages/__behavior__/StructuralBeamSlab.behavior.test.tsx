import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

// Batch 55: the Beam and Slab tabs of the Structural Calculator as a visitor
// uses them. The real designBeam / designSlab engines run; only the market is
// fixed. Expected figures are worked by hand in the comments.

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

function tree() {
  return (
    <MemoryRouter>
      <ToastProvider>
        <StructuralCalculator />
      </ToastProvider>
    </MemoryRouter>
  );
}

async function openTab(label: "Beam" | "Slab") {
  const view = render(tree());
  const tab = (await screen.findAllByRole("button")).find(
    (b) => b.textContent?.trim() === label,
  );
  fireEvent.click(tab!);
  await screen.findByRole("button", {
    name: new RegExp(`calculate ${label}`, "i"),
  });
  return view;
}

function detail(label: string) {
  const el = screen.getByText(label, { selector: "*" });
  return el.parentElement?.textContent ?? "";
}

function statValue(label: string) {
  // StatBox renders "200 mm"; keep only the number.
  const text = within(screen.getByText(label).parentElement!).getAllByText(
    /\d/,
  )[0].textContent;
  return text?.replace(/\s*[a-zA-Z/²·]+$/, "").trim();
}

beforeEach(() => {
  market.code = "NG";
  market.unit = "meters";
});

describe("Structural Calculator: Beam tab", () => {
  it("NG opens on a 4.5 m beam, 3 m tributary, 2 + 3 kPa → 22.20 kN/m (BS 8110)", async () => {
    await openTab("Beam");
    expect(screen.getByLabelText("Span (m)")).toHaveValue(4.5);
    expect(screen.getByLabelText("Tributary width (m)")).toHaveValue(3);
    expect(screen.getByLabelText("Live load (kN/m²)")).toHaveValue(2);
    expect(screen.getByLabelText("Dead load (kN/m²)")).toHaveValue(3);
    // Gk = 3 × 3 = 9.00, Qk = 2 × 3 = 6.00 kN/m.
    // 1.4 × 9 + 1.6 × 6 = 12.6 + 9.6 = 22.20 kN/m.
    expect(detail("Design load")).toContain("22.20 kN/m");
    // Effective span 4.5 + d (0.300) = 4.80 m; M = 22.2 × 4.8² / 8 = 63.94.
    expect(detail("Effective span")).toContain("4.80 m");
    expect(detail("Max moment")).toContain("63.94 kN·m");
    // V = 22.2 × 4.8 / 2 = 53.28 kN.
    expect(detail("Max shear")).toContain("53.28 kN");
  });

  it("a US visitor opens on 15 ft, 10 ft tributary, 40 + 60 psf, not a 4.5 ft beam at 2 psf", async () => {
    market.code = "US";
    market.unit = "feet";
    await openTab("Beam");
    expect(screen.getByLabelText("Span (ft)")).toHaveValue(15);
    expect(screen.getByLabelText("Tributary width (ft)")).toHaveValue(10);
    expect(screen.getByLabelText("Live load (psf)")).toHaveValue(40);
    expect(screen.getByLabelText("Dead load (psf)")).toHaveValue(60);
    // 10 ft = 3.048 m. 40 psf = 1.915 kPa → 5.84 kN/m; 60 psf = 2.873 kPa →
    // 8.76 kN/m. ACI 1.2D + 1.6L = 10.51 + 9.34 = 19.85 kN/m.
    // (The relabelled opening gave 0.30 kN/m on a 1.37 m span.)
    expect(detail("Design load")).toContain("19.85 kN/m");
  });

  it("switching kN/m² to psf converts the loads and keeps the design", async () => {
    await openTab("Beam");
    fireEvent.click(screen.getByRole("button", { name: "psf" }));
    // 2 / 0.04788 = 41.8 → 42 psf; 3 / 0.04788 = 62.7 → 63 psf.
    expect(screen.getByLabelText("Live load (psf)")).toHaveValue(42);
    expect(screen.getByLabelText("Dead load (psf)")).toHaveValue(63);
    fireEvent.click(screen.getByRole("button", { name: /calculate beam/i }));
    // 42 psf = 2.011 kPa, 63 psf = 3.016 kPa: 1.4 × 9.05 + 1.6 × 6.03 = 22.32,
    // the whole-psf rounding of 22.20.
    expect(detail("Design load")).toMatch(/22\.3\d kN\/m/);
  });

  it("a market that settles to feet after mount converts the beam instead of relabelling it", async () => {
    const view = await openTab("Beam");
    market.code = "US";
    market.unit = "feet";
    view.rerender(tree());
    // 4.5 m / 0.3048 = 14.76 ft; 3 m = 9.84 ft; 2 kPa = 42 psf; 3 kPa = 63 psf.
    expect(await screen.findByLabelText("Span (ft)")).toHaveValue(14.76);
    expect(screen.getByLabelText("Tributary width (ft)")).toHaveValue(9.84);
    expect(screen.getByLabelText("Live load (psf)")).toHaveValue(42);
    expect(screen.getByLabelText("Dead load (psf)")).toHaveValue(63);
  });
});

describe("Structural Calculator: Slab tab", () => {
  it("NG opens on a 4 × 6 m one-way slab, 200 mm thick, 12.0 kN/m² factored", async () => {
    await openTab("Slab");
    expect(screen.getByLabelText("Short span (m)")).toHaveValue(4);
    expect(screen.getByLabelText("Long span (m)")).toHaveValue(6);
    // Min one-way thickness 4000 / 20 = 200 mm. Self weight 0.2 × 24 = 4.8;
    // Gk = 4.8 + 1.5 = 6.3; 1.4 × 6.3 + 1.6 × 2 = 8.82 + 3.2 = 12.02 kN/m².
    expect(statValue("Thickness")).toBe("200");
    expect(detail("Self weight")).toContain("4.8 kN/m²");
    expect(statValue("Total Load")).toBe("12");
    // M = 12.02 × 4² / 8 = 24.04 kN·m/m.
    expect(detail("Max moment")).toContain("24.04 kN·m/m");
  });

  it("a US visitor opens on a 13 × 20 ft panel at 40 + 30 psf, not 4 × 6 ft at 2 psf", async () => {
    market.code = "US";
    market.unit = "feet";
    await openTab("Slab");
    expect(screen.getByLabelText("Short span (ft)")).toHaveValue(13);
    expect(screen.getByLabelText("Long span (ft)")).toHaveValue(20);
    expect(screen.getByLabelText("Live load (psf)")).toHaveValue(40);
    expect(screen.getByLabelText("Dead load (psf)")).toHaveValue(30);
    // 13 ft = 3.962 m; span/20 = 198 mm, so the slab cannot come out at the
    // 100 mm practical minimum the relabelled 4 ft (1.22 m) panel gave.
    expect(Number(statValue("Thickness"))).toBeGreaterThanOrEqual(150);
  });

  it("a market that settles to feet after mount converts spans and loads", async () => {
    const view = await openTab("Slab");
    market.code = "US";
    market.unit = "feet";
    view.rerender(tree());
    // 4 m = 13.12 ft, 6 m = 19.69 ft, 2 kPa = 42 psf, 1.5 kPa = 31 psf.
    expect(await screen.findByLabelText("Short span (ft)")).toHaveValue(13.12);
    expect(screen.getByLabelText("Long span (ft)")).toHaveValue(19.69);
    expect(screen.getByLabelText("Live load (psf)")).toHaveValue(42);
    expect(screen.getByLabelText("Dead load (psf)")).toHaveValue(31);
  });
});
