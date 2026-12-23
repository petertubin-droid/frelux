/**
 * Admin → Coverage rates (`/admin/coverage-rates`), as an administrator uses it.
 *
 * Every box on the screen is m² per litre per coat. These tests protect what
 * happens around that: rates saved in other units, refused and thrown writes,
 * a double click, a fallback that may be left blank, and a failed load.
 *
 * Hand-worked: 38 m² per US gallon = 38 / 3.785411784 = 10.04 m²/L;
 * 200 m² per 20-L bucket = 10 m²/L.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

type Result = { data?: unknown; error?: { message: string } | null };

const { fromMock, writes, state } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  writes: [] as Array<{
    table: string;
    kind: string;
    payload: Record<string, unknown>;
  }>,
  state: {
    tables: {} as Record<string, unknown>,
    writeResult: {} as Record<string, () => Promise<Result>>,
    throwOnLoad: false,
  },
}));

vi.mock("@/lib/supabase", () => ({ supabase: { from: fromMock } }));

function node(table: string) {
  let writing: string | null = null;
  const n: Record<string, unknown> = {};
  const finish = (): Promise<Result> => {
    if (state.throwOnLoad && !writing)
      return Promise.reject(new Error("Failed to fetch"));
    if (writing && state.writeResult[table]) return state.writeResult[table]();
    if (writing) return Promise.resolve({ data: [{ id: "row" }], error: null });
    return Promise.resolve({ data: state.tables[table] ?? [], error: null });
  };
  for (const m of ["select", "eq", "order"]) n[m] = vi.fn(() => n);
  for (const m of ["update", "insert"]) {
    n[m] = vi.fn((payload: Record<string, unknown>) => {
      writing = m;
      writes.push({ table, kind: m, payload });
      return n;
    });
  }
  n.maybeSingle = vi.fn(finish);
  n.single = vi.fn(async () => {
    const r = await finish();
    return Array.isArray(r.data) ? { ...r, data: r.data[0] ?? null } : r;
  });
  n.then = (ok: (v: Result) => unknown, bad?: (e: unknown) => unknown) =>
    finish().then(ok, bad);
  return n;
}

const paintType = (over: Record<string, unknown>) => ({
  id: "pt-1",
  name: "Emulsion",
  description: null,
  coverage_rate: 10,
  coverage_unit: "m2_per_liter",
  container_sizes: [20],
  is_active: true,
  sort_order: 1,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
  ...over,
});

const quality = (over: Record<string, unknown>) => ({
  id: "q-1",
  product_id: "prod-1",
  name: "Premium",
  slug: "premium",
  description: null,
  coverage: 11,
  coverage_unit: "m2_per_liter",
  ceiling_coverage: null,
  ceiling_coverage_unit: null,
  ...over,
});

const activeRule = {
  id: "rule-1",
  rule_key: "paint_coverage_rate",
  calculator_type: "paint",
  rule_value: { value: 9.5, unit: "m2_per_liter" },
  is_active: true,
  rule_status: "active",
};

beforeEach(() => {
  vi.clearAllMocks();
  writes.length = 0;
  state.writeResult = {};
  state.throwOnLoad = false;
  state.tables = {
    paint_types: [paintType({})],
    estimation_products: [{ id: "prod-1", name: "Berger Luxol" }],
    estimation_product_quality: [quality({})],
    estimation_calc_rules: null,
  };
  fromMock.mockImplementation((table: string) => node(table));
});

async function renderPage() {
  const Page = (await import("@/pages/admin/AdminCoverageRates")).default;
  return render(<Page />);
}

const rowOf = (el: HTMLElement) => el.closest("tr") as HTMLElement;

describe("Coverage rates, rates saved in another unit", () => {
  it("shows a gallon rate as saved and offers it in m²/L, and saving stores m²/L", async () => {
    state.tables.estimation_product_quality = [
      quality({ coverage: 38, coverage_unit: "m2_per_gallon" }),
    ];
    const user = userEvent.setup();
    await renderPage();
    const input = (await screen.findByLabelText(
      /Coverage for Berger Luxol Premium/i,
    )) as HTMLInputElement;
    // Before: the box showed 38 beside "m² per litre per coat".
    expect(input.value).toBe("10.04");
    const row = rowOf(input);
    expect(
      within(row).getByText(/Saved as 38 m² per US gallon \(10\.04 m²\/L\)/),
    ).toBeInTheDocument();
    await user.click(within(row).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].payload).toEqual({
      coverage: 10.04,
      coverage_unit: "m2_per_liter",
    });
    expect(
      await within(row).findByRole("button", { name: "Saved" }),
    ).toBeInTheDocument();
    expect(within(row).queryByText(/Saved as 38/)).not.toBeInTheDocument();
  });

  it("a paint type stored per bucket is saved with the litre unit, so 10 never means 10 m² per bucket", async () => {
    state.tables.paint_types = [
      paintType({ coverage_rate: 200, coverage_unit: "m2_per_bucket" }),
    ];
    const user = userEvent.setup();
    await renderPage();
    const input = (await screen.findByLabelText(
      /Coverage for Emulsion/i,
    )) as HTMLInputElement;
    expect(input.value).toBe("10");
    const row = rowOf(input);
    expect(within(row).getByText("200 m² per 20-L bucket")).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "11");
    await user.click(within(row).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({
      table: "paint_types",
      payload: { coverage_rate: 11, coverage_unit: "m2_per_liter" },
    });
    expect(await within(row).findByText("11 m²/L")).toBeInTheDocument();
  });
});

describe("Coverage rates, writes that do not land", () => {
  it("says not saved when the database changes no row (row-level security)", async () => {
    state.writeResult.paint_types = async () => ({ data: [], error: null });
    const user = userEvent.setup();
    await renderPage();
    const input = await screen.findByLabelText(/Coverage for Emulsion/i);
    const row = rowOf(input);
    await user.clear(input);
    await user.type(input, "12");
    await user.click(within(row).getByRole("button", { name: "Save" }));
    expect(await within(row).findByRole("alert")).toHaveTextContent(
      /Not saved: no row was changed/,
    );
    expect(
      within(row).queryByRole("button", { name: "Saved" }),
    ).not.toBeInTheDocument();
    // The table still shows the rate that is really stored.
    expect(within(row).getByText("10 m²/L")).toBeInTheDocument();
  });

  it("a thrown write is reported and the row can be saved again", async () => {
    let calls = 0;
    state.writeResult.estimation_product_quality = async () => {
      calls += 1;
      if (calls === 1) throw new Error("Failed to fetch");
      return { data: [{ id: "q-1" }], error: null };
    };
    const user = userEvent.setup();
    await renderPage();
    const input = await screen.findByLabelText(
      /Coverage for Berger Luxol Premium/i,
    );
    const row = rowOf(input);
    await user.click(within(row).getByRole("button", { name: "Save" }));
    expect(await within(row).findByRole("alert")).toHaveTextContent(
      "Failed to fetch",
    );
    const button = within(row).getByRole("button", { name: "Save" });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(
      await within(row).findByRole("button", { name: "Saved" }),
    ).toBeInTheDocument();
  });

  it("a double click writes once", async () => {
    let release: () => void = () => {};
    state.writeResult.paint_types = () =>
      new Promise((resolve) => {
        release = () => resolve({ data: [{ id: "pt-1" }], error: null });
      });
    const user = userEvent.setup();
    await renderPage();
    const input = await screen.findByLabelText(/Coverage for Emulsion/i);
    const row = rowOf(input);
    const button = within(row).getByRole("button", { name: "Save" });
    await user.dblClick(button);
    expect(within(row).getByRole("button", { name: "Saving…" })).toBeDisabled();
    release();
    expect(
      await within(row).findByRole("button", { name: "Saved" }),
    ).toBeInTheDocument();
    expect(writes).toHaveLength(1);
  });
});

describe("Coverage rates, the fallback", () => {
  it("the line under the fallback reports the saved rate, not what is being typed", async () => {
    state.tables.estimation_calc_rules = activeRule;
    const user = userEvent.setup();
    await renderPage();
    expect(
      await screen.findByText("Set as the paint coverage fallback: 9.5 m²/L."),
    ).toBeInTheDocument();
    const box = screen.getByLabelText(/Coverage \(m² per litre per coat\)/);
    await user.clear(box);
    await user.type(box, "4");
    // Before: the line read "…: 4 m²/L." although 9.5 was still in force.
    expect(
      screen.getByText("Set as the paint coverage fallback: 9.5 m²/L."),
    ).toBeInTheDocument();
  });

  it("a blank fallback switches the rule off, as the help text promises", async () => {
    state.tables.estimation_calc_rules = activeRule;
    state.writeResult.estimation_calc_rules = async () => ({
      data: [{ ...activeRule, is_active: false, rule_status: "inactive" }],
      error: null,
    });
    const user = userEvent.setup();
    await renderPage();
    const box = await screen.findByLabelText(
      /Coverage \(m² per litre per coat\)/,
    );
    await user.clear(box);
    await user.click(screen.getByRole("button", { name: "Save fallback" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({
      table: "estimation_calc_rules",
      kind: "update",
      payload: { is_active: false, rule_status: "inactive" },
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    expect(
      screen.getByText(/Paint coverage is not configured yet/),
    ).toBeInTheDocument();
  });

  it("a switched-off fallback loads as blank, not as a rate in force", async () => {
    state.tables.estimation_calc_rules = { ...activeRule, is_active: false };
    await renderPage();
    const box = (await screen.findByLabelText(
      /Coverage \(m² per litre per coat\)/,
    )) as HTMLInputElement;
    expect(box.value).toBe("");
    expect(
      screen.getByText(/Paint coverage is not configured yet/),
    ).toBeInTheDocument();
  });
});

describe("Coverage rates, loading", () => {
  it("a thrown read shows an error with Try again instead of loading for ever", async () => {
    state.throwOnLoad = true;
    const user = userEvent.setup();
    await renderPage();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Coverage rates could not be loaded: Failed to fetch",
    );
    expect(
      screen.queryByText("Loading coverage rates…"),
    ).not.toBeInTheDocument();
    state.throwOnLoad = false;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Emulsion")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
