/**
 * Behavioural tests for the tall building screen: a visitor changes the
 * storeys and plan, and the key results update as they type (no Calculate
 * button). Hand-worked:
 *   height = ground floor + (floors − 1) × typical floor height
 *   gross floor area = plan length × plan width × floors
 *   slenderness H/B = height ÷ the shorter plan side
 * Worked example (40 floors, 3.6 m, 5 m ground, 42 × 32 m): 5 + 39 × 3.6 =
 * 145.4 m, 42 × 32 × 40 = 53,760 m², H/B 145.4 / 32 = 4.54.
 */
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

import TallBuildingCalculator from "@/pages/TallBuildingCalculator";

const open = () =>
  render(
    <MemoryRouter>
      <TallBuildingCalculator />
    </MemoryRouter>,
  );

const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** Value and sub-line of a key-results tile. */
function tile(label: string) {
  const section = screen.getByRole("region", { name: "Key results" });
  const title = within(section).getByText(label);
  const box = title.parentElement as HTMLElement;
  const [, value, sub] = Array.from(box.querySelectorAll("p")).map(
    (p) => p.textContent ?? "",
  );
  return { value, sub };
}

const checksText = () =>
  screen.getByRole("region", { name: "Screening checks" }).textContent ?? "";

describe("Tall building screen — visitor flow", () => {
  it("every number field and picker is named by its label", () => {
    open();
    for (const label of [
      /^Floors above ground$/,
      /^Typical floor height/,
      /^Ground floor height/,
      /^Concrete fck/,
      /^Plan length/,
      /^Plan width/,
      /^Lateral system$/,
    ]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
  });

  it("the worked example gives 145.4 m, 53,760 m² and H/B 4.54", () => {
    open();
    expect(tile("Height above ground").value).toBe("145.4 m");
    expect(tile("Gross floor area").value).toMatch(/53,760/);
    expect(tile("Gross floor area").sub).toMatch(/1,344/); // 42 × 32 per floor
    expect(tile("Lateral system").sub).toMatch(/^4\.54 H\/B/);
  });

  it("20 floors of 3.2 m on a 4.5 m ground floor: 65.3 m and 26,880 m²", () => {
    open();
    set(/^Floors above ground$/, "20");
    set(/^Typical floor height/, "3.2");
    set(/^Ground floor height/, "4.5");
    // 4.5 + 19 × 3.2 = 65.3 m; 42 × 32 × 20 = 26,880 m²; 65.3 / 32 = 2.04
    expect(tile("Height above ground").value).toBe("65.3 m");
    expect(tile("Gross floor area").value).toMatch(/26,880/);
    expect(tile("Lateral system").sub).toMatch(/^2\.04 H\/B/);
  });

  it("a narrow 18 m plan at 40 floors is flagged as too slender (H/B 8.08)", () => {
    open();
    expect(checksText()).not.toMatch(/Plan slenderness is high/);
    set(/^Plan width/, "18");
    // 145.4 / 18 = 8.08 > 8
    expect(tile("Lateral system").sub).toMatch(/^8\.08 H\/B/);
    expect(checksText()).toMatch(/Plan slenderness is high/);
    expect(checksText()).toMatch(/H\/B = 8\.08/);
  });

  it("2 floors is below the supported range: worked as 3 and the visitor is told", () => {
    open();
    set(/^Floors above ground$/, "2");
    // 5 + 2 × 3.6 = 12.2 m
    expect(tile("Height above ground").value).toBe("12.2 m");
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toMatch(/normalized to the supported screening range/);
    expect(alert.textContent).toMatch(/Adjusted fields: number of storeys/);
  });

  it("Reset to the worked example restores 40 floors", () => {
    open();
    set(/^Floors above ground$/, "20");
    expect(tile("Height above ground").value).not.toBe("145.4 m");
    fireEvent.click(screen.getByRole("button", { name: "Reset to the worked example" }));
    expect((screen.getByLabelText(/^Floors above ground$/) as HTMLInputElement).value).toBe("40");
    expect(tile("Height above ground").value).toBe("145.4 m");
  });
});
