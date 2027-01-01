/**
 * Audit item 14: the angle and pitch sliders, number boxes and photo upload on
 * Mathematical Plan/Elevation, TV Console, ICF Wall, DEFS and Timber Frame had
 * no name, so a screen reader announced only "slider" or "spin button".
 * Each page is checked with axe for unnamed form fields, and the fields that
 * were unnamed are found and operated by their visible label, as a screen
 * reader or voice-control user would.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent } from "@testing-library/react";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { render, screen } from "@testing-library/react";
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

const FIELD_RULES = [
  "label",
  "select-name",
  "aria-input-field-name",
  "aria-toggle-field-name",
  "input-button-name",
  "button-name",
];

async function openPage(load: () => Promise<{ default: React.ComponentType }>) {
  const { default: Page } = await load();
  const view = render(
    <ToastProvider>
      <MemoryRouter>
        <Page />
      </MemoryRouter>
    </ToastProvider>,
  );
  await screen.findAllByRole("heading");
  return view;
}

async function unnamedFields(container: HTMLElement) {
  const results = await axe(container, { runOnly: FIELD_RULES });
  return results.violations.flatMap(
    (v: { id: string; nodes: { html: string }[] }) =>
      v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 120)}`),
  );
}

const PAGES: Record<string, () => Promise<{ default: React.ComponentType }>> = {
  "Mathematical Plan/Elevation": () =>
    import("@/pages/MathematicalPlanElevation"),
  "TV Console": () => import("@/pages/TvConsoleCalculator"),
  "ICF Wall": () => import("@/pages/IcfWallEstimator"),
  DEFS: () => import("@/pages/DefsCalculator"),
  "Timber Frame": () => import("@/pages/TimberFrameEstimator"),
};

describe("every form field on the audited pages has a name", () => {
  for (const [name, load] of Object.entries(PAGES))
    it(`${name} has no unnamed field`, async () => {
      const { container } = await openPage(load);
      expect(await unnamedFields(container)).toEqual([]);
    }, 30000);
});

describe("the fields that had no name work by their visible label", () => {
  it("3D view sliders on Mathematical Plan/Elevation are named and move the view", async () => {
    await openPage(PAGES["Mathematical Plan/Elevation"]);
    const angle = screen.getByLabelText("View angle:");
    const pitch = screen.getByLabelText("View elevation:");
    expect(angle).toHaveAttribute("type", "range");
    expect(pitch).toHaveAttribute("type", "range");
    fireEvent.change(angle, { target: { value: "120" } });
    expect(screen.getByText("120°")).toBeInTheDocument();
    fireEvent.change(pitch, { target: { value: "50" } });
    expect(screen.getByText("50°")).toBeInTheDocument();
  }, 30000);

  it("ICF Wall corner, foam and over-order boxes are named and take input", async () => {
    await openPage(PAGES["ICF Wall"]);
    for (const label of [
      /Foam per Face/,
      /Concrete Over-order/,
      /90° Corners/,
      /45° Splay Corners/,
      /T-Intersections/,
    ])
      expect(screen.getByLabelText(label)).toHaveAttribute("type", "number");
    const corners = screen.getByLabelText(/90° Corners/) as HTMLInputElement;
    fireEvent.change(corners, { target: { value: "6" } });
    expect(corners.value).toBe("6");
  }, 30000);

  it("DEFS facade length, height and allowance boxes are named and take input", async () => {
    await openPage(PAGES.DEFS);
    const length = screen.getByLabelText(/Facade length/) as HTMLInputElement;
    expect(screen.getByLabelText(/Wall height/)).toHaveAttribute(
      "type",
      "number",
    );
    expect(
      screen.getByLabelText(/Cutting and breakage allowance/),
    ).toHaveAttribute("type", "number");
    fireEvent.change(length, { target: { value: "55" } });
    expect(length.value).toBe("55");
  }, 30000);

  it("the TV Console photo upload says what it is for", async () => {
    await openPage(PAGES["TV Console"]);
    expect(
      screen.getByLabelText("Photo of the TV wall or console to design from"),
    ).toHaveAttribute("type", "file");
  }, 30000);
});
