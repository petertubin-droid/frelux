import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

// Batch 59: the Bar schedule tab of the Structural Calculator as a visitor
// uses it. The real BS 8666 / lap-length engines run; only the market is fixed.

const market = vi.hoisted(() => ({ code: "NG" }));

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

async function openBbsTab() {
  const view = render(page());
  const tab = (await screen.findAllByRole("button")).find(
    (b) => b.textContent?.trim() === "Bar schedule",
  );
  fireEvent.click(tab!);
  await screen.findByLabelText("Shape code");
  return view;
}

const detail = (label: string) =>
  screen.getByText(label).parentElement?.textContent ?? "";
function setNumber(label: string, value: string) {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}
function choose(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  market.code = "NG";
});

describe("Structural Calculator: Bar schedule tab", () => {
  it("opens on shape 21, 10 × H12: L = 1000 + 400 + 200 − 24 − 2×12 = 1552 mm, 15.52 m, 13.8 kg", async () => {
    await openBbsTab();
    expect(detail("Cutting length per bar")).toContain("1552 mm");
    expect(detail("Total length")).toContain("15.52 m");
    // 15.52 m × 0.888 kg/m = 13.78 kg
    expect(detail("Total mass")).toContain("13.8 kg");
    expect(detail("Min scheduling radius r")).toContain("24 mm");
  });

  it("changing the bar size re-works the length before re-weighing it: H16 → 1536 mm, 24.3 kg", async () => {
    await openBbsTab();
    choose("Bar size d (mm)", "16");
    // r = 32: 1600 − 32 − 32 = 1536 mm; 15.36 m × 1.579 = 24.25 kg.
    // The stale 1552 mm length at 1.579 kg/m would have read 24.5 kg.
    expect(detail("Cutting length per bar")).toContain("1536 mm");
    expect(detail("Total mass")).toContain("24.3 kg");
  });

  it("quantity scales the total: 25 bars → 38.80 m", async () => {
    await openBbsTab();
    setNumber("Quantity", "25");
    expect(detail("Total length")).toContain("38.80 m");
  });

  it("shape 51 link, H10, 300 × 200 with 100 hooks: 2(600) − 2.5×20 − 5×10 = 1100 mm; minimized hooks 1160 mm", async () => {
    await openBbsTab();
    choose("Shape code", "51");
    choose("Bar size d (mm)", "10");
    setNumber("A (mm)", "300");
    setNumber("B (mm)", "200");
    setNumber("C (mm)", "100");
    expect(detail("Cutting length per bar")).toContain("1100 mm");
    choose("Hook legs (C)/(D)", "min");
    // 2A + 2B + max(16d, 160) = 600 + 400 + 160
    expect(detail("Cutting length per bar")).toContain("1160 mm");
  });

  it("A = 0 shows the error instead of freezing the page, and recovers", async () => {
    await openBbsTab();
    setNumber("A (mm)", "0");
    expect(
      await screen.findByText(/Dimension A must be positive/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Cutting length per bar")).toBeNull();
    setNumber("A (mm)", "1000");
    expect(detail("Cutting length per bar")).toContain("1552 mm");
  });

  it("refuses legs too short for the bends instead of scheduling a negative bar", async () => {
    await openBbsTab();
    choose("Shape code", "11");
    choose("Bar size d (mm)", "32");
    setNumber("A (mm)", "50");
    setNumber("B (mm)", "50");
    // 100 − 0.5 × 112 − 32 = 12 mm is positive; shorten further
    setNumber("A (mm)", "20");
    setNumber("B (mm)", "20");
    // 40 − 56 − 32 = −48 mm
    expect(await screen.findByText(/the bends take more than the legs/)).toBeInTheDocument();
    expect(screen.queryByText("Cutting length per bar")).toBeNull();
  });

  it("NG opens the lap card on EC2 with a 20 mm bar; US opens on ACI with a #7 (22.2 mm) bar", async () => {
    await openBbsTab();
    expect(screen.getByLabelText("Standard")).toHaveValue("EC2");
    expect(screen.getByLabelText("Bar diameter (mm)")).toHaveValue(20);
    expect(screen.getByText("Tension anchorage lbd")).toBeInTheDocument();
  });

  it("when the market settles on US after opening, the lap card follows to ACI", async () => {
    const view = await openBbsTab();
    market.code = "US";
    view.rerender(page());
    expect(await screen.findByText("Tension development ld")).toBeInTheDocument();
    expect(screen.getByLabelText("Standard")).toHaveValue("ACI");
    expect(screen.getByLabelText("Bar diameter (mm)")).toHaveValue(22.2);
  });
});
