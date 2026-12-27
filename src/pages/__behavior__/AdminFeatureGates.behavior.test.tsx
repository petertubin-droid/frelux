/**
 * Paid Features admin: switches, per-market prices, saving and its failures.
 * The gate API is mocked; prices are per market in that market's currency.
 */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  FeatureGate,
  FeatureGatePrice,
} from "@/lib/entitlements/feature-gates";
import type { GateLoadResult } from "@/lib/entitlements/feature-gate-api";

const fetchMock = vi.fn<() => Promise<GateLoadResult>>();
const saveGateMock = vi.fn<(g: FeatureGate) => Promise<FeatureGate>>();
const savePriceMock =
  vi.fn<(p: FeatureGatePrice) => Promise<FeatureGatePrice>>();

vi.mock("@/lib/entitlements/feature-gate-api", () => ({
  fetchFeatureGates: () => fetchMock(),
  saveFeatureGate: (g: FeatureGate) => saveGateMock(g),
  saveFeatureGatePrice: (p: FeatureGatePrice) => savePriceMock(p),
}));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ market: { marketCode: "NG" } }),
}));

import AdminFeatureGates from "@/pages/admin/AdminFeatureGates";

const PRICES: FeatureGatePrice[] = [
  {
    feature_key: "plan_editor",
    market: "NG",
    currency: "NGN",
    pass_price: 5000,
    monthly_price: 8000,
    yearly_price: 80000,
  },
  {
    feature_key: "plan_editor",
    market: "GH",
    currency: "GHS",
    pass_price: 60,
    monthly_price: 90,
    yearly_price: 900,
  },
];

function loaded(overrides: Partial<GateLoadResult> = {}): GateLoadResult {
  return {
    gates: {},
    prices: PRICES,
    unavailable: false,
    error: null,
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const valueOf = (label: string) =>
  (screen.getByLabelText(label) as HTMLInputElement).value;
const market = () => screen.getByLabelText("Market to price for");
const saveButtons = () => screen.getAllByRole("button", { name: /^save$/i });

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(loaded());
  saveGateMock.mockReset().mockImplementation(async (g) => g);
  savePriceMock.mockReset().mockImplementation(async (p) => p);
});

describe("AdminFeatureGates", () => {
  it("arrives with everything free and shows the market's own prices", async () => {
    render(<AdminFeatureGates />);
    expect(
      await screen.findByText(/Nothing is switched on/),
    ).toBeInTheDocument();
    expect(valueOf("Pass price for Plan editor")).toBe("5000");
    expect(valueOf("Yearly price for Plan editor")).toBe("80000");
    // An unpriced feature starts at zero in the market's currency, never
    // another market's price.
    expect(valueOf("Pass price for Building plan presets")).toBe("0");
    expect(screen.getAllByText("Pass price (NGN)")).toHaveLength(3);
  });

  it("switching market shows that market's prices and currency", async () => {
    render(<AdminFeatureGates />);
    await screen.findByText(/Nothing is switched on/);
    fireEvent.change(market(), { target: { value: "GH" } });
    await waitFor(() =>
      expect(valueOf("Pass price for Plan editor")).toBe("60"),
    );
    expect(screen.getAllByText("Monthly (GHS)")).toHaveLength(3);
  });

  it("keeps an unsaved switch when the admin changes market to price it", async () => {
    render(<AdminFeatureGates />);
    await screen.findByText(/Nothing is switched on/);
    fireEvent.click(screen.getByLabelText("Charge for Plan editor"));
    expect(screen.getByText("1 feature is switched on.")).toBeInTheDocument();
    fireEvent.change(market(), { target: { value: "GH" } });
    await waitFor(() =>
      expect(valueOf("Pass price for Plan editor")).toBe("60"),
    );
    expect(
      (screen.getByLabelText("Charge for Plan editor") as HTMLInputElement)
        .checked,
    ).toBe(true);
    expect(screen.getByText("1 feature is switched on.")).toBeInTheDocument();
  });

  it("a slow load for the old market never lands under the new one", async () => {
    const ng = deferred<GateLoadResult>();
    const gh = deferred<GateLoadResult>();
    fetchMock
      .mockReset()
      .mockReturnValueOnce(ng.promise)
      .mockReturnValueOnce(gh.promise);
    render(<AdminFeatureGates />);
    fireEvent.change(market(), { target: { value: "GH" } });
    await act(async () => gh.resolve(loaded()));
    expect(valueOf("Pass price for Plan editor")).toBe("60");
    await act(async () => ng.resolve(loaded()));
    expect(valueOf("Pass price for Plan editor")).toBe("60");
    fireEvent.click(saveButtons()[1]);
    await waitFor(() => expect(savePriceMock).toHaveBeenCalled());
    expect(savePriceMock.mock.calls[0][0]).toMatchObject({
      market: "GH",
      currency: "GHS",
      pass_price: 60,
    });
  });

  it("saves the gate and this market's price, then says Saved", async () => {
    render(<AdminFeatureGates />);
    await screen.findByText(/Nothing is switched on/);
    fireEvent.click(screen.getByLabelText("Charge for Plan editor"));
    fireEvent.click(
      screen.getByLabelText("Sell a one-time pass for Plan editor"),
    );
    fireEvent.change(screen.getByLabelText("Pass days for Plan editor"), {
      target: { value: "7" },
    });
    fireEvent.change(screen.getByLabelText("Pass price for Plan editor"), {
      target: { value: "2500" },
    });
    fireEvent.click(saveButtons()[1]);
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(saveGateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        feature_key: "plan_editor",
        enabled: true,
        pass_enabled: true,
        pass_days: 7,
      }),
    );
    expect(savePriceMock).toHaveBeenCalledWith(
      expect.objectContaining({
        market: "NG",
        currency: "NGN",
        pass_price: 2500,
      }),
    );
    // Editing again clears the confirmation.
    fireEvent.change(screen.getByLabelText("Pass price for Plan editor"), {
      target: { value: "3000" },
    });
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("warns that switched on with nothing to sell stays free", async () => {
    render(<AdminFeatureGates />);
    await screen.findByText(/Nothing is switched on/);
    fireEvent.click(
      screen.getByLabelText("Charge for Heavy structural calculators"),
    );
    expect(
      screen.getByText(/nothing to sell leaves the feature free/),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByLabelText(
        "Sell a subscription for Heavy structural calculators",
      ),
    );
    expect(
      screen.queryByText(/nothing to sell leaves the feature free/),
    ).toBeNull();
  });

  it("a failed save says it could not save, not that loading failed", async () => {
    savePriceMock.mockRejectedValueOnce(
      new Error("permission denied for table"),
    );
    render(<AdminFeatureGates />);
    await screen.findByText(/Nothing is switched on/);
    fireEvent.click(saveButtons()[0]);
    expect(await screen.findByText("Could not save")).toBeInTheDocument();
    expect(screen.getByText("permission denied for table")).toBeInTheDocument();
    expect(screen.queryByText("Could not load")).toBeNull();
    expect(screen.queryByText("Saved")).toBeNull();
    expect(saveButtons()[0]).not.toBeDisabled();
  });

  it("missing tables say everything stays free", async () => {
    fetchMock.mockResolvedValue(
      loaded({
        unavailable: true,
        error: 'relation "feature_gates" does not exist',
        prices: [],
      }),
    );
    render(<AdminFeatureGates />);
    expect(await screen.findByText("Could not load")).toBeInTheDocument();
    expect(screen.getByText(/every feature stays free/)).toBeInTheDocument();
    expect(valueOf("Pass price for Plan editor")).toBe("0");
  });

  it("a permission refusal names the real cause, not missing tables", async () => {
    fetchMock.mockResolvedValue(
      loaded({
        unavailable: true,
        error: "permission denied for table feature_gates",
        reason: "permission",
        prices: [],
      }),
    );
    render(<AdminFeatureGates />);
    expect(await screen.findByText("Could not load")).toBeInTheDocument();
    expect(
      screen.getByText(/refusing this site access to the gate tables/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/20261227160000_feature_gates_grants/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/not on this deployment yet/)).toBeNull();
    // Still the safe direction: nothing is charged while the tables are shut.
    expect(screen.getByText(/every feature stays free/)).toBeInTheDocument();
  });

  it("an unexplained failure does not claim the tables are missing", async () => {
    fetchMock.mockResolvedValue(
      loaded({
        unavailable: true,
        error: "Failed to fetch",
        reason: "other",
        prices: [],
      }),
    );
    render(<AdminFeatureGates />);
    expect(await screen.findByText("Could not load")).toBeInTheDocument();
    expect(screen.getByText(/could not be read right now/)).toBeInTheDocument();
    expect(screen.queryByText(/not on this deployment yet/)).toBeNull();
  });

  it("clears the warning once the tables load again", async () => {
    fetchMock.mockResolvedValueOnce(
      loaded({
        unavailable: true,
        error: "permission denied for table feature_gates",
        reason: "permission",
      }),
    );
    render(<AdminFeatureGates />);
    expect(
      await screen.findByText(/refusing this site access/),
    ).toBeInTheDocument();
    fetchMock.mockResolvedValue(loaded());
    fireEvent.change(market(), { target: { value: "GH" } });
    await waitFor(() =>
      expect(screen.queryByText(/refusing this site access/)).toBeNull(),
    );
    expect(screen.queryByText("Could not load")).toBeNull();
  });
});
