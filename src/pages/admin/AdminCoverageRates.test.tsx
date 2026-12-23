/**
 * The coverage screen. An administrator changes a rate here and the calculator
 * obeys it, so what these tests protect is that the screen writes to the tables
 * the calculators read, that it refuses a rate that is not a spread rate, and
 * that it never silently rounds a typo into a quote.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { fromMock, updates } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  updates: [] as Array<{ table: string; payload: Record<string, unknown> }>,
}));

vi.mock("@/lib/supabase", () => ({ supabase: { from: fromMock } }));

function chain(result: { data?: unknown; error?: unknown }) {
  const node: Record<string, unknown> = {};
  const passthrough = ["select", "eq", "order", "limit", "update", "insert", "delete"];
  for (const method of passthrough) {
    node[method] = vi.fn((payload?: Record<string, unknown>) => {
      if (method === "update" || method === "insert") {
        updates.push({ table: String(node.__table), payload: payload ?? {} });
      }
      return node;
    });
  }
  node.maybeSingle = vi.fn(async () => result);
  node.single = vi.fn(async () => result);
  node.then = (resolve: (value: unknown) => unknown) =>
    Promise.resolve(result).then(resolve);
  return node;
}

function supabaseFor(overrides: Record<string, unknown> = {}) {
  fromMock.mockImplementation((table: string) => {
    const data: Record<string, unknown> = {
      paint_types: [
        {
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
        },
        {
          id: "pt-2",
          name: "Gloss",
          description: null,
          coverage_rate: 0,
          coverage_unit: "m2_per_liter",
          container_sizes: [4],
          is_active: true,
          sort_order: 2,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      estimation_products: [{ id: "prod-1", name: "Berger Luxol" }],
      estimation_product_quality: [
        {
          id: "q-1",
          product_id: "prod-1",
          name: "Premium",
          slug: "premium",
          description: null,
          coverage: 11,
          coverage_unit: "m2_per_liter",
          ceiling_coverage: null,
          ceiling_coverage_unit: null,
        },
      ],
      estimation_calc_rules: null,
      ...overrides,
    };
    const node = chain({ data: data[table] ?? [], error: null });
    (node as Record<string, unknown>).__table = table;
    return node;
  });
}

async function renderPage() {
  const Page = (await import("@/pages/admin/AdminCoverageRates")).default;
  return render(<Page />);
}

beforeEach(() => {
  vi.clearAllMocks();
  updates.length = 0;
  supabaseFor();
});

describe("the coverage screen", () => {
  it("lists paint types with the rate each one carries, and says when none is set", async () => {
    await renderPage();
    await screen.findByText("Emulsion");
    expect(screen.getByText("10 m²/L")).toBeInTheDocument();
    expect(screen.getByText("No rate set")).toBeInTheDocument();
  });

  it("lists product qualities, because a quality rate overrides the paint type", async () => {
    await renderPage();
    await screen.findByText("Berger Luxol");
    expect(screen.getByText("Premium")).toBeInTheDocument();
    const input = screen.getByLabelText(
      /Coverage for Berger Luxol Premium in square metres per litre per coat/i,
    ) as HTMLInputElement;
    expect(input.value).toBe("11");
  });

  it("saves an edited paint type rate to paint_types", async () => {
    const user = userEvent.setup();
    await renderPage();
    const input = (await screen.findByLabelText(
      /Coverage for Gloss in square metres per litre per coat/i,
    )) as HTMLInputElement;
    await user.clear(input);
    await user.type(input, "12.5");
    const row = input.closest("tr") as HTMLElement;
    await user.click(within(row).getByRole("button", { name: /^Save$/i }));
    await waitFor(() => expect(updates.length).toBeGreaterThan(0));
    expect(updates[0].table).toBe("paint_types");
    expect(updates[0].payload).toEqual({
      coverage_rate: 12.5,
      coverage_unit: "m2_per_liter",
    });
  });

  it("saves a quality rate with the unit the engine reads", async () => {
    const user = userEvent.setup();
    await renderPage();
    const input = (await screen.findByLabelText(
      /Coverage for Berger Luxol Premium/i,
    )) as HTMLInputElement;
    await user.clear(input);
    await user.type(input, "13");
    const row = input.closest("tr") as HTMLElement;
    await user.click(within(row).getByRole("button", { name: /^Save$/i }));
    await waitFor(() => expect(updates.length).toBeGreaterThan(0));
    expect(updates[0].table).toBe("estimation_product_quality");
    expect(updates[0].payload).toEqual({
      coverage: 13,
      coverage_unit: "m2_per_liter",
    });
  });

  it("refuses a rate that cannot be a spread rate, and writes nothing", async () => {
    const user = userEvent.setup();
    await renderPage();
    const input = (await screen.findByLabelText(
      /Coverage for Gloss in square metres per litre per coat/i,
    )) as HTMLInputElement;
    await user.clear(input);
    await user.type(input, "108");
    const row = input.closest("tr") as HTMLElement;
    await user.click(within(row).getByRole("button", { name: /^Save$/i }));
    const alert = await within(row).findByRole("alert");
    expect(alert.textContent).toMatch(/decimal point/i);
    expect(updates).toHaveLength(0);
  });

  it("creates the fallback rule when the administrator sets one for the first time", async () => {
    const user = userEvent.setup();
    await renderPage();
    const input = await screen.findByLabelText(
      /Coverage \(m² per litre per coat\)/i,
    );
    await user.type(input, "9");
    await user.click(screen.getByRole("button", { name: /Save fallback/i }));
    await waitFor(() => expect(updates.length).toBeGreaterThan(0));
    expect(updates[0].table).toBe("estimation_calc_rules");
    expect(updates[0].payload).toMatchObject({
      rule_key: "paint_coverage_rate",
      calculator_type: "paint",
      rule_value: { value: 9, unit: "m2_per_liter" },
      is_active: true,
    });
  });

  it("tells the administrator plainly that nothing is configured when no fallback exists", async () => {
    await renderPage();
    expect(
      await screen.findByText(/Paint coverage is not configured yet/i),
    ).toBeInTheDocument();
  });
});
