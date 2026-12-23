/**
 * Admin → Screeding materials (`/admin/screeding-materials`).
 *
 * The table holds one active Putty and one White Cement + Paint row per
 * market (NG, US, JP, FR, …). The page used to load every active row and
 * keep whichever came last, so "Putty" silently meant some other market's
 * row. These tests pin the market the admin is editing, the row each save
 * reaches, and that bad numbers are refused instead of clamped.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

type Result = { data?: unknown; error?: { message: string } | null };

const { state, saves } = vi.hoisted(() => ({
  state: {
    load: (): Promise<Result> => Promise.resolve({ data: [], error: null }),
    save: (payload: Record<string, unknown>, id: string): Promise<Result> =>
      Promise.resolve({ data: [{ id, ...payload }], error: null }),
  },
  saves: [] as Array<{ id: string; payload: Record<string, unknown> }>,
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => state.load() }),
      update: (payload: Record<string, unknown>) => ({
        eq: (_col: string, id: string) => ({
          select: () => {
            saves.push({ id, payload });
            return state.save(payload, id);
          },
        }),
      }),
    }),
  },
}));

function row(over: Record<string, unknown>) {
  return {
    id: "ng-putty",
    market: "NG",
    system_type: "putty",
    display_name: "Putty",
    description: null,
    coverage_area_m2: 12,
    coverage_unit: "m²",
    default_coats: 2,
    waste_percentage: 5,
    currency: "NGN",
    currency_symbol: "₦",
    putty_name: "Putty",
    putty_quantity: 2,
    putty_unit: "bucket",
    putty_price_per_unit: 12000,
    paint_name: null,
    paint_quantity: null,
    paint_unit: null,
    paint_price_per_unit: null,
    cement_name: null,
    cement_quantity: null,
    cement_unit: null,
    cement_price_per_unit: null,
    rounding_rule: "ceil",
    is_active: true,
    sort_order: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

const NG_MIX = row({
  id: "ng-mix",
  system_type: "white_cement_paint",
  display_name: "White Cement + Screeding Paint",
  coverage_area_m2: 20,
  putty_name: null,
  putty_quantity: null,
  putty_unit: null,
  putty_price_per_unit: null,
  paint_name: "Screeding Paint",
  paint_quantity: 2,
  paint_unit: "bucket",
  paint_price_per_unit: 25000,
  cement_name: "White Cement",
  cement_quantity: 1,
  cement_unit: "bag",
  cement_price_per_unit: 7500,
  extra_enabled: false,
  extra_name: "Bond",
  extra_quantity: 1,
  extra_unit: "bucket",
  extra_price_per_unit: null,
  sort_order: 1,
});

// Sorted after NG, so the old page showed this row under "Putty".
const US_PUTTY = row({
  id: "us-putty",
  market: "US",
  display_name: "Joint Compound Skim Coat",
  coverage_area_m2: 46,
  currency: "USD",
  currency_symbol: "$",
  putty_name: "Sheetrock All-Purpose Joint Compound",
  putty_quantity: 1,
  putty_unit: "pail",
  putty_price_per_unit: null,
  sort_order: 2,
});

function loadRows(rows: unknown[]) {
  state.load = () =>
    Promise.resolve({
      data: rows.map((r) => ({ ...(r as object) })),
      error: null,
    });
}

async function renderPage() {
  const Page = (await import("@/pages/admin/AdminScreedingMaterials")).default;
  render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: /Putty Material Configuration/ });
}

/** The visible system panel; the other tab's panel stays mounted but hidden. */
const panel = () => screen.getByRole("region", { name: /settings$/ });
const field = (label: RegExp) =>
  within(panel()).getByLabelText(label) as HTMLInputElement;
const ALL = [row({}), NG_MIX, US_PUTTY];
const saved = (payload: Record<string, unknown>, id: string): Promise<Result> =>
  Promise.resolve({
    data: [{ ...(ALL.find((r) => r.id === id) ?? row({ id })), ...payload }],
    error: null,
  });

beforeEach(() => {
  saves.length = 0;
  loadRows(ALL);
  state.save = saved;
});

describe("AdminScreedingMaterials — market and row being edited", () => {
  it("opens on the Nigerian row, not whichever market sorted last", async () => {
    await renderPage();
    expect(screen.getByLabelText("Market")).toHaveValue("NG");
    expect(
      screen.getByRole("heading", {
        name: /Putty Material Configuration · NG/,
      }),
    ).toBeInTheDocument();
    expect(field(/^Coverage area/)).toHaveValue(12);
    expect(screen.queryByDisplayValue("Joint Compound Skim Coat")).toBeNull();
  });

  it("switching market edits and saves that market's row only", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.selectOptions(screen.getByLabelText("Market"), "US");

    expect(
      screen.getByDisplayValue("Joint Compound Skim Coat"),
    ).toBeInTheDocument();
    expect(field(/^Coverage area/)).toHaveValue(46);
    // No stored price: the box is blank (price book), not a fake 0.
    expect(field(/^Price per unit/)).toHaveValue("");
    // US has no White Cement + Paint system: say so for US, don't show NG's.
    expect(
      screen.getByText(
        /No White Cement \+ Screeding Paint configuration exists for US/,
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    await screen.findByText(
      "Joint Compound Skim Coat (US) configuration saved.",
    );
    expect(saves).toHaveLength(1);
    expect(saves[0].id).toBe("us-putty");
    // A blank price stays blank so the US price book keeps supplying it.
    expect(saves[0].payload.putty_price_per_unit).toBeNull();
    expect(saves[0].payload.currency).toBe("USD");
  });

  it("keeps a switched-off system reachable so it can be switched back on", async () => {
    const user = userEvent.setup();
    loadRows([row({ is_active: false }), NG_MIX]);
    await renderPage();

    const active = screen.getAllByRole("switch", { name: "Active" })[0];
    expect(active).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByText(/While inactive, visitors in NG get no Putty option/),
    ).toBeInTheDocument();
    await user.click(active);
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    await screen.findByText("Putty (NG) configuration saved.");
    expect(saves[0]).toMatchObject({
      id: "ng-putty",
      payload: { is_active: true },
    });
  });

  it("keeps unsaved edits when switching between system tabs", async () => {
    const user = userEvent.setup();
    await renderPage();
    const area = field(/^Coverage area/);
    await user.clear(area);
    await user.type(area, "15");
    await user.click(
      screen.getByRole("button", { name: /White Cement \+ Paint/ }),
    );
    await user.click(
      screen.getByRole("button", { name: /^Putty( · unsaved)?$/ }),
    );
    expect(field(/^Coverage area/)).toHaveValue(15);
  });
});

describe("AdminScreedingMaterials — refusing numbers the calculator would misuse", () => {
  it("refuses a 0 m² coverage area instead of saving 0.01 m² (a 1,200× quote)", async () => {
    const user = userEvent.setup();
    await renderPage();
    const area = field(/^Coverage area/);
    await user.clear(area);
    await user.type(area, "0");
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    expect(
      screen.getByText(/Coverage area must be a number above 0 m²/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Nothing was saved\. Fix 1 field/),
    ).toBeInTheDocument();
    expect(saves).toHaveLength(0);
  });

  it("refuses fractional coats, waste over 100% and a zero material quantity", async () => {
    const user = userEvent.setup();
    await renderPage();
    const coats = field(/^Default coats/);
    await user.clear(coats);
    await user.type(coats, "2.5");
    const waste = field(/^Waste percentage/);
    await user.clear(waste);
    await user.type(waste, "150");
    const qty = field(/^Required quantity per coverage area/);
    await user.clear(qty);
    await user.type(qty, "0");
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );

    expect(screen.getByText(/whole number from 1 to 10/)).toBeInTheDocument();
    expect(screen.getByText(/between 0 and 100%/)).toBeInTheDocument();
    expect(
      screen.getByText(/Quantity must be a number above 0/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Fix 3 fields/)).toBeInTheDocument();
    expect(saves).toHaveLength(0);
  });

  it("saves the exact typed values once they are valid", async () => {
    const user = userEvent.setup();
    await renderPage();
    const area = field(/^Coverage area/);
    await user.clear(area);
    await user.type(area, "12.5");
    const price = field(/^Price per unit/);
    await user.clear(price);
    await user.type(price, "13500");
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    await screen.findByText("Putty (NG) configuration saved.");
    expect(saves[0].payload).toMatchObject({
      coverage_area_m2: 12.5,
      default_coats: 2,
      waste_percentage: 5,
      putty_quantity: 2,
      putty_price_per_unit: 13500,
      currency: "NGN",
    });
    expect(
      screen.getByText("Current price: ₦13,500/bucket"),
    ).toBeInTheDocument();
  });

  it("emptying a price hands it back to the market price book", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.clear(field(/^Price per unit/));
    expect(screen.getByText("Current price: price book")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    await screen.findByText("Putty (NG) configuration saved.");
    expect(saves[0].payload.putty_price_per_unit).toBeNull();
  });

  it("refuses a price that is not a number", async () => {
    const user = userEvent.setup();
    await renderPage();
    const price = field(/^Price per unit/);
    await user.clear(price);
    await user.type(price, "12,000");
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    expect(
      screen.getByText(/Price must be 0 or more, or blank/),
    ).toBeInTheDocument();
    expect(saves).toHaveLength(0);
  });

  it("an enabled extra material needs a name", async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(
      screen.getByRole("button", { name: /White Cement \+ Paint/ }),
    );
    await user.click(screen.getByRole("switch", { name: "Extra option" }));
    const extra = screen.getByRole("group", {
      name: "Extra Material (e.g. Bond)",
    });
    await user.clear(within(extra).getByLabelText(/^Material name/));
    await user.click(
      screen.getByRole("button", { name: "Save Configuration" }),
    );
    expect(
      screen.getByText("Enter a name for Extra Material (e.g. Bond)."),
    ).toBeInTheDocument();
    expect(saves).toHaveLength(0);
  });
});

describe("AdminScreedingMaterials — honest saving and loading", () => {
  it("does not claim success when the database changed no row", async () => {
    const user = userEvent.setup();
    state.save = () => Promise.resolve({ data: [], error: null });
    await renderPage();
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Putty (NG) was not saved: the database changed no row.",
    );
    expect(screen.queryByText(/configuration saved/)).toBeNull();
  });

  it("a thrown save is reported and the button works again for a retry", async () => {
    const user = userEvent.setup();
    state.save = () => Promise.reject(new Error("Network error"));
    await renderPage();
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save Putty (NG).",
    );

    state.save = saved;
    const button = screen.getByRole("button", {
      name: "Save Putty Configuration",
    });
    expect(button).toBeEnabled();
    await user.click(button);
    await screen.findByText("Putty (NG) configuration saved.");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a failed load shows the error and Try again, not 'run the migration'", async () => {
    const user = userEvent.setup();
    state.load = () =>
      Promise.resolve({ data: null, error: { message: "upstream timeout" } });
    const Page = (await import("@/pages/admin/AdminScreedingMaterials"))
      .default;
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/timed out/);
    expect(screen.queryByText(/No configuration found/)).toBeNull();

    loadRows([row({}), NG_MIX]);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(field(/^Coverage area/)).toHaveValue(12));
  });
});

describe("AdminScreedingMaterials — unsaved edits across markets", () => {
  const market = () => screen.getByLabelText("Market") as HTMLSelectElement;
  const unsavedNote = () =>
    screen.queryByRole("status", { name: "Unsaved changes" });
  const optionLabel = (value: string) =>
    within(market()).getByRole("option", {
      name: new RegExp(`^${value}`),
    }).textContent;
  const typeInto = async (
    user: ReturnType<typeof userEvent.setup>,
    label: RegExp,
    value: string,
  ) => {
    const input = field(label);
    await user.clear(input);
    await user.type(input, value);
  };
  const beforeUnloadBlocked = () => {
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  };

  it("keeps a market's unsaved edits when switching away and back", async () => {
    const user = userEvent.setup();
    await renderPage();
    expect(unsavedNote()).toBeNull();
    await typeInto(user, /^Coverage area/, "15");

    expect(unsavedNote()).toHaveTextContent("Unsaved changes: Putty (NG).");
    expect(optionLabel("NG")).toBe("NG (unsaved changes)");
    expect(
      screen.getByRole("button", { name: "Putty · unsaved" }),
    ).toBeInTheDocument();

    await user.selectOptions(market(), "US");
    expect(field(/^Coverage area/)).toHaveValue(46);
    // Still flagged while another market is on screen.
    expect(unsavedNote()).toHaveTextContent("Putty (NG)");
    expect(screen.getByRole("button", { name: "Putty" })).toBeInTheDocument();

    await user.selectOptions(market(), "NG");
    expect(field(/^Coverage area/)).toHaveValue(15);
    expect(saves).toHaveLength(0);
  });

  it("each market keeps its own draft and each save reaches only its row", async () => {
    const user = userEvent.setup();
    await renderPage();
    await typeInto(user, /^Coverage area/, "15");
    await user.selectOptions(market(), "US");
    await typeInto(user, /^Coverage area/, "50");

    expect(unsavedNote()).toHaveTextContent(
      "Unsaved changes: Putty (NG), Putty (US).",
    );
    expect(optionLabel("US")).toBe("US (unsaved changes)");

    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    await screen.findByText(
      "Joint Compound Skim Coat (US) configuration saved.",
    );
    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject({
      id: "us-putty",
      payload: { coverage_area_m2: 50 },
    });
    expect(optionLabel("US")).toBe("US");
    expect(unsavedNote()).toHaveTextContent("Unsaved changes: Putty (NG).");

    await user.selectOptions(market(), "NG");
    expect(field(/^Coverage area/)).toHaveValue(15);
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    await screen.findByText("Putty (NG) configuration saved.");
    expect(saves[1]).toMatchObject({
      id: "ng-putty",
      payload: { coverage_area_m2: 15 },
    });
    expect(unsavedNote()).toBeNull();
    expect(optionLabel("NG")).toBe("NG");
  });

  it("a saved panel shows the stored values and is no longer flagged", async () => {
    const user = userEvent.setup();
    await renderPage();
    await typeInto(user, /^Currency code/, "ngn");
    expect(unsavedNote()).not.toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    await screen.findByText("Putty (NG) configuration saved.");
    expect(saves[0].payload.currency).toBe("NGN");
    expect(field(/^Currency code/)).toHaveValue("NGN");
    expect(unsavedNote()).toBeNull();
  });

  it("a failed save keeps the edits and the unsaved flag", async () => {
    const user = userEvent.setup();
    state.save = () => Promise.reject(new Error("Network error"));
    await renderPage();
    await typeInto(user, /^Coverage area/, "15");
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save Putty (NG).",
    );
    expect(field(/^Coverage area/)).toHaveValue(15);
    expect(unsavedNote()).toHaveTextContent("Putty (NG)");

    await user.selectOptions(market(), "US");
    await user.selectOptions(market(), "NG");
    expect(field(/^Coverage area/)).toHaveValue(15);
  });

  it("typing a value back to what is stored clears the flag", async () => {
    const user = userEvent.setup();
    await renderPage();
    await typeInto(user, /^Coverage area/, "15");
    expect(unsavedNote()).not.toBeNull();
    await typeInto(user, /^Coverage area/, "12");
    expect(unsavedNote()).toBeNull();
    expect(optionLabel("NG")).toBe("NG");
  });

  it("asks the browser to warn before leaving only while edits are unsaved", async () => {
    const user = userEvent.setup();
    await renderPage();
    expect(beforeUnloadBlocked()).toBe(false);

    await typeInto(user, /^Coverage area/, "15");
    await user.selectOptions(market(), "US");
    expect(beforeUnloadBlocked()).toBe(true);

    await user.selectOptions(market(), "NG");
    await user.click(
      screen.getByRole("button", { name: "Save Putty Configuration" }),
    );
    await screen.findByText("Putty (NG) configuration saved.");
    expect(beforeUnloadBlocked()).toBe(false);
  });
});
