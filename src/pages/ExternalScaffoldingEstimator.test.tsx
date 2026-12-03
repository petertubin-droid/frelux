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

describe("ExternalScaffoldingEstimator", () => {
  it("renders its heading and offers both scaffold systems", async () => {
    const { default: Page } = await import(
      "@/pages/ExternalScaffoldingEstimator"
    );
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    await screen.findAllByRole("heading");
    const text = normalise(document.body.textContent || "");
    expect(text).toContain("External Scaffolding");
    // Bamboo is a first-class choice, not a footnote.
    expect(screen.getByRole("option", { name: /bamboo/i })).toBeTruthy();
  });

  it("carries the how-it-works guide and the about section", async () => {
    const { default: Page } = await import(
      "@/pages/ExternalScaffoldingEstimator"
    );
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

  it("counts a steel frame from the run length and height", async () => {
    const { default: Page } = await import(
      "@/pages/ExternalScaffoldingEstimator"
    );
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    await screen.findAllByRole("heading");
    fireEvent.change(screen.getByLabelText(/Length of the face/i), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText(/Scaffold height/i), {
      target: { value: "6" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /calculate materials/i }),
    );
    const text = normalise(document.body.textContent || "");
    // 30 m at 2.4 m bays is 13 bays, so 28 standards, and 6 m at 2 m lifts is
    // 3 lifts, so 78 ledgers and 42 transoms.
    expect(text).toContain("28");
    expect(text).toContain("78");
    expect(text).toContain("42");
  });

  it("switches the takeoff to bamboo poles and lashings", async () => {
    const { default: Page } = await import(
      "@/pages/ExternalScaffoldingEstimator"
    );
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    await screen.findAllByRole("heading");
    fireEvent.change(screen.getByLabelText(/Length of the face/i), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText(/Scaffold height/i), {
      target: { value: "6" },
    });
    fireEvent.change(screen.getByLabelText(/Scaffold system/i), {
      target: { value: "bamboo" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /calculate materials/i }),
    );
    const text = normalise(document.body.textContent || "");
    expect(text).toContain("Bamboo poles");
    expect(text).toContain("Lashings");
  });
});
