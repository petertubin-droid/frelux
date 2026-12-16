import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BuildToRoofEstimator from "./BuildToRoofEstimator";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({
    user: { id: "test-user" },
    isAdmin: true,
    isPaid: true,
    loading: false,
  })),
}));
vi.mock("@/components/subscription/SubscriptionGate", () => ({
  SubscriptionGate: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/rewards", () => ({ trackBuildToRoofRewards: vi.fn() }));
vi.mock("@/components/ui/Toast", () => ({
  useToast: vi.fn(() => ({ showToast: vi.fn() })),
}));

describe("BuildToRoofEstimator 4-Phase UI", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    window.confirm = vi.fn().mockReturnValue(true);
  });

  it("renders 4 phases in the progress navigation", () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    expect(screen.getByText("Building Footprint & Envelope")).toBeDefined();
    expect(screen.getByText("Assemblies (Modular)")).toBeDefined();
    expect(screen.getByText("Material & Labor Rates")).toBeDefined();
    expect(screen.getByText("Summary BOQ & Export")).toBeDefined();
  });

  it("navigates directly between phases using header tabs", () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    // Initial phase is Phase 1 (Envelope)
    expect(
      screen.getByRole("heading", { name: "Building Dimensions" }),
    ).toBeDefined();

    // Click Assemblies phase
    const assembliesBtn = screen.getByRole("button", { name: /Assemblies/i });
    fireEvent.click(assembliesBtn);

    // Phase 2 should be active with modular toggles
    expect(screen.getByText("Modular Assemblies Configuration")).toBeDefined();
    expect(screen.getByText("Foundation")).toBeDefined();
    expect(screen.getByText("Superstructure Walls")).toBeDefined();
    expect(screen.getByText("Roofing & Trusses")).toBeDefined();

    // Click Rates phase
    const ratesBtn = screen.getByRole("button", {
      name: /Material & Labor Rates/i,
    });
    fireEvent.click(ratesBtn);

    // Phase 3 should show Rate mode
    expect(screen.getByText("Material & Labor Rates Mode")).toBeDefined();
    expect(screen.getByText("Country Standard Rates")).toBeDefined();
    expect(screen.getByText("Custom Contractor Rates")).toBeDefined();

    // Direct jump back to Phase 1
    const envelopeBtn = screen.getByRole("button", { name: /Envelope/i });
    fireEvent.click(envelopeBtn);
    expect(
      screen.getByRole("heading", { name: "Building Dimensions" }),
    ).toBeDefined();
  });

  it("toggles modular assembly stages on and off", () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    // Go to Assemblies phase
    fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));

    // By default 3 of 3 assemblies are active
    expect(screen.getByText("3 of 3 Assemblies Active")).toBeDefined();

    // Toggle Foundation off
    const foundationHeading = screen.getByText("Foundation");
    const foundationCard = foundationHeading.closest("[role='button']");
    expect(foundationCard).not.toBeNull();
    fireEvent.click(foundationCard!);

    // Now 2 of 3 should be active
    expect(screen.getByText("2 of 3 Assemblies Active")).toBeDefined();
    expect(
      screen.getByText(
        "Foundation & Substructure is currently excluded from calculation.",
      ),
    ).toBeDefined();

    // Toggle Walls off
    const wallsHeading = screen.getByText("Superstructure Walls");
    const wallsCard = wallsHeading.closest("[role='button']");
    fireEvent.click(wallsCard!);
    expect(screen.getByText("1 of 3 Assemblies Active")).toBeDefined();
    expect(
      screen.getByText(
        "Superstructure Blockwork & Walls are currently excluded from calculation.",
      ),
    ).toBeDefined();
  });

  it("switches between Country Standard Rates and Custom Contractor Rates", () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    // Go to Rates phase
    fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));

    expect(screen.getByText(/Active: Country Standard Rates/i)).toBeDefined();

    // Click Custom Contractor Rates
    const customRatesBtn = screen.getByText("Custom Contractor Rates");
    fireEvent.click(customRatesBtn);

    expect(screen.getByText(/Active: Custom Contractor Rates/i)).toBeDefined();
  });

  it("generates Summary BOQ calculation and navigates to Phase 4", async () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    // Go to Rates phase and click Generate Summary BOQ
    fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
    const generateBtn = screen.getByRole("button", {
      name: /Generate Summary BOQ/i,
    });
    fireEvent.click(generateBtn);

    // Phase 4 summary BOQ should render
    await waitFor(() => {
      expect(screen.getByText(/total floor area/i)).toBeDefined();
      expect(screen.getByText(/Export quote \(PDF\)/i)).toBeDefined();
    });
  });

  it("labels rebar prices with the market's stock length", () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
    expect(
      screen.getByText(/Rebar prices \(per 12 m stock length\)/i),
    ).toBeTruthy();
    expect(screen.getByLabelText(/12mm rebar per 12 m length/i)).toBeTruthy();
  });

  it("offers a per-metre long span price beside the per-m² one", () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
    const perMetre = screen.getByLabelText(
      /Long span per metre run/i,
    ) as HTMLInputElement;
    expect(perMetre.value).toBe("");
    fireEvent.change(perMetre, { target: { value: "4500" } });
    expect(perMetre.value).toBe("4500");
  });

  it("offers a percentage contractor's fee and skips trades the measured rates already pay", () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
    const feeType = screen.getByLabelText(/Payment type/i) as HTMLSelectElement;
    expect(Array.from(feeType.options).map((o) => o.value)).toContain(
      "percent",
    );
    expect(feeType.value).toBe("percent");
    expect(screen.getAllByText(/already paid by the/i).length).toBeGreaterThan(
      0,
    );
  });

  it("shows the trip order behind a sand load", async () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /Generate Summary BOQ/i }),
    );

    // The row carries the same trip advice the takeoffs print, so a builder
    // reading two calculators never gets two different orders.
    await waitFor(() => {
      const captions = screen
        .getAllByText(/^Buy sand: /)
        .map((el) => el.textContent ?? "");
      expect(captions.length).toBeGreaterThan(0);
      expect(captions[0]).toMatch(/tonne trip|top-up/);
    });
  });

  it("handles Start fresh button with confirmation", () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    const startFreshBtn = screen.getByText("Start fresh");
    fireEvent.click(startFreshBtn);

    expect(window.confirm).toHaveBeenCalled();
  });
  it("selects a website building template and updates building parameters", async () => {
    render(
      <MemoryRouter>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    const templateSelect = screen.getByLabelText(/Website building template/i);
    expect(templateSelect).toBeInTheDocument();

    fireEvent.change(templateSelect, { target: { value: "wa-3br-bungalow" } });

    await waitFor(() => {
      expect(
        screen.getByDisplayValue("3 Bedroom Bungalow"),
      ).toBeInTheDocument();
    });
  });
});

describe("design plan deep link", () => {
  // The link from /design-plans carries ?plan=…&type=… . It shipped dead: the
  // page read window.location once at mount, which a MemoryRouter cannot
  // observe, so nothing caught that a restored draft replaced the plan and the
  // visitor landed on an empty estimator.
  const planQuery = async () => {
    const { findBuildingTypeProgramme } =
      await import("@/lib/measurement/building-type-catalogue");
    const { buildPlanSpecifications } =
      await import("@/lib/plans/plan-presets");
    const type = findBuildingTypeProgramme("2br-bungalow")!;
    const plan = buildPlanSpecifications(type, "NG")[0];
    return { type, plan };
  };

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("loads the plan named in the query instead of a blank estimator", async () => {
    const { type, plan } = await planQuery();
    render(
      <MemoryRouter
        initialEntries={[
          `/build-to-roof-estimator?plan=${plan.id}&type=${type.key}`,
        ]}
      >
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    // The project name is seeded from the plan, so the estimator is no longer
    // "a plain estimator with nothing loaded".
    const nameField = await screen.findByDisplayValue(plan.preset.label);
    expect(nameField).toBeTruthy();
  });

  it("lets the plan outrank a draft left behind by an earlier visit", async () => {
    const { type, plan } = await planQuery();
    // A stale draft with a different project name, exactly what used to win.
    localStorage.setItem(
      // The real key the draft hook uses (frelux_draft_ + form key), so this
      // test cannot pass by simply having no draft to reject.
      "frelux_draft_build_to_roof",
      JSON.stringify({
        savedAt: new Date().toISOString(),
        data: { project_name: "Old draft house", building_length: 99 },
      }),
    );

    render(
      <MemoryRouter
        initialEntries={[
          `/build-to-roof-estimator?plan=${plan.id}&type=${type.key}`,
        ]}
      >
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );

    expect(await screen.findByDisplayValue(plan.preset.label)).toBeTruthy();
    expect(screen.queryByDisplayValue("Old draft house")).toBeNull();
  });

  it("remembers which plan is loaded so a reload does not lose it", async () => {
    const { type, plan } = await planQuery();
    render(
      <MemoryRouter
        initialEntries={[
          `/build-to-roof-estimator?plan=${plan.id}&type=${type.key}`,
        ]}
      >
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );
    await screen.findByDisplayValue(plan.preset.label);
    const stored = localStorage.getItem("frelux.building-plan.v1");
    expect(stored).toContain(plan.id);
    expect(stored).toContain(type.key);
  });

  it("keeps the rooms edited in the plan editor instead of the published plan", async () => {
    const { type, plan } = await planQuery();
    const { editRoom } = await import("@/lib/plans/plan-edit");
    const { planSeed } = await import("@/lib/plans/plan-handoff");
    // The figures the editor's "Open in the estimator" link carries.
    const edited = editRoom(plan, 0, { lengthM: plan.rooms[0].lengthM + 4 });
    const patch = planSeed(edited, "NG");
    const published = planSeed(plan, "NG");
    expect(patch.building_length).not.toBe(published.building_length);
    localStorage.setItem(
      "frelux_draft_build_to_roof",
      JSON.stringify({
        savedAt: new Date().toISOString(),
        data: { project_name: "Old draft house", building_length: 99 },
      }),
    );
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/build-to-roof-estimator",
            search: `?plan=${plan.id}&type=${type.key}`,
            state: { mathematicalElevationPatch: patch },
          },
        ]}
      >
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );
    expect(await screen.findByDisplayValue(plan.preset.label)).toBeTruthy();
    expect(
      (await screen.findAllByDisplayValue(String(patch.building_length)))
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryAllByDisplayValue(String(published.building_length)),
    ).toHaveLength(0);
    expect(screen.queryByDisplayValue("Old draft house")).toBeNull();
  });
});
