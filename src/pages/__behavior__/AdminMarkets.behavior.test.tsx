/**
 * Behaviour of /admin/markets: Market Profiles, Material Rules and
 * Calculator Availability. The data layer is mocked; every assertion is about
 * what the admin sees and what is sent to the database.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";
import type {
  MarketProfile,
  MarketMaterialRule,
  MarketCalculatorConfig,
} from "@/types/international";

const api = vi.hoisted(() => ({
  fetchMarketProfiles: vi.fn(),
  upsertMarketProfile: vi.fn(),
  deleteMarketProfile: vi.fn(),
  fetchMaterialRulesDb: vi.fn(),
  upsertMaterialRule: vi.fn(),
  deleteMaterialRule: vi.fn(),
  fetchCalculatorConfigsDb: vi.fn(),
  toggleCalculatorAvailability: vi.fn(),
}));

vi.mock("@/lib/international", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...api,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

function profile(over: Partial<MarketProfile>): MarketProfile {
  return {
    id: over.country_code ?? "x",
    country_code: "NG",
    country_name: "Nigeria",
    region: "West Africa",
    currency_code: "NGN",
    currency_symbol: "₦",
    currency_name: "Naira",
    default_measurement_system: "metric",
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    status: "active",
    profile_version: "1.0.0",
    sort_order: 1,
    is_visible: true,
    inherits_from: null,
    ...over,
  } as unknown as MarketProfile;
}
const NG = profile({ id: "ng", country_code: "NG" });
const KE = profile({
  id: "ke",
  country_code: "KE",
  country_name: "Kenya",
  region: "East Africa",
  currency_code: "KES",
  currency_symbol: "KSh",
  currency_name: "Shilling",
  sort_order: 2,
});

function rule(over: Partial<MarketMaterialRule>): MarketMaterialRule {
  return {
    id: "r1",
    market_code: "NG",
    calculator_type: "painting",
    rule_key: "paint_coverage_per_coat",
    rule_label: null,
    rule_value: { coverage: 35 },
    rule_version: "1.0.0",
    is_active: true,
    ...over,
  } as unknown as MarketMaterialRule;
}

function cfg(over: Partial<MarketCalculatorConfig>): MarketCalculatorConfig {
  return {
    id: "c1",
    market_code: "NG",
    calculator_type: "painting",
    is_available: true,
    config_version: "1.0.0",
    ...over,
  } as unknown as MarketCalculatorConfig;
}

async function renderPage() {
  const Comp = (await import("@/pages/admin/AdminMarkets")).default;
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Comp />
      </ToastProvider>
    </MemoryRouter>,
  );
}

function card(name: string) {
  return screen.getByRole("heading", { name }).closest(".card") as HTMLElement;
}

const confirmSpy = vi.fn(() => true);

beforeEach(() => {
  vi.clearAllMocks();
  confirmSpy.mockReturnValue(true);
  vi.stubGlobal("confirm", confirmSpy);
  window.confirm = confirmSpy;
  api.fetchMarketProfiles.mockResolvedValue([NG, KE]);
  api.fetchMaterialRulesDb.mockResolvedValue([]);
  api.fetchCalculatorConfigsDb.mockResolvedValue([]);
  api.upsertMarketProfile.mockResolvedValue(NG);
  api.upsertMaterialRule.mockResolvedValue(rule({}));
  api.deleteMarketProfile.mockResolvedValue(undefined);
  api.deleteMaterialRule.mockResolvedValue(undefined);
  api.toggleCalculatorAvailability.mockResolvedValue(undefined);
});
afterEach(() => confirmSpy.mockReset());

// ------------------------------------------------------------------
describe("Market Profiles", () => {
  it("a failed read shows an error with Try again, not '0 market profiles'", async () => {
    api.fetchMarketProfiles
      .mockRejectedValueOnce(new Error("permission denied")) // selector
      .mockRejectedValueOnce(new Error("permission denied")); // tab
    await renderPage();
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((a) => /permission denied/.test(a.textContent ?? ""))).toBe(true);
    expect(screen.queryByText("0 market profiles")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("2 market profiles")).toBeInTheDocument();
    expect(card("Kenya")).toHaveTextContent("Currency: KES (KSh)");
  });

  it("Nigeria cannot be deleted; deleting Kenya asks first and refreshes", async () => {
    api.fetchMarketProfiles.mockResolvedValueOnce([NG, KE]).mockResolvedValueOnce([NG, KE]).mockResolvedValue([NG]);
    await renderPage();
    await screen.findByText("2 market profiles");
    expect(within(card("Nigeria")).queryByRole("button", { name: /Delete/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Delete Kenya" }));
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining("Delete Kenya?"));
    await waitFor(() => expect(api.deleteMarketProfile).toHaveBeenCalledWith("KE"));
    expect(await screen.findByText("1 market profiles")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("cancelling the confirm deletes nothing", async () => {
    confirmSpy.mockReturnValue(false);
    await renderPage();
    await screen.findByText("2 market profiles");
    fireEvent.click(screen.getByRole("button", { name: "Delete Kenya" }));
    expect(api.deleteMarketProfile).not.toHaveBeenCalled();
  });

  it("a delete that throws shows the reason and keeps the market", async () => {
    api.deleteMarketProfile.mockRejectedValue(new Error("violates foreign key"));
    await renderPage();
    await screen.findByText("2 market profiles");
    fireEvent.click(screen.getByRole("button", { name: "Delete Kenya" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not delete Kenya: violates foreign key",
    );
    expect(card("Kenya")).toBeInTheDocument();
  });

  it("a delete refused by row-level security (no error, row still there) is reported", async () => {
    await renderPage();
    await screen.findByText("2 market profiles");
    fireEvent.click(screen.getByRole("button", { name: "Delete Kenya" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kenya was not deleted",
    );
  });

  async function openNew() {
    await renderPage();
    await screen.findByText("2 market profiles");
    fireEvent.click(screen.getByRole("button", { name: /Add Market/ }));
    return screen.getByRole("dialog");
  }
  const type = (dlg: HTMLElement, label: string, v: string) =>
    fireEvent.change(within(dlg).getByLabelText(label), { target: { value: v } });

  it("a known country code fills its currency and region from the catalog", async () => {
    const dlg = await openNew();
    type(dlg, "Country Code (ISO)", "ke");
    expect(within(dlg).getByLabelText("Country Code (ISO)")).toHaveValue("KE");
    expect(within(dlg).getByLabelText("Currency Code")).toHaveValue("KES");
    expect(within(dlg).getByLabelText("Country Name")).not.toHaveValue("");
  });

  it.each([
    ["Country Code (ISO)", "K", "Country code must be a 2-letter ISO code"],
    ["Country Code (ISO)", "K3", "Country code must be a 2-letter ISO code"],
    ["Currency Code", "KS", "Currency code must be a 3-letter ISO code"],
    ["Sort Order", "abc", "Sort order must be a whole number"],
    ["Sort Order", "2.5", "Sort order must be a whole number"],
    ["Inherits From (country code)", "KEN", "Inherits from must be a 2-letter"],
    ["Inherits From (country code)", "ke", "cannot inherit from itself"],
    ["Country Name", "   ", "Country name is required"],
  ])("rejects %s = %j without saving", async (label, value, msg) => {
    const dlg = await openNew();
    type(dlg, "Country Code (ISO)", "KE");
    type(dlg, label, value);
    fireEvent.click(within(dlg).getByRole("button", { name: /Save/ }));
    expect(await within(dlg).findByRole("alert")).toHaveTextContent(msg);
    expect(api.upsertMarketProfile).not.toHaveBeenCalled();
  });

  it("the sort order field keeps what was typed instead of showing NaN", async () => {
    const dlg = await openNew();
    type(dlg, "Sort Order", "abc");
    expect(within(dlg).getByLabelText("Sort Order")).toHaveValue("abc");
  });

  it("a valid new market saves trimmed values, a numeric sort order and null parent", async () => {
    const dlg = await openNew();
    type(dlg, "Country Code (ISO)", "KE");
    type(dlg, "Country Name", "  Kenya  ");
    type(dlg, "Sort Order", "7");
    fireEvent.click(within(dlg).getByRole("button", { name: /Save/ }));
    await waitFor(() => expect(api.upsertMarketProfile).toHaveBeenCalledTimes(1));
    const sent = api.upsertMarketProfile.mock.calls[0][0];
    expect(sent).toMatchObject({
      country_code: "KE",
      country_name: "Kenya",
      currency_code: "KES",
      sort_order: 7,
      inherits_from: null,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("a failed save keeps the dialog open with the reason", async () => {
    api.upsertMarketProfile.mockRejectedValue(new Error("duplicate key"));
    const dlg = await openNew();
    type(dlg, "Country Code (ISO)", "KE");
    fireEvent.click(within(dlg).getByRole("button", { name: /Save/ }));
    expect(await within(dlg).findByRole("alert")).toHaveTextContent("duplicate key");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("editing locks the country code and sends the profile's existing values", async () => {
    await renderPage();
    await screen.findByText("2 market profiles");
    fireEvent.click(within(card("Kenya")).getByRole("button", { name: /Edit/ }));
    const dlg = screen.getByRole("dialog");
    expect(within(dlg).getByRole("heading")).toHaveTextContent("Edit Kenya");
    expect(within(dlg).getByLabelText("Country Code (ISO)")).toBeDisabled();
    fireEvent.click(within(dlg).getByRole("button", { name: /Save/ }));
    await waitFor(() => expect(api.upsertMarketProfile).toHaveBeenCalled());
    expect(api.upsertMarketProfile.mock.calls[0][0]).toMatchObject({
      country_code: "KE",
      currency_code: "KES",
      sort_order: 2,
    });
  });
});

// ------------------------------------------------------------------
describe("Material Rules", () => {
  async function openRules() {
    await renderPage();
    await screen.findByLabelText("Selected market");
    fireEvent.click(screen.getByRole("button", { name: /Material Rules/ }));
  }

  it("a failed read shows an error, not 'No material rules configured'", async () => {
    api.fetchMaterialRulesDb.mockRejectedValueOnce(new Error("timeout"));
    await openRules();
    expect(await screen.findByRole("alert")).toHaveTextContent("timeout");
    expect(screen.queryByText(/No material rules configured/)).toBeNull();
    api.fetchMaterialRulesDb.mockResolvedValue([rule({})]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("1 material rules for NG")).toBeInTheDocument();
  });

  it("switching market never shows the previous market's slow answer", async () => {
    let releaseNg!: (v: MarketMaterialRule[]) => void;
    api.fetchMaterialRulesDb.mockImplementation((code: string) =>
      code === "NG"
        ? new Promise((r) => (releaseNg = r))
        : Promise.resolve([rule({ id: "k1", market_code: "KE", rule_key: "kenya_rule" })]),
    );
    await openRules();
    fireEvent.change(screen.getByLabelText("Selected market"), { target: { value: "KE" } });
    expect(await screen.findByText("kenya_rule")).toBeInTheDocument();
    await act(async () => releaseNg([rule({ rule_key: "nigeria_rule" })]));
    expect(screen.queryByText("nigeria_rule")).toBeNull();
    expect(screen.getByText("1 material rules for KE")).toBeInTheDocument();
  });

  it("delete asks first, and a refused delete is reported", async () => {
    api.fetchMaterialRulesDb.mockResolvedValue([rule({})]);
    await openRules();
    await screen.findByText("1 material rules for NG");
    confirmSpy.mockReturnValueOnce(false);
    const del = screen.getByRole("button", { name: "Delete material rule paint_coverage_per_coat" });
    fireEvent.click(del);
    expect(api.deleteMaterialRule).not.toHaveBeenCalled();

    fireEvent.click(del);
    await waitFor(() => expect(api.deleteMaterialRule).toHaveBeenCalledWith("r1"));
    expect(await screen.findByRole("alert")).toHaveTextContent("was not deleted");
  });

  it("a delete that throws shows the reason", async () => {
    api.fetchMaterialRulesDb.mockResolvedValue([rule({})]);
    api.deleteMaterialRule.mockRejectedValue(new Error("boom"));
    await openRules();
    await screen.findByText("1 material rules for NG");
    fireEvent.click(screen.getByRole("button", { name: /Delete material rule/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      'Could not delete rule "paint_coverage_per_coat": boom',
    );
  });

  async function openNewRule() {
    await openRules();
    await screen.findByText("0 material rules for NG");
    fireEvent.click(screen.getByRole("button", { name: /Add Rule/ }));
    return screen.getByRole("dialog");
  }

  it.each([
    ["", "{}", "Rule key is required"],
    ["Paint Coverage", "{}", "Rule key must be lower-case"],
    ["coverage", "{bad", "Rule value must be valid JSON"],
    ["coverage", "null", "must be a JSON object"],
    ["coverage", "[1,2]", "must be a JSON object"],
    ["coverage", "35", "must be a JSON object"],
  ])("rejects key %j with value %j", async (key, value, msg) => {
    const dlg = await openNewRule();
    fireEvent.change(within(dlg).getByLabelText("Rule Key"), { target: { value: key } });
    fireEvent.change(within(dlg).getByLabelText("Rule Value (JSON)"), { target: { value } });
    fireEvent.click(within(dlg).getByRole("button", { name: /Save/ }));
    expect(await within(dlg).findByRole("alert")).toHaveTextContent(msg);
    expect(api.upsertMaterialRule).not.toHaveBeenCalled();
  });

  it("a valid rule is saved for the selected market with parsed JSON", async () => {
    const dlg = await openNewRule();
    fireEvent.change(within(dlg).getByLabelText("Rule Key"), { target: { value: " coverage " } });
    fireEvent.change(within(dlg).getByLabelText("Rule Value (JSON)"), {
      target: { value: '{"coverage": 35}' },
    });
    fireEvent.click(within(dlg).getByRole("button", { name: /Save/ }));
    await waitFor(() => expect(api.upsertMaterialRule).toHaveBeenCalled());
    expect(api.upsertMaterialRule.mock.calls[0][0]).toMatchObject({
      market_code: "NG",
      rule_key: "coverage",
      rule_value: { coverage: 35 },
      rule_label: null,
      is_active: true,
    });
  });
});

// ------------------------------------------------------------------
describe("Calculator Availability", () => {
  async function openCalcs() {
    await renderPage();
    await screen.findByLabelText("Selected market");
    fireEvent.click(screen.getByRole("button", { name: /Calculator Availability/ }));
  }
  const sw = (name: string) => screen.findByRole("switch", { name });

  it("a failed read shows an error instead of every calculator switched off", async () => {
    api.fetchCalculatorConfigsDb.mockRejectedValueOnce(new Error("offline"));
    await openCalcs();
    expect(await screen.findByRole("alert")).toHaveTextContent("offline");
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
  });

  it("Nigeria defaults to on, and a saved 'off' row shows as off", async () => {
    api.fetchCalculatorConfigsDb.mockResolvedValue([
      cfg({ calculator_type: "painting", is_available: false }),
    ]);
    await openCalcs();
    expect(await sw("Painting available in NG")).toHaveAttribute("aria-checked", "false");
    expect(await sw("Screeding available in NG")).toHaveAttribute("aria-checked", "true");
  });

  it("switching Nigeria's calculator off sends off and the switch follows the saved row", async () => {
    api.fetchCalculatorConfigsDb
      .mockResolvedValueOnce([])
      .mockResolvedValue([cfg({ calculator_type: "painting", is_available: false })]);
    await openCalcs();
    fireEvent.click(await sw("Painting available in NG"));
    await waitFor(() =>
      expect(api.toggleCalculatorAvailability).toHaveBeenCalledWith("NG", "painting", false),
    );
    await waitFor(async () =>
      expect(await sw("Painting available in NG")).toHaveAttribute("aria-checked", "false"),
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("other markets default to off and turning one on is sent for that market", async () => {
    api.fetchCalculatorConfigsDb.mockImplementation(async (code: string) =>
      api.toggleCalculatorAvailability.mock.calls.length
        ? [cfg({ market_code: code, calculator_type: "tile", is_available: true })]
        : [],
    );
    await openCalcs();
    fireEvent.change(screen.getByLabelText("Selected market"), { target: { value: "KE" } });
    const tile = await sw("Tiling available in KE");
    expect(tile).toHaveAttribute("aria-checked", "false");
    fireEvent.click(tile);
    await waitFor(() =>
      expect(api.toggleCalculatorAvailability).toHaveBeenCalledWith("KE", "tile", true),
    );
    await waitFor(async () =>
      expect(await sw("Tiling available in KE")).toHaveAttribute("aria-checked", "true"),
    );
  });

  it("a toggle that throws shows the reason; one silently refused is reported", async () => {
    api.toggleCalculatorAvailability.mockRejectedValueOnce(new Error("denied"));
    await openCalcs();
    fireEvent.click(await sw("Painting available in NG"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not disable Painting: denied",
    );

    // Second try "succeeds" but the stored row never changes (RLS).
    fireEvent.click(await sw("Painting available in NG"));
    await waitFor(() => expect(api.toggleCalculatorAvailability).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/Painting was not changed/)).toBeInTheDocument();
  });

  it("switches are disabled while a change is being saved (no double toggles)", async () => {
    let release!: () => void;
    api.toggleCalculatorAvailability.mockImplementation(
      () => new Promise<void>((r) => (release = r)),
    );
    await openCalcs();
    const painting = await sw("Painting available in NG");
    fireEvent.click(painting);
    await waitFor(() => expect(painting).toBeDisabled());
    fireEvent.click(painting);
    expect(api.toggleCalculatorAvailability).toHaveBeenCalledTimes(1);
    await act(async () => release());
  });
});

describe("Market selector", () => {
  it("says so when the market list cannot be loaded", async () => {
    api.fetchMarketProfiles.mockRejectedValueOnce(new Error("x"));
    await renderPage();
    expect(await screen.findByText(/Could not load the market list/)).toBeInTheDocument();
  });
});
