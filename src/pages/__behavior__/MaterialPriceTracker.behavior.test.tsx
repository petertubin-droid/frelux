/**
 * Material Price Tracker (/material-prices): the public catalogue price list.
 * Fixture, NG naira catalogue:
 *   cement       8,000 → 8,500   +6.25%
 *   sand        25,000 → 20,000  −20%
 *   rebar            0 → 1,000   up, no percentage (no previous price)
 *   paint       30,000, no previous price
 *   average change over the changes that have a percentage:
 *     (6.25 − 20) / 2 = −6.875 → −6.9%   (old page: (6.25 − 20 + 0) / 3 = −4.6%)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";
import MaterialPriceTracker from "../MaterialPriceTracker";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const pi = vi.hoisted(() => ({
  fetchMaterialsWithPrices: vi.fn(),
  updateMaterialPrice: vi.fn(),
  fetchMaterialPriceHistory: vi.fn(),
  hasPriceChanged: (a: number, b: number) => Math.abs(a - b) > 0.01,
}));
const auth = vi.hoisted(() => ({ isAdmin: false }));
vi.mock("@/lib/project-intelligence", () => pi);
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: null, isAdmin: auth.isAdmin }) }));
vi.mock("@/lib/market/observations", () => ({
  fetchRecentObservations: vi.fn().mockResolvedValue([]),
  fetchActiveAlerts: vi.fn().mockResolvedValue([]),
  confidenceLabel: (c: string) => c,
}));
vi.mock("@/components/tools/ToolShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/estimation/MaterialPriceForecast", () => ({ default: () => null }));
vi.mock("@/components/estimation/PriceSubmissionForm", () => ({ default: () => null }));

const row = (
  id: string,
  name: string,
  category: string,
  current_price: number,
  previous_price: number | null,
) => ({
  id,
  name,
  category,
  brand: null,
  current_price,
  previous_price,
  unit: null,
  price_source: null,
  price_updated_at: null,
  is_active: true,
});
const all = [
  row("c", "Cement 50 kg", "cement", 8500, 8000),
  row("s", "Sharp sand", "fine_aggregate", 20000, 25000),
  row("r", "Rebar Y12", "steel_rebar", 1000, 0),
  row("p", "Emulsion paint", "paint", 30000, null),
];

beforeEach(() => {
  vi.clearAllMocks();
  auth.isAdmin = false;
  pi.fetchMaterialsWithPrices.mockImplementation(async (cat?: string) =>
    cat ? all.filter((m) => m.category === cat) : all,
  );
  pi.fetchMaterialPriceHistory.mockResolvedValue([]);
  pi.updateMaterialPrice.mockResolvedValue(undefined);
});

async function open() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <MaterialPriceTracker />
      </ToastProvider>
    </MemoryRouter>,
  );
  await screen.findByText("Cement 50 kg");
}
const stat = (label: string) =>
  screen.getByText(label).previousElementSibling?.textContent;

describe("Material Price Tracker", () => {
  it("counts rises and drops and averages only the changes with a percentage", async () => {
    await open();
    expect(stat("Tracked Materials")).toBe("4");
    expect(stat("Price Increases")).toBe("2");
    expect(stat("Price Drops")).toBe("1");
    expect(stat("Avg Change")).toBe("-6.9%");
  });

  it("keeps every category in the filter after one is picked, with readable names", async () => {
    await open();
    const filter = screen.getByLabelText("Filter by category");
    fireEvent.change(filter, { target: { value: "fine_aggregate" } });
    await waitFor(() =>
      expect(pi.fetchMaterialsWithPrices).toHaveBeenLastCalledWith("fine_aggregate"),
    );
    await waitFor(() =>
      expect(screen.queryByText("Cement 50 kg")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Sharp sand")).toBeInTheDocument();
    const options = within(filter).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual([
      "All Categories",
      "cement",
      "fine aggregate",
      "paint",
      "steel rebar",
    ]);
    fireEvent.change(filter, { target: { value: "paint" } });
    expect(await screen.findByText("Emulsion paint")).toBeInTheDocument();
  });

  it("does not offer a visitor a price edit they cannot save; history stays open to all", async () => {
    pi.fetchMaterialPriceHistory.mockResolvedValue([
      {
        id: "h1",
        material_id: "c",
        old_price: 8000,
        new_price: 8500,
        price_source: "Dangote depot",
        created_at: "2026-03-01T00:00:00Z",
      },
    ]);
    await open();
    expect(screen.queryByRole("button", { name: /Edit price of/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Price history of Cement 50 kg" }));
    const dialog = await screen.findByRole("dialog", { name: "Price history of Cement 50 kg" });
    expect(await within(dialog).findByText("↑ 6.3%")).toBeInTheDocument();
    expect(within(dialog).getByText(/Dangote depot/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close price history" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets an administrator save a price typed with a thousands comma", async () => {
    auth.isAdmin = true;
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Edit price of Cement 50 kg" }));
    fireEvent.change(screen.getByLabelText("New price"), { target: { value: "9,000" } });
    fireEvent.change(screen.getByLabelText("Price source"), { target: { value: "Depot" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(pi.updateMaterialPrice).toHaveBeenCalledWith("c", 9000, "Depot"),
    );
    expect(await screen.findByText("Price updated")).toBeInTheDocument();
  });

  it("refuses a zero or text price and shows a failed save instead of 'Price updated'", async () => {
    auth.isAdmin = true;
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Edit price of Sharp sand" }));
    fireEvent.change(screen.getByLabelText("New price"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/Enter a price above 0/)).toBeInTheDocument();
    expect(pi.updateMaterialPrice).not.toHaveBeenCalled();

    pi.updateMaterialPrice.mockRejectedValue(
      new Error("The price was not changed: only an administrator can update catalogue prices."),
    );
    fireEvent.change(screen.getByLabelText("New price"), { target: { value: "21000" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/The price was not changed/)).toBeInTheDocument();
    expect(screen.queryByText("Price updated")).not.toBeInTheDocument();
    expect(screen.getByLabelText("New price")).toHaveValue("21000");
  });
});
