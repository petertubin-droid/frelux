import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: "US" }),
}));

const resolver = vi.fn();
vi.mock("@/lib/home/market-sample-rates", () => ({
  marketSampleResolver: vi.fn(async () => (key: string) => resolver(key)),
}));

import DrywallMaterialsTable from "@/components/tools/DrywallMaterialsTable";
import { calculateDrywallTakeoff } from "@/lib/estimation/drywall-standalone-engine";

const RESULT = calculateDrywallTakeoff({
  marketCode: "US",
  wallLengthM: 6,
  wallHeightM: 2.7,
  wallCount: 2,
  ceilingAreaM2: 12,
});

beforeEach(() => {
  resolver.mockReset();
});

describe("DrywallMaterialsTable", () => {
  it("shows the US packs, and Rate pending for a market with no price", async () => {
    resolver.mockReturnValue(null);
    render(<DrywallMaterialsTable result={RESULT} />);

    await waitFor(() =>
      expect(screen.getByText(/Materials to buy in US/i)).toBeInTheDocument(),
    );
    expect(screen.getAllByText(/4 ft x 8 ft sheet/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Rate pending/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Order total/)).toBeNull();
    expect(screen.getByText(/No line is priced yet/i)).toBeInTheDocument();
  });

  it("totals the priced lines and names the ones still pending", async () => {
    resolver.mockImplementation((key: string) =>
      key === "role:gypsum-board"
        ? { p: 12.5, c: "USD", v: "verified", s: null }
        : null,
    );
    render(<DrywallMaterialsTable result={RESULT} />);

    await waitFor(() =>
      expect(screen.getByText(/Priced lines total/)).toBeInTheDocument(),
    );
    expect(screen.getByText(/only the priced lines/i)).toBeInTheDocument();
    // Six of the seven lines have no recorded US price.
    expect(screen.getByText(/6 rates pending/i)).toBeInTheDocument();
  });
});
