/**
 * Behavioral & accessibility tests for the BESMM4 QS Format toggle across
 * BoqGenerator and BoqStudio.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BoqGenerator from "../BoqGenerator";
import {
  BESMM4_QS_NOTE,
  BESMM4_STORAGE_KEY,
} from "@/lib/boq/besmm4-format";
import { setDisplayCurrencyState } from "@/lib/international/fx-display";

const authState = {
  user: { id: "u1" },
  loading: false,
  isPaid: true,
  isAdmin: false,
};

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => authState),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

vi.mock("@/lib/estimation/queries", async () => {
  const actual = await vi.importActual("@/lib/estimation/queries");
  return {
    ...actual,
    fetchEstimates: vi.fn(),
    fetchCalcRules: vi.fn(),
    saveBoqQuote: vi.fn(),
    updateBoqQuote: vi.fn(),
    saveBoqRevision: vi.fn(),
    fetchBoqRevisions: vi.fn(),
  };
});

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const emptyChain: Record<string, unknown> = {};
for (const method of ["select", "eq", "order", "limit", "in", "is", "not", "match"]) {
  emptyChain[method] = vi.fn(() => emptyChain);
}
emptyChain.then = (resolve: (value: unknown) => unknown) =>
  resolve({ data: [], error: null });
emptyChain.maybeSingle = vi.fn(() => Promise.resolve({ data: null, error: null }));
emptyChain.single = vi.fn(() => Promise.resolve({ data: null, error: null }));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn(() => emptyChain),
    functions: {
      invoke: vi.fn(() => Promise.resolve({ data: null, error: null })),
    },
    auth: {
      getUser: vi.fn(() => Promise.resolve({ data: { user: null } })),
      getSession: vi.fn(() => Promise.resolve({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe() {} } },
      })),
    },
  },
}));

vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: vi.fn(() => Promise.resolve({ from: vi.fn(() => emptyChain) })),
  isSupabaseConfigured: false,
}));

import { fetchEstimates, fetchCalcRules } from "@/lib/estimation/queries";

const rule = (key: string, rate: number) => ({
  id: key,
  rule_key: key,
  calculator_type: "boq",
  rule_value: { rate },
  rule_status: "verified_frelux",
  description: null,
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
});

const estimate = {
  id: "e1",
  estimate_ref: "CON-1001",
  user_id: "u1",
  client_hash: null,
  calculator_type: "concrete",
  project_description: "Reinforced concrete ground beam",
  inputs: {},
  calculation_method: "volume",
  calc_version_id: null,
  calculated_quantities: {},
  total_material_cost: 250000,
  currency: "GBP",
  labour_status: "not_included",
  warnings: [],
  recommendations: [],
  notes: null,
  status: "completed",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  authState.isPaid = true;
  setDisplayCurrencyState("GBP", { enabled: false, rates: {} });
  vi.mocked(fetchEstimates).mockResolvedValue({
    data: [estimate],
    error: null,
  } as never);
  vi.mocked(fetchCalcRules).mockResolvedValue({
    data: [rule("vat_rate", 7.5), rule("contingency_rate", 5)],
    error: null,
  } as never);
});

afterEach(() => {
  localStorage.clear();
  setDisplayCurrencyState("NGN", { enabled: false, rates: {} });
});

async function buildQuote() {
  render(
    <MemoryRouter>
      <BoqGenerator />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: /CON-1001/i }));
  fireEvent.change(screen.getByLabelText(/Quote title \*/i), {
    target: { value: "Duplex Substructure" },
  });
  fireEvent.change(screen.getByLabelText(/Client name \*/i), {
    target: { value: "Adebayo Estates" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
  await screen.findByRole("button", { name: /Export PDF/i });
}

describe("BESMM4 QS Format toggle: BoqGenerator", () => {
  it("switches a UK quote into BESMM4 QS Format, persists preference, preserves totals in print HTML, and restores native standard when turned off", async () => {
    let printedHtml = "";
    const openSpy = vi.spyOn(window, "open").mockReturnValue({
      document: {
        write: (h: string) => {
          printedHtml += h;
        },
        close: () => {},
      },
      print: () => {},
    } as unknown as Window);

    await buildQuote();

    const toggle = screen.getByRole("switch", { name: "BESMM4 QS Format" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByTestId("boq-besmm4-note")).not.toBeInTheDocument();

    const stdSelect = screen.getByLabelText(
      /Draft WBS \/ measurement framework/i,
    ) as HTMLSelectElement;
    const nativeBefore = stdSelect.value;
    expect(nativeBefore).not.toBe("BESMM4");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(stdSelect.value).toBe("BESMM4");
    expect(localStorage.getItem(BESMM4_STORAGE_KEY)).toBe("1");
    expect(screen.getByRole("status")).toHaveTextContent(BESMM4_QS_NOTE);

    fireEvent.click(screen.getByRole("button", { name: /Export BESMM4 BOQ/i }));
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(printedHtml).toContain("BESMM4");
    expect(printedHtml).toMatch(/282,187\.50/);

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(stdSelect.value).toBe(nativeBefore);
    expect(localStorage.getItem(BESMM4_STORAGE_KEY)).toBe("0");
    expect(screen.queryByTestId("boq-besmm4-note")).not.toBeInTheDocument();

    openSpy.mockRestore();
  });

  it("can also be toggled via its visible label and starts ON when preference is persisted", async () => {
    localStorage.setItem(BESMM4_STORAGE_KEY, "1");
    await buildQuote();

    const toggle = screen.getByRole("switch", { name: "BESMM4 QS Format" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("boq-besmm4-note")).toBeInTheDocument();

    fireEvent.click(screen.getByText("BESMM4 QS Format"));
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(localStorage.getItem(BESMM4_STORAGE_KEY)).toBe("0");
  });
});

describe("BESMM4 QS Format toggle: BoqStudio", () => {
  it("exposes an accessible switch, announces the QS note when enabled, and persists preference", async () => {
    const { default: BoqStudio } = await import("@/pages/BoqStudio");
    render(
      <MemoryRouter>
        <BoqStudio />
      </MemoryRouter>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: /View Sample Verified BOQ/i }),
    );
    await screen.findByText("FLX-VRF-2026-3BR-NG");

    const toggle = screen.getByRole("switch", { name: "BESMM4 QS Format" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(localStorage.getItem(BESMM4_STORAGE_KEY)).toBeNull();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(localStorage.getItem(BESMM4_STORAGE_KEY)).toBe("1");
    expect(screen.getByTestId("boq-besmm4-note")).toHaveTextContent(
      BESMM4_QS_NOTE,
    );

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(localStorage.getItem(BESMM4_STORAGE_KEY)).toBe("0");
  });
});
