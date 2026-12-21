/**
 * Admin Macro Tracker (/admin/macro-tracker): the admin keeps each market's
 * commodity indicators and elasticity rules, which adjust estimate prices, and
 * tries a price shock in the sandbox. Figures typed must be saved as typed,
 * a market's data must stay under that market, baseline fixtures (which live in
 * code) must not pretend to be edited or deleted, and the sandbox must use the
 * market's own rules. Hand-worked: steel at 1,000 with a +6% shock and a 1.0x
 * rule becomes 1,060; with a 0.5x rule it becomes 1,030.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MacroElasticityRule, MacroIndicator } from "@/types/hybrid-pricing";

const m = vi.hoisted(() => ({
  indicators: vi.fn(),
  rules: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  upsert: vi.fn(),
  removeRule: vi.fn(),
  prices: [] as { price: number; ref_id: string }[],
  materials: [] as { id: string; name: string; category: string }[],
}));

vi.mock("@/lib/international/macro-tracker", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("@/lib/international/macro-tracker");
  return {
    ...actual,
    fetchMarketMacroIndicators: (mkt: string) => m.indicators(mkt),
    fetchMarketElasticityRules: (mkt: string, o: unknown) => m.rules(mkt, o),
    createMacroIndicator: (p: unknown) => m.create(p),
    updateMacroIndicator: (id: string, p: unknown) => m.update(id, p),
    deleteMacroIndicator: (id: string) => m.remove(id),
    upsertElasticityRule: (p: unknown) => m.upsert(p),
    deleteElasticityRule: (id: string) => m.removeRule(id),
  };
});
vi.mock("@/lib/supabase", () => {
  const chain = (rows: () => unknown[]) => {
    const c: Record<string, unknown> = {};
    for (const k of ["select", "eq", "order", "limit", "in"]) c[k] = () => c;
    c.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows(), error: null }).then(ok);
    return c;
  };
  return {
    supabase: {
      from: (t: string) => chain(() => (t === "estimation_prices" ? m.prices : m.materials)),
    },
  };
});

import { ToastProvider } from "@/components/ui/Toast";
import AdminMacroTracker from "@/pages/admin/AdminMacroTracker";

const UUID = "11111111-1111-4111-8111-111111111111";
const ind = (extra: Partial<MacroIndicator> = {}): MacroIndicator => ({
  id: UUID,
  market_code: "KE",
  country_name: "Kenya",
  currency: "KES",
  indicator_type: "steel",
  headline_name: "Mombasa steel desk",
  current_index_value: 106,
  baseline_index_value: 100,
  pct_change_30d: 6,
  pct_change_90d: 7,
  pct_change_yoy: 9,
  source_name: "KNBS",
  published_at: "2026-12-01T00:00:00Z",
  last_synced_at: "2026-12-01T00:00:00Z",
  ...extra,
});
const rule = (extra: Partial<MacroElasticityRule> = {}): MacroElasticityRule => ({
  id: "22222222-2222-4222-8222-222222222222",
  market_code: "KE",
  material_category: "steel",
  commodity_trigger: "steel",
  elasticity_multiplier: 0.5,
  activation_threshold_pct: 3,
  ceiling_adjustment_pct: 30,
  is_active: true,
  ...extra,
});

function openPage() {
  render(
    <ToastProvider>
      <AdminMacroTracker />
    </ToastProvider>,
  );
}
const field = (label: RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: RegExp, value: string) => fireEvent.change(field(label), { target: { value } });
// jsdom misreads step="0.01" (5 % 0.01 is not 0 in floating point) and blocks
// a click on Save, which real browsers accept; submit the form directly.
const save = (name: string) =>
  fireEvent.submit(screen.getByRole("button", { name }).closest("form")!);
const chip = (code: string) => screen.getByText(code, { selector: "span" }).closest("button")!;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("confirm", vi.fn(() => true));
  m.indicators.mockResolvedValue([ind()]);
  m.rules.mockResolvedValue([rule()]);
  m.create.mockResolvedValue({ data: ind(), error: null });
  m.update.mockResolvedValue({ data: ind(), error: null });
  m.remove.mockResolvedValue({ ok: true, error: null });
  m.upsert.mockImplementation(async (p: object) => ({ data: { id: "33333333-3333-4333-8333-333333333333", ...p }, error: null }));
  m.removeRule.mockResolvedValue({ ok: true, error: null });
  m.prices = [{ price: 1000, ref_id: "mat-1" }];
  m.materials = [{ id: "mat-1", name: "Y12 rebar", category: "steel" }];
});

describe("Admin macro tracker: market data", () => {
  it("shows the market's indicators and rules, including disabled rules", async () => {
    m.rules.mockResolvedValue([rule(), rule({ id: "44444444-4444-4444-8444-444444444444", material_category: "timber", commodity_trigger: "timber", is_active: false })]);
    openPage();
    expect(await screen.findByText("Mombasa steel desk")).toBeInTheDocument();
    expect(screen.getAllByText("0.5x").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Disabled" })).toBeInTheDocument();
    expect(m.rules).toHaveBeenCalledWith("KE", { includeInactive: true });
  });

  it("never shows the previous market's data after a quick switch", async () => {
    let finishKenya!: (v: MacroIndicator[]) => void;
    m.indicators.mockImplementation((mkt: string) =>
      mkt === "KE" ? new Promise((r) => (finishKenya = r)) : Promise.resolve([ind({ market_code: "NG", headline_name: "Lagos cement desk" })]),
    );
    openPage();
    fireEvent.click(chip("NG"));
    expect(await screen.findByText("Lagos cement desk")).toBeInTheDocument();
    await act(async () => finishKenya([ind()]));
    expect(screen.getByText("Lagos cement desk")).toBeInTheDocument();
    expect(screen.queryByText("Mombasa steel desk")).not.toBeInTheDocument();
  });
});

describe("Admin macro tracker: indicators", () => {
  it("adds an indicator with the figures typed, including a 0% shift", async () => {
    openPage();
    await screen.findByText("Mombasa steel desk");
    fireEvent.click(screen.getByRole("button", { name: /add indicator/i }));
    type(/Headline Name/, "Nairobi cement index");
    type(/Current Value/, "112.5");
    type(/Baseline Value/, "100");
    type(/30d Shift/, "0");
    type(/90d Shift/, "-2.5");
    type(/YoY Shift/, "11");
    type(/Source Agency/, "  Central Bank of Kenya ");
    save("Save Indicator");
    await waitFor(() => expect(m.create).toHaveBeenCalled());
    expect(m.create.mock.calls[0][0]).toMatchObject({
      market_code: "KE",
      country_name: "Kenya",
      currency: "KES",
      headline_name: "Nairobi cement index",
      current_index_value: 112.5,
      baseline_index_value: 100,
      pct_change_30d: 0,
      pct_change_90d: -2.5,
      pct_change_yoy: 11,
      source_name: "Central Bank of Kenya",
    });
    expect(await screen.findByText("Macro indicator created successfully")).toBeInTheDocument();
    expect(m.indicators).toHaveBeenCalledTimes(2);
  });

  it("refuses a zero index value instead of saving 100", async () => {
    openPage();
    await screen.findByText("Mombasa steel desk");
    fireEvent.click(screen.getByRole("button", { name: /add indicator/i }));
    type(/Headline Name/, "X");
    type(/Source Agency/, "Y");
    type(/Current Value/, "0");
    save("Save Indicator");
    expect(await screen.findByText("Current Value: enter a value above 0.")).toBeInTheDocument();
    expect(m.create).not.toHaveBeenCalled();
  });

  it("requires a headline and a source", async () => {
    openPage();
    await screen.findByText("Mombasa steel desk");
    fireEvent.click(screen.getByRole("button", { name: /add indicator/i }));
    save("Save Indicator");
    expect(await screen.findByText("Headline and source name are required")).toBeInTheDocument();
    expect(m.create).not.toHaveBeenCalled();
  });

  it("updates a saved indicator in place", async () => {
    openPage();
    await screen.findByText("Mombasa steel desk");
    fireEvent.click(screen.getByTitle("Edit Indicator"));
    type(/30d Shift/, "8");
    save("Save Indicator");
    await waitFor(() => expect(m.update).toHaveBeenCalledWith(UUID, expect.objectContaining({ pct_change_30d: 8 })));
    expect(m.create).not.toHaveBeenCalled();
  });

  it("deletes a saved indicator only after confirming", async () => {
    openPage();
    await screen.findByText("Mombasa steel desk");
    (window.confirm as ReturnType<typeof vi.fn>).mockReturnValueOnce(false);
    fireEvent.click(screen.getByTitle("Delete Indicator"));
    expect(m.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTitle("Delete Indicator"));
    await waitFor(() => expect(m.remove).toHaveBeenCalledWith(UUID));
    expect(await screen.findByText("Indicator removed")).toBeInTheDocument();
    expect(screen.queryByText("Mombasa steel desk")).not.toBeInTheDocument();
  });

  it("saves an edited baseline fixture as a new indicator and offers no delete", async () => {
    m.indicators.mockResolvedValue([]); // no database rows: Kenya shows code fixtures
    openPage();
    expect(await screen.findByText(/Reference Baseline Fixtures/)).toBeInTheDocument();
    expect(screen.queryByTitle("Delete Indicator")).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByTitle("Edit Indicator")[0]);
    type(/Source Agency/, "KNBS December bulletin");
    save("Save Indicator");
    await waitFor(() => expect(m.create).toHaveBeenCalledWith(expect.objectContaining({ source_name: "KNBS December bulletin", market_code: "KE" })));
    expect(m.update).not.toHaveBeenCalled();
  });
});

describe("Admin macro tracker: elasticity rules", () => {
  it("keeps a typed 0x multiplier and 0% gate rather than 1.0x and 3%", async () => {
    openPage();
    await screen.findByTitle("Edit Rule");
    fireEvent.click(screen.getByRole("button", { name: /add rule/i }));
    type(/Material Category/, " Paint ");
    type(/Elasticity Multiplier/, "0");
    type(/Activation Threshold/, "0");
    type(/Ceiling Cap/, "12");
    save("Save Rule");
    await waitFor(() => expect(m.upsert).toHaveBeenCalled());
    expect(m.upsert.mock.calls[0][0]).toMatchObject({
      market_code: "KE",
      material_category: "paint",
      elasticity_multiplier: 0,
      activation_threshold_pct: 0,
      ceiling_adjustment_pct: 12,
    });
    expect(m.upsert.mock.calls[0][0]).not.toHaveProperty("id");
  });

  it("refuses a negative or non-numeric rule figure", async () => {
    openPage();
    await screen.findByTitle("Edit Rule");
    fireEvent.click(screen.getByRole("button", { name: /add rule/i }));
    type(/Material Category/, "paint");
    type(/Elasticity Multiplier/, "-1");
    save("Save Rule");
    expect(await screen.findByText("Elasticity Multiplier: cannot be below 0.")).toBeInTheDocument();
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("edits an all-markets rule without moving it to the current market", async () => {
    m.rules.mockResolvedValue([rule({ market_code: "*" })]);
    openPage();
    await screen.findByTitle("Edit Rule");
    fireEvent.click(screen.getByTitle("Edit Rule"));
    type(/Elasticity Multiplier/, "0.8");
    save("Save Rule");
    await waitFor(() => expect(m.upsert).toHaveBeenCalled());
    expect(m.upsert.mock.calls[0][0]).toMatchObject({ id: rule().id, market_code: "*", elasticity_multiplier: 0.8 });
  });

  it("switches a disabled rule back on", async () => {
    m.rules.mockResolvedValue([rule({ is_active: false })]);
    openPage();
    fireEvent.click(await screen.findByRole("button", { name: "Disabled" }));
    await waitFor(() => expect(m.upsert).toHaveBeenCalledWith(expect.objectContaining({ id: rule().id, is_active: true })));
    expect(await screen.findByRole("button", { name: "Active" })).toBeInTheDocument();
    expect(screen.getByText("Rule activated")).toBeInTheDocument();
  });

  it("saves a built-in baseline rule as a new row and offers no delete", async () => {
    const actual = await vi.importActual<typeof import("@/lib/international/macro-tracker")>("@/lib/international/macro-tracker");
    m.rules.mockResolvedValue(actual.DEFAULT_ELASTICITY_RULES);
    openPage();
    await screen.findAllByTitle("Edit Rule");
    expect(screen.queryByTitle("Delete Rule")).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Active" })[0]);
    await waitFor(() => expect(m.upsert).toHaveBeenCalled());
    const sent = m.upsert.mock.calls[0][0];
    expect(sent).not.toHaveProperty("id");
    expect(sent).toMatchObject({ market_code: "*", material_category: "steel", is_active: false });
  });
});

describe("Admin macro tracker: sandbox", () => {
  it("applies this market's own rule to its price-book materials", async () => {
    openPage();
    await screen.findByText("Y12 rebar");
    // 1,000 × (1 + 6% × 0.5) = 1,030
    expect(screen.getByText("1030 KES")).toBeInTheDocument();
    expect(screen.getByText("+3%")).toBeInTheDocument();
  });

  it("leaves prices alone when the market's only rule is disabled", async () => {
    m.rules.mockResolvedValue([rule({ is_active: false })]);
    openPage();
    await screen.findByText("Y12 rebar");
    // No active rule is left for this market, so nothing adjusts the price.
    expect(screen.getByText("1000 KES")).toBeInTheDocument();
    expect(screen.getByText("0% (Gate active)")).toBeInTheDocument();
  });

  it("recalculates when the shock is changed", async () => {
    openPage();
    await screen.findByText("1030 KES");
    fireEvent.change(screen.getByLabelText("Spike Percentage"), { target: { value: "2" } });
    // 2% is under the 3% gate: unchanged.
    expect(await screen.findByText("1000 KES")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Spike Percentage"), { target: { value: "20" } });
    expect(await screen.findByText("1100 KES")).toBeInTheDocument();
    expect(within(document.body).getByText("+10%")).toBeInTheDocument();
  });
});
