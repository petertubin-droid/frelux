import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

// Admin > POP Materials, driven as an admin would use it against an
// in-memory pop_materials table. Row-level security refusals are modelled
// the way PostgREST reports them: no error, no rows back.

type Row = Record<string, unknown>;

const state = vi.hoisted(() => ({
  rows: [] as Row[],
  loadError: null as null | { message: string },
  loadThrows: false,
  rlsBlocksWrites: false,
  writeError: null as null | { message: string },
  writes: [] as { op: string; payload?: unknown; id?: unknown }[],
  nextId: 1,
}));

function base(over: Row): Row {
  return {
    market: "NG",
    workflow: "nigeria",
    category: "primary",
    description: null,
    unit: "bag",
    coverage_rate: 10,
    coverage_unit: "m²",
    quantity_basis: "area",
    per_worker_rate: null,
    per_day_rate: null,
    split_unit_price: null,
    package_size: 1,
    package_unit: "bag",
    unit_price: 3500,
    labour_rate_per_sqm: 0,
    is_optional: false,
    currency: "NGN",
    is_active: true,
    sort_order: 1,
    created_at: "",
    updated_at: "",
    ...over,
  };
}

function seed() {
  state.rows = [
    base({ id: "ng-cement", name: "POP Cement" }),
    base({
      id: "ng-mdf",
      name: "MDF platform sheet",
      category: "equipment",
      quantity_basis: "per_worker",
      coverage_rate: 0,
      per_worker_rate: 0.5,
      split_unit_price: 13000,
      unit: "sheet",
      package_unit: "sheet",
      unit_price: 25000,
    }),
    base({
      id: "gh-board",
      market: "GH",
      workflow: "international",
      name: "Gypsum board GH",
      currency: "GHS",
      unit_price: 120,
    }),
    base({
      id: "ke-board",
      market: "KE",
      workflow: "international",
      name: "Gypsum board KE",
      currency: "KES",
      unit_price: 900,
    }),
  ];
}

vi.mock("@/lib/supabase", () => {
  function from(table: string) {
    if (table !== "pop_materials") throw new Error(`unexpected ${table}`);
    let op: "select" | "update" | "insert" | "delete" = "select";
    let payload: Row | null = null;
    let idFilter: unknown;
    const chain: Record<string, unknown> = {};
    const run = () => {
      if (op === "select") {
        if (state.loadThrows) return Promise.reject(new Error("Failed to fetch"));
        if (state.loadError) return Promise.resolve({ data: null, error: state.loadError });
        return Promise.resolve({ data: state.rows.map((r) => ({ ...r })), error: null });
      }
      state.writes.push({ op, payload, id: idFilter });
      if (state.writeError) return Promise.resolve({ data: null, error: state.writeError });
      if (state.rlsBlocksWrites) return Promise.resolve({ data: [], error: null });
      if (op === "insert") {
        const id = `new-${state.nextId++}`;
        state.rows.push({ ...(payload as Row), id });
        return Promise.resolve({ data: [{ id }], error: null });
      }
      const hit = state.rows.find((r) => r.id === idFilter);
      if (!hit) return Promise.resolve({ data: [], error: null });
      if (op === "delete") state.rows = state.rows.filter((r) => r !== hit);
      else Object.assign(hit, payload);
      return Promise.resolve({ data: [{ id: hit.id }], error: null });
    };
    chain.select = vi.fn(() => chain);
    chain.order = vi.fn(() => chain);
    chain.eq = vi.fn((_c: string, v: unknown) => {
      idFilter = v;
      return chain;
    });
    chain.update = vi.fn((p: Row) => {
      op = "update";
      payload = p;
      return chain;
    });
    chain.insert = vi.fn((p: Row) => {
      op = "insert";
      payload = p;
      return chain;
    });
    chain.delete = vi.fn(() => {
      op = "delete";
      return chain;
    });
    chain.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      run().then(res, rej);
    return chain;
  }
  return { supabase: { from } };
});

vi.mock("@/lib/export-utils", () => ({ downloadCsv: vi.fn() }));

beforeEach(() => {
  seed();
  state.loadError = null;
  state.loadThrows = false;
  state.rlsBlocksWrites = false;
  state.writeError = null;
  state.writes = [];
  state.nextId = 1;
  window.confirm = vi.fn(() => true);
});

async function renderPage() {
  const Comp = (await import("@/pages/admin/AdminPopMaterials")).default;
  render(
    <MemoryRouter>
      <Comp />
    </MemoryRouter>,
  );
  await screen.findByRole("combobox", { name: "Market" });
}

const card = (name: string) => screen.getByRole("group", { name });

describe("Admin POP materials", () => {
  it("shows one market at a time, NG first, instead of every market's rows together", async () => {
    const user = userEvent.setup();
    await renderPage();
    const market = screen.getByRole("combobox", { name: "Market" });
    expect(market).toHaveValue("NG");
    expect(within(market).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "NG",
      "GH",
      "KE",
    ]);
    expect(screen.getByText("POP Cement")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "international" }));
    // NG has no international rows; before, GH and KE boards were mixed here.
    expect(screen.queryByText("Gypsum board GH")).not.toBeInTheDocument();
    expect(screen.getByText(/No international materials for NG yet/)).toBeInTheDocument();

    await user.selectOptions(market, "GH");
    expect(screen.getByText("Gypsum board GH")).toBeInTheDocument();
    expect(screen.queryByText("Gypsum board KE")).not.toBeInTheDocument();
  });

  it("adds a new material to the market being viewed, with that market's currency", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "international" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Market" }), "KE");
    await user.click(screen.getByRole("button", { name: /Add Material/ }));
    expect(screen.getByText(/New Material · KE/)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Name/), "Ceiling screws KE");
    const price = screen.getByLabelText(/^Unit Price \(KES\)/);
    await user.clear(price);
    await user.type(price, "450");
    await user.click(screen.getByRole("button", { name: /Save/ }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Saved Ceiling screws KE (KE, international).",
    );
    const insert = state.writes.find((w) => w.op === "insert")!.payload as Row;
    expect(insert).toMatchObject({
      market: "KE",
      workflow: "international",
      currency: "KES",
      unit_price: 450,
      coverage_rate: 1,
    });
    expect(await screen.findByText("Ceiling screws KE")).toBeInTheDocument();
  });

  it("edits a per-worker sheet's boards per worker and half price, which had no boxes", async () => {
    const user = userEvent.setup();
    await renderPage();
    expect(card("MDF platform sheet")).toHaveTextContent("0.5 sheet per worker");
    expect(card("MDF platform sheet")).toHaveTextContent("half");
    await user.click(screen.getByRole("button", { name: "Edit MDF platform sheet" }));

    expect(screen.queryByLabelText(/^Coverage Rate/)).not.toBeInTheDocument();
    const perWorker = screen.getByLabelText(/^Units per worker/);
    expect(perWorker).toHaveValue("0.5");
    const half = screen.getByLabelText(/^Half-unit price \(NGN\)/);
    expect(half).toHaveValue("13000");

    await user.clear(perWorker);
    await user.type(perWorker, "1");
    await user.clear(half);
    await user.type(half, "14000");
    await user.click(screen.getByRole("button", { name: /Save/ }));

    await screen.findByRole("status");
    const upd = state.writes.find((w) => w.op === "update")!;
    expect(upd.id).toBe("ng-mdf");
    expect(upd.payload).toMatchObject({
      per_worker_rate: 1,
      split_unit_price: 14000,
      coverage_rate: 0,
    });
  });

  it("refuses a zero coverage, blank price or fractional sort order instead of quietly changing it", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Edit POP Cement" }));
    const coverage = screen.getByLabelText(/^Coverage Rate/);
    await user.clear(coverage);
    await user.type(coverage, "0");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Coverage rate: enter a number above 0. Nothing was saved.",
    );

    await user.clear(coverage);
    await user.type(coverage, "12");
    const price = screen.getByLabelText(/^Unit Price/);
    await user.clear(price);
    await user.click(screen.getByRole("button", { name: /Save/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Unit price: enter a number.");

    await user.type(price, "3600");
    const sort = screen.getByLabelText(/^Sort Order/);
    await user.clear(sort);
    await user.type(sort, "2.5");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Sort order: enter a whole number.");

    const pack = screen.getByLabelText(/^Package Size/);
    await user.clear(sort);
    await user.type(sort, "3");
    await user.clear(pack);
    await user.type(pack, "0");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Package size: enter a number above 0.");
    expect(state.writes).toHaveLength(0);
  });

  it("says an edit was not saved when row-level security returns no row", async () => {
    state.rlsBlocksWrites = true;
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Edit POP Cement" }));
    await user.click(screen.getByRole("button", { name: /Save/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("POP Cement was not saved.");
    // The editor stays open with the admin's figures.
    expect(screen.getByText(/Edit Material · NG/)).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps the switch where it was when switching a material off fails", async () => {
    const user = userEvent.setup();
    await renderPage();
    const sw = screen.getByRole("switch", { name: "Active: POP Cement" });
    expect(sw).toBeChecked();

    state.rlsBlocksWrites = true;
    await user.click(sw);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "POP Cement is still on: the change was not saved.",
    );
    expect(screen.getByRole("switch", { name: "Active: POP Cement" })).toBeChecked();
    expect(within(card("POP Cement")).getByText("On")).toBeInTheDocument();

    state.rlsBlocksWrites = false;
    await user.click(screen.getByRole("switch", { name: "Active: POP Cement" }));
    await waitFor(() =>
      expect(within(card("POP Cement")).getByText("Off")).toBeInTheDocument(),
    );
    expect(state.rows.find((r) => r.id === "ng-cement")!.is_active).toBe(false);
  });

  it("only removes a deleted card when the database removed the row", async () => {
    const user = userEvent.setup();
    await renderPage();
    state.rlsBlocksWrites = true;
    await user.click(screen.getByRole("button", { name: "Delete POP Cement" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("POP Cement was not deleted.");
    expect(screen.getByText("POP Cement")).toBeInTheDocument();

    state.rlsBlocksWrites = false;
    await user.click(screen.getByRole("button", { name: "Delete POP Cement" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Deleted POP Cement.");
    expect(screen.queryByText("POP Cement")).not.toBeInTheDocument();
  });

  it("does not delete when the admin cancels the confirmation", async () => {
    window.confirm = vi.fn(() => false);
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Delete POP Cement" }));
    expect(window.confirm).toHaveBeenCalledWith("Delete POP Cement?");
    expect(state.writes).toHaveLength(0);
    expect(screen.getByText("POP Cement")).toBeInTheDocument();
  });

  it("shows a failed or thrown load with Try again, which recovers", async () => {
    state.loadThrows = true;
    const Comp = (await import("@/pages/admin/AdminPopMaterials")).default;
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Comp />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load POP materials");
    expect(screen.getByRole("alert")).toHaveTextContent("Failed to fetch");

    state.loadThrows = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("POP Cement")).toBeInTheDocument();
  });

  it("returns to the list the saved row lives in after changing its workflow", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Edit POP Cement" }));
    await user.selectOptions(screen.getByRole("combobox", { name: /^Workflow/ }), "international");
    await user.click(screen.getByRole("button", { name: /Save/ }));
    await screen.findByRole("status");
    expect(screen.getByRole("button", { name: "international" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await screen.findByText("POP Cement")).toBeInTheDocument();
  });
});
