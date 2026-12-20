import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

// Batch 58: the Earthquake tab of the Structural Calculator as a visitor
// uses it. The real seismic-detailing engine runs; only the market is fixed.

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

async function openSeismicTab() {
  const view = render(page());
  const tab = (await screen.findAllByRole("button")).find(
    (b) => b.textContent?.trim() === "Earthquake",
  );
  fireEvent.click(tab!);
  await screen.findByRole("button", { name: /calculate detailing/i });
  return view;
}

const detail = (label: string) =>
  screen.getByText(label).parentElement?.textContent ?? "";
const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /calculate detailing/i }));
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

describe("Structural Calculator: Earthquake tab", () => {
  it("NG opens on EN 1998-1 DCM: beam lcr = hw = 500 mm, column max(400, 3000/6, 450) = 500 mm", async () => {
    await openSeismicTab();
    expect(screen.getByLabelText("Standard")).toHaveValue("EC8");
    expect(await screen.findByText("EN 1998-1 · DCM")).toBeInTheDocument();
    expect(detail("Beam critical region")).toContain("500 mm");
    expect(detail("Column critical region")).toContain("500 mm");
  });

  it("DCH lengthens both: beam 1.5hw = 750 mm, column max(1.5hc, lcl/6, 600) = 600 mm", async () => {
    await openSeismicTab();
    choose("Ductility class", "DCH");
    calculate();
    expect(detail("Beam critical region")).toContain("750 mm");
    expect(detail("Column critical region")).toContain("600 mm");
  });

  it("a 4.2 m column follows its own clear height: 4200 / 6 = 700 mm", async () => {
    await openSeismicTab();
    setNumber("Column clear height lcl (mm)", "4200");
    calculate();
    expect(detail("Column critical region")).toContain("700 mm");
  });

  it("US opens on ACI: S_DS 0.4, Risk II → SDC C, intermediate; Risk III stays C, Risk IV → D", async () => {
    market.code = "US";
    await openSeismicTab();
    expect(screen.getByLabelText("Standard")).toHaveValue("ACI");
    expect(
      await screen.findByText("SDC C · intermediate detailing"),
    ).toBeInTheDocument();
    // column lo = max(400, 450, 3000/6 = 500) = 500 mm
    expect(detail("Column critical region")).toContain("500 mm");
    choose("Risk category", "3");
    calculate();
    expect(screen.getByText("SDC C · intermediate detailing")).toBeInTheDocument();
    choose("Risk category", "4");
    calculate();
    expect(screen.getByText("SDC D · special detailing")).toBeInTheDocument();
    // special beam: 2h = 1000 mm, spacing min(125, 120, 152) = 120 mm
    expect(detail("Beam critical region")).toContain("1000 mm");
    expect(detail("Beam hoop spacing (max)")).toContain("120 mm");
  });

  it("when the market settles on US after opening, the standard follows to ACI", async () => {
    const view = await openSeismicTab();
    market.code = "US";
    view.rerender(page());
    expect(
      await screen.findByText("SDC C · intermediate detailing"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Standard")).toHaveValue("ACI");
  });

  it("a zero beam depth shows the error instead of freezing the page", async () => {
    market.code = "US";
    await openSeismicTab();
    setNumber("Beam depth h (mm)", "0");
    calculate();
    expect(
      await screen.findByText(/Beam detailing needs positive/),
    ).toBeInTheDocument();
    setNumber("Beam depth h (mm)", "500");
    calculate();
    expect(
      await screen.findByText("SDC C · intermediate detailing"),
    ).toBeInTheDocument();
  });

  it("S_DS accepts 0.05 g steps", async () => {
    market.code = "US";
    await openSeismicTab();
    expect(screen.getByLabelText("Mapped S_DS (g)")).toHaveAttribute(
      "step",
      "0.05",
    );
  });
});
