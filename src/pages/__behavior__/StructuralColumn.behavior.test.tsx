import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

// Batch 53: the Column tab of the Structural Calculator as a visitor uses it.
// The real designColumn engine runs; only the market is fixed.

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

async function openColumnTab() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <StructuralCalculator />
      </ToastProvider>
    </MemoryRouter>,
  );
  const tab = (await screen.findAllByRole("button")).find(
    (b) => b.textContent?.trim() === "Column",
  );
  fireEvent.click(tab!);
  await screen.findByRole("button", { name: /calculate column/i });
}

function detail(label: string) {
  // DetailItem: label then value in the same box.
  const el = screen.getByText(label, { selector: "*" });
  return el.parentElement?.textContent ?? "";
}

function factoredLoadText() {
  return detail("Factored load");
}

beforeEach(() => {
  market.code = "NG";
  market.unit = "meters";
});

describe("Structural Calculator: Column tab", () => {
  it("NG opens on 200 kN over 3 m and factors it 1.4 × 200 = 280 kN (BS 8110)", async () => {
    await openColumnTab();
    expect(screen.getByLabelText("Axial load (kN)")).toHaveValue(200);
    expect(screen.getByLabelText("Height (m)")).toHaveValue(3);
    expect(factoredLoadText()).toContain("280.0 kN");
    // 280 kN = 280,000 N / (0.4 fcu + k fy 0.02): the section must carry it.
    expect(detail("Load capacity")).toMatch(/\d+ kN/);
    const capacity = Number(detail("Load capacity").match(/([\d.]+) kN/)![1]);
    expect(capacity).toBeGreaterThanOrEqual(280);
  });

  it("a US visitor opens with a 45 kip, 10 ft column, not 200 kip on 3 ft", async () => {
    market.code = "US";
    market.unit = "feet";
    await openColumnTab();
    expect(screen.getByLabelText("Axial load (kip)")).toHaveValue(45);
    expect(screen.getByLabelText("Height (ft)")).toHaveValue(10);
    // ACI 318 1.2D on 45 kip = 45 × 4.448 = 200.17 kN → 240.2 kN.
    expect(factoredLoadText()).toContain("240.2 kN");
    // 3000 psi (f_cu 21.5): A = 240,170 / (0.4 × 21.5 + 0.8 × 500 × 0.02)
    // = 14,468 mm² → √ = 120 → 150 × 150 mm. 10 ft = 3,048 mm / 150 = 20.3 > 15,
    // so the page must say slender rather than "Short column".
    expect(
      within(screen.getByText("Section Size").parentElement!).getByText(
        "150 × 150",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Slender, needs detailed analysis"),
    ).toBeInTheDocument();
  });

  it("switching kN to kip converts the load and leaves the design unchanged", async () => {
    await openColumnTab();
    const before = factoredLoadText();
    fireEvent.click(screen.getByRole("button", { name: "kip" }));
    // 200 kN / 4.448 = 44.96 → 45.0 kip.
    expect(screen.getByLabelText("Axial load (kip)")).toHaveValue(45);
    fireEvent.click(screen.getByRole("button", { name: /calculate column/i }));
    // 45.0 kip = 200.17 kN → 1.4 × = 280.2 kN, within rounding of 280.0.
    expect(factoredLoadText()).toMatch(/280\.[0-2] kN/);
    expect(before).toContain("280.0 kN");
  });

  it("a heavier load sizes a bigger section only when Calculate is pressed", async () => {
    await openColumnTab();
    const section = () =>
      within(screen.getByText("Section Size").parentElement!).getByText(
        /\d+ × \d+/,
      ).textContent;
    const small = section();
    fireEvent.change(screen.getByLabelText("Axial load (kN)"), {
      target: { value: "2000" },
    });
    expect(section()).toBe(small);
    fireEvent.click(screen.getByRole("button", { name: /calculate column/i }));
    expect(factoredLoadText()).toContain("2800.0 kN");
    const [w] = section()!.split(" × ").map(Number);
    const [w0] = small!.split(" × ").map(Number);
    expect(w).toBeGreaterThan(w0);
  });
});
