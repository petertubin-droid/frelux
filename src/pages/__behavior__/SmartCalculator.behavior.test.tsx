import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// ─────────────────────────────────────────────────────────
// Mocks
// ─────────────────────────────────────────────────────────

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(() => null),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));

// The Smart Calculator is a pure AI estimation tool: it must NOT fetch any
// hardcoded material configuration. The legacy screeding_mix_config path
// was removed as a duplicated engine; the authoritative screeding engine
// lives in the Screeding Cost Estimator with its own DB-backed config.
vi.mock("@/components/rewarded/RewardedFeatureGate", () => ({
  RewardedFeatureGate: ({
    children,
    featureName,
    features,
  }: {
    children: (access: { clientHash: string }) => React.ReactNode;
    featureName: string;
    features: string[];
  }) => (
    <div data-testid="reward-gate">
      <span data-testid="feature-name">{featureName}</span>
      <ul data-testid="features-list">
        {features.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {children({ clientHash: "mock-hash" })}
    </div>
  ),
}));

vi.mock("@/components/rewarded/AdvancedCalculator", () => ({
  AdvancedCalculator: ({
    clientHash,
    contextSummary,
  }: {
    clientHash: string;
    contextSummary: string;
  }) => (
    <div data-testid="advanced-calculator" data-hash={clientHash}>
      <span data-testid="context-summary">{contextSummary}</span>
    </div>
  ),
}));
import SmartCalculator from "../SmartCalculator";

/**
 * Behavioural tests (batch 48): a visitor describes a job, presses
 * "Read my project" and the page must show the calculator and the sizes the
 * sentence actually stated, converted to metres by hand-checkable figures,
 * and must never invent a size or a trade it was not given.
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <SmartCalculator />
    </MemoryRouter>,
  );
}

function describeJob(value: string) {
  fireEvent.change(screen.getByLabelText("Describe your project"), {
    target: { value },
  });
  const read = screen.getByRole("button", { name: /read my project/i });
  expect(read).toBeEnabled();
  fireEvent.click(read);
}

function reading() {
  return screen.getByRole("region", { name: /what that reads as/i });
}

describe("Smart Calculator, behaviour", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("reads a metric room as the Paint Calculator with its stated size", () => {
    renderPage();
    describeJob("Paint a 4.5 m by 6 m bedroom, two coats of white emulsion");

    const r = reading();
    expect(within(r).getByText(/Work type: Paint Calculator/)).toBeVisible();
    expect(
      within(r).getByText("Stated area: 4.5 x 6 m (4.5 m x 6 m)."),
    ).toBeVisible();
    expect(
      within(r).getByRole("link", { name: /open paint calculator/i }),
    ).toHaveAttribute("href", "/paint-calculator");
    // Everything needed was said, so nothing is listed as missing.
    expect(within(r).queryByText(/Not stated yet/)).toBeNull();
    // The AI panel sees exactly the figures on screen.
    expect(screen.getByTestId("context-summary").textContent).toContain(
      "Stated area: 4.5 x 6 m (4.5 m x 6 m).",
    );
  });

  it("converts feet to metres: 12 ft x 15 ft = 3.66 m x 4.57 m", () => {
    // 12 × 0.3048 = 3.6576 → 3.66; 15 × 0.3048 = 4.572 → 4.57
    renderPage();
    describeJob("POP ceiling for three rooms, 12 ft by 15 ft each");

    const r = reading();
    expect(
      within(r).getByText("Stated area: 12 x 15 ft (3.66 m x 4.57 m)."),
    ).toBeVisible();
    expect(
      within(r).getByRole("link", { name: /open pop ceiling calculator/i }),
    ).toHaveAttribute("href", "/pop-ceiling-calculator");
  });

  it.each([
    ["Screed a 20 square metres living room", "Stated area: 20 m2."],
    ["Screed a 20m² room at 50 mm", "Stated area: 20 m2."],
    ["Tile a 45 sqm bathroom floor", "Stated area: 45 m2."],
    // 200 × 0.3048² = 18.58 m²
    ["Tile 200 square feet of kitchen floor", "Stated area: 18.58 m2."],
  ])("reads a written floor area: %s", (description, line) => {
    renderPage();
    describeJob(description);

    const r = reading();
    expect(within(r).getByText(line)).toBeVisible();
    expect(within(r).queryByText(/length and width, or a floor area/)).toBeNull();
    // "20 m² room" is one room of 20 m², not two rooms.
    expect(within(r).queryByText(/Rooms stated/)).toBeNull();
  });

  it("does not assume metres when no unit is given", () => {
    renderPage();
    describeJob("Tile a 4 by 5 kitchen floor");

    expect(
      within(reading()).getByText("Stated area: 4 x 5, unit not stated."),
    ).toBeVisible();
  });

  it("counts rooms, doors and windows only when they are stated", () => {
    renderPage();
    describeJob("Paint a 3 bedroom flat with 6 doors and 8 windows");

    const r = reading();
    expect(within(r).getByText("Rooms stated: 3.")).toBeVisible();
    expect(within(r).getByText("Doors stated: 6.")).toBeVisible();
    expect(within(r).getByText("Windows stated: 8.")).toBeVisible();
    expect(
      within(r).getByText(/Not stated yet: length and width, or a floor area/),
    ).toBeVisible();
  });

  it("names no calculator when the work is not stated", () => {
    renderPage();
    describeJob("Something for my 10 m by 12 m compound");

    const r = reading();
    expect(within(r).getByText(/No calculator matched/)).toBeVisible();
    expect(within(r).queryByRole("link", { name: /^open/i })).toBeNull();
    expect(within(r).getByText(/the trade or work type/)).toBeVisible();
  });

  it("keeps a too-short description out of the paid panel, and Start over forgets the draft", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Describe your project"), {
      target: { value: "paint" },
    });
    expect(screen.getByRole("button", { name: /read my project/i })).toBeDisabled();
    expect(screen.getByText(/Add a little more detail/)).toBeVisible();
    expect(screen.queryByTestId("advanced-calculator")).toBeNull();

    fireEvent.change(screen.getByLabelText("Describe your project"), {
      target: { value: "Screed a 20 m2 living room at 50 mm" },
    });
    expect(window.localStorage.getItem("frelux_smart_project_description")).toBe(
      "Screed a 20 m2 living room at 50 mm",
    );
    expect(screen.getByTestId("advanced-calculator")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.getByLabelText("Describe your project")).toHaveValue("");
    expect(window.localStorage.getItem("frelux_smart_project_description")).toBeNull();
    expect(screen.queryByRole("region", { name: /what that reads as/i })).toBeNull();
  });

  it("brings a saved description back after a reload", () => {
    window.localStorage.setItem(
      "frelux_smart_project_description",
      "Tile a 3 m by 4 m bathroom floor",
    );
    renderPage();
    expect(
      within(reading()).getByText("Stated area: 3 x 4 m (3 m x 4 m)."),
    ).toBeVisible();
  });
});
