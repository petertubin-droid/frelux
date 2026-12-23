import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

// Admin > Construction Engines > Engine Configuration, driven end-to-end across
// all tabs against mocked engine-integration queries.

const state = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  fetchMaterialProfiles: vi.fn(),
  upsertMaterialProfile: vi.fn(),
  deleteMaterialProfile: vi.fn(),
  approveMaterialProfile: vi.fn(),
  toggleMaterialProfileActive: vi.fn(),
  fetchRoofMaterials: vi.fn(),
  fetchRoofSections: vi.fn(),
  fetchWasteConfigs: vi.fn(),
  fetchAiVerifications: vi.fn(),
  updateAiVerificationState: vi.fn(),
  fetchRuleMetadata: vi.fn(),
  deleteRuleMetadata: vi.fn(),
  verifyRuleMetadata: vi.fn(),
  fetchEngineSettings: vi.fn(),
  updateEngineSetting: vi.fn(),
  fetchMarketActivationStatus: vi.fn(),
  toggleMarketActivation: vi.fn(),
}));

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (key: string) => key }),
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: { id: "admin-42" }, loading: false }),
}));
vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ error: state.toastError, success: state.toastSuccess }),
}));
vi.mock("@/lib/engine-integration", () => ({
  fetchMaterialProfiles: () => state.fetchMaterialProfiles(),
  upsertMaterialProfile: (p: unknown) => state.upsertMaterialProfile(p),
  deleteMaterialProfile: (id: string) => state.deleteMaterialProfile(id),
  approveMaterialProfile: (id: string, by: string) =>
    state.approveMaterialProfile(id, by),
  toggleMaterialProfileActive: (id: string, active: boolean) =>
    state.toggleMaterialProfileActive(id, active),
  fetchRoofMaterials: () => state.fetchRoofMaterials(),
  fetchRoofSections: () => state.fetchRoofSections(),
  fetchWasteConfigs: () => state.fetchWasteConfigs(),
  fetchAiVerifications: (f?: string) => state.fetchAiVerifications(f),
  updateAiVerificationState: (id: string, next: string, by: string) =>
    state.updateAiVerificationState(id, next, by),
  fetchRuleMetadata: () => state.fetchRuleMetadata(),
  deleteRuleMetadata: (id: string) => state.deleteRuleMetadata(id),
  verifyRuleMetadata: (id: string, by: string) =>
    state.verifyRuleMetadata(id, by),
  fetchEngineSettings: () => state.fetchEngineSettings(),
  updateEngineSetting: (key: string, value: unknown) =>
    state.updateEngineSetting(key, value),
  fetchMarketActivationStatus: () => state.fetchMarketActivationStatus(),
  toggleMarketActivation: (code: string, status: string) =>
    state.toggleMarketActivation(code, status),
}));
vi.mock("@/components/admin/AdminEngineMatrix", () => ({
  AdminEngineMatrix: () => <div>Engine Matrix Panel</div>,
}));
vi.mock("@/components/admin/AdminCapabilityAvailability", () => ({
  AdminCapabilityAvailability: () => <div>Capability Availability Panel</div>,
}));
vi.mock("@/components/admin/AdminEngineReconciliation", () => ({
  AdminEngineReconciliation: () => <div>Reconciliation Panel</div>,
}));

import AdminEngineConfig from "@/pages/admin/AdminEngineConfig";

function makeMaterial(over: Record<string, unknown> = {}) {
  return {
    id: "m-1",
    material_key: "dulux_emulsion",
    product_name: "Dulux Emulsion",
    brand: "Dulux",
    category: "paint",
    coverage_type: "area",
    coverage_value: 12,
    coverage_unit: "m2",
    coverage_coats: 2,
    package_size: 20,
    package_unit: "litres",
    quantity_unit: "buckets",
    default_waste_percent: 10,
    market_code: "NG",
    is_approved: false,
    is_active: true,
    notes: null,
    ...over,
  };
}

function openPage() {
  return render(
    <MemoryRouter>
      <AdminEngineConfig />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  state.fetchMaterialProfiles.mockResolvedValue([makeMaterial()]);
  state.upsertMaterialProfile.mockResolvedValue(makeMaterial());
  state.deleteMaterialProfile.mockResolvedValue(undefined);
  state.approveMaterialProfile.mockResolvedValue(undefined);
  state.toggleMaterialProfileActive.mockResolvedValue(undefined);
  state.fetchRoofMaterials.mockResolvedValue([]);
  state.fetchRoofSections.mockResolvedValue([]);
  state.fetchWasteConfigs.mockResolvedValue([]);
  state.fetchAiVerifications.mockResolvedValue([]);
  state.updateAiVerificationState.mockResolvedValue(undefined);
  state.fetchRuleMetadata.mockResolvedValue([]);
  state.deleteRuleMetadata.mockResolvedValue(undefined);
  state.verifyRuleMetadata.mockResolvedValue(undefined);
  state.fetchEngineSettings.mockResolvedValue([]);
  state.updateEngineSetting.mockResolvedValue(undefined);
  state.fetchMarketActivationStatus.mockResolvedValue([]);
  state.toggleMarketActivation.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Admin engine configuration", () => {
  it("switches tabs with aria-pressed state and renders embedded panels", async () => {
    const user = userEvent.setup();
    openPage();

    expect(
      await screen.findByRole("heading", { name: "Engine Configuration" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Material Profiles/i }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: /Engine Matrix \(54\)/i }));
    expect(await screen.findByText("Engine Matrix Panel")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Engine Matrix \(54\)/i }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: /Availability/i }));
    expect(
      await screen.findByText("Capability Availability Panel"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Reconciliation/i }));
    expect(await screen.findByText("Reconciliation Panel")).toBeInTheDocument();
  });

  it("loads material profiles, shows an honest retry banner on failure, and supports approve/toggle/delete with error reporting", async () => {
    const user = userEvent.setup();
    state.fetchMaterialProfiles
      .mockRejectedValueOnce(new Error("DB timeout"))
      .mockResolvedValueOnce([makeMaterial()]);

    openPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("DB timeout");
    expect(
      screen.queryByText("No material profiles yet"),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Dulux Emulsion")).toBeInTheDocument();

    // Approve passes admin user id.
    await user.click(screen.getByTitle("Approve"));
    await waitFor(() =>
      expect(state.approveMaterialProfile).toHaveBeenCalledWith("m-1", "admin-42"),
    );

    // Toggle reports failure honestly.
    state.toggleMaterialProfileActive.mockRejectedValueOnce(
      new Error("RLS denied toggle"),
    );
    await user.click(screen.getByTitle("Deactivate"));
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("RLS denied toggle"),
    );

    // Delete respects confirm cancel and confirm OK.
    const confirmSpy = vi.fn().mockReturnValueOnce(false);
    vi.stubGlobal("confirm", confirmSpy);
    await user.click(screen.getByTitle("Delete"));
    expect(state.deleteMaterialProfile).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    await user.click(screen.getByTitle("Delete"));
    await waitFor(() =>
      expect(state.deleteMaterialProfile).toHaveBeenCalledWith("m-1"),
    );
  });

  it("validates material profile inputs and resets the form when switching between edited rows", async () => {
    const user = userEvent.setup();
    state.fetchMaterialProfiles.mockResolvedValue([
      makeMaterial({ id: "m-1", material_key: "mat_one", product_name: "First Paint" }),
      makeMaterial({ id: "m-2", material_key: "mat_two", product_name: "Second Paint" }),
    ]);
    openPage();
    await screen.findByText("First Paint");

    // Add form rejects empty key/name and invalid numbers.
    await user.click(screen.getByRole("button", { name: /Add Profile/i }));
    await user.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Material Key and Product Name are required.",
    );
    expect(state.upsertMaterialProfile).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Material Key"), " new_primer ");
    await user.type(screen.getByLabelText("Product Name"), " New Primer ");
    await user.clear(screen.getByLabelText("Coverage Value"));
    await user.type(screen.getByLabelText("Coverage Value"), "0");
    await user.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Coverage Value must be greater than 0.",
    );

    await user.clear(screen.getByLabelText("Coverage Value"));
    await user.type(screen.getByLabelText("Coverage Value"), "14");
    await user.clear(screen.getByLabelText("Waste %"));
    await user.type(screen.getByLabelText("Waste %"), "120");
    await user.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Waste % must be between 0 and 100.",
    );

    await user.clear(screen.getByLabelText("Waste %"));
    await user.type(screen.getByLabelText("Waste %"), "8");
    await user.clear(screen.getByLabelText("Market"));
    await user.type(screen.getByLabelText("Market"), " ng ");
    await user.click(screen.getByRole("button", { name: /^Save$/i }));
    await waitFor(() =>
      expect(state.upsertMaterialProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          material_key: "new_primer",
          product_name: "New Primer",
          market_code: "NG",
          coverage_value: 14,
          default_waste_percent: 8,
        }),
      ),
    );

    // Switching directly from Edit row 1 to Edit row 2 loads row 2's values and id.
    const row1 = (await screen.findByText("First Paint")).closest("tr") as HTMLElement;
    const row2 = screen.getByText("Second Paint").closest("tr") as HTMLElement;
    await user.click(within(row1).getByTitle("Edit"));
    expect(screen.getByLabelText("Product Name")).toHaveValue("First Paint");
    await user.click(within(row2).getByTitle("Edit"));
    expect(screen.getByLabelText("Product Name")).toHaveValue("Second Paint");
    await user.click(screen.getByRole("button", { name: /^Save$/i }));
    await waitFor(() =>
      expect(state.upsertMaterialProfile).toHaveBeenLastCalledWith(
        expect.objectContaining({
          id: "m-2",
          material_key: "mat_two",
          product_name: "Second Paint",
        }),
      ),
    );
  });

  it("displays roof materials and sections, and shows retry banner when roof loading fails", async () => {
    const user = userEvent.setup();
    state.fetchRoofMaterials.mockRejectedValueOnce(new Error("Roof read failed"));
    state.fetchRoofSections.mockResolvedValue([
      {
        id: "rs-1",
        section_name: "Main Gable",
        roof_type: "gable",
        is_flat: false,
        pitch_value: 4,
        pitch_ratio_run: 12,
        pitch_type: "ratio",
        default_length: 12,
        default_width: 8,
        default_overhang: 0.6,
        area_factor: 1.054,
      },
    ]);

    openPage();
    await user.click(screen.getByRole("button", { name: /Roof Specs/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Roof read failed");
    expect(
      screen.queryByText("No roof materials configured"),
    ).not.toBeInTheDocument();

    state.fetchRoofMaterials.mockResolvedValueOnce([
      {
        id: "rm-1",
        material_name: "Longspan Aluminium",
        brand: "Tower",
        category: "sheet",
        coverage_value: 1,
        coverage_unit: "m2",
        package_size: 10,
        package_unit: "sheets",
        default_waste_percent: 5,
        is_approved: true,
      },
    ]);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Longspan Aluminium")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Sections & Pitch/i }));
    expect(await screen.findByText("Main Gable")).toBeInTheDocument();
    expect(screen.getByText("4:12 (ratio)")).toBeInTheDocument();
    expect(screen.getByText("12 × 8")).toBeInTheDocument();
  });

  it("displays waste hierarchy rules and surfaces load errors honestly", async () => {
    const user = userEvent.setup();
    state.fetchWasteConfigs
      .mockRejectedValueOnce(new Error("Waste read failed"))
      .mockResolvedValueOnce([
        {
          id: "w-1",
          scope_level: "country",
          country_code: "NG",
          market_code: null,
          material_category: "paint",
          waste_percent: 12,
          is_override: true,
          source: "field_study",
          description: "Rough sandcrete allowance",
        },
      ]);

    openPage();
    await user.click(screen.getByRole("button", { name: /Waste Rules/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Waste read failed");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Rough sandcrete allowance")).toBeInTheDocument();
    expect(screen.getByText("12%")).toBeInTheDocument();
  });

  it("shows 0% AI confidence, drops stale filter responses, and notifies on failed state updates", async () => {
    const user = userEvent.setup();
    let releaseFirst!: (v: unknown) => void;
    state.fetchAiVerifications.mockImplementation((filter?: string) => {
      if (!filter) {
        return new Promise((resolve) => {
          releaseFirst = resolve;
        });
      }
      return Promise.resolve([
        {
          id: "ai-2",
          measurement_type: "roof_area",
          state: "flagged",
          ai_confidence: 0,
          ai_flags: ["blurry_photo"],
          reviewed_at: null,
          created_at: "2026-12-01T10:00:00Z",
        },
      ]);
    });

    openPage();
    await user.click(screen.getByRole("button", { name: /AI Verification/i }));
    // Initial request is pending — release it after filtering to verify stale responses are ignored.
    releaseFirst([
      {
        id: "ai-1",
        measurement_type: "STALE_WALL",
        state: "pending_review",
        ai_confidence: 88,
        ai_flags: [],
        reviewed_at: null,
        created_at: "2026-11-01T10:00:00Z",
      },
    ]);
    await screen.findByText("STALE_WALL");

    await user.selectOptions(
      screen.getByLabelText("Filter AI verification state"),
      "flagged",
    );
    expect(await screen.findByText("roof_area")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.getByText("blurry_photo")).toBeInTheDocument();

    state.updateAiVerificationState.mockRejectedValueOnce(
      new Error("Transition rejected"),
    );
    await user.click(screen.getByTitle("Verify"));
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("Transition rejected"),
    );
  });

  it("verifies and deletes rule metadata with confirmation and surfaces errors", async () => {
    const user = userEvent.setup();
    state.fetchRuleMetadata.mockResolvedValue([
      {
        id: "r-1",
        rule_id: "PAINT-001",
        rule_name: "Emulsion base coat",
        rule_version: "1.2",
        source_type: "standard",
        source_name: "NIS 268",
        reference_doc: "Spec Book",
        reference_page: "14",
        is_verified: false,
      },
    ]);
    openPage();
    await user.click(screen.getByRole("button", { name: /Rule Metadata/i }));
    expect(await screen.findByText("PAINT-001")).toBeInTheDocument();
    expect(screen.getByText("Spec Book p.14")).toBeInTheDocument();

    await user.click(screen.getByTitle("Verify"));
    await waitFor(() =>
      expect(state.verifyRuleMetadata).toHaveBeenCalledWith("r-1", "admin-42"),
    );

    const confirmSpy = vi.fn().mockReturnValueOnce(true);
    vi.stubGlobal("confirm", confirmSpy);
    state.deleteRuleMetadata.mockRejectedValueOnce(new Error("Rule in use"));
    await user.click(screen.getByTitle("Delete"));
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("Rule in use"),
    );
  });

  it("exits edit mode on Save or Cancel in Engine Settings and shows empty/error states", async () => {
    const user = userEvent.setup();
    state.fetchEngineSettings.mockResolvedValue([
      {
        id: "s-1",
        setting_key: "waste_factor_pct",
        setting_value: 5,
        setting_type: "number",
        category: "waste",
        is_editable: true,
        description: null,
      },
    ]);
    openPage();
    await user.click(screen.getByRole("button", { name: /Engine Settings/i }));
    await screen.findByText("waste_factor_pct");

    // Cancel exits edit mode without saving.
    await user.click(screen.getByLabelText("Edit waste_factor_pct"));
    expect(screen.getByLabelText("Value for waste_factor_pct")).toHaveValue("5");
    await user.click(screen.getByLabelText("Cancel waste_factor_pct"));
    expect(
      screen.queryByLabelText("Value for waste_factor_pct"),
    ).not.toBeInTheDocument();
    expect(state.updateEngineSetting).not.toHaveBeenCalled();

    // Save exits edit mode cleanly (no stuck empty input box).
    await user.click(screen.getByLabelText("Edit waste_factor_pct"));
    const input = screen.getByLabelText("Value for waste_factor_pct");
    await user.clear(input);
    await user.type(input, "7.5");
    await user.click(screen.getByLabelText("Save waste_factor_pct"));
    await waitFor(() =>
      expect(state.updateEngineSetting).toHaveBeenCalledWith("waste_factor_pct", 7.5),
    );
    await waitFor(() =>
      expect(
        screen.queryByLabelText("Value for waste_factor_pct"),
      ).not.toBeInTheDocument(),
    );

    // Load failure shows error banner instead of empty state.
    state.fetchEngineSettings.mockRejectedValueOnce(new Error("Settings offline"));
    await user.click(screen.getByRole("button", { name: /Waste Rules/i }));
    await user.click(screen.getByRole("button", { name: /Engine Settings/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Settings offline");

    // Empty table shows explicit empty message.
    state.fetchEngineSettings.mockResolvedValueOnce([]);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("No engine settings configured"),
    ).toBeInTheDocument();
  });

  it("protects Nigeria as default market, confirms international activation, and reports toggle errors", async () => {
    const user = userEvent.setup();
    state.fetchMarketActivationStatus.mockResolvedValue([
      { country_code: "NG", country_name: "Nigeria", status: "active" },
      { country_code: "GH", country_name: "Ghana", status: "coming_soon" },
    ]);
    openPage();
    await user.click(screen.getByRole("button", { name: /Market Activation/i }));
    expect(await screen.findByText("Nigeria")).toBeInTheDocument();
    expect(screen.getByText("Default market")).toBeInTheDocument();

    const confirmSpy = vi.fn().mockReturnValueOnce(false);
    vi.stubGlobal("confirm", confirmSpy);
    const ghRow = screen.getByText("Ghana").closest("tr") as HTMLElement;
    await user.click(within(ghRow).getByRole("button", { name: /Activate/i }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(state.toggleMarketActivation).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    state.toggleMarketActivation.mockRejectedValueOnce(
      new Error("Approval checklist incomplete"),
    );
    await user.click(within(ghRow).getByRole("button", { name: /Activate/i }));
    await waitFor(() =>
      expect(state.toggleMarketActivation).toHaveBeenCalledWith("GH", "active"),
    );
    await waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith(
        "Approval checklist incomplete",
      ),
    );
  });
});
