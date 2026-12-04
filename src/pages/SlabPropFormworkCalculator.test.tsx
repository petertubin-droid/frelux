import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isAdmin: false })),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));

const emptyChain: Record<string, unknown> = {};
for (const method of [
  "select",
  "eq",
  "order",
  "limit",
  "in",
  "is",
  "not",
  "match",
]) {
  emptyChain[method] = vi.fn(() => emptyChain);
}
emptyChain.then = (resolve: (value: unknown) => unknown) =>
  resolve({ data: [], error: null });
emptyChain.maybeSingle = vi.fn(() =>
  Promise.resolve({ data: null, error: null }),
);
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

beforeEach(() => {
  vi.clearAllMocks();
});

const normalise = (value: string) => value.replace(/\s+/g, " ").trim();

describe("SlabPropFormworkCalculator", () => {
  it("renders its heading and the prop grid diagram for a signed-out visitor", async () => {
    const { default: Page } = await import("@/pages/SlabPropFormworkCalculator");
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    await screen.findAllByRole("heading");
    expect(normalise(document.body.textContent || "")).toContain(
      "Slab Props & Acrow Steel Formwork",
    );
  });

  it("carries the how-it-works guide and the about section", async () => {
    const { default: Page } = await import("@/pages/SlabPropFormworkCalculator");
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    await screen.findAllByRole("heading");
    const text = normalise(document.body.textContent || "");
    expect(text).toContain("How it works");
    expect(text).toContain("Worked example");
    expect(text).toContain("About This Tool");
  });

  it("counts props at grid intersections once the calculation runs", async () => {
    const { default: Page } = await import("@/pages/SlabPropFormworkCalculator");
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    await screen.findAllByRole("heading");
    fireEvent.change(screen.getByLabelText(/Slab length/i), {
      target: { value: "6" },
    });
    fireEvent.change(screen.getByLabelText(/Slab width/i), {
      target: { value: "4" },
    });
    // The edges are formed by default, and an edge form needs the slab depth.
    fireEvent.change(screen.getByLabelText(/Slab thickness/i), {
      target: { value: "0.15" },
    });
    fireEvent.change(screen.getByLabelText(/headroom/i), {
      target: { value: "3" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /calculate materials/i }),
    );
    // A 6 m x 4 m slab on the default 1.2 m grid is 6 rows by 5 columns.
    const text = normalise(document.body.textContent || "");
    expect(text).toContain("30");
    expect(text).toContain("Acrow props");
    expect(text).toContain("Buy or rent?");
  });
});

describe("currency presentation", () => {
  it("formats money through the shared formatter with native minor units", async () => {
    // maximumFractionDigits: 0 rounded every currency to whole units, so a hire
    // rate or a unit price carrying minor units was misstated (1,250.75 shown as
    // 1,251), and the browser locale replaced the site's display locale. The
    // page must go through formatByCode with "native" decimals: none for
    // JPY/KRW, two for NGN/USD/GBP, three for KWD/BHD.
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const source = readFileSync(
      join(process.cwd(), "src/pages/SlabPropFormworkCalculator.tsx"),
      "utf8",
    );
    expect(source).toContain('formatByCode(n, priceCurrency, { decimals: "native" })');
    expect(source).not.toContain("maximumFractionDigits: 0");
  });
});
