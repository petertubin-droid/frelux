/**
 * Admin → Surface conditions (`/admin/surface-conditions`).
 *
 * The coverage factor multiplies m²/L, so litres scale by 1 / factor. Worked by
 * hand: 0.80 → 1 / 0.8 = 1.25, 25% more paint (the old hint said 20%);
 * 1.50 → 0.667, 33% less; 0.50 → 2, 100% more; 1.00 → unchanged.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

type Result = { data?: unknown; error?: { message: string } | null };

const { state, updates } = vi.hoisted(() => ({
  state: {
    load: (): Promise<Result> => Promise.resolve({ data: [], error: null }),
    save: (): Promise<Result> =>
      Promise.resolve({ data: [{ id: "row" }], error: null }),
  },
  updates: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => state.load() }),
      update: (payload: Record<string, unknown>) => {
        updates.push(payload);
        return { eq: () => ({ select: () => state.save() }) };
      },
    }),
  },
}));

const ROWS = [
  {
    id: "row-1",
    condition_key: "new_plastered",
    name: "New plaster",
    description: null,
    requires_preparation: true,
    primer_recommended: true,
    coverage_adjustment_factor: 0.8,
    is_active: true,
    sort_order: 1,
  },
  {
    id: "row-2",
    condition_key: "sealed",
    name: "Sealed",
    description: null,
    requires_preparation: false,
    primer_recommended: false,
    coverage_adjustment_factor: 1.5,
    is_active: true,
    sort_order: 2,
  },
];

beforeEach(() => {
  updates.length = 0;
  state.load = () =>
    Promise.resolve({ data: ROWS.map((r) => ({ ...r })), error: null });
  state.save = () => Promise.resolve({ data: [{ id: "row" }], error: null });
});

async function renderPage() {
  const Page = (await import("@/pages/admin/AdminSurfaceConditions")).default;
  render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
}

const card = (key: string) =>
  screen.findByRole("region", { name: `Surface condition ${key}` });
const factorBox = (c: HTMLElement) =>
  within(c).getByLabelText(/Coverage factor/) as HTMLInputElement;

describe("Surface conditions, what a factor means", () => {
  it("states the real effect of each factor and follows the typing", async () => {
    const user = userEvent.setup();
    await renderPage();
    const plaster = await card("new_plastered");
    expect(
      within(plaster).getByText("This surface needs 25% more paint."),
    ).toBeInTheDocument();
    expect(
      within(plaster).getByText(/needs 25% more paint\. This is the number/),
    ).toBeInTheDocument();
    const sealed = await card("sealed");
    expect(
      within(sealed).getByText("This surface needs 33% less paint."),
    ).toBeInTheDocument();
    await user.clear(factorBox(plaster));
    await user.type(factorBox(plaster), "0.5");
    expect(
      within(plaster).getByText("This surface needs 100% more paint."),
    ).toBeInTheDocument();
    await user.clear(factorBox(plaster));
    await user.type(factorBox(plaster), "1");
    expect(
      within(plaster).getByText("Full coverage: the estimate is unchanged."),
    ).toBeInTheDocument();
  });
});

describe("Surface conditions, saving", () => {
  it("a write refused by row-level security is not announced as saved", async () => {
    state.save = () => Promise.resolve({ data: [], error: null });
    const user = userEvent.setup();
    await renderPage();
    const plaster = await card("new_plastered");
    await user.clear(factorBox(plaster));
    await user.type(factorBox(plaster), "0.9");
    await user.click(within(plaster).getByRole("button", { name: /Save/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "New plaster was not saved: no row was changed.",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    // Still unsaved, so Save stays available.
    expect(within(plaster).getByRole("button", { name: /Save/ })).toBeEnabled();
  });

  it("refuses a fractional sort order before it reaches the database", async () => {
    const user = userEvent.setup();
    await renderPage();
    const sealed = await card("sealed");
    const sort = within(sealed).getByLabelText("Sort order");
    await user.clear(sort);
    await user.type(sort, "2.5");
    await user.click(within(sealed).getByRole("button", { name: /Save/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sealed: Sort order must be a whole number.",
    );
    expect(updates).toHaveLength(0);
  });

  it("names the row whose factor is out of range", async () => {
    const user = userEvent.setup();
    await renderPage();
    const sealed = await card("sealed");
    await user.clear(factorBox(sealed));
    await user.type(factorBox(sealed), "3");
    await user.click(within(sealed).getByRole("button", { name: /Save/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Sealed: Coverage factor must be between 0\.10 and 2\.00/,
    );
    expect(updates).toHaveLength(0);
  });

  it("two rows can save at once without one releasing the other's button", async () => {
    const releases: Array<() => void> = [];
    state.save = () =>
      new Promise((resolve) =>
        releases.push(() => resolve({ data: [{ id: "row" }], error: null })),
      );
    const user = userEvent.setup();
    await renderPage();
    const plaster = await card("new_plastered");
    const sealed = await card("sealed");
    await user.clear(factorBox(plaster));
    await user.type(factorBox(plaster), "0.85");
    await user.clear(factorBox(sealed));
    await user.type(factorBox(sealed), "1.4");
    await user.click(within(plaster).getByRole("button", { name: /Save/ }));
    await user.click(within(sealed).getByRole("button", { name: /Save/ }));
    await user.click(within(plaster).getByRole("button", { name: /Save/ }));
    expect(updates).toHaveLength(2);
    releases[1]();
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Saved Sealed."),
    );
    // The plaster write is still in flight, so its button stays disabled.
    expect(
      within(plaster).getByRole("button", { name: /Save/ }),
    ).toBeDisabled();
    releases[0]();
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Saved New plaster.",
      ),
    );
    expect(updates).toHaveLength(2);
  });
});

describe("Surface conditions, loading", () => {
  it("a failed read does not also claim the engine has no rows, and Try again reloads", async () => {
    state.load = () =>
      Promise.resolve({ data: null, error: { message: "boom" } });
    const user = userEvent.setup();
    await renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load surface conditions",
    );
    expect(
      screen.queryByText("No surface conditions found"),
    ).not.toBeInTheDocument();
    state.load = () =>
      Promise.resolve({ data: ROWS.map((r) => ({ ...r })), error: null });
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await card("sealed")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
